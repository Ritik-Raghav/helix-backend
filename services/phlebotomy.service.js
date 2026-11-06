import prisma from "../lib/prisma.js";

const VISIT_LENGTH_MS = 60 * 60 * 1000;

const findAppointment = (orderId, db = prisma) =>
  db.appointment.findFirst({ where: { orderId, category: "PHLEBOTOMY" }, orderBy: { createdAt: "desc" } });

function toAppointmentData(payload) {
  const startsAt = new Date(payload.scheduledDate);
  const atClinic = Boolean(payload.clinicName);
  return {
    status: "CONFIRMED",
    title: atClinic ? "Blood collection at clinic" : "Phlebotomist home visit",
    startsAt,
    endsAt: new Date(startsAt.getTime() + VISIT_LENGTH_MS),
    locationName: payload.clinicName ?? null,
    locationDetails: atClinic ? { address: payload.clinicAddress ?? null, postcode: payload.clinicPostcode ?? null } : undefined,
    preparation: payload.medicalGuidance ? [payload.medicalGuidance] : undefined,
  };
}

export async function savePhlebotomyAppointment(order, payload) {
  if (!payload.scheduledDate) return;
  const data = toAppointmentData(payload);

  await prisma.$transaction(async (tx) => {
    const existing = await findAppointment(order.id, tx);
    if (!existing) {
      await tx.appointment.create({
        data: {
          ...data,
          guestId: order.guestId,
          orderId: order.id,
          providerId: order.providerId,
          category: "PHLEBOTOMY",
          timezone: order.guest.timezone,
        },
      });
      return;
    }
    if (existing.startsAt.getTime() !== data.startsAt.getTime()) {
      await tx.appointmentChange.create({
        data: {
          appointmentId: existing.id,
          previousStartsAt: existing.startsAt,
          newStartsAt: data.startsAt,
          previousLocation: existing.locationName,
          newLocation: data.locationName,
          reason: "Rescheduled by the laboratory",
        },
      });
    }
    await tx.appointment.update({ where: { id: existing.id }, data });
  });
}

async function setStatus(order, status) {
  const appointment = await findAppointment(order.id);
  if (appointment) await prisma.appointment.update({ where: { id: appointment.id }, data: { status } });
}

export const confirmPhlebotomyAppointment = (order) => setStatus(order, "CONFIRMED");
export const cancelPhlebotomyAppointment = (order) => setStatus(order, "CANCELLED");
export const completePhlebotomyAppointment = (order) => setStatus(order, "COMPLETED");
