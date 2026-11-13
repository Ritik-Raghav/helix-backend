import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { settleStatuses } from "./consultation.service.js";

const MAX_RANGE_DAYS = 70;

const include = {
  consultation: {
    select: {
      id: true,
      programme: { select: { type: true } },
      practitioner: { select: { fullName: true } },
    },
  },
  order: { select: { id: true, type: true } },
  changes: { where: { acknowledgedAt: null }, orderBy: { createdAt: "asc" } },
};

const notFound = () => new AppError(404, "NOT_FOUND", "We couldn't find that appointment.");

export async function listSchedule(guest, { from, to }) {
  const start = new Date(from);
  const end = new Date(to);
  if (end <= start || end - start > MAX_RANGE_DAYS * 24 * 60 * 60 * 1000) {
    throw new AppError(400, "VALIDATION_ERROR", `Choose a range of up to ${MAX_RANGE_DAYS} days.`);
  }
  await settleStatuses({ guestId: guest.id });

  const [items, pendingChanges] = await Promise.all([
    prisma.appointment.findMany({
      where: { guestId: guest.id, status: { not: "CANCELLED" }, startsAt: { lt: end }, endsAt: { gt: start } },
      include,
      orderBy: { startsAt: "asc" },
    }),
    prisma.appointmentChange.count({ where: { appointment: { guestId: guest.id }, acknowledgedAt: null } }),
  ]);
  return { items, pendingChanges };
}

export async function getScheduleItem(guest, appointmentId) {
  await settleStatuses({ guestId: guest.id });
  const item = await prisma.appointment.findFirst({ where: { id: appointmentId, guestId: guest.id }, include });
  if (!item) throw notFound();
  return item;
}

export async function acknowledgeChanges(guest, appointmentId, { ipAddress, userAgent }) {
  const item = await getScheduleItem(guest, appointmentId);
  if (item.changes.length) {
    await prisma.$transaction([
      prisma.appointmentChange.updateMany({
        where: { appointmentId: item.id, acknowledgedAt: null },
        data: { acknowledgedAt: new Date() },
      }),
      prisma.appointment.update({ where: { id: item.id }, data: { changePendingAck: false } }),
      prisma.auditEvent.create({
        data: {
          actorType: "GUEST",
          actorId: guest.id,
          action: "appointment.change_acknowledged",
          entityType: "Appointment",
          entityId: item.id,
          ipAddress,
          userAgent,
        },
      }),
    ]);
  }
  return getScheduleItem(guest, appointmentId);
}
