import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { getObject } from "../lib/storage.js";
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
