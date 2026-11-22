import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import {
  captureOrder,
  createCatalogProduct,
  createMonthlyPlan,
  createOrder,
  approvalLink,
  createSubscription,
  getOrder,
  getSubscription,
  paypalEnabled,
  PayPalError,
  toMinor,
} from "../lib/paypal.js";
import prisma from "../lib/prisma.js";
import { findPaidSubscription, productForGuest } from "./billing.service.js";
import { assertCheckoutReady, completeCheckout } from "./checkout.service.js";

const LIVE_SUBSCRIPTION_STATES = new Set(["ACTIVE", "APPROVED"]);

/** The app pays on PayPal's own page in the phone's browser, which then lands on the website's "return to the app" page. */
const returnToFor = (client) =>
  client === "app"
    ? {
        approved: `${env.FRONTEND_ORIGIN}/payment-return?result=approved`,
        cancelled: `${env.FRONTEND_ORIGIN}/payment-return?result=cancelled`,
      }
    : undefined;

const audit = (db, guest, action, entityId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "GUEST",
      actorId: guest.id,
      action,
      entityType: "Payment",
      entityId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

async function prepare(guest, interval) {
  if (!paypalEnabled()) throw new AppError(409, "PAYMENT_NOT_REQUIRED", "Online payment isn't switched on.");
  await assertCheckoutReady(guest);
  const product = await productForGuest(guest);
  if ((interval === "ONE_OFF") !== (product.interval === "ONE_OFF")) {
    throw new AppError(409, "WRONG_PAYMENT_KIND", "This payment doesn't match your route. Please reload the page.");
  }
  if (await findPaidSubscription(guest)) {
    throw new AppError(409, "ALREADY_PAID", "Your payment is already confirmed.");
  }
  const pending =
    (await prisma.subscription.findFirst({
      where: { guestId: guest.id, productId: product.id, status: "PENDING_PAYMENT" },
      orderBy: { createdAt: "desc" },
    })) ??
    (await prisma.subscription.create({ data: { guestId: guest.id, productId: product.id, provider: "PAYPAL" } }));
  return { product, pending };
}

export async function startPackagePayment(guest, { client = "web" } = {}) {
  const { product, pending } = await prepare(guest, "ONE_OFF");
  const existing = await prisma.payment.findFirst({
    where: { subscriptionId: pending.id, status: { in: ["PENDING", "FAILED"] } },
    orderBy: { createdAt: "desc" },
  });
  const payment =
    existing ??
    (await prisma.payment.create({
      data: {
        guestId: guest.id,
        purpose: "PACKAGE",
        provider: "PAYPAL",
        amountMinor: product.priceMinor,
        currency: product.currency,
        subscriptionId: pending.id,
      },
    }));

  const order = await createOrder({
    referenceId: payment.id,
    description: product.name,
    amountMinor: product.priceMinor,
    currency: product.currency,
    requestId: `order-${payment.id}-${randomUUID()}`,
    returnTo: returnToFor(client),
  });
  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      paypalOrderId: order.id,
      status: "PENDING",
      failureReason: null,
      amountMinor: product.priceMinor,
      currency: product.currency,
    },
  });
  return { orderId: order.id, approveUrl: approvalLink(order) };
}

const ORDER_STATE = { APPROVED: "approved", COMPLETED: "completed", VOIDED: "failed" };

export async function packagePaymentStatus(guest, orderId) {
  const payment = await prisma.payment.findFirst({ where: { paypalOrderId: orderId, guestId: guest.id } });
  if (!payment) throw new AppError(404, "PAYMENT_NOT_FOUND", "We couldn't find that payment.");
  if (payment.status === "SUCCEEDED") return { status: "completed" };
  try {
    const order = await getOrder(orderId);
    return { status: ORDER_STATE[order.status] ?? "pending" };
  } catch (error) {
    if (error instanceof PayPalError) return { status: "failed" };
    throw error;
  }
}

const DECLINED = new Set(["INSTRUMENT_DECLINED", "PAYER_ACTION_REQUIRED", "PAYER_CANNOT_PAY", "TRANSACTION_REFUSED"]);

async function captureOrRead(orderId) {
  try {
    return await captureOrder(orderId, `capture-${orderId}`);
  } catch (error) {
    if (!(error instanceof PayPalError)) throw error;
    if (error.issue === "ORDER_ALREADY_CAPTURED") return getOrder(orderId);
    if (DECLINED.has(error.issue)) {
      throw new AppError(402, "PAYMENT_DECLINED", "PayPal couldn't take that payment. Please choose another way to pay.");
    }
    if (error.issue === "ORDER_NOT_APPROVED") {
      throw new AppError(409, "PAYMENT_NOT_APPROVED", "The payment wasn't approved in PayPal. Please try again.");
    }
    throw new AppError(422, "PAYMENT_FAILED", "PayPal couldn't complete the payment. Please try again.");
  }
}

export async function capturePackagePayment(guest, orderId, context) {
  const payment = await prisma.payment.findFirst({ where: { paypalOrderId: orderId, guestId: guest.id } });
  if (!payment) throw new AppError(404, "PAYMENT_NOT_FOUND", "We couldn't find that payment. Please try again.");

  if (payment.status !== "SUCCEEDED") {
    const order = await captureOrRead(orderId);
    const unit = order.purchase_units?.[0];
    const capture = unit?.payments?.captures?.[0];
    const amountMatches =
      capture &&
      unit.custom_id === payment.id &&
      capture.amount?.currency_code === payment.currency &&
      toMinor(capture.amount?.value) === payment.amountMinor;

    if (!amountMatches) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: "Capture did not match the order" } });
      throw new AppError(422, "PAYMENT_FAILED", "PayPal couldn't complete the payment. Please try again.");
    }
    if (capture.status === "DECLINED" || capture.status === "FAILED") {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: capture.status } });
      throw new AppError(402, "PAYMENT_DECLINED", "PayPal couldn't take that payment. Please choose another way to pay.");
    }

    const settled = capture.status === "COMPLETED";
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: settled ? "SUCCEEDED" : "PROCESSING", paypalCaptureId: capture.id, paidAt: settled ? new Date() : null },
      });
      if (settled) {
        await tx.subscription.update({
          where: { id: payment.subscriptionId },
          data: { status: "ACTIVE", currentPeriodStart: new Date() },
        });
      }
      await audit(tx, guest, settled ? "payment.succeeded" : "payment.processing", payment.id, context, {
        provider: "PAYPAL",
        orderId,
        captureId: capture.id,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
      });
    });

    if (!settled) {
      throw new AppError(
        409,
        "PAYMENT_PROCESSING",
        "PayPal is still processing your payment. We'll place your orders as soon as it's confirmed.",
      );
    }
  }

  return completeCheckout(guest, context);
}

async function ensurePlan(product) {
  if (product.paypalPlanId) return product.paypalPlanId;
  const catalogId =
    product.paypalProductId ??
    (await createCatalogProduct({ name: product.name, description: product.description, requestId: `product-${product.id}` })).id;
  const plan = await createMonthlyPlan({
    productId: catalogId,
    name: `${product.name} (monthly)`,
    amountMinor: product.priceMinor,
    currency: product.currency,
    requestId: `plan-${product.id}-${product.priceMinor}-${product.currency}`,
  });
  await prisma.billingProduct.updateMany({
    where: { id: product.id, paypalPlanId: null },
    data: { paypalProductId: catalogId, paypalPlanId: plan.id },
  });
  return (await prisma.billingProduct.findUnique({ where: { id: product.id } })).paypalPlanId;
}

export async function startMembership(guest, { client = "web" } = {}) {
  const { product, pending } = await prepare(guest, "MONTH");
  const planId = await ensurePlan(product);
  const remote = await createSubscription({
    planId,
    customId: pending.id,
    requestId: `subscription-${pending.id}-${randomUUID()}`,
    returnTo: returnToFor(client),
  });
  await prisma.subscription.update({
    where: { id: pending.id },
    data: { provider: "PAYPAL", paypalSubscriptionId: remote.id },
  });
  return { subscriptionId: remote.id, approveUrl: approvalLink(remote) };
}

async function ownMembership(guest, paypalSubscriptionId) {
  const local = await prisma.subscription.findUnique({ where: { paypalSubscriptionId } });
  if (!local || local.guestId !== guest.id) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "We couldn't find that PayPal subscription.");
  }
  return local;
}

async function readRemote(paypalSubscriptionId) {
  try {
    return await getSubscription(paypalSubscriptionId);
  } catch (error) {
    if (error instanceof PayPalError) throw new AppError(404, "PAYMENT_NOT_FOUND", "We couldn't find that PayPal subscription.");
    throw error;
  }
}

const remoteState = (remote) =>
  LIVE_SUBSCRIPTION_STATES.has(remote.status) ? "active" : remote.status === "APPROVAL_PENDING" ? "pending" : "failed";

export async function membershipStatus(guest, paypalSubscriptionId) {
  const local = await ownMembership(guest, paypalSubscriptionId);
  if (local.status === "ACTIVE") return { status: "active" };
  return { status: remoteState(await readRemote(paypalSubscriptionId)) };
}

export async function activateMembership(local, remote, actor) {
  const product = await prisma.billingProduct.findUnique({ where: { id: local.productId } });
  if (remote.custom_id !== local.id || remote.plan_id !== product?.paypalPlanId) return false;

  const lastPayment = remote.billing_info?.last_payment;
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.subscription.updateMany({
      where: { id: local.id, status: "PENDING_PAYMENT" },
      data: {
        status: "ACTIVE",
        provider: "PAYPAL",
        paypalSubscriptionId: remote.id,
        currentPeriodStart: remote.start_time ? new Date(remote.start_time) : now,
        currentPeriodEnd: remote.billing_info?.next_billing_time ? new Date(remote.billing_info.next_billing_time) : null,
      },
    });
    if (claimed.count === 0) return false;
    const first = await tx.payment.create({
      data: {
        guestId: local.guestId,
        purpose: "MEMBERSHIP",
        provider: "PAYPAL",
        subscriptionId: local.id,
        amountMinor: lastPayment ? toMinor(lastPayment.amount.value) : product.priceMinor,
        currency: lastPayment?.amount.currency_code ?? product.currency,
        status: lastPayment ? "SUCCEEDED" : "PROCESSING",
        paidAt: lastPayment ? new Date(lastPayment.time) : null,
      },
    });
    await tx.auditEvent.create({
      data: {
        actorType: actor.type,
        actorId: actor.id ?? null,
        action: "membership.started",
        entityType: "Payment",
        entityId: first.id,
        ipAddress: actor.ipAddress ?? null,
        userAgent: actor.userAgent ?? null,
        metadata: { provider: "PAYPAL", paypalSubscriptionId: remote.id, remoteStatus: remote.status, firstPayment: lastPayment ? "received" : "awaiting PayPal" },
      },
    });
    return true;
  });
}

export async function confirmMembership(guest, paypalSubscriptionId, context) {
  const local = await ownMembership(guest, paypalSubscriptionId);

  if (local.status !== "ACTIVE") {
    const remote = await readRemote(paypalSubscriptionId);
    const state = remoteState(remote);
    if (state === "pending") {
      throw new AppError(409, "PAYMENT_NOT_APPROVED", "The subscription hasn't been approved in PayPal yet.");
    }
    if (state === "failed") {
      throw new AppError(402, "PAYMENT_DECLINED", "Your PayPal subscription isn't active. Please try again.");
    }
    const activated = await activateMembership(local, remote, { type: "GUEST", id: guest.id, ...context });
    if (!activated && (await prisma.subscription.findUnique({ where: { id: local.id } }))?.status !== "ACTIVE") {
      throw new AppError(409, "PAYMENT_NOT_FOUND", "We couldn't match that PayPal subscription to your account.");
    }
  }

  return completeCheckout(guest, context);
}
