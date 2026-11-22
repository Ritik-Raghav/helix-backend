import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { paypalEnabled } from "../lib/paypal.js";
import prisma from "../lib/prisma.js";

const PRODUCT_FOR_ROUTE = { VOYAGE: "VOYAGE_PACKAGE", NON_VOYAGE: "MEMBERSHIP_MONTHLY" };

export async function productForGuest(guest, db = prisma) {
  const code = PRODUCT_FOR_ROUTE[guest.route];
  if (!code) throw new AppError(409, "ONBOARDING_INCOMPLETE", "Please choose your route first.");
  const product = await db.billingProduct.findUnique({ where: { code } });
  if (!product?.active) {
    throw new AppError(503, "PAYMENT_UNAVAILABLE", "Online payment isn't available just now. Please contact the Concierge Desk.");
  }
  return product;
}

export async function findPaidSubscription(guest, db = prisma) {
  const product = await productForGuest(guest, db);
  return db.subscription.findFirst({
    where: { guestId: guest.id, productId: product.id, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
  });
}

async function paymentStatus(guestId, productId) {
  const subscription = await prisma.subscription.findFirst({
    where: { guestId, productId, status: { in: ["ACTIVE", "PENDING_PAYMENT"] } },
    orderBy: { createdAt: "desc" },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (subscription?.status === "ACTIVE") return "paid";
  return subscription?.payments[0]?.status === "PROCESSING" ? "processing" : "unpaid";
}

export async function paymentSummary(guest) {
  if (!paypalEnabled() || !guest.route) return null;
  const product = await productForGuest(guest);
  return {
    provider: "paypal",
    environment: env.PAYPAL_ENV,
    kind: product.interval === "ONE_OFF" ? "package" : "membership",
    product,
    status: await paymentStatus(guest.id, product.id),
  };
}
