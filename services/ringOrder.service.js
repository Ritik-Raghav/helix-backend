import { SUPPORTED_COUNTRIES } from "../config/supportedCountries.js";
import { AppError } from "../lib/errors.js";
import { uniqueOrderReference } from "../lib/orderReference.js";
import prisma from "../lib/prisma.js";
import { findBloodTestOrder } from "./bloodTest.service.js";

export const RING_SIZES = [6, 7, 8, 9, 10, 11, 12, 13];
const RING_TITLE = "HELIXA Monitoring Ring";
const RING_VENDOR = "MOYOUNG";

const orderInclude = { address: true, ringDetails: true };

export function findRingOrder(guestId, db = prisma) {
  return db.order.findFirst({
    where: { guestId, type: "RING", cancelledAt: null },
    orderBy: { createdAt: "desc" },
    include: orderInclude,
  });
}

export async function getRingSetup(guest) {
  const [order, bloodTest] = await Promise.all([findRingOrder(guest.id), findBloodTestOrder(guest.id)]);
  return { order, suggestedAddress: order ? null : (bloodTest?.address ?? null) };
}

export async function saveRingOrder(guest, { size, sizingKit, address }, { ipAddress, userAgent }) {
  if (!SUPPORTED_COUNTRIES.has(address.countryCode)) {
    throw new AppError(422, "DELIVERY_REGION_UNSUPPORTED", "We can't deliver the ring to that country yet.", {
      field: "address.countryCode",
    });
  }

  const details = { size: sizingKit ? null : size, sizingKitRequested: sizingKit, vendor: RING_VENDOR };
  const deliveryAddress = { ...address, type: "DELIVERY" };

  return prisma.$transaction(async (tx) => {
    const existing = await findRingOrder(guest.id, tx);

    if (existing && existing.status !== "DRAFT") {
      throw new AppError(
        409,
        "RING_ALREADY_ORDERED",
        "Your ring is already being prepared. Please contact the Concierge Desk to change your order.",
      );
    }

    let order;
    if (existing) {
      const addressId = existing.addressId
        ? (await tx.address.update({ where: { id: existing.addressId }, data: deliveryAddress })).id
        : (await tx.address.create({ data: { ...deliveryAddress, guestId: guest.id } })).id;

      order = await tx.order.update({
        where: { id: existing.id },
        data: { addressId, ringDetails: { update: details } },
        include: orderInclude,
      });
    } else {
      const { id: addressId } = await tx.address.create({ data: { ...deliveryAddress, guestId: guest.id } });
      const provider = await tx.provider.findFirst({
        where: { integrationKey: "helix-back-office", active: true },
        select: { id: true },
      });

      order = await tx.order.create({
        data: {
          guestId: guest.id,
          type: "RING",
          status: "DRAFT",
          providerId: provider?.id ?? null,
          addressId,
          referenceCode: await uniqueOrderReference(tx, "RG"),
          title: RING_TITLE,
          included: true,
          ringDetails: { create: details },
          statusEvents: { create: { toStatus: "DRAFT", source: "GUEST" } },
        },
        include: orderInclude,
      });
    }

    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: existing ? "ring.order_updated" : "ring.order_created",
        entityType: "Order",
        entityId: order.id,
        ipAddress,
        userAgent,
        metadata: { size: details.size, sizingKitRequested: sizingKit },
      },
    });

    return order;
  });
}
