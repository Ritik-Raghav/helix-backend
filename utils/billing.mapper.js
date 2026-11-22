const lower = (value) => (value ? value.toLowerCase() : null);

const toGuest = (guest) => ({ id: guest.id, fullName: guest.fullName, email: guest.email, route: lower(guest.route) });

const kindOf = (product) => (product?.kind === "MEMBERSHIP" ? "membership" : "package");

const toProduct = (product) =>
  product
    ? {
        code: product.code,
        name: product.name,
        kind: kindOf(product),
        priceMinor: product.priceMinor,
        currency: product.currency,
        interval: product.interval === "ONE_OFF" ? null : lower(product.interval),
      }
    : null;

const EVENT_LABELS = {
  "payment.succeeded": "Payment received",
  "payment.processing": "Payment processing at PayPal",
  "payment.refunded": "Refunded",
  "membership.started": "Membership started",
  "subscription.cancelled": "Membership cancelled",
  "subscription.synced": "Synced with PayPal",
  "checkout.completed": "Orders placed",
};

const toEvent = (event) => ({
  id: event.id,
  action: event.action,
  label: EVENT_LABELS[event.action] ?? event.action.replace(/^paypal\./, "PayPal: ").replace(/[._]/g, " "),
  note: event.metadata?.reason ?? null,
  by: event.staffName ?? (event.actorType === "GUEST" ? "Guest" : "PayPal / system"),
  at: event.occurredAt,
});

export const toPaymentRow = (payment) => ({
  id: payment.id,
  status: lower(payment.status),
  kind: payment.purpose === "MEMBERSHIP" ? "membership" : payment.purpose === "PACKAGE" ? "package" : lower(payment.purpose),
  amountMinor: payment.amountMinor,
  currency: payment.currency,
  provider: lower(payment.provider),
  paidAt: payment.paidAt,
  createdAt: payment.createdAt,
  guest: toGuest(payment.guest),
  product: toProduct(payment.subscription?.product),
});

export const toPaymentDetail = (payment) => ({
  ...toPaymentRow(payment),
  taxMinor: payment.taxMinor,
  failureReason: payment.failureReason,
  paypalOrderId: payment.paypalOrderId,
  paypalCaptureId: payment.paypalCaptureId,
  updatedAt: payment.updatedAt,
  subscription: payment.subscription
    ? { id: payment.subscription.id, status: lower(payment.subscription.status), paypalSubscriptionId: payment.subscription.paypalSubscriptionId }
    : null,
  refundable: payment.status === "SUCCEEDED" && payment.provider === "PAYPAL" && Boolean(payment.paypalCaptureId),
  history: payment.history.map(toEvent),
});

export const toSubscriptionRow = (subscription) => ({
  id: subscription.id,
  status: lower(subscription.status),
  kind: kindOf(subscription.product),
  product: toProduct(subscription.product),
  guest: toGuest(subscription.guest),
  provider: lower(subscription.provider),
  currentPeriodEnd: subscription.currentPeriodEnd,
  cancelledAt: subscription.cancelledAt,
  createdAt: subscription.createdAt,
  paidPayments: subscription._count?.payments ?? null,
  lastPayment: subscription.payments?.[0]
    ? { status: lower(subscription.payments[0].status), amountMinor: subscription.payments[0].amountMinor, at: subscription.payments[0].paidAt ?? subscription.payments[0].createdAt }
    : null,
});

export const toSubscriptionDetail = (subscription) => {
  const membership = subscription.product.kind === "MEMBERSHIP";
  const live = ["ACTIVE", "PAST_DUE", "PENDING_PAYMENT"].includes(subscription.status);
  return {
    ...toSubscriptionRow(subscription),
    paypalSubscriptionId: subscription.paypalSubscriptionId,
    currentPeriodStart: subscription.currentPeriodStart,
    monitoringUntil: subscription.monitoringUntil,
    paidPayments: subscription.payments.filter((payment) => payment.status === "SUCCEEDED").length,
    totalPaidMinor: subscription.payments
      .filter((payment) => payment.status === "SUCCEEDED")
      .reduce((total, payment) => total + payment.amountMinor, 0),
    payments: subscription.payments.map((payment) => ({
      id: payment.id,
      status: lower(payment.status),
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      paidAt: payment.paidAt,
      createdAt: payment.createdAt,
    })),
    cancellable: membership && Boolean(subscription.paypalSubscriptionId) && live,
    syncable: Boolean(subscription.paypalSubscriptionId),
    history: subscription.history.map(toEvent),
  };
};
