import { SUPPORTED_COUNTRIES } from "../config/supportedCountries.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { RING_SIZES } from "./ringOrder.service.js";

export const RING_CHANGEABLE_STATUSES = ["ORDERED", "PROCESSING"];

const include = {
  provider: { select: { name: true } },
  address: true,
  ringDetails: true,
  shipments: { orderBy: { createdAt: "desc" }, take: 1 },
  statusEvents: { orderBy: { occurredAt: "asc" } },
};

const notFound = () => new AppError(404, "NOT_FOUND", "We couldn't find that ring order.");
const tooLate = () =>
  new AppError(
    409,
    "RING_ALREADY_DISPATCHED",
    "Your ring has already been dispatched, so this can't be changed here. The Concierge Desk can help.",
  );

export async function getRingTracking(guest, orderId) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, guestId: guest.id, type: "RING", status: { not: "DRAFT" } },
    include,
  });
  if (!order) throw notFound();
  return order;
}

async function changeRingOrder(guest, orderId, note, action, context, apply) {
  const current = await getRingTracking(guest, orderId);
  if (!RING_CHANGEABLE_STATUSES.includes(current.status)) throw tooLate();

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: current.id, status: { in: RING_CHANGEABLE_STATUSES } },
      data: { updatedAt: new Date() },
    });
    if (count !== 1) throw tooLate();
    await apply(tx, current);
    await tx.orderStatusEvent.create({
      data: { orderId: current.id, fromStatus: current.status, toStatus: current.status, source: "GUEST", note },
    });
    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action,
        entityType: "Order",
        entityId: current.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      },
    });
  });
  return getRingTracking(guest, orderId);
}

export function changeRingSize(guest, orderId, { size }, context) {
  if (!RING_SIZES.includes(size)) {
    throw new AppError(422, "INVALID_RING_SIZE", "Please choose one of the listed sizes.", { field: "size" });
  }
  return changeRingOrder(guest, orderId, `Size changed to ${size} by the guest`, "ring_order.size_changed", context, (tx, order) =>
    tx.ringOrderDetails.update({ where: { orderId: order.id }, data: { size } }),
  );
}

export function changeRingAddress(guest, orderId, { address }, context) {
  if (!SUPPORTED_COUNTRIES.has(address.countryCode)) {
    throw new AppError(422, "DELIVERY_REGION_UNSUPPORTED", "We can't deliver the ring to that country yet.", {
      field: "address.countryCode",
    });
  }
  return changeRingOrder(
    guest,
    orderId,
    "Delivery address changed by the guest",
    "ring_order.address_changed",
    context,
    async (tx, order) => {
      const data = { ...address, type: "DELIVERY" };
      if (order.addressId) {
        await tx.address.update({ where: { id: order.addressId }, data });
      } else {
        const created = await tx.address.create({ data: { ...data, guestId: guest.id } });
        await tx.order.update({ where: { id: order.id }, data: { addressId: created.id } });
      }
    },
  );
}
