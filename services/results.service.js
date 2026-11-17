import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { getObject } from "../lib/storage.js";
import { createSignedToken, readSignedToken } from "../lib/signedToken.js";
import { findBloodTestOrder } from "./bloodTest.service.js";
import { findGuestBloodTest, syncBloodTestFromLab } from "./bloodTestTracking.service.js";

const notFound = () => new AppError(404, "NOT_FOUND", "We couldn't find that report.");

const visibleTo = (guestId) => ({ guestId, visibleToGuestAt: { not: null } });

async function syncLatestBloodTest(guestId) {
  const order = await findBloodTestOrder(guestId);
  if (!order) return { reachable: true };
  return syncBloodTestFromLab(await findGuestBloodTest(guestId, order.id));
}

export async function listResults(guest) {
  const lab = await syncLatestBloodTest(guest.id);
  const reports = await prisma.report.findMany({
    where: visibleTo(guest.id),
    orderBy: { receivedAt: "desc" },
    include: { provider: { select: { name: true } }, _count: { select: { values: true } } },
  });
  return { reports, lab };
}

export async function getReport(guest, reportId, { ipAddress, userAgent }) {
  const report = await prisma.report.findFirst({
    where: { id: reportId, ...visibleTo(guest.id) },
    include: {
      provider: { select: { name: true } },
      document: { select: { fileName: true, mimeType: true, sizeBytes: true } },
      values: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!report) throw notFound();

  await prisma.auditEvent.create({
    data: { actorType: "GUEST", actorId: guest.id, action: "report.viewed", entityType: "Report", entityId: report.id, ipAddress, userAgent },
  });
  return report;
}

export async function getReportDocument(guest, reportId, { download, ipAddress, userAgent }) {
  const report = await prisma.report.findFirst({
    where: { id: reportId, ...visibleTo(guest.id) },
    include: { document: true },
  });
  if (!report?.document) throw notFound();

  const bytes = await getObject(report.document.s3Key).catch(() => {
    throw new AppError(503, "DOCUMENT_UNAVAILABLE", "The original report isn't available right now.");
  });

  await prisma.auditEvent.create({
    data: {
      actorType: "GUEST",
      actorId: guest.id,
      action: download ? "report.downloaded" : "report.document_viewed",
      entityType: "Report",
      entityId: report.id,
      ipAddress,
      userAgent,
    },
  });
  return { document: report.document, bytes };
}

const DOCUMENT_LINK = "report-document";
const DOCUMENT_LINK_MINUTES = 5;

export async function createReportDocumentLink(guest, reportId) {
  const report = await prisma.report.findFirst({
    where: { id: reportId, ...visibleTo(guest.id) },
    select: { id: true, documentId: true },
  });
  if (!report?.documentId) throw notFound();
  const token = createSignedToken(DOCUMENT_LINK, { sub: guest.id, rid: report.id }, DOCUMENT_LINK_MINUTES);
  return {
    path: `/results/${report.id}/document/shared?token=${encodeURIComponent(token)}`,
    expiresAt: new Date(Date.now() + DOCUMENT_LINK_MINUTES * 60 * 1000).toISOString(),
  };
}

export async function getSharedReportDocument(token, reportId, context) {
  const data = readSignedToken(DOCUMENT_LINK, token);
  const expired = () => new AppError(410, "LINK_EXPIRED", "This link has expired. Please open the report again in the HELIXA app.");
  if (!data || data.rid !== reportId) throw expired();
  const guest = await prisma.guest.findUnique({ where: { id: data.sub } });
  if (!guest || guest.deletedAt) throw expired();
  return getReportDocument(guest, reportId, { download: false, ...context });
}
