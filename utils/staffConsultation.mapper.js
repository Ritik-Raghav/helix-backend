import { PROGRAMMES } from "../config/consultations.js";
import { decryptBytes } from "../lib/encryption.js";
import { readNote } from "../services/staffConsultation.service.js";

const iso = (date) => date?.toISOString() ?? null;
const decryptText = (payload) => (payload ? decryptBytes(payload).toString("utf8") : null);

function ageOn(dateOfBirth, now = new Date()) {
  let age = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (now.getUTCMonth() === dateOfBirth.getUTCMonth() && now.getUTCDate() < dateOfBirth.getUTCDate());
  return beforeBirthday ? age - 1 : age;
}

export function toStaffConsultationRow(consultation) {
  return {
    id: consultation.id,
    programme: consultation.programme.type,
    programmeTitle: PROGRAMMES[consultation.programme.type].title,
    kind: consultation.kind,
    status: consultation.status,
    startsAt: iso(consultation.appointment.startsAt),
    endsAt: iso(consultation.appointment.endsAt),
    guest: { id: consultation.guest.id, fullName: consultation.guest.fullName, countryCode: consultation.guest.countryCode },
    practitioner: consultation.practitioner && { id: consultation.practitioner.id, fullName: consultation.practitioner.fullName },
    guestJoinedAt: iso(consultation.guestJoinedAt),
    practitionerJoinedAt: iso(consultation.practitionerJoinedAt),
    phoneFallbackRequestedAt: iso(consultation.phoneFallbackRequestedAt),
    hasNote: Boolean(consultation.purposeEnc),
    notesShared: Boolean(consultation.outcomeApprovedAt),
  };
}

export const toStaffConsultationList = ({ items, counts }) => ({ items: items.map(toStaffConsultationRow), counts });

export function toStaffConsultationDetail({ consultation, note, history, reports, staff }) {
  const { guest } = consultation;
  return {
    ...toStaffConsultationRow(consultation),
    isMine: consultation.practitionerId === staff.id,
    guest: {
      id: guest.id,
      fullName: guest.fullName,
      email: guest.email,
      phone: guest.phoneE164,
      age: ageOn(guest.dateOfBirth),
      countryCode: guest.countryCode,
      timezone: guest.timezone,
      route: guest.route?.toLowerCase().replace("_", "-") ?? null,
    },
    purpose: decryptText(consultation.purposeEnc),
    preparation: PROGRAMMES[consultation.programme.type].preparation,
    startedAt: iso(consultation.startedAt),
    endedAt: iso(consultation.endedAt),
    cancelledAt: iso(consultation.cancelledAt),
    notes: {
      text: readNote(note),
      status: note?.status ?? null,
      savedAt: iso(note?.updatedAt),
      sharedAt: iso(consultation.outcomeApprovedAt),
    },
    history: history.map((item) => ({
      id: item.id,
      programme: item.programme.type,
      status: item.status,
      startsAt: iso(item.appointment.startsAt),
      practitionerName: item.practitioner?.fullName ?? null,
    })),
    reports: reports.map((report) => ({
      id: report.id,
      title: report.title,
      type: report.type,
      receivedAt: iso(report.receivedAt),
      reviewStatus: report.reviewStatus,
    })),
  };
}
