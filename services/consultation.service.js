import {
  ACTIVE_CONSULTATION_STATUSES,
  CONSULTATION_RULES,
  PROGRAMME_TYPES,
  PROGRAMMES,
} from "../config/consultations.js";
import { env } from "../config/env.js";
import { encryptBytes } from "../lib/encryption.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { createJoinCredentials, createVideoRoom, videoProviderName } from "../lib/video.js";
import {
  bookingWindow,
  buildSlots,
  consultationEnd,
  groupByLocalDate,
  loadPractitioners,
} from "./consultationSlots.service.js";
import { notifyGuest } from "./notification.service.js";

const MINUTE_MS = 60_000;
const JOINABLE_STATUSES = ACTIVE_CONSULTATION_STATUSES;

export const consultationInclude = {
  appointment: true,
  programme: { select: { type: true } },
  practitioner: {
    select: { id: true, fullName: true, title: true, photoKey: true, photoUpdatedAt: true, publicProfile: true, active: true },
  },
};

const notFound = () => new AppError(404, "NOT_FOUND", "We couldn't find that consultation.");

const lock = (tx, key) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;

const audit = (db, guest, action, consultationId, { ipAddress, userAgent }, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "GUEST",
      actorId: guest.id,
      action,
      entityType: "Consultation",
      entityId: consultationId,
      ipAddress,
      userAgent,
      metadata,
    },
  });

export const changeDeadline = (startsAt) =>
  new Date(startsAt.getTime() - CONSULTATION_RULES.changeCutoffHours * 60 * MINUTE_MS);

export const joinOpensAt = (startsAt) =>
  new Date(startsAt.getTime() - CONSULTATION_RULES.joinOpensMinutesBefore * MINUTE_MS);

export async function settleStatuses(scope, now = new Date()) {
  const [guestMissed, practitionerMissed] = await Promise.all([
    prisma.consultation.findMany({
      where: {
        ...scope,
        status: "BOOKED",
        guestJoinedAt: null,
        appointment: { startsAt: { lt: new Date(now.getTime() - CONSULTATION_RULES.missedAfterMinutes * MINUTE_MS) } },
      },
      select: { id: true, appointmentId: true },
    }),
    prisma.consultation.findMany({
      where: {
        ...scope,
        status: { in: ["BOOKED", "WAITING_ROOM", "PRACTITIONER_DELAYED"] },
        practitionerJoinedAt: null,
        appointment: {
          endsAt: { lt: new Date(now.getTime() - CONSULTATION_RULES.practitionerNoShowAfterMinutes * MINUTE_MS) },
        },
      },
      select: { id: true, appointmentId: true },
    }),
  ]);
  const stale = [...guestMissed, ...practitionerMissed];
  if (!stale.length) return;

  await prisma.$transaction([
    prisma.consultation.updateMany({
      where: { id: { in: stale.map((item) => item.id) }, status: { in: ["BOOKED", "WAITING_ROOM", "PRACTITIONER_DELAYED"] } },
      data: { status: "MISSED" },
    }),
    prisma.appointment.updateMany({
      where: { id: { in: stale.map((item) => item.appointmentId) } },
      data: { status: "MISSED" },
    }),
  ]);
}

async function findOwned(guest, consultationId) {
  await settleStatuses({ guestId: guest.id });
  const consultation = await prisma.consultation.findFirst({
    where: { id: consultationId, guestId: guest.id },
    include: consultationInclude,
  });
  if (!consultation) throw notFound();
  return consultation;
}

async function findProgramme(guestId, type) {
  const programme = await prisma.programme.findUnique({ where: { guestId_type: { guestId, type } } });
  if (!programme) throw new AppError(404, "NOT_FOUND", "We couldn't find that programme.");
  return programme;
}

function parseStart(startsAt, now = new Date()) {
  const start = new Date(startsAt);
  const { from, to } = bookingWindow(now);
  if (start < from || start > to) {
    throw new AppError(
      422,
      "SLOT_UNAVAILABLE",
      `Consultations can be booked from ${CONSULTATION_RULES.minNoticeHours} hours to ${CONSULTATION_RULES.horizonDays} days ahead.`,
      { field: "startsAt" },
    );
  }
  return start;
}

async function preferredPractitioner(tx, programme) {
  if (programme.responsibleStaffId) return programme.responsibleStaffId;
  const previous = await tx.consultation.findFirst({
    where: { programmeId: programme.id, practitionerId: { not: null }, status: "COMPLETED" },
    orderBy: { appointment: { startsAt: "desc" } },
    select: { practitionerId: true },
  });
  return previous?.practitionerId ?? null;
}

async function claimPractitioner(tx, role, start, { excludeConsultationId, preferredId }) {
  const staff = await tx.staffUser.findMany({
    where: { role, active: true, publicProfile: true },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  for (const { id } of staff) await lock(tx, `consultation-practitioner:${id}`);

  const practitioners = await loadPractitioners(tx, role, { from: start, to: start }, { excludeConsultationId });
  const window = { from: start, to: start };
  const free = buildSlots(practitioners, window).get(start.toISOString());
  if (!free?.size) {
    const offered = buildSlots(
      practitioners.map((practitioner) => ({ ...practitioner, bookings: [] })),
      window,
    ).has(start.toISOString());
    throw offered
      ? new AppError(409, "SLOT_TAKEN", "That time has just been taken. Please choose another.", { field: "startsAt" })
      : new AppError(422, "SLOT_UNAVAILABLE", "That time isn't available. Please choose another.", { field: "startsAt" });
  }
  return preferredId && free.has(preferredId) ? preferredId : [...free][0];
}

function assertChangeable(consultation, now = new Date()) {
  if (consultation.status !== "BOOKED") {
    throw new AppError(409, "NOT_CHANGEABLE", "This consultation can no longer be changed.");
  }
  if (now >= changeDeadline(consultation.appointment.startsAt)) {
    throw new AppError(
      409,
      "CHANGE_CUTOFF_PASSED",
      `Changes within ${CONSULTATION_RULES.changeCutoffHours} hours of your consultation are arranged by the Concierge Desk.`,
    );
  }
}

const formatWhen = (date, guest) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: guest.timezone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);

const NOTICES = {
  booked: (name, when) => ({
    title: "Your consultation is confirmed",
    subject: "Your HELIXA consultation is confirmed",
    text: `Your HELIXA ${name} consultation is confirmed for ${when}. You can join from the HELIXA website or app from 10 minutes before.`,
  }),
  rescheduled: (name, when) => ({
    title: "Your consultation has moved",
    subject: "Your HELIXA consultation has a new time",
    text: `Your HELIXA ${name} consultation is now on ${when}. You can join from the HELIXA website or app from 10 minutes before.`,
  }),
  cancelled: (name, when) => ({
    title: "Your consultation is cancelled",
    subject: "Your HELIXA consultation is cancelled",
    text: `Your HELIXA ${name} consultation on ${when} has been cancelled. You can book a new time from the HELIXA website or app.`,
  }),
};

async function notifyChange(guest, consultation, event) {
  const name = PROGRAMMES[consultation.programme.type].title.replace("™", "");
  const notice = NOTICES[event](name, formatWhen(consultation.appointment.startsAt, guest));
  try {
    await notifyGuest(guest, {
      category: "APPOINTMENTS",
      type: `consultation.${event}`,
      title: notice.title,
      deepLink: `/consultations/${consultation.id}`,
      payload: { consultationId: consultation.id },
      email: {
        subject: notice.subject,
        content: {
          heading: notice.title,
          paragraphs: [notice.text],
          action: { label: "View your consultation", url: `${env.FRONTEND_ORIGIN}/consultations/${consultation.id}` },
        },
      },
    });
  } catch (error) {
    console.error(`Consultation ${event} notification failed:`, error.message);
  }
}

export async function getConsultationsHub(guest) {
  await settleStatuses({ guestId: guest.id });
  const consultations = await prisma.consultation.findMany({
    where: { guestId: guest.id },
    include: consultationInclude,
    orderBy: { appointment: { startsAt: "desc" } },
  });
  const ofProgramme = (type) => consultations.filter((consultation) => consultation.programme.type === type);

  const tracks = PROGRAMME_TYPES.map((type) => ({
    programme: type,
    active: ofProgramme(type).find((consultation) => ACTIVE_CONSULTATION_STATUSES.includes(consultation.status)) ?? null,
    initialCompleted: ofProgramme(type).some(
      (consultation) => consultation.kind === "INITIAL" && consultation.status === "COMPLETED",
    ),
  }));

  return {
    tracks,
    history: consultations.filter((consultation) => !ACTIVE_CONSULTATION_STATUSES.includes(consultation.status)),
    routeConfirmationDue: tracks.every((track) => track.initialCompleted) && guest.routeStatus === "SELECTED",
  };
}

export async function listAvailableSlots(guest, { programme, timezone, consultationId }) {
  let programmeType = programme;
  if (consultationId) {
    const consultation = await findOwned(guest, consultationId);
    assertChangeable(consultation);
    programmeType = consultation.programme.type;
  }
  if (!programmeType) throw new AppError(400, "VALIDATION_ERROR", "Choose a programme.", { field: "programme" });

  const window = bookingWindow();
  const practitioners = await loadPractitioners(prisma, PROGRAMMES[programmeType].role, window, {
    excludeConsultationId: consultationId,
  });
  const timeZone = timezone ?? guest.timezone;
  return {
    programme: programmeType,
    timezone: timeZone,
    durationMinutes: CONSULTATION_RULES.durationMinutes,
    days: groupByLocalDate(buildSlots(practitioners, window), timeZone),
  };
}

export async function bookConsultation(guest, { programme, startsAt, purpose }, context) {
  const config = PROGRAMMES[programme];
  const start = parseStart(startsAt);
  const programmeRow = await findProgramme(guest.id, programme);
  await settleStatuses({ guestId: guest.id });

  const consultation = await prisma.$transaction(
    async (tx) => {
      await lock(tx, `consultation-guest:${guest.id}`);
      const [active, completedInitial] = await Promise.all([
        tx.consultation.findFirst({
          where: { programmeId: programmeRow.id, status: { in: ACTIVE_CONSULTATION_STATUSES } },
          select: { id: true },
        }),
        tx.consultation.findFirst({
          where: { programmeId: programmeRow.id, kind: "INITIAL", status: "COMPLETED" },
          select: { id: true },
        }),
      ]);
      if (active) {
        throw new AppError(
          409,
          "ALREADY_BOOKED",
          `You already have a ${config.title} consultation booked. You can reschedule it instead.`,
        );
      }

      const practitionerId = await claimPractitioner(tx, config.role, start, {
        preferredId: await preferredPractitioner(tx, programmeRow),
      });

      const created = await tx.consultation.create({
        data: {
          guest: { connect: { id: guest.id } },
          programme: { connect: { id: programmeRow.id } },
          practitioner: { connect: { id: practitionerId } },
          kind: completedInitial ? "FOLLOW_UP" : "INITIAL",
          status: "BOOKED",
          purposeEnc: purpose ? encryptBytes(Buffer.from(purpose, "utf8")) : null,
          appointment: {
            create: {
              guest: { connect: { id: guest.id } },
              category: "CONSULTATION",
              status: "CONFIRMED",
              title: config.appointmentTitle,
              startsAt: start,
              endsAt: consultationEnd(start),
              timezone: guest.timezone,
              locationName: "Video consultation",
              responsibleTeam: config.title,
            },
          },
        },
        include: consultationInclude,
      });
      await audit(tx, guest, "consultation.booked", created.id, context, { startsAt: start.toISOString() });
      return created;
    },
    { timeout: 15_000 },
  );

  await notifyChange(guest, consultation, "booked");
  return consultation;
}

export async function getConsultation(guest, consultationId) {
  return findOwned(guest, consultationId);
}

export async function rescheduleConsultation(guest, consultationId, { startsAt }, context) {
  const current = await findOwned(guest, consultationId);
  assertChangeable(current);
  if (current.rescheduleCount >= CONSULTATION_RULES.maxReschedules) {
    throw new AppError(
      409,
      "RESCHEDULE_LIMIT",
      `A consultation can be moved ${CONSULTATION_RULES.maxReschedules} times. Please contact the Concierge Desk to change it again.`,
    );
  }
  const start = parseStart(startsAt);
  if (start.getTime() === current.appointment.startsAt.getTime()) {
    throw new AppError(422, "SAME_TIME", "Please choose a different time.", { field: "startsAt" });
  }

  const consultation = await prisma.$transaction(
    async (tx) => {
      await lock(tx, `consultation-guest:${guest.id}`);
      const practitionerId = await claimPractitioner(tx, PROGRAMMES[current.programme.type].role, start, {
        excludeConsultationId: current.id,
        preferredId: current.practitionerId,
      });
      const { count } = await tx.consultation.updateMany({
        where: { id: current.id, status: "BOOKED", rescheduleCount: current.rescheduleCount },
        data: { practitionerId, rescheduleCount: { increment: 1 } },
      });
      if (count !== 1) throw new AppError(409, "NOT_CHANGEABLE", "This consultation changed meanwhile. Please refresh.");
      await tx.appointment.update({
        where: { id: current.appointmentId },
        data: { startsAt: start, endsAt: consultationEnd(start) },
      });
      await audit(tx, guest, "consultation.rescheduled", current.id, context, {
        from: current.appointment.startsAt.toISOString(),
        to: start.toISOString(),
      });
      return tx.consultation.findUniqueOrThrow({ where: { id: current.id }, include: consultationInclude });
    },
    { timeout: 15_000 },
  );

  await notifyChange(guest, consultation, "rescheduled");
  return consultation;
}

export async function cancelConsultation(guest, consultationId, context) {
  const current = await findOwned(guest, consultationId);
  assertChangeable(current);

  const consultation = await prisma.$transaction(async (tx) => {
    const { count } = await tx.consultation.updateMany({
      where: { id: current.id, status: "BOOKED" },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelledBy: "GUEST" },
    });
    if (count !== 1) throw new AppError(409, "NOT_CHANGEABLE", "This consultation changed meanwhile. Please refresh.");
    await tx.appointment.update({ where: { id: current.appointmentId }, data: { status: "CANCELLED" } });
    await audit(tx, guest, "consultation.cancelled", current.id, context);
    return tx.consultation.findUniqueOrThrow({ where: { id: current.id }, include: consultationInclude });
  });

  await notifyChange(guest, consultation, "cancelled");
  return consultation;
}

function assertJoinable(consultation, now = new Date()) {
  if (!JOINABLE_STATUSES.includes(consultation.status)) {
    throw new AppError(409, "NOT_JOINABLE", "This consultation isn't open to join.");
  }
  if (now < joinOpensAt(consultation.appointment.startsAt)) {
    throw new AppError(
      409,
      "TOO_EARLY",
      `You can join from ${CONSULTATION_RULES.joinOpensMinutesBefore} minutes before your consultation.`,
    );
  }
  if (now > consultation.appointment.endsAt) {
    throw new AppError(409, "VISIT_ENDED", "This consultation has ended.");
  }
}

export async function joinConsultation(guest, consultationId, context) {
  const current = await findOwned(guest, consultationId);
  assertJoinable(current);

  if (!current.videoRoomId) {
    const roomId = await createVideoRoom(current.id);
    await prisma.consultation.updateMany({
      where: { id: current.id, videoRoomId: null },
      data: { videoRoomId: roomId, videoProvider: videoProviderName() },
    });
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.consultation.updateMany({ where: { id: current.id, guestJoinedAt: null }, data: { guestJoinedAt: now } }),
    prisma.consultation.updateMany({ where: { id: current.id, status: "BOOKED" }, data: { status: "WAITING_ROOM" } }),
    audit(prisma, guest, "consultation.joined", current.id, context),
  ]);

  const consultation = await prisma.consultation.findUniqueOrThrow({
    where: { id: current.id },
    include: consultationInclude,
  });
  const video = await createJoinCredentials({
    roomId: consultation.videoRoomId,
    role: "guest",
    displayName: guest.fullName,
    expiresAt: new Date(consultation.appointment.endsAt.getTime() + 30 * MINUTE_MS),
  });
  return { consultation, video };
}

export async function requestPhoneFallback(guest, consultationId, context) {
  const current = await findOwned(guest, consultationId);
  assertJoinable(current);

  if (!current.phoneFallbackRequestedAt) {
    await prisma.$transaction([
      prisma.consultation.updateMany({
        where: { id: current.id, phoneFallbackRequestedAt: null },
        data: { phoneFallbackRequestedAt: new Date() },
      }),
      audit(prisma, guest, "consultation.phone_fallback_requested", current.id, context),
    ]);
  }
  return prisma.consultation.findUniqueOrThrow({ where: { id: current.id }, include: consultationInclude });
}
