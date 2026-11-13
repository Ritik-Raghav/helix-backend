import { ACTIVE_CONSULTATION_STATUSES, PROGRAMMES } from "../config/consultations.js";
import { decryptBytes, encryptBytes } from "../lib/encryption.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { createJoinCredentials, createVideoRoom, videoProviderName } from "../lib/video.js";
import { addDays, localDateOf, zonedToUtc } from "../lib/zonedTime.js";
import { settleStatuses } from "./consultation.service.js";

const MINUTE_MS = 60_000;
const START_OPENS_MINUTES_BEFORE = 15;
const START_CLOSES_MINUTES_AFTER_END = 30;
const DELAY_OPENS_MINUTES_BEFORE = 30;
const PRACTITIONER_ROLES = ["CLINICIAN", "PRACTITIONER"];
const OVERSIGHT_ROLES = ["ADMIN", "OPS"];
const PAST_LIMIT = 100;

const notFound = () => new AppError(404, "NOT_FOUND", "We couldn't find that consultation.");

const isPractitioner = (staff) => PRACTITIONER_ROLES.includes(staff.role);

export function scopeFor(staff, practitionerId) {
  if (isPractitioner(staff)) return { practitionerId: staff.id };
  if (OVERSIGHT_ROLES.includes(staff.role)) return practitionerId ? { practitionerId } : {};
  throw new AppError(403, "FORBIDDEN", "You don't have access to consultations.");
}

const listInclude = {
  appointment: { select: { startsAt: true, endsAt: true } },
  programme: { select: { type: true } },
  practitioner: { select: { id: true, fullName: true, title: true } },
  guest: { select: { id: true, fullName: true, countryCode: true, phoneE164: true } },
};

const detailInclude = {
  ...listInclude,
  guest: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phoneE164: true,
      dateOfBirth: true,
      countryCode: true,
      timezone: true,
      route: true,
    },
  },
};

const audit = (db, staff, action, consultationId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "STAFF",
      actorId: staff.id,
      action,
      entityType: "Consultation",
      entityId: consultationId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

function dayBounds(timeZone, now = new Date()) {
  const today = localDateOf(now, timeZone);
  return {
    start: zonedToUtc(today, 0, timeZone) ?? new Date(now.getTime() - 12 * 60 * MINUTE_MS),
    end: zonedToUtc(addDays(today, 1), 0, timeZone) ?? new Date(now.getTime() + 12 * 60 * MINUTE_MS),
  };
}

function scopeWhere(scope, timeZone, now = new Date()) {
  const { start, end } = dayBounds(timeZone, now);
  const active = { status: { in: ACTIVE_CONSULTATION_STATUSES } };
  return {
    today: { OR: [{ appointment: { startsAt: { gte: start, lt: end } } }, { status: { in: ["WAITING_ROOM", "IN_PROGRESS"] } }] },
    upcoming: { ...active, appointment: { startsAt: { gte: end } } },
    past: {
      OR: [{ status: { notIn: ACTIVE_CONSULTATION_STATUSES } }, { appointment: { endsAt: { lt: now } } }],
      appointment: { startsAt: { lt: start } },
    },
  }[scope];
}

export async function listStaffConsultations(staff, { scope, timezone, practitionerId }) {
  const owner = scopeFor(staff, practitionerId);
  await settleStatuses(owner);
  const where = (name) => ({ ...owner, ...scopeWhere(name, timezone) });

  const [items, today, upcoming] = await Promise.all([
    prisma.consultation.findMany({
      where: where(scope),
      include: listInclude,
      orderBy: { appointment: { startsAt: scope === "past" ? "desc" : "asc" } },
      take: scope === "past" ? PAST_LIMIT : undefined,
    }),
    prisma.consultation.count({ where: where("today") }),
    prisma.consultation.count({ where: where("upcoming") }),
  ]);
  return { items, counts: { today, upcoming } };
}

async function findForStaff(staff, consultationId) {
  const owner = scopeFor(staff);
  const consultation = await prisma.consultation.findFirst({
    where: { id: consultationId, ...owner },
    include: detailInclude,
  });
  if (!consultation) throw notFound();
  return consultation;
}

export async function getStaffConsultation(staff, consultationId, context) {
  const current = await findForStaff(staff, consultationId);
  await settleStatuses({ id: current.id });
  const consultation = await findForStaff(staff, consultationId);

  const [note, history, reports] = await Promise.all([
    prisma.consultationNoteDraft.findUnique({ where: { consultationId } }),
    prisma.consultation.findMany({
      where: { guestId: consultation.guestId, id: { not: consultation.id } },
      include: { appointment: { select: { startsAt: true } }, programme: { select: { type: true } }, practitioner: { select: { fullName: true } } },
      orderBy: { appointment: { startsAt: "desc" } },
      take: 10,
    }),
    prisma.report.findMany({
      where: { guestId: consultation.guestId, visibleToGuestAt: { not: null } },
      select: { id: true, title: true, type: true, receivedAt: true, reviewStatus: true },
      orderBy: { receivedAt: "desc" },
      take: 10,
    }),
  ]);
  await audit(prisma, staff, "consultation.viewed_by_staff", consultation.id, context);
  return { consultation, note, history, reports, staff };
}

function assertAssigned(staff, consultation) {
  if (consultation.practitionerId !== staff.id) {
    throw new AppError(403, "NOT_YOUR_CONSULTATION", "Only the assigned practitioner can do this.");
  }
}

export async function startConsultation(staff, consultationId, context, now = new Date()) {
  const current = await findForStaff(staff, consultationId);
  assertAssigned(staff, current);
  await settleStatuses({ id: current.id });
  const consultation = await findForStaff(staff, consultationId);

  if (!ACTIVE_CONSULTATION_STATUSES.includes(consultation.status)) {
    throw new AppError(409, "NOT_STARTABLE", "This consultation isn't open any more.");
  }
  const { startsAt, endsAt } = consultation.appointment;
  if (now < new Date(startsAt.getTime() - START_OPENS_MINUTES_BEFORE * MINUTE_MS)) {
    throw new AppError(409, "TOO_EARLY", `You can start from ${START_OPENS_MINUTES_BEFORE} minutes before the consultation.`);
  }
  if (now > new Date(endsAt.getTime() + START_CLOSES_MINUTES_AFTER_END * MINUTE_MS)) {
    throw new AppError(409, "VISIT_ENDED", "This consultation's time has passed.");
  }

  if (!consultation.videoRoomId) {
    const roomId = await createVideoRoom(consultation.id);
    await prisma.consultation.updateMany({
      where: { id: consultation.id, videoRoomId: null },
      data: { videoRoomId: roomId, videoProvider: videoProviderName() },
    });
  }

  await prisma.$transaction([
    prisma.consultation.updateMany({
      where: { id: consultation.id, practitionerJoinedAt: null },
      data: { practitionerJoinedAt: now },
    }),
    prisma.consultation.updateMany({ where: { id: consultation.id, startedAt: null }, data: { startedAt: now } }),
    prisma.consultation.updateMany({
      where: { id: consultation.id, status: { in: ["BOOKED", "WAITING_ROOM", "PRACTITIONER_DELAYED"] } },
      data: { status: "IN_PROGRESS" },
    }),
    prisma.appointment.update({ where: { id: consultation.appointmentId }, data: { status: "IN_PROGRESS" } }),
    audit(prisma, staff, "consultation.started", consultation.id, context),
  ]);

  const updated = await findForStaff(staff, consultationId);
  const video = await createJoinCredentials({
    roomId: updated.videoRoomId,
    role: "practitioner",
    displayName: staff.fullName,
    expiresAt: new Date(endsAt.getTime() + 60 * MINUTE_MS),
  });
  return { consultationId: updated.id, video };
}

export async function markDelayed(staff, consultationId, context, now = new Date()) {
  const consultation = await findForStaff(staff, consultationId);
  assertAssigned(staff, consultation);
  const { startsAt, endsAt } = consultation.appointment;
  if (now < new Date(startsAt.getTime() - DELAY_OPENS_MINUTES_BEFORE * MINUTE_MS) || now > endsAt) {
    throw new AppError(409, "NOT_DELAYABLE", "You can mark a delay from 30 minutes before the start.");
  }
  const { count } = await prisma.consultation.updateMany({
    where: { id: consultation.id, status: { in: ["BOOKED", "WAITING_ROOM"] } },
    data: { status: "PRACTITIONER_DELAYED" },
  });
  if (!count) throw new AppError(409, "NOT_DELAYABLE", "This consultation can't be marked as delayed now.");
  await audit(prisma, staff, "consultation.delayed", consultation.id, context);
}

export async function completeConsultation(staff, consultationId, context) {
  const consultation = await findForStaff(staff, consultationId);
  assertAssigned(staff, consultation);
  if (!consultation.practitionerJoinedAt) {
    throw new AppError(409, "NOT_STARTED", "Start the consultation before marking it complete.");
  }
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.consultation.updateMany({
      where: { id: consultation.id, status: { in: ACTIVE_CONSULTATION_STATUSES } },
      data: { status: "COMPLETED", endedAt: new Date() },
    });
    if (!count) throw new AppError(409, "NOT_COMPLETABLE", "This consultation is already closed.");
    await tx.appointment.update({ where: { id: consultation.appointmentId }, data: { status: "COMPLETED" } });
    await audit(tx, staff, "consultation.completed", consultation.id, context);
  });
}

export async function saveNoteDraft(staff, consultationId, { text }, context) {
  const consultation = await findForStaff(staff, consultationId);
  assertAssigned(staff, consultation);
  const bodyEnc = encryptBytes(Buffer.from(text, "utf8"));
  await prisma.$transaction([
    prisma.consultationNoteDraft.upsert({
      where: { consultationId },
      create: { consultationId, guestId: consultation.guestId, authorId: staff.id, bodyEnc },
      update: { bodyEnc, authorId: staff.id, status: "DRAFT" },
    }),
    audit(prisma, staff, "consultation.note_saved", consultation.id, context),
  ]);
}

export async function publishNote(staff, consultationId, context) {
  const consultation = await findForStaff(staff, consultationId);
  assertAssigned(staff, consultation);
  if (consultation.status !== "COMPLETED") {
    throw new AppError(409, "NOT_COMPLETED", "Share notes once the consultation is complete.");
  }
  const draft = await prisma.consultationNoteDraft.findUnique({ where: { consultationId } });
  if (!draft) throw new AppError(409, "NO_NOTES", "Write the notes before sharing them.");

  const now = new Date();
  await prisma.$transaction([
    prisma.consultation.update({
      where: { id: consultation.id },
      data: { approvedOutcomeEnc: draft.bodyEnc, outcomeApprovedAt: now },
    }),
    prisma.consultationNoteDraft.update({ where: { id: draft.id }, data: { status: "PUBLISHED", publishedAt: now } }),
    prisma.notification.create({
      data: {
        guestId: consultation.guestId,
        category: "APPOINTMENTS",
        type: "consultation.notes_shared",
        title: "Your consultation notes are ready",
        deepLink: `/consultations/${consultation.id}`,
        payload: { consultationId: consultation.id },
      },
    }),
    audit(prisma, staff, "consultation.notes_published", consultation.id, context),
  ]);
}

export const readNote = (note) => (note ? decryptBytes(note.bodyEnc).toString("utf8") : null);

export const programmeTitle = (type) => PROGRAMMES[type].title;
