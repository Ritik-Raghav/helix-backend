import { publicUrl } from "../lib/storage.js";

const PROGRAMME_BY_ROLE = { CLINICIAN: "CELLULAR_ADVANTAGE", PRACTITIONER: "SACRED_VITALITY" };

const version = (practitioner) => practitioner.photoUpdatedAt?.getTime() ?? 0;

export const publicPhotoPath = (practitioner) =>
  practitioner.photoKey && practitioner.publicProfile && practitioner.active
    ? (publicUrl(practitioner.photoKey) ?? `/practitioners/${practitioner.id}/photo?v=${version(practitioner)}`)
    : null;

const staffPhotoPath = (practitioner) =>
  practitioner.photoKey
    ? (publicUrl(practitioner.photoKey) ?? `/admin/practitioners/${practitioner.id}/photo?v=${version(practitioner)}`)
    : null;

const clock = (minute) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

const weeklyMinutes = (availability) =>
  availability.reduce((total, window) => total + (window.endMinute - window.startMinute), 0);

export function toPractitionerRow(practitioner) {
  return {
    id: practitioner.id,
    fullName: practitioner.fullName,
    email: practitioner.email,
    role: practitioner.role,
    programme: PROGRAMME_BY_ROLE[practitioner.role],
    title: practitioner.title,
    active: practitioner.active,
    publicProfile: practitioner.publicProfile,
    photoUrl: staffPhotoPath(practitioner),
    weeklyHours: Math.round((weeklyMinutes(practitioner.availability) / 60) * 10) / 10,
    upcomingConsultations: practitioner._count.consultations,
    updatedAt: practitioner.updatedAt.toISOString(),
  };
}

export function toPractitionerDetail(practitioner) {
  return {
    ...toPractitionerRow(practitioner),
    bio: practitioner.bio,
    qualifications: practitioner.qualifications,
    specialties: practitioner.specialties,
    languages: practitioner.languages,
    timezone: practitioner.timezone,
    canSignIn: Boolean(practitioner.passwordHash && practitioner.totpSecretEnc),
    hours: practitioner.availability.map((window) => ({
      id: window.id,
      weekday: window.weekday,
      start: clock(window.startMinute),
      end: clock(window.endMinute),
    })),
    timeOff: practitioner.timeOff.map((block) => ({
      id: block.id,
      startsAt: block.startsAt.toISOString(),
      endsAt: block.endsAt.toISOString(),
      reason: block.reason,
    })),
  };
}

export const toPractitionerList = ({ items, counts }) => ({ items: items.map(toPractitionerRow), counts });

export function toPublicPractitioner(practitioner) {
  return {
    id: practitioner.id,
    name: practitioner.fullName,
    title: practitioner.title,
    programme: PROGRAMME_BY_ROLE[practitioner.role],
    bio: practitioner.bio,
    qualifications: practitioner.qualifications,
    specialties: practitioner.specialties,
    languages: practitioner.languages,
    photoUrl: publicPhotoPath(practitioner),
    bookable: practitioner.availability.length > 0,
  };
}
