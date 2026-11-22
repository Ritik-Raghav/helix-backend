import { RING_SIZES } from "../services/ringOrder.service.js";
import { toAddress } from "./address.mapper.js";

const lower = (value) => (value ? value.toLowerCase() : null);
const iso = (date) => (date ? date.toISOString() : null);

const toGuest = (guest) => ({ id: guest.id, fullName: guest.fullName, email: guest.email });
const toGuestWithPhone = (guest) => ({ ...toGuest(guest), phone: guest.phoneE164 ?? "" });

export const toBloodTestRow = (order) => ({
  id: order.id,
  reference: order.referenceCode,
  status: lower(order.status),
  guest: toGuest(order.guest),
  labOrderNumber: order.externalRef,
  kitId: order.bloodTestDetails?.labKitId ?? null,
  orderedAt: iso(order.orderedAt),
  updatedAt: iso(order.updatedAt),
});

export function toBloodTestDetail(order) {
  const details = order.bloodTestDetails;
  const shipment = order.shipments[0];
  const appointment = order.appointments[0];
  const report = order.reports[0];
  return {
    ...toBloodTestRow(order),
    guest: toGuestWithPhone(order.guest),
    panelName: details?.panelName ?? order.title,
    productCode: details?.productCode ?? null,
    laboratory: order.provider?.name ?? null,
    testId: details?.labTestId ?? null,
    collection: appointment || details?.preferredTimeSlot ? "home_visit" : "self",
    kitReceivedAt: iso(details?.kitReceivedAt),
    address: toAddress(order.address),
    shipment: shipment
      ? { courier: shipment.courier, trackingNumber: shipment.trackingNumber, trackingUrl: shipment.trackingUrl, status: lower(shipment.status) }
      : null,
    appointment: appointment
      ? { status: lower(appointment.status), startsAt: iso(appointment.startsAt), location: appointment.locationName }
      : null,
    report: report ? { id: report.id, reviewStatus: lower(report.reviewStatus), receivedAt: iso(report.receivedAt) } : null,
    events: order.statusEvents.filter((event) => event.toStatus !== "DRAFT").map((event) => ({
      id: event.id,
      status: lower(event.toStatus),
      source: event.source,
      note: event.note,
      at: iso(event.occurredAt),
    })),
  };
}

export const toRingRow = (order) => ({
  id: order.id,
  reference: order.referenceCode,
  status: lower(order.status),
  guest: toGuest(order.guest),
  size: order.ringDetails?.size ?? null,
  sizingKit: order.ringDetails?.sizingKitRequested ?? false,
  deliverTo: order.address ? { city: order.address.city, postcode: order.address.postcode } : null,
  orderedAt: iso(order.orderedAt),
  updatedAt: iso(order.updatedAt),
});

export function toRingDetail(order) {
  const shipment = order.shipments[0];
  return {
    ...toRingRow(order),
    guest: toGuestWithPhone(order.guest),
    title: order.title,
    vendor: order.ringDetails?.vendor ?? null,
    sizes: RING_SIZES,
    sizingKitSentAt: iso(order.ringDetails?.sizingKitSentAt),
    address: toAddress(order.address),
    shipment: shipment
      ? {
          courier: shipment.courier,
          trackingNumber: shipment.trackingNumber,
          trackingUrl: shipment.trackingUrl,
          dispatchedAt: iso(shipment.dispatchedAt),
          deliveredAt: iso(shipment.deliveredAt),
        }
      : null,
    events: order.statusEvents.filter((event) => event.toStatus !== "DRAFT").map((event) => ({
      id: event.id,
      status: lower(event.toStatus),
      source: event.source,
      staffName: event.source === "STAFF" ? (event.staffUser?.fullName ?? null) : null,
      note: event.note,
      at: iso(event.occurredAt),
    })),
  };
}
