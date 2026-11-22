import {
  billingOverview,
  cancelMembership,
  listPayments,
  listSubscriptions,
  openPayment,
  openSubscription,
  refundPayment,
  syncSubscription,
} from "../services/adminBilling.service.js";
import { toPaymentDetail, toPaymentRow, toSubscriptionDetail, toSubscriptionRow } from "../utils/billing.mapper.js";

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getOverview(_req, res) {
  res.json(await billingOverview());
}

export async function getPayments(req, res) {
  const { items, counts, nextCursor } = await listPayments(req.validatedQuery);
  res.json({ items: items.map(toPaymentRow), counts, nextCursor });
}

export async function getPayment(req, res) {
  res.json(toPaymentDetail(await openPayment(req.staff, req.params.paymentId, context(req))));
}

export async function postRefund(req, res) {
  res.json(toPaymentDetail(await refundPayment(req.staff, req.params.paymentId, req.body, context(req))));
}

export async function getSubscriptions(req, res) {
  const { items, counts, nextCursor } = await listSubscriptions(req.validatedQuery);
  res.json({ items: items.map(toSubscriptionRow), counts, nextCursor });
}

export async function getSubscription(req, res) {
  res.json(toSubscriptionDetail(await openSubscription(req.staff, req.params.subscriptionId, context(req))));
}

export async function postCancel(req, res) {
  res.json(toSubscriptionDetail(await cancelMembership(req.staff, req.params.subscriptionId, req.body, context(req))));
}

export async function postSync(req, res) {
  res.json(toSubscriptionDetail(await syncSubscription(req.staff, req.params.subscriptionId, context(req))));
}
