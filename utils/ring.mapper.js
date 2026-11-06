import { toAddress } from "./address.mapper.js";

export function toRingOrder(order) {
  if (!order) return null;
  return {
    reference: order.referenceCode,
    status: order.status.toLowerCase(),
    size: order.ringDetails?.size ?? null,
    sizingKit: order.ringDetails?.sizingKitRequested ?? false,
    address: toAddress(order.address),
    savedAt: order.updatedAt.toISOString(),
  };
}
