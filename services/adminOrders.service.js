import {
  BLOOD_TEST_FILTERS,
  BLOOD_TEST_TYPES,
  ORDER_RULES,
  RING_AWAITING_DISPATCH,
  RING_TRANSITIONS,
} from "../config/adminOrders.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { syncBloodTestFromLab } from "./bloodTestTracking.service.js";
import { RING_SIZES } from "./ringOrder.service.js";

const guestSelect = { select: { id: true, fullName: true, email: true, phoneE164: true } };

const orderNotFound = () => new AppError(404, "NOT_FOUND", "This order could not be found.");
const movedOn = () =>
  new AppError(409, "INVALID_TRANSITION", "This order has moved on since you opened it. Please refresh and try again.");

const lockOrder = (tx, orderId) => tx.$queryRaw`SELECT id FROM "care"."Order" WHERE id = ${orderId}::uuid FOR UPDATE`;

const audit = (db, staff, action, orderId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "STAFF",
      actorId: staff.id,
      action,
      entityType: "Order",
      entityId: orderId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

const contains = (value) => ({ contains: value, mode: "insensitive" });

const guestSearch = (q) => ({ guest: { OR: [{ fullName: contains(q) }, { email: contains(q) }] } });

function encodeCursor(order, field) {
  return Buffer.from(`${order[field].toISOString()}|${order.id}`).toString("base64url");
}

function decodeCursor(cursor) {
  const [at, id] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  const date = new Date(at);
  if (!id || Number.isNaN(date.getTime()) || !/^[0-9a-f-]{36}$/i.test(id)) {
    throw new AppError(400, "VALIDATION_ERROR", "This page link is no longer valid.", { field: "cursor" });
  }
  return { at: date, id };
}

async function page(where, { field, direction }, include, cursor) {
  const compare = direction === "asc" ? "gt" : "lt";
  const after = cursor ? decodeCursor(cursor) : null;
  const rows = await prisma.order.findMany({
    where: after
      ? { AND: [where, { OR: [{ [field]: { [compare]: after.at } }, { [field]: after.at, id: { [compare]: after.id } }] }] }
      : where,
    orderBy: [{ [field]: direction }, { id: direction }],
    take: ORDER_RULES.pageSize + 1,
    include,
  });
  const items = rows.slice(0, ORDER_RULES.pageSize);
  return { items, nextCursor: rows.length > ORDER_RULES.pageSize ? encodeCursor(items.at(-1), field) : null };
}

const bloodTestScope = (q) => ({
  type: { in: BLOOD_TEST_TYPES },
  status: { not: "DRAFT" },
  ...(q
    ? {
        OR: [
          guestSearch(q),
          { referenceCode: contains(q) },
          { externalRef: contains(q) },
          { bloodTestDetails: { is: { labKitId: contains(q) } } },
        ],
      }
    : {}),
});

async function bloodTestCounts(scope) {
  const groups = await prisma.order.groupBy({ by: ["status"], where: scope, _count: { _all: true } });
  const byStatus = Object.fromEntries(groups.map((group) => [group.status, group._count._all]));
  const counts = Object.fromEntries(
    Object.entries(BLOOD_TEST_FILTERS).map(([key, statuses]) => [key, statuses.reduce((total, status) => total + (byStatus[status] ?? 0), 0)]),
  );
  return { all: groups.reduce((total, group) => total + group._count._all, 0), ...counts };
}

export async function listBloodTests({ status, q, cursor }) {
  const scope = bloodTestScope(q);
  const where = status === "all" ? scope : { ...scope, status: { in: BLOOD_TEST_FILTERS[status] } };
  const include = { guest: guestSelect, bloodTestDetails: { select: { labKitId: true } } };
  const [result, counts] = await Promise.all([
    page(where, { field: "updatedAt", direction: "desc" }, include, cursor),
    bloodTestCounts(scope),
  ]);
  return { ...result, counts };
}

const bloodTestInclude = {
  guest: guestSelect,
  address: true,
  bloodTestDetails: true,
  provider: { select: { name: true } },
  statusEvents: { orderBy: { occurredAt: "desc" } },
  shipments: { orderBy: { createdAt: "desc" }, take: 1 },
  appointments: { where: { category: "PHLEBOTOMY" }, orderBy: { createdAt: "desc" }, take: 1 },
  reports: { orderBy: { receivedAt: "desc" }, take: 1, select: { id: true, reviewStatus: true, receivedAt: true } },
};

async function findBloodTest(orderId) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, type: { in: BLOOD_TEST_TYPES }, status: { not: "DRAFT" } },
    include: bloodTestInclude,
  });
  if (!order) throw orderNotFound();
  return order;
}

export async function openBloodTest(staff, orderId, context) {
  const order = await findBloodTest(orderId);
  await audit(prisma, staff, "staff.order_viewed", orderId, context, { type: order.type });
  return order;
}

export async function syncBloodTest(staff, orderId, context) {
  const order = await findBloodTest(orderId);
  const lab = await syncBloodTestFromLab(order, { force: true });
  if (!lab.reachable) {
    throw new AppError(502, "LAB_UNAVAILABLE", "We couldn't reach the laboratory just now. Please try again shortly.");
  }
  await audit(prisma, staff, "staff.order_synced", orderId, context, { from: order.status });
  return findBloodTest(orderId);
}

const hasSize = { ringDetails: { is: { size: { not: null } } } };

const RING_FILTER_WHERE = {
  to_dispatch: { status: { in: RING_AWAITING_DISPATCH }, ...hasSize },
  waiting_size: { status: { in: RING_AWAITING_DISPATCH }, NOT: hasSize },
  dispatched: { status: "DISPATCHED" },
  delivered: { status: { in: ["DELIVERED", "CONNECTED"] } },
  issues: { status: { in: ["RETURNED", "REPLACEMENT"] } },
  all: {},
};

const ringScope = (q) => ({
  type: "RING",
  status: { not: "DRAFT" },
  ...(q
    ? { OR: [guestSearch(q), { referenceCode: contains(q) }, { address: { is: { postcode: contains(q) } } }] }
    : {}),
});

async function ringCounts(scope) {
  const entries = await Promise.all(
    Object.entries(RING_FILTER_WHERE).map(async ([key, filter]) => [key, await prisma.order.count({ where: { AND: [scope, filter] } })]),
  );
  return Object.fromEntries(entries);
}

export async function listRings({ status, q, cursor }) {
  const scope = ringScope(q);
  const where = { AND: [scope, RING_FILTER_WHERE[status]] };
  const sort = ["to_dispatch", "waiting_size"].includes(status)
    ? { field: "createdAt", direction: "asc" }
    : { field: "updatedAt", direction: "desc" };
  const include = { guest: guestSelect, ringDetails: true, address: { select: { city: true, postcode: true } } };
  const [result, counts] = await Promise.all([page(where, sort, include, cursor), ringCounts(scope)]);
  return { ...result, counts };
}

const ringInclude = {
  guest: guestSelect,
  address: true,
  ringDetails: true,
  statusEvents: { orderBy: { occurredAt: "desc" }, include: { staffUser: { select: { fullName: true } } } },
  shipments: { orderBy: { createdAt: "desc" }, take: 1 },
};

const findRing = (db, orderId) =>
  db.order.findFirst({ where: { id: orderId, type: "RING", status: { not: "DRAFT" } }, include: ringInclude });

async function requireRing(db, orderId) {
  const order = await findRing(db, orderId);
  if (!order) throw orderNotFound();
  return order;
}

export async function openRing(staff, orderId, context) {
  const order = await requireRing(prisma, orderId);
  await audit(prisma, staff, "staff.order_viewed", orderId, context, { type: "RING" });
  return order;
}

async function changeRing(orderId, change) {
  await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId);
    const order = await requireRing(tx, orderId);
    await change(tx, order);
  });
  return requireRing(prisma, orderId);
}

const staffEvent = (staff, fromStatus, toStatus, note) => ({
  create: { fromStatus, toStatus, source: "STAFF", staffUserId: staff.id, note: note ?? null },
});

export function changeRingStatus(staff, orderId, input, context) {
  const transition = RING_TRANSITIONS[input.status];
  return changeRing(orderId, async (tx, order) => {
    if (!transition.from.includes(order.status)) throw movedOn();
    if (input.status === "dispatched" && !order.ringDetails?.size) {
      throw new AppError(409, "RING_SIZE_REQUIRED", "Set the ring size before dispatching it.");
    }

    const now = new Date();
    if (input.status === "dispatched") {
      await tx.shipment.create({
        data: {
          orderId,
          courier: input.courier,
          trackingNumber: input.trackingNumber ?? null,
          trackingUrl: input.trackingUrl ?? null,
          status: "DISPATCHED",
          dispatchedAt: now,
        },
      });
    }
    if (input.status === "delivered" && order.shipments[0]) {
      await tx.shipment.update({ where: { id: order.shipments[0].id }, data: { status: "DELIVERED", deliveredAt: now } });
    }

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: transition.to,
        ...(input.status === "delivered" ? { completedAt: now } : {}),
        statusEvents: staffEvent(staff, order.status, transition.to, input.note),
      },
    });
    await audit(tx, staff, "staff.ring_status_changed", orderId, context, { from: order.status, to: transition.to });
  });
}

export function setRingSize(staff, orderId, { size }, context) {
  if (!RING_SIZES.includes(size)) {
    throw new AppError(400, "VALIDATION_ERROR", `Choose a size from ${RING_SIZES[0]} to ${RING_SIZES.at(-1)}.`, { field: "size" });
  }
  return changeRing(orderId, async (tx, order) => {
    if (!RING_AWAITING_DISPATCH.includes(order.status)) throw movedOn();
    await tx.ringOrderDetails.update({ where: { orderId }, data: { size } });
    await tx.order.update({
      where: { id: orderId },
      data: { statusEvents: staffEvent(staff, order.status, order.status, `Size set to ${size}`) },
    });
    await audit(tx, staff, "staff.ring_size_set", orderId, context, { from: order.ringDetails?.size ?? null, to: size });
  });
}

export function markSizingKitSent(staff, orderId, context) {
  return changeRing(orderId, async (tx, order) => {
    if (!RING_AWAITING_DISPATCH.includes(order.status) || !order.ringDetails) throw movedOn();
    await tx.ringOrderDetails.update({ where: { orderId }, data: { sizingKitSentAt: new Date() } });
    await tx.order.update({
      where: { id: orderId },
      data: { statusEvents: staffEvent(staff, order.status, order.status, "Sizing kit sent") },
    });
    await audit(tx, staff, "staff.ring_sizing_kit_sent", orderId, context);
  });
}
