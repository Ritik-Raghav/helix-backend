import { randomUUID } from "node:crypto";
import { BILLING_RULES, PAYMENT_FILTERS, SUBSCRIPTION_FILTERS } from "../config/billing.js";
import { AppError } from "../lib/errors.js";
import { cancelSubscription, getSubscription, PayPalError, refundCapture, refundSale, toMinor } from "../lib/paypal.js";
import prisma from "../lib/prisma.js";
import { completeCheckout } from "./checkout.service.js";
import { activateMembership } from "./payment.service.js";

const PURPOSE_FOR_KIND = { package: "PACKAGE", membership: "MEMBERSHIP" };
const PRODUCT_KIND = { package: "VOYAGE_PACKAGE", membership: "MEMBERSHIP" };
const REMOTE_STATUS = {
  ACTIVE: "ACTIVE",
  APPROVED: "ACTIVE",
  SUSPENDED: "PAST_DUE",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
  APPROVAL_PENDING: "PENDING_PAYMENT",
};

const guestSelect = { select: { id: true, fullName: true, email: true, route: true } };

const paymentNotFound = () => new AppError(404, "NOT_FOUND", "This payment could not be found.");
const subscriptionNotFound = () => new AppError(404, "NOT_FOUND", "This subscription could not be found.");

const audit = (db, staff, action, entityType, entityId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "STAFF",
      actorId: staff.id,
      action,
      entityType,
      entityId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

const startOfMonth = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
};

const guestSearch = (q) => ({
  OR: [{ fullName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }],
});

export async function billingOverview() {
  const since = startOfMonth();
  const [product, collected, refunded, memberships, packages, pastDue, failed] = await Promise.all([
    prisma.billingProduct.findFirst({ where: { active: true }, select: { currency: true } }),
    prisma.payment.aggregate({ where: { status: "SUCCEEDED", paidAt: { gte: since } }, _sum: { amountMinor: true }, _count: true }),
    prisma.payment.aggregate({ where: { status: "REFUNDED", updatedAt: { gte: since } }, _sum: { amountMinor: true } }),
    prisma.subscription.findMany({
      where: { status: "ACTIVE", product: { kind: "MEMBERSHIP" } },
      select: { product: { select: { priceMinor: true } } },
    }),
    prisma.subscription.count({ where: { status: "ACTIVE", product: { kind: "VOYAGE_PACKAGE" } } }),
    prisma.subscription.count({ where: { status: "PAST_DUE" } }),
    prisma.payment.count({ where: { status: "FAILED", updatedAt: { gte: new Date(Date.now() - 30 * 864e5) } } }),
  ]);
  return {
    currency: product?.currency ?? "GBP",
    collectedThisMonthMinor: collected._sum.amountMinor ?? 0,
    paymentsThisMonth: collected._count,
    refundedThisMonthMinor: refunded._sum.amountMinor ?? 0,
    activeMemberships: memberships.length,
    monthlyRecurringMinor: memberships.reduce((total, row) => total + row.product.priceMinor, 0),
    packagesPaid: packages,
    needsAttention: pastDue + failed,
  };
}

function paymentScope({ kind, q }) {
  return {
    ...(kind === "all" ? {} : { purpose: PURPOSE_FOR_KIND[kind] }),
    ...(q
      ? { OR: [{ guest: guestSearch(q) }, { paypalOrderId: q.toUpperCase() }, { paypalCaptureId: q.toUpperCase() }] }
      : {}),
  };
}

async function countBy(model, scope, filters, statusField = "status") {
  const groups = await prisma[model].groupBy({ by: [statusField], where: scope, _count: { _all: true } });
  const byStatus = Object.fromEntries(groups.map((group) => [group[statusField], group._count._all]));
  const counts = Object.fromEntries(
    Object.entries(filters).map(([key, statuses]) => [key, statuses.reduce((total, status) => total + (byStatus[status] ?? 0), 0)]),
  );
  return { ...counts, all: groups.reduce((total, group) => total + group._count._all, 0) };
}

async function page(model, where, include, cursor) {
  const rows = await prisma[model].findMany({
    where: { ...where, ...(cursor ? { id: { lt: cursor } } : {}) },
    orderBy: { id: "desc" },
    take: BILLING_RULES.pageSize + 1,
    include,
  });
  const items = rows.slice(0, BILLING_RULES.pageSize);
  return { items, nextCursor: rows.length > BILLING_RULES.pageSize ? items.at(-1).id : null };
}

export async function listPayments({ status, kind, q, cursor }) {
  const scope = paymentScope({ kind, q });
  const where = { ...scope, ...(status === "all" ? {} : { status: { in: PAYMENT_FILTERS[status] } }) };
  const include = { guest: guestSelect, subscription: { include: { product: true } } };
  const [result, counts] = await Promise.all([page("payment", where, include, cursor), countBy("payment", scope, PAYMENT_FILTERS)]);
  return { ...result, counts };
}

function subscriptionScope({ kind, q }) {
  return {
    ...(kind === "all" ? {} : { product: { kind: PRODUCT_KIND[kind] } }),
    ...(q ? { OR: [{ guest: guestSearch(q) }, { paypalSubscriptionId: q.toUpperCase() }] } : {}),
  };
}

export async function listSubscriptions({ status, kind, q, cursor }) {
  const scope = subscriptionScope({ kind, q });
  const where = { ...scope, ...(status === "all" ? {} : { status: { in: SUBSCRIPTION_FILTERS[status] } }) };
  const include = {
    guest: guestSelect,
    product: true,
    payments: { orderBy: { createdAt: "desc" }, take: 1 },
    _count: { select: { payments: { where: { status: "SUCCEEDED" } } } },
  };
  const [result, counts] = await Promise.all([
    page("subscription", where, include, cursor),
    countBy("subscription", scope, SUBSCRIPTION_FILTERS),
  ]);
  return { ...result, counts };
}

async function historyFor(entityIds) {
  const events = await prisma.auditEvent.findMany({
    where: { entityId: { in: entityIds }, action: { notIn: ["staff.payment_viewed", "staff.subscription_viewed"] } },
    orderBy: { occurredAt: "desc" },
    take: 50,
  });
  const staffIds = [...new Set(events.filter((event) => event.actorType === "STAFF").map((event) => event.actorId))];
  const staff = staffIds.length
    ? await prisma.staffUser.findMany({ where: { id: { in: staffIds } }, select: { id: true, fullName: true } })
    : [];
  const names = Object.fromEntries(staff.map((person) => [person.id, person.fullName]));
  return events.map((event) => ({ ...event, staffName: event.actorType === "STAFF" ? (names[event.actorId] ?? "Staff") : null }));
}

async function loadPayment(paymentId) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { guest: guestSelect, subscription: { include: { product: true } } },
  });
  if (!payment) throw paymentNotFound();
  return { ...payment, history: await historyFor([payment.id]) };
}

export async function openPayment(staff, paymentId, context) {
  const payment = await loadPayment(paymentId);
  await audit(prisma, staff, "staff.payment_viewed", "Payment", payment.id, context);
  return payment;
}

async function loadSubscription(subscriptionId) {
  const subscription = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    include: { guest: guestSelect, product: true, payments: { orderBy: { createdAt: "desc" } } },
  });
  if (!subscription) throw subscriptionNotFound();
  const history = await historyFor([subscription.id, ...subscription.payments.map((payment) => payment.id)]);
  return { ...subscription, history };
}

export async function openSubscription(staff, subscriptionId, context) {
  const subscription = await loadSubscription(subscriptionId);
  await audit(prisma, staff, "staff.subscription_viewed", "Subscription", subscription.id, context);
  return subscription;
}

function paypalFailure(error, fallback) {
  if (error instanceof PayPalError) {
    const detail = error.body?.details?.[0]?.description ?? error.body?.message;
    return new AppError(422, "PAYPAL_REFUSED", detail ? `PayPal: ${detail}` : fallback);
  }
  return error;
}

export async function refundPayment(staff, paymentId, { reason }, context) {
  const payment = await loadPayment(paymentId);
  if (payment.status !== "SUCCEEDED" || payment.provider !== "PAYPAL") {
    throw new AppError(409, "NOT_REFUNDABLE", "Only a completed PayPal payment can be refunded.");
  }
  if (!payment.paypalCaptureId) {
    throw new AppError(
      409,
      "NOT_REFUNDABLE",
      "PayPal hasn't sent this payment's transaction id yet. Refund it from the PayPal dashboard, or sync the subscription and try again.",
    );
  }

  let refund;
  try {
    const requestId = `refund-${payment.id}-${randomUUID()}`;
    refund =
      payment.purpose === "MEMBERSHIP"
        ? await refundSale(payment.paypalCaptureId, { requestId })
        : await refundCapture(payment.paypalCaptureId, { note: reason, requestId });
  } catch (error) {
    throw paypalFailure(error, "PayPal couldn't refund this payment.");
  }

  await prisma.$transaction([
    prisma.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } }),
    audit(prisma, staff, "payment.refunded", "Payment", payment.id, context, {
      reason,
      refundId: refund?.id ?? null,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
    }),
  ]);
  return loadPayment(payment.id);
}

export async function cancelMembership(staff, subscriptionId, { reason }, context) {
  const subscription = await loadSubscription(subscriptionId);
  if (subscription.product.kind !== "MEMBERSHIP" || !subscription.paypalSubscriptionId) {
    throw new AppError(409, "NOT_CANCELLABLE", "Only a PayPal membership can be cancelled here.");
  }
  if (!["ACTIVE", "PAST_DUE", "PENDING_PAYMENT"].includes(subscription.status)) {
    throw new AppError(409, "NOT_CANCELLABLE", "This membership has already ended.");
  }

  try {
    await cancelSubscription(subscription.paypalSubscriptionId, reason);
  } catch (error) {
    const remote = await getSubscription(subscription.paypalSubscriptionId).catch(() => null);
    if (!["CANCELLED", "EXPIRED"].includes(remote?.status)) throw paypalFailure(error, "PayPal couldn't cancel this membership.");
  }

  await prisma.$transaction([
    prisma.subscription.update({ where: { id: subscription.id }, data: { status: "CANCELLED", cancelledAt: new Date() } }),
    audit(prisma, staff, "subscription.cancelled", "Subscription", subscription.id, context, {
      reason,
      paypalSubscriptionId: subscription.paypalSubscriptionId,
    }),
  ]);
  return loadSubscription(subscription.id);
}

export async function syncSubscription(staff, subscriptionId, context) {
  const subscription = await loadSubscription(subscriptionId);
  if (!subscription.paypalSubscriptionId) {
    throw new AppError(409, "NOT_SYNCABLE", "Only a PayPal membership can be synced with PayPal.");
  }

  let remote;
  try {
    remote = await getSubscription(subscription.paypalSubscriptionId);
  } catch (error) {
    throw paypalFailure(error, "PayPal couldn't find this subscription.");
  }

  const status = REMOTE_STATUS[remote.status] ?? subscription.status;
  if (subscription.status === "PENDING_PAYMENT" && status === "ACTIVE") {
    await activateMembership(subscription, remote, { type: "STAFF", id: staff.id, ...context });
    const guest = await prisma.guest.findUnique({ where: { id: subscription.guestId } });
    if (guest && guest.onboardingStep !== "COMPLETE") {
      await completeCheckout(guest, context).catch((error) => {
        console.error(`Sync: checkout for guest ${guest.id} not completed:`, error.code ?? error.message);
      });
    }
  }

  const lastPayment = remote.billing_info?.last_payment;
  const processing = subscription.payments.find((payment) => payment.status === "PROCESSING");
  const nextBilling = remote.billing_info?.next_billing_time;
  await prisma.$transaction([
    prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status,
        ...(nextBilling ? { currentPeriodEnd: new Date(nextBilling) } : {}),
        ...(status === "CANCELLED" && !subscription.cancelledAt ? { cancelledAt: new Date() } : {}),
      },
    }),
    ...(processing && lastPayment
      ? [
          prisma.payment.update({
            where: { id: processing.id },
            data: {
              status: "SUCCEEDED",
              paidAt: new Date(lastPayment.time),
              amountMinor: toMinor(lastPayment.amount.value),
              currency: lastPayment.amount.currency_code,
            },
          }),
        ]
      : []),
    audit(prisma, staff, "subscription.synced", "Subscription", subscription.id, context, {
      remoteStatus: remote.status,
      settledPayment: Boolean(processing && lastPayment),
    }),
  ]);
  return loadSubscription(subscription.id);
}
