import { ACTIVE_CONSULTATION_STATUSES, CONSULTATION_RULES } from "../config/consultations.js";
import { addDays, isoWeekday, localDateOf, zonedToUtc } from "../lib/zonedTime.js";

const MINUTE_MS = 60_000;
const BLOCK_MS = CONSULTATION_RULES.slotMinutes * MINUTE_MS;
const DURATION_MS = CONSULTATION_RULES.durationMinutes * MINUTE_MS;

export function bookingWindow(now = new Date()) {
  return {
    from: new Date(now.getTime() + CONSULTATION_RULES.minNoticeHours * 60 * MINUTE_MS),
    to: new Date(now.getTime() + CONSULTATION_RULES.horizonDays * 24 * 60 * MINUTE_MS),
  };
}

export const consultationEnd = (startsAt) => new Date(startsAt.getTime() + DURATION_MS);

const isoDate = (date) => date?.toISOString().slice(0, 10);

function appliesOn(row, localDate) {
  const from = isoDate(row.validFrom);
  const until = isoDate(row.validUntil);
  return isoWeekday(localDate) === row.weekday && (!from || localDate >= from) && (!until || localDate <= until);
}

const overlapsAny = (start, end, ranges) => ranges.some((range) => start < range.end && range.start < end);

function busyRanges(practitioner) {
  return [
    ...practitioner.timeOff.map((block) => ({ start: block.startsAt.getTime(), end: block.endsAt.getTime() })),
    ...practitioner.bookings.map((startsAt) => ({ start: startsAt.getTime(), end: startsAt.getTime() + BLOCK_MS })),
  ];
}

export function buildSlots(practitioners, { from, to }) {
  const slots = new Map();
  for (const practitioner of practitioners) {
    const busy = busyRanges(practitioner);
    for (const row of practitioner.availability) {
      const lastDate = addDays(localDateOf(to, row.timezone), 1);
      for (let date = addDays(localDateOf(from, row.timezone), -1); date <= lastDate; date = addDays(date, 1)) {
        if (!appliesOn(row, date)) continue;
        for (
          let minute = row.startMinute;
          minute + CONSULTATION_RULES.durationMinutes <= row.endMinute;
          minute += CONSULTATION_RULES.slotMinutes
        ) {
          const start = zonedToUtc(date, minute, row.timezone)?.getTime();
          if (start === undefined || start < from.getTime() || start > to.getTime()) continue;
          if (overlapsAny(start, start + BLOCK_MS, busy)) continue;
          const key = new Date(start).toISOString();
          if (!slots.has(key)) slots.set(key, new Set());
          slots.get(key).add(practitioner.id);
        }
      }
    }
  }
  return slots;
}

export const candidateFilter = ({ onlyId, excludeId } = {}) => {
  if (onlyId) return { id: onlyId };
  return excludeId ? { id: { not: excludeId } } : {};
};

export async function loadPractitioners(db, role, { from, to }, { excludeConsultationId, ...candidates } = {}) {
  const spanStart = new Date(from.getTime() - BLOCK_MS);
  const spanEnd = new Date(to.getTime() + BLOCK_MS);
  const staff = await db.staffUser.findMany({
    where: { role, active: true, publicProfile: true, availability: { some: {} }, ...candidateFilter(candidates) },
    orderBy: { id: "asc" },
    select: {
      id: true,
      availability: true,
      timeOff: { where: { endsAt: { gt: spanStart }, startsAt: { lt: spanEnd } } },
      consultations: {
        where: {
          status: { in: ACTIVE_CONSULTATION_STATUSES },
          appointment: { startsAt: { gte: spanStart, lt: spanEnd } },
          ...(excludeConsultationId ? { id: { not: excludeConsultationId } } : {}),
        },
        select: { appointment: { select: { startsAt: true } } },
      },
    },
  });
  return staff.map(({ consultations, ...practitioner }) => ({
    ...practitioner,
    bookings: consultations.map((consultation) => consultation.appointment.startsAt),
  }));
}

export function groupByLocalDate(slots, timeZone) {
  const days = new Map();
  for (const startsAt of [...slots.keys()].sort()) {
    const start = new Date(startsAt);
    const date = localDateOf(start, timeZone);
    if (!days.has(date)) days.set(date, []);
    days.get(date).push({ startsAt, endsAt: consultationEnd(start).toISOString() });
  }
  return [...days].map(([date, times]) => ({ date, slots: times }));
}
