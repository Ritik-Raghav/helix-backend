import { getSubscription, toMinor } from "../lib/paypal.js";
import prisma from "../lib/prisma.js";
import { completeCheckout } from "./checkout.service.js";
import { activateMembership } from "./payment.service.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SUBSCRIPTION_STATUS = {
  "BILLING.SUBSCRIPTION.RE-ACTIVATED": "ACTIVE",
  "BILLING.SUBSCRIPTION.SUSPENDED": "PAST_DUE",
  "BILLING.SUBSCRIPTION.PAYMENT.FAILED": "PAST_DUE",
  "BILLING.SUBSCRIPTION.CANCELLED": "CANCELLED",
  "BILLING.SUBSCRIPTION.EXPIRED": "EXPIRED",
};

const SYSTEM = { ipAddress: null, userAgent: "paypal-webhook" };
const MATCH_WINDOW_MS = 15 * 60 * 1000;

const record = (db, event, entityId, metadata) =>
  db.auditEvent.create({
    data: { actorType: "SYSTEM", action: `paypal.${event.event_type.toLowerCase()}`, entityType: "Payment", entityId, metadata: { eventId: event.id, ...metadata } },
  });

async function finishCheckout(guestId) {
  const guest = await prisma.guest.findUnique({ where: { id: guestId } });
  if (!guest || guest.onboardingStep === "COMPLETE") return;
  try {
    await completeCheckout(guest, SYSTEM);
  } catch (error) {
    console.error(`PayPal webhook: checkout for guest ${guestId} not completed:`, error.code ?? error.message);
  }
}

async function captureCompleted(event) {
  const capture = event.resource;
  const orderId = capture.supplementary_data?.related_ids?.order_id;
  const payment = await prisma.payment.findFirst({
    where: { OR: [{ paypalCaptureId: capture.id }, ...(orderId ? [{ paypalOrderId: orderId }] : [])] },
  });
  if (!payment || payment.status === "SUCCEEDED" || payment.status === "REFUNDED") return;
  await prisma.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: "SUCCEEDED", paypalCaptureId: capture.id, paidAt: new Date(), failureReason: null } });
    if (payment.subscriptionId) {
      await tx.subscription.update({ where: { id: payment.subscriptionId }, data: { status: "ACTIVE", currentPeriodStart: new Date() } });
    }
    await record(tx, event, payment.id, { captureId: capture.id });
  });
  await finishCheckout(payment.guestId);
}

async function captureFailed(event) {
  const capture = event.resource;
  const payment = await prisma.payment.findFirst({ where: { paypalCaptureId: capture.id } });
  if (!payment || payment.status === "SUCCEEDED") return;
  await prisma.$transaction([
    prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: event.event_type } }),
    record(prisma, event, payment.id, { captureId: capture.id }),
  ]);
}

async function captureRefunded(event) {
  const refund = event.resource;
  const captureHref = refund.links?.find((link) => link.rel === "up")?.href ?? "";
  const captureId = captureHref.split("/").pop() || refund.id;
  const payment = await prisma.payment.findFirst({ where: { paypalCaptureId: captureId } });
  if (!payment || payment.status === "REFUNDED") return;
  await prisma.$transaction([
    prisma.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } }),
    record(prisma, event, payment.id, { captureId, refundId: refund.id, amount: refund.amount }),
  ]);
}

async function subscriptionChanged(event, status) {
  const remote = event.resource;
  const subscription = await prisma.subscription.findUnique({ where: { paypalSubscriptionId: remote.id } });
  if (!subscription) return;
  const nextBilling = remote.billing_info?.next_billing_time;
  await prisma.$transaction([
    prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status,
        ...(nextBilling ? { currentPeriodEnd: new Date(nextBilling) } : {}),
        ...(status === "CANCELLED" ? { cancelledAt: new Date() } : {}),
      },
    }),
    record(prisma, event, subscription.id, { paypalSubscriptionId: remote.id, status }),
  ]);
}

async function membershipPaid(event) {
  const sale = event.resource;
  const paypalSubscriptionId = sale.billing_agreement_id;
  if (!paypalSubscriptionId || (await prisma.payment.findUnique({ where: { paypalCaptureId: sale.id } }))) return;
  const subscription = await prisma.subscription.findUnique({ where: { paypalSubscriptionId } });
  if (!subscription) return;

  const amountMinor = toMinor(sale.amount?.total);
  const paidAt = new Date(sale.create_time ?? Date.now());
  const unmatched = await prisma.payment.findFirst({
    where: {
      subscriptionId: subscription.id,
      paypalCaptureId: null,
      OR: [{ status: "PROCESSING" }, { status: "SUCCEEDED", paidAt: { gte: new Date(paidAt.getTime() - MATCH_WINDOW_MS), lte: new Date(paidAt.getTime() + MATCH_WINDOW_MS) } }],
    },
    orderBy: { createdAt: "asc" },
  });
  const remote = await getSubscription(paypalSubscriptionId).catch(() => null);
  const nextBilling = remote?.billing_info?.next_billing_time;

  await prisma.$transaction(async (tx) => {
    const payment = unmatched
      ? await tx.payment.update({ where: { id: unmatched.id }, data: { status: "SUCCEEDED", paypalCaptureId: sale.id, paidAt } })
      : await tx.payment.create({
          data: {
            guestId: subscription.guestId,
            purpose: "MEMBERSHIP",
            provider: "PAYPAL",
            subscriptionId: subscription.id,
            amountMinor,
            currency: sale.amount?.currency ?? "GBP",
            status: "SUCCEEDED",
            paypalCaptureId: sale.id,
            paidAt,
          },
        });
    await tx.subscription.update({
      where: { id: subscription.id },
      data: { status: "ACTIVE", ...(nextBilling ? { currentPeriodEnd: new Date(nextBilling) } : {}) },
    });
    await record(tx, event, payment.id, { saleId: sale.id, paypalSubscriptionId });
  });
}

async function subscriptionActivated(event) {
  const remote = event.resource;
  const local =
    (await prisma.subscription.findUnique({ where: { paypalSubscriptionId: remote.id } })) ??
    (UUID.test(remote.custom_id ?? "")
      ? await prisma.subscription.findFirst({ where: { id: remote.custom_id, status: "PENDING_PAYMENT" } })
      : null);
  if (!local) return;
  if (local.status === "PENDING_PAYMENT") {
    const full = await getSubscription(remote.id).catch(() => remote);
    if (await activateMembership(local, full, { type: "SYSTEM", userAgent: SYSTEM.userAgent })) {
      await finishCheckout(local.guestId);
      return;
    }
  }
  await subscriptionChanged(event, "ACTIVE");
}

export async function receivePayPalEvent(event) {
  const type = event.event_type;
  if (type === "PAYMENT.CAPTURE.COMPLETED") return captureCompleted(event);
  if (type === "PAYMENT.CAPTURE.DENIED" || type === "PAYMENT.CAPTURE.DECLINED") return captureFailed(event);
  if (type === "PAYMENT.CAPTURE.REFUNDED") return captureRefunded(event);
  if (type === "PAYMENT.SALE.COMPLETED") return membershipPaid(event);
  if (type === "BILLING.SUBSCRIPTION.ACTIVATED") return subscriptionActivated(event);
  if (SUBSCRIPTION_STATUS[type]) return subscriptionChanged(event, SUBSCRIPTION_STATUS[type]);
  return undefined;
}
