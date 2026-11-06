import { randomUUID } from "node:crypto";
import { sha256 } from "../lib/crypto.js";
import { detectMimeType } from "../lib/fileType.js";
import { downloadReport, getTest } from "../lib/hurdle.js";
import prisma from "../lib/prisma.js";
import { deleteObject, putObject } from "../lib/storage.js";
import { toNumber, toReferenceRange, toValueFlag } from "../utils/labValues.js";

const dateOnly = (value) => (value ? new Date(String(value).slice(0, 10)) : null);

function unwrapPdf(bytes) {
  if (detectMimeType(bytes) === "application/pdf") return bytes;
  const start = bytes.indexOf("%PDF-");
  const end = bytes.lastIndexOf("%%EOF");
  if (start < 0 || end < start) return null;
  const pdf = bytes.subarray(start, end + "%%EOF".length);
  return detectMimeType(pdf) === "application/pdf" ? pdf : null;
}

const safeFileName = (title) => `${title.replace(/[^\w .-]+/g, "").trim() || "Laboratory report"} - laboratory report.pdf`;

function toStructuredValues(biomarkerResults) {
  return biomarkerResults.map(({ biomarker, result, interpretation, interpretationData }) => ({
    analyteCode: biomarker?.code ?? null,
    name: biomarker?.name ?? biomarker?.code ?? "Unnamed marker",
    valueNum: toNumber(result),
    valueText: String(result ?? ""),
    unit: biomarker?.unit ?? null,
    ...toReferenceRange(interpretationData ?? biomarker?.interpretationRule),
    flag: toValueFlag(interpretation),
    verification: "UNVERIFIED",
  }));
}

async function importOnce(orderId) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { bloodTestDetails: true, guest: { select: { route: true } }, reports: { select: { id: true } } },
  });
  if (!order || order.reports.length || order.status !== "RESULT_RECEIVED") return null;

  const testId = order.bloodTestDetails?.labTestId;
  if (!testId) return null;

  const test = await getTest(testId);
  if (test.status !== "PROCESSED" || !test.reportUrlPaths?.length) return null;

  const pdf = unwrapPdf(await downloadReport(test.reportUrlPaths[0]));
  if (!pdf) {
    console.error(`Hurdle report for ${order.referenceCode} contains no PDF; skipping import`);
    return null;
  }

  const specimen = test.specimens?.[0];
  const key = `guests/${order.guestId}/reports/${randomUUID()}.pdf`;
  await putObject(key, pdf);

  let duplicate = false;
  try {
    const report = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "care"."Order" WHERE id = ${order.id}::uuid FOR UPDATE`;
      const existing = await tx.report.findFirst({ where: { orderId: order.id } });
      if (existing) {
        duplicate = true;
        return existing;
      }

      const now = new Date();
      const document = await tx.document.create({
        data: {
          guestId: order.guestId,
          kind: "LAB_REPORT",
          s3Key: key,
          fileName: safeFileName(order.bloodTestDetails?.panelName ?? order.title),
          mimeType: "application/pdf",
          sizeBytes: pdf.length,
          sha256: sha256(pdf),
          uploadedByType: "PROVIDER",
        },
      });
      const report = await tx.report.create({
        data: {
          guestId: order.guestId,
          orderId: order.id,
          providerId: order.providerId,
          documentId: document.id,
          type: "BLOOD",
          phase: "PRE_VOYAGE",
          title: order.bloodTestDetails?.panelName ?? order.title,
          referenceCode: order.externalRef,
          reportDate: dateOnly(specimen?.processedAt),
          collectionDate: dateOnly(specimen?.sampleTakenAt ?? specimen?.accessionedAt),
          receivedAt: now,
          visibleToGuestAt: now,
          reviewStatus: "UPLOADED",
          values: { create: toStructuredValues(test.biomarkerResults ?? []) },
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "SYSTEM",
          action: "report.imported",
          entityType: "Report",
          entityId: report.id,
          metadata: { orderId: order.id, source: "hurdle", testId, values: test.biomarkerResults?.length ?? 0 },
        },
      });
      return report;
    });
    if (duplicate) await deleteObject(key);
    return report;
  } catch (error) {
    await deleteObject(key);
    throw error;
  }
}

const importsInFlight = new Map();

export function importBloodTestResults(orderId) {
  if (!importsInFlight.has(orderId)) {
    importsInFlight.set(
      orderId,
      importOnce(orderId).finally(() => importsInFlight.delete(orderId)),
    );
  }
  return importsInFlight.get(orderId);
}
