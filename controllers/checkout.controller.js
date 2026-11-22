import { paymentSummary } from "../services/billing.service.js";
import { completeCheckout, getCheckout } from "../services/checkout.service.js";
import {
  capturePackagePayment,
  confirmMembership,
  membershipStatus,
  packagePaymentStatus,
  startMembership,
  startPackagePayment,
} from "../services/payment.service.js";
import { toBloodTestRequest } from "../utils/bloodTest.mapper.js";
import { toPayment } from "../utils/payment.mapper.js";
import { toAuthUser, toOnboarding } from "../utils/guest.mapper.js";
import { toRingOrder } from "../utils/ring.mapper.js";

function toCheckout({ bloodTest, ring }, payment) {
  return {
    bloodTest: toBloodTestRequest(bloodTest),
    ring: toRingOrder(ring),
    completed: Boolean(bloodTest && ring && bloodTest.status !== "DRAFT" && ring.status !== "DRAFT"),
    payment: toPayment(payment),
  };
}

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

async function respondCompleted(req, res, { guest, ...orders }) {
  res.json({ user: toAuthUser(guest), onboarding: toOnboarding(guest), checkout: toCheckout(orders, await paymentSummary(guest)) });
}

export async function getCheckoutSummary(req, res) {
  const [orders, payment] = await Promise.all([getCheckout(req.guest.id), paymentSummary(req.guest)]);
  res.json(toCheckout(orders, payment));
}

export async function postCheckout(req, res) {
  await respondCompleted(req, res, await completeCheckout(req.guest, context(req)));
}

export async function postPayPalOrder(req, res) {
  res.status(201).json(await startPackagePayment(req.guest, req.body));
}

export async function getPayPalOrderStatus(req, res) {
  res.json(await packagePaymentStatus(req.guest, req.params.orderId));
}

export async function postPayPalCapture(req, res) {
  await respondCompleted(req, res, await capturePackagePayment(req.guest, req.params.orderId, context(req)));
}

export async function postPayPalSubscription(req, res) {
  res.status(201).json(await startMembership(req.guest, req.body));
}

export async function getPayPalSubscriptionStatus(req, res) {
  res.json(await membershipStatus(req.guest, req.params.subscriptionId));
}

export async function postPayPalSubscriptionConfirm(req, res) {
  await respondCompleted(req, res, await confirmMembership(req.guest, req.params.subscriptionId, context(req)));
}
