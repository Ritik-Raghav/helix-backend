import { toAddress } from "./address.mapper.js";

const COMPLETED = ["RESULT_RECEIVED", "REPORT_RECEIVED", "DELIVERED", "CONNECTED", "CANCELLED", "DECLINED"];
const TRACKABLE = { BLOOD_TEST: "blood-test", RING: "ring" };

const iso = (date) => date?.toISOString() ?? null;
const lower = (value) => value.toLowerCase();

function shipmentOf(order) {
  const shipment = order.shipments?.[0];
  if (!shipment) return null;
  return {
    courier: shipment.courier,
    trackingNumber: shipment.trackingNumber,
    trackingUrl: shipment.trackingUrl,
    dispatchedAt: iso(shipment.dispatchedAt),
    expectedAt: iso(shipment.expectedAt),
    deliveredAt: iso(shipment.deliveredAt),
  };
}

export function toOrderListItem(order) {
  const appointment = order.appointments?.[0];
  return {
    id: order.id,
    type: lower(order.type),
    title: order.bloodTestDetails?.panelName ?? order.title,
    reference: order.referenceCode,
    status: lower(order.status),
    provider: order.provider?.name ?? null,
    orderedAt: iso(order.orderedAt),
    updatedAt: iso(order.updatedAt),
    completed: COMPLETED.includes(order.status),
    actionRequired: order.status === "ACTION_REQUIRED",
    included: order.included,
    size: order.ringDetails?.size ?? null,
    sizingKit: order.ringDetails?.sizingKitRequested ?? false,
    reportId: order.reports?.[0]?.id ?? null,
    appointment: appointment ? { id: appointment.id, title: appointment.title, startsAt: iso(appointment.startsAt) } : null,
    shipment: shipmentOf(order),
    trackable: TRACKABLE[order.type] ?? null,
  };
}

export function toOrderList({ orders, lab }) {
  const items = orders.map(toOrderListItem);
  const active = items.filter((item) => !item.completed).length;
  return { items, counts: { active, completed: items.length - active, all: items.length }, lab };
}

const RING_STEPS = [
  { status: "ORDERED", label: "Order received" },
  { status: "PROCESSING", label: "Being prepared" },
  { status: "DISPATCHED", label: "Dispatched" },
  { status: "DELIVERED", label: "Delivered" },
  { status: "CONNECTED", label: "Connected" },
];

const stepIndex = (status) => RING_STEPS.findIndex((step) => step.status === status);

function ringTimeline(order) {
  const issue = ["RETURNED", "REPLACEMENT"].includes(order.status);
  const reached = issue
    ? Math.max(0, ...order.statusEvents.map((event) => stepIndex(event.toStatus)))
    : Math.max(0, stepIndex(order.status));
  return RING_STEPS.map((step, index) => {
    const event = order.statusEvents.find((item) => item.toStatus === step.status);
    const at = step.status === "ORDERED" ? (order.orderedAt ?? event?.occurredAt) : event?.occurredAt;
    return {
      status: lower(step.status),
      label: step.label,
      state: index <= reached ? "done" : index === reached + 1 && !issue ? "current" : "upcoming",
      at: index <= reached ? iso(at) : null,
    };
  });
}

export function toRingTracking(order, { sizes, changeable }) {
  const issueEvent = [...order.statusEvents].reverse().find((event) => ["RETURNED", "REPLACEMENT"].includes(event.toStatus));
  return {
    order: {
      id: order.id,
      reference: order.referenceCode,
      title: order.title,
      status: lower(order.status),
      provider: order.provider?.name ?? null,
      orderedAt: iso(order.orderedAt),
      size: order.ringDetails?.size ?? null,
      sizingKit: order.ringDetails?.sizingKitRequested ?? false,
      address: toAddress(order.address),
      shipment: shipmentOf(order),
    },
    timeline: ringTimeline(order),
    sizes,
    canChange: changeable.includes(order.status),
    issue: ["RETURNED", "REPLACEMENT"].includes(order.status)
      ? { status: lower(order.status), note: issueEvent?.note ?? null }
      : null,
  };
}
