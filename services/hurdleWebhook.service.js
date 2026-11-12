import { Prisma } from "@prisma/client";
import { sha256 } from "../lib/crypto.js";
import prisma from "../lib/prisma.js";
import {
  findGuestBloodTest,
  recordActionRequired,
  recordLabProgress,
  recordShipment,
  syncBloodTestFromLab,
} from "./bloodTestTracking.service.js";
import {
  cancelPhlebotomyAppointment,
  completePhlebotomyAppointment,
  confirmPhlebotomyAppointment,
  savePhlebotomyAppointment,
} from "./phlebotomy.service.js";

const SOURCE = "hurdle";

const KEPT_FIELDS = [
  "eventType",
  "version",
  "orderNumber",
  "productCode",
  "kitId",
  "testId",
  "type",
  "dispatchedAt",
  "outForDeliveryAt",
  "receivedAt",
  "scheduledDate",
  "completedDate",
  "carrier",
  "trackingCode",
  "trackingUrl",
];

const timeOf = (value, fallback) => (value ? new Date(value) : fallback);

const EVENT_HANDLERS = {
  "ORDER.OUT_FOR_DELIVERY": (order, payload, at) =>
    recordShipment(order.id, payload, "IN_TRANSIT", timeOf(payload.outForDeliveryAt, at)),
  "ORDER.RECEIVED": async (order, payload, at) => {
    const receivedAt = timeOf(payload.receivedAt, at);
    await recordShipment(order.id, payload, "DELIVERED", receivedAt);
    await recordLabProgress(order.id, "KIT_DELIVERED", { at: receivedAt, note: "Delivered by courier" });
  },
  "ORDER.RETURN_OUT_FOR_DELIVERY": (order, payload, at) =>
    recordLabProgress(order.id, "SAMPLE_COLLECTED", {
      at: timeOf(payload.outForDeliveryAt, at),
      note: "Sample on its way to the laboratory",
    }),
  "ORDER.RETURN_RECEIVED": (order, payload, at) =>
    recordLabProgress(order.id, "LAB_RECEIVED", { at: timeOf(payload.receivedAt, at), note: "Sample delivered to the laboratory" }),
  "PHLEBOTOMY.NURSE_ASSIGNED": (order) => confirmPhlebotomyAppointment(order),
  "PHLEBOTOMY.APPOINTMENT_SCHEDULED": async (order, payload, at) => {
    await savePhlebotomyAppointment(order, payload);
    await recordLabProgress(order.id, "COLLECTION_BOOKED", { at, note: "Collection appointment booked" });
  },
  "PHLEBOTOMY.APPOINTMENT_RESCHEDULED": async (order, payload, at) => {
    await savePhlebotomyAppointment(order, payload);
    await recordLabProgress(order.id, "COLLECTION_BOOKED", { at, note: "Collection appointment rescheduled" });
  },
  "PHLEBOTOMY.APPOINTMENT_CANCELLED": async (order, _payload, at) => {
    await cancelPhlebotomyAppointment(order);
    await recordActionRequired(order.id, { at, note: "Collection appointment cancelled" });
  },
  "PHLEBOTOMY.APPOINTMENT_COMPLETED": async (order, payload, at) => {
    const completedAt = timeOf(payload.completedDate, at);
    await completePhlebotomyAppointment(order);
    await recordLabProgress(order.id, "SAMPLE_COLLECTED", { at: completedAt, note: "Sample collected at appointment" });
  },
};

function withoutPersonalData(payload) {
  return Object.fromEntries(KEPT_FIELDS.filter((field) => payload[field] !== undefined).map((field) => [field, payload[field]]));
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

async function finish(eventId, error = null) {
  await prisma.webhookEvent.update({ where: { id: eventId }, data: { processedAt: new Date(), error } });
}

async function processEvent(event, payload) {
  const order = await prisma.order.findFirst({
    where: { externalRef: payload.orderNumber, type: "BLOOD_TEST" },
    select: { id: true, guestId: true, providerId: true, guest: { select: { timezone: true } } },
  });
  if (!order) return finish(event.id, "No HELIXA order for this order number");

  await EVENT_HANDLERS[payload.eventType]?.(order, payload, event.receivedAt);

  const result = await syncBloodTestFromLab(await findGuestBloodTest(order.guestId, order.id), { force: true });
  if (result.reachable) await retryWhileReportPending(order);
  return finish(event.id, result.reachable ? null : "Laboratory unreachable; polling will catch up");
}

const REPORT_RETRY_DELAYS_MS = [30, 60, 120, 240, 480].map((seconds) => seconds * 1000);

async function reportPending(orderId) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true, _count: { select: { reports: true } } },
  });
  return order?.status === "RESULT_RECEIVED" && order._count.reports === 0;
}

async function retryWhileReportPending(order, attempt = 0) {
  if (attempt >= REPORT_RETRY_DELAYS_MS.length || !(await reportPending(order.id))) return;
  setTimeout(async () => {
    try {
      await syncBloodTestFromLab(await findGuestBloodTest(order.guestId, order.id), { force: true });
      await retryWhileReportPending(order, attempt + 1);
    } catch (error) {
      console.error(`Report retry for order ${order.id} failed:`, error.message);
    }
  }, REPORT_RETRY_DELAYS_MS[attempt]).unref();
}

export async function receiveHurdleEvent(payload) {
  let event;
  try {
    event = await prisma.webhookEvent.create({
      data: {
        source: SOURCE,
        externalId: sha256(JSON.stringify(canonical(payload))),
        type: payload.eventType,
        payload: withoutPersonalData(payload),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { duplicate: true };
    throw error;
  }

  processEvent(event, payload).catch(async (error) => {
    console.error(`Hurdle webhook ${event.type} for ${payload.orderNumber} failed:`, error.message);
    await finish(event.id, error.message.slice(0, 500)).catch(() => {});
  });

  return { duplicate: false, eventId: event.id };
}
