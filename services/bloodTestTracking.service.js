import { AppError } from "../lib/errors.js";
import { findTestByKit, getOrder, getOrderTracking } from "../lib/hurdle.js";
import prisma from "../lib/prisma.js";
import { importBloodTestResults } from "./resultsImport.service.js";

export const BLOOD_TEST_PROGRESS = [
  "ORDERED",
  "KIT_DISPATCHED",
  "KIT_DELIVERED",
  "COLLECTION_BOOKED",
  "SAMPLE_COLLECTED",
  "LAB_RECEIVED",
  "ANALYSING",
  "RESULT_RECEIVED",
];

const SYNC_INTERVAL_MS = 60 * 1000;
const lastSyncedAt = new Map();

const rank = (status) => BLOOD_TEST_PROGRESS.indexOf(status);
const isDelivered = (tracker) => /delivered/i.test(tracker?.status ?? "");
const toDate = (value) => (value ? new Date(value) : null);

const trackingInclude = {
  address: true,
  bloodTestDetails: true,
  provider: { select: { name: true } },
  statusEvents: { orderBy: { occurredAt: "asc" } },
  shipments: { orderBy: { createdAt: "asc" } },
  reports: { select: { id: true } },
  appointments: { where: { category: "PHLEBOTOMY" }, orderBy: { createdAt: "desc" }, take: 1 },
};

export function findGuestBloodTest(guestId, orderId) {
  return prisma.order.findFirst({ where: { id: orderId, guestId, type: "BLOOD_TEST" }, include: trackingInclude });
}

function evidenceFrom(labOrder, tracking, test) {
  const specimen = test?.specimens?.[0];
  const outbound = tracking?.outbound?.[0];
  const returned = tracking?.return?.[0];
  const steps = [];

  if (labOrder?.status === "CANCELLED") return { cancelled: true, steps };
  if (labOrder?.dispatchedAt || labOrder?.status === "DISPATCHED" || labOrder?.kits?.length) {
    steps.push(["KIT_DISPATCHED", toDate(labOrder.dispatchedAt)]);
  }
  if (isDelivered(outbound)) steps.push(["KIT_DELIVERED", toDate(outbound.statusUpdatedAt)]);
  if (test) steps.push(["KIT_DELIVERED", toDate(test.registeredAt)]);
  if (specimen?.sampleTakenAt) steps.push(["SAMPLE_COLLECTED", toDate(specimen.sampleTakenAt)]);
  if (isDelivered(returned)) steps.push(["LAB_RECEIVED", toDate(returned.statusUpdatedAt)]);
  if (specimen?.accessionedAt) steps.push(["LAB_RECEIVED", toDate(specimen.accessionedAt)]);
  if (test?.status === "PROCESSING") steps.push(["ANALYSING", null]);
  if (test?.status === "PROCESSED") steps.push(["RESULT_RECEIVED", toDate(specimen?.processedAt)]);

  return { cancelled: false, rejected: test?.status === "REJECTED", steps, outbound };
}

async function applyEvidence(order, evidence, ids) {
  const current = order.status;
  const events = [];

  if (evidence.cancelled && current !== "CANCELLED") {
    events.push({ fromStatus: current, toStatus: "CANCELLED", source: "PROVIDER", note: "Cancelled by the laboratory" });
  } else if (evidence.rejected && current !== "ACTION_REQUIRED") {
    events.push({ fromStatus: current, toStatus: "ACTION_REQUIRED", source: "PROVIDER", note: "Sample rejected by the laboratory" });
  } else if (rank(current) >= 0) {
    const reached = new Map();
    for (const [status, at] of evidence.steps) {
      if (rank(status) > rank(current) && !reached.has(status)) reached.set(status, at);
    }
    let from = current;
    for (const status of BLOOD_TEST_PROGRESS.filter((step) => reached.has(step))) {
      events.push({ fromStatus: from, toStatus: status, source: "PROVIDER", occurredAt: reached.get(status) ?? new Date() });
      from = status;
    }
  }

  const detailsChanged =
    (ids.kitId && ids.kitId !== order.bloodTestDetails?.labKitId) ||
    (ids.testId && ids.testId !== order.bloodTestDetails?.labTestId);
  const outbound = evidence.outbound;
  const shipment = order.shipments[0];
  const shipmentChanged = outbound?.trackingCode && outbound.trackingCode !== shipment?.trackingNumber;

  if (!events.length && !detailsChanged && !shipmentChanged) return;

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "care"."Order" WHERE id = ${order.id}::uuid FOR UPDATE`;
    const fresh = await tx.order.findUnique({ where: { id: order.id }, select: { status: true } });
    if (fresh.status !== current) return;

    if (detailsChanged) {
      await tx.bloodTestDetails.update({
        where: { orderId: order.id },
        data: { labKitId: ids.kitId ?? undefined, labTestId: ids.testId ?? undefined },
      });
    }
    if (shipmentChanged) {
      const data = {
        courier: outbound.carrier ?? "Courier",
        trackingNumber: outbound.trackingCode,
        trackingUrl: outbound.trackingUrl ?? null,
        status: isDelivered(outbound) ? "DELIVERED" : "IN_TRANSIT",
        dispatchedAt: toDate(outbound.createdAt),
      };
      if (shipment) await tx.shipment.update({ where: { id: shipment.id }, data });
      else await tx.shipment.create({ data: { ...data, orderId: order.id } });
    }
    if (events.length) {
      const final = events.at(-1).toStatus;
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: final,
          ...(final === "RESULT_RECEIVED" && { completedAt: new Date() }),
          ...(final === "CANCELLED" && { cancelledAt: new Date() }),
          statusEvents: { create: events },
        },
      });
    }
  });
}

async function importResultsSafely(orderId) {
  try {
    await importBloodTestResults(orderId);
    return { reachable: true };
  } catch (error) {
    console.error(`Results import for order ${orderId} failed:`, error.message);
    return { reachable: false };
  }
}

export async function syncBloodTestFromLab(order, { force = false } = {}) {
  const labOrderNumber = order.externalRef;
  if (order.status === "RESULT_RECEIVED") return importResultsSafely(order.id);
  if (!labOrderNumber || ["DRAFT", "CANCELLED"].includes(order.status)) return { reachable: true };

  const last = lastSyncedAt.get(order.id) ?? 0;
  if (!force && Date.now() - last < SYNC_INTERVAL_MS) return { reachable: true, skipped: true };

  lastSyncedAt.set(order.id, Date.now());
  try {
    const [labOrder, tracking] = await Promise.all([getOrder(labOrderNumber), getOrderTracking(labOrderNumber)]);
    const kitId = labOrder.kits?.[0]?.kitId ?? order.bloodTestDetails?.labKitId ?? null;
    const test = kitId ? await findTestByKit(kitId) : null;
    await applyEvidence(order, evidenceFrom(labOrder, tracking, test), { kitId, testId: test?.id ?? null });
    return test?.status === "PROCESSED" ? importResultsSafely(order.id) : { reachable: true };
  } catch (error) {
    lastSyncedAt.delete(order.id);
    console.error(`Blood test sync for ${order.referenceCode} failed:`, error.message);
    return { reachable: false };
  }
}

export async function getBloodTestTracking(guest, orderId) {
  const order = await findGuestBloodTest(guest.id, orderId);
  if (!order) throw new AppError(404, "NOT_FOUND", "We couldn't find that blood test.");

  const lab = await syncBloodTestFromLab(order);
  return { order: await findGuestBloodTest(guest.id, orderId), lab };
}

export async function confirmKitReceived(guest, orderId, { ipAddress, userAgent }) {
  const order = await findGuestBloodTest(guest.id, orderId);
  if (!order) throw new AppError(404, "NOT_FOUND", "We couldn't find that blood test.");
  if (rank(order.status) < rank("KIT_DISPATCHED")) {
    throw new AppError(409, "KIT_NOT_DISPATCHED", "Your kit hasn't been dispatched yet.");
  }

  await prisma.$transaction(async (tx) => {
    if (!order.bloodTestDetails?.kitReceivedAt) {
      await tx.bloodTestDetails.update({ where: { orderId }, data: { kitReceivedAt: new Date() } });
    }
    if (order.status === "KIT_DISPATCHED") {
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: "KIT_DELIVERED",
          statusEvents: { create: { fromStatus: "KIT_DISPATCHED", toStatus: "KIT_DELIVERED", source: "GUEST", note: "Receipt confirmed by guest" } },
        },
      });
    }
    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "blood_test.kit_received",
        entityType: "Order",
        entityId: orderId,
        ipAddress,
        userAgent,
      },
    });
  });

  return findGuestBloodTest(guest.id, orderId);
}

const lockOrder = (tx, orderId) => tx.$queryRaw`SELECT id FROM "care"."Order" WHERE id = ${orderId}::uuid FOR UPDATE`;

export async function recordLabProgress(orderId, status, { at, note }) {
  await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId);
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } });
    const recovering = order.status === "ACTION_REQUIRED";
    if (!recovering && (rank(order.status) < 0 || rank(order.status) >= rank(status))) return;
    await tx.order.update({
      where: { id: orderId },
      data: {
        status,
        statusEvents: { create: { fromStatus: order.status, toStatus: status, source: "PROVIDER", occurredAt: at, note } },
      },
    });
  });
}

export async function recordActionRequired(orderId, { at, note }) {
  await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId);
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } });
    if (rank(order.status) < 0 || rank(order.status) >= rank("SAMPLE_COLLECTED")) return;
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: "ACTION_REQUIRED",
        statusEvents: {
          create: { fromStatus: order.status, toStatus: "ACTION_REQUIRED", source: "PROVIDER", occurredAt: at, note },
        },
      },
    });
  });
}

export async function recordShipment(orderId, { carrier, trackingCode, trackingUrl }, status, at) {
  if (!trackingCode) return;
  const data = {
    courier: carrier ?? "Courier",
    trackingNumber: trackingCode,
    trackingUrl: trackingUrl ?? null,
    status,
    ...(status === "DELIVERED" && { deliveredAt: at }),
  };
  const existing = await prisma.shipment.findFirst({ where: { orderId }, orderBy: { createdAt: "asc" } });
  if (existing) await prisma.shipment.update({ where: { id: existing.id }, data });
  else await prisma.shipment.create({ data: { ...data, orderId } });
}
