export const ORDER_VIEW_ROLES = ["ADMIN", "OPS", "SUPPORT", "VOYAGE_OPS"];
export const RING_MANAGE_ROLES = ["ADMIN", "OPS"];

export const ORDER_RULES = { pageSize: 25 };

export const BLOOD_TEST_TYPES = ["BLOOD_TEST", "REPEAT_BLOOD_TEST"];

export const BLOOD_TEST_FILTERS = {
  attention: ["ACTION_REQUIRED"],
  in_progress: ["ORDERED", "KIT_DISPATCHED", "KIT_DELIVERED", "COLLECTION_BOOKED", "SAMPLE_COLLECTED", "LAB_RECEIVED", "ANALYSING"],
  results: ["RESULT_RECEIVED"],
  cancelled: ["CANCELLED"],
};

export const RING_AWAITING_DISPATCH = ["ORDERED", "PROCESSING"];

export const RING_FILTERS = ["to_dispatch", "waiting_size", "dispatched", "delivered", "issues", "all"];

export const RING_TRANSITIONS = {
  processing: { from: ["ORDERED"], to: "PROCESSING" },
  dispatched: { from: ["PROCESSING"], to: "DISPATCHED" },
  delivered: { from: ["DISPATCHED"], to: "DELIVERED" },
  returned: { from: ["DISPATCHED", "DELIVERED"], to: "RETURNED" },
  replacement: { from: ["DISPATCHED", "DELIVERED"], to: "REPLACEMENT" },
};
