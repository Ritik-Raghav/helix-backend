export const BILLING_STAFF_ROLES = ["ADMIN", "OPS"];
export const BILLING_MANAGE_ROLES = ["ADMIN"];

export const BILLING_RULES = { pageSize: 25 };

export const PAYMENT_FILTERS = {
  succeeded: ["SUCCEEDED"],
  pending: ["PENDING", "PROCESSING", "REQUIRES_ACTION"],
  failed: ["FAILED"],
  refunded: ["REFUNDED"],
};

export const SUBSCRIPTION_FILTERS = {
  active: ["ACTIVE"],
  attention: ["PAST_DUE"],
  pending: ["PENDING_PAYMENT"],
  ended: ["CANCELLED", "EXPIRED"],
};
