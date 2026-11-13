import { PROGRAMMES } from "../config/consultations.js";
import { env } from "../config/env.js";

const GROUPS = {
  PHLEBOTOMY: "diagnostic",
  SCAN: "diagnostic",
  ONBOARD_DIAGNOSTIC: "diagnostic",
  CONSULTATION: "consultation",
  THERAPY: "therapy",
  REMINDER: "reminder",
  VOYAGE_ACTIVITY: "voyage",
  EXCURSION: "excursion",
};

const iso = (date) => date?.toISOString() ?? null;

function linkFor(item) {
  if (item.consultation) return { kind: "consultation", id: item.consultation.id };
  if (item.category === "PHLEBOTOMY" && item.order) return { kind: "bloodTest", id: item.order.id };
  return null;
}

function preparationOf(item) {
  if (item.consultation) return PROGRAMMES[item.consultation.programme.type].preparation;
  return Array.isArray(item.preparation) ? item.preparation.filter((step) => typeof step === "string") : [];
}

export function toScheduleItem(item) {
  return {
    id: item.id,
    group: GROUPS[item.category],
    category: item.category.toLowerCase(),
    title: item.title,
    startsAt: iso(item.startsAt),
    endsAt: iso(item.endsAt),
    timezone: item.timezone,
    status: item.status.toLowerCase(),
    locationName: item.locationName,
    programme: item.consultation?.programme.type ?? null,
    practitionerName: item.consultation?.practitioner?.fullName ?? null,
    hasPreparation: preparationOf(item).length > 0,
    changed: item.changes.length > 0,
    link: linkFor(item),
  };
}

export const toSchedule = ({ items, pendingChanges }) => ({ items: items.map(toScheduleItem), pendingChanges });

export function toScheduleDetail(item) {
  const details = item.locationDetails && typeof item.locationDetails === "object" ? item.locationDetails : {};
  return {
    ...toScheduleItem(item),
    description: item.description,
    location: {
      name: item.locationName,
      address: [details.address, details.postcode].filter(Boolean).join(", ") || null,
      meetingPoint: details.meetingPoint ?? null,
    },
    responsibleTeam: item.responsibleTeam,
    assignee: item.assigneeName ? { name: item.assigneeName, phone: item.assigneePhone } : null,
    preparation: preparationOf(item),
    included: item.included,
    price: item.priceMinor != null && item.currency ? { minor: item.priceMinor, currency: item.currency } : null,
    reference: item.referenceCode,
    changes: item.changes.map((change) => ({
      id: change.id,
      previousStartsAt: iso(change.previousStartsAt),
      newStartsAt: iso(change.newStartsAt),
      previousLocation: change.previousLocation,
      newLocation: change.newLocation,
      reason: change.reason,
      changedAt: iso(change.createdAt),
    })),
  };
}

const icsDate = (date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (text) => String(text).replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

function fold(line) {
  const parts = [];
  for (let rest = line; rest.length; rest = rest.slice(73)) parts.push(rest.slice(0, 73));
  return parts.join("\r\n ");
}

export function toIcs(item) {
  const link = linkFor(item);
  const path = link?.kind === "consultation" ? `/consultations/${link.id}` : link?.kind === "bloodTest" ? `/orders/blood-test/${link.id}` : "/schedule";
  const url = `${env.FRONTEND_ORIGIN}${path}`;
  const where = item.category === "CONSULTATION" ? "HELIXA video consultation" : item.locationName;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HELIXA//Schedule//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${item.id}@helixa`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(item.startsAt)}`,
    `DTEND:${icsDate(item.endsAt)}`,
    `SUMMARY:${icsText(`HELIXA: ${item.title}`)}`,
    where ? `LOCATION:${icsText(where)}` : null,
    `DESCRIPTION:${icsText(`Details and changes: ${url}`)}`,
    `URL:${url}`,
    `STATUS:${item.status === "CANCELLED" ? "CANCELLED" : "CONFIRMED"}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(item.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
