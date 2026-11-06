import { BLOOD_TEST_PROGRESS } from "../services/bloodTestTracking.service.js";
import { toAddress } from "./address.mapper.js";

const LABELS = {
  ORDERED: "Ordered",
  KIT_DISPATCHED: "Kit dispatched",
  KIT_DELIVERED: "Kit delivered",
  COLLECTION_BOOKED: "Collection booked",
  SAMPLE_COLLECTED: "Sample collected",
  LAB_RECEIVED: "Received by the laboratory",
  ANALYSING: "Analysing",
  RESULT_RECEIVED: "Results received",
};

const SELF_COLLECTION_LABELS = { SAMPLE_COLLECTED: "Sample taken" };

const iso = (date) => (date ? date.toISOString() : null);

function progressRank(order) {
  const direct = BLOOD_TEST_PROGRESS.indexOf(order.status);
  if (direct >= 0) return direct;
  return Math.max(0, ...order.statusEvents.map((event) => BLOOD_TEST_PROGRESS.indexOf(event.toStatus)));
}

function timeline(order, collection) {
  const steps = BLOOD_TEST_PROGRESS.filter((status) => collection === "home_visit" || status !== "COLLECTION_BOOKED");
  const reached = progressRank(order);
  const halted = order.status === "CANCELLED";

  return steps.map((status) => {
    const stepRank = BLOOD_TEST_PROGRESS.indexOf(status);
    const event = order.statusEvents.findLast((item) => item.toStatus === status);
    const firstAhead = steps.find((step) => BLOOD_TEST_PROGRESS.indexOf(step) > reached);
    return {
      status: status.toLowerCase(),
      label: (collection === "self" && SELF_COLLECTION_LABELS[status]) || LABELS[status],
      state: stepRank <= reached ? "done" : status === firstAhead && !halted ? "current" : "upcoming",
      at: status === "ORDERED" ? iso(order.orderedAt) : iso(event?.occurredAt),
    };
  });
}

function toAppointment(appointment) {
  if (!appointment) return null;
  return {
    status: appointment.status.toLowerCase(),
    title: appointment.title,
    startsAt: iso(appointment.startsAt),
    timezone: appointment.timezone,
    location: appointment.locationName,
    address: appointment.locationDetails?.address ?? null,
    preparation: appointment.preparation ?? [],
  };
}

export function toBloodTestTracking(order, { lab, panel }) {
  const appointment = order.appointments?.[0] ?? null;
  const collection = appointment ? "home_visit" : (panel?.collection ?? "self");
  const shipment = order.shipments.at(-1);
  return {
    order: {
      id: order.id,
      reference: order.referenceCode,
      status: order.status.toLowerCase(),
      panelName: order.bloodTestDetails?.panelName ?? order.title,
      laboratory: order.provider?.name ?? null,
      labOrderNumber: order.externalRef,
      kitId: order.bloodTestDetails?.labKitId ?? null,
      orderedAt: iso(order.orderedAt),
      kitReceivedAt: iso(order.bloodTestDetails?.kitReceivedAt),
      address: toAddress(order.address),
      tracking: shipment?.trackingUrl ? { carrier: shipment.courier, url: shipment.trackingUrl } : null,
    },
    collection,
    appointment: toAppointment(appointment),
    timeline: timeline(order, collection),
    canConfirmKitReceipt: order.status === "KIT_DISPATCHED",
    resultAvailable: order.reports.length > 0,
    reportId: order.reports[0]?.id ?? null,
    actionRequired: order.status === "ACTION_REQUIRED",
    preparation: panel?.preparation ?? [],
    medicalGuidance: panel?.medicalGuidance ?? null,
    lab: { reachable: lab.reachable },
  };
}
