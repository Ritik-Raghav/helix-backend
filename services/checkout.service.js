import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { createOrder } from "../lib/hurdle.js";
import { paypalEnabled } from "../lib/paypal.js";
import prisma from "../lib/prisma.js";
import { findBloodTestOrder } from "./bloodTest.service.js";
import { progressAfterCompleting } from "./onboarding.service.js";
import { findPaidSubscription } from "./billing.service.js";
import { findRingOrder } from "./ringOrder.service.js";

export async function getCheckout(guestId, db = prisma) {
  const [bloodTest, ring] = await Promise.all([findBloodTestOrder(guestId, db), findRingOrder(guestId, db)]);
  return { bloodTest, ring };
}

function splitName(fullName) {
  const [firstName, ...rest] = fullName.trim().split(/\s+/);
  return { firstName, lastName: rest.join(" ") || firstName };
}

function toHurdleOrder(guest, order) {
  const { address } = order;
  return {
    productCode: order.bloodTestDetails?.productCode ?? env.HURDLE_BLOOD_TEST_PRODUCT_CODE,
    quantity: 1,
    delivery: {
      ...splitName(guest.fullName),
      email: guest.email,
      mobileNumber: guest.phoneE164.replace(/^\+/, ""),
      address: {
        addressLine1: address.line1,
        ...(address.line2 && { addressLine2: address.line2 }),
        city: address.city,
        ...(address.region && address.countryCode !== "US" && { county: address.region }),
        postcode: address.postcode,
        countryCode: address.countryCode,
      },
    },
  };
}

const markOrdered = (orderedAt, note) => ({
  status: "ORDERED",
  orderedAt,
  statusEvents: { create: { fromStatus: "DRAFT", toStatus: "ORDERED", source: "SYSTEM", note } },
});

const STEPS_BEFORE_CHECKOUT = ["ROUTE", "CONSENT", "ASSESSMENT"];

export async function assertCheckoutReady(guest) {
  if (!STEPS_BEFORE_CHECKOUT.every((step) => guest.onboardingCompleted.includes(step))) {
    throw new AppError(
      409,
      "ONBOARDING_INCOMPLETE",
      "Please choose your route, confirm your consent and submit your health assessment first.",
    );
  }

  const { bloodTest, ring } = await getCheckout(guest.id);

  const missing = [!bloodTest && "blood test", !ring && "ring"].filter(Boolean);
  if (missing.length) {
    throw new AppError(409, "DIAGNOSTICS_INCOMPLETE", `Please complete your ${missing.join(" and ")} details first.`);
  }
  return { bloodTest, ring };
}

export async function completeCheckout(guest, { ipAddress, userAgent }) {
  const { bloodTest, ring } = await assertCheckoutReady(guest);

  const paid = paypalEnabled() ? await findPaidSubscription(guest) : null;
  if (paypalEnabled() && !paid) {
    throw new AppError(402, "PAYMENT_REQUIRED", "Please complete your payment to place your orders.");
  }

  const labOrder = bloodTest.status === "DRAFT" ? await createOrder(toHurdleOrder(guest, bloodTest), bloodTest.id) : null;
  const orderedAt = new Date();

  return prisma.$transaction(async (tx) => {
    if (labOrder) {
      await tx.order.update({
        where: { id: bloodTest.id },
        data: { externalRef: labOrder.orderNumber, ...markOrdered(orderedAt, `Hurdle order ${labOrder.orderNumber}`) },
      });
    }
    if (ring.status === "DRAFT") {
      await tx.order.update({ where: { id: ring.id }, data: markOrdered(orderedAt, "Awaiting dispatch by HELIXA") });
    }

    const afterDiagnostics = { ...guest, ...progressAfterCompleting(guest, "DIAGNOSTICS") };
    const updatedGuest = await tx.guest.update({
      where: { id: guest.id },
      data: progressAfterCompleting(afterDiagnostics, "PAYMENT"),
    });

    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "checkout.completed",
        entityType: "Guest",
        entityId: guest.id,
        ipAddress,
        userAgent,
        metadata: {
          payment: paid ? { provider: "PAYPAL", subscriptionId: paid.id } : "skipped",
          bloodTestOrderId: bloodTest.id,
          labOrderNumber: labOrder?.orderNumber ?? bloodTest.externalRef,
          labOrderStatus: labOrder?.status ?? null,
          ringOrderId: ring.id,
        },
      },
    });

    return { guest: updatedGuest, ...(await getCheckout(guest.id, tx)) };
  });
}
