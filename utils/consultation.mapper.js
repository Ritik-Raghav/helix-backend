import { ACTIVE_CONSULTATION_STATUSES, CONSULTATION_RULES, PROGRAMMES } from "../config/consultations.js";
import { decryptBytes } from "../lib/encryption.js";
import { changeDeadline, joinOpensAt } from "../services/consultation.service.js";
import { publicPhotoPath } from "./practitioner.mapper.js";

const decryptText = (payload) => (payload ? decryptBytes(payload).toString("utf8") : null);

const missedBy = (consultation) => {
  if (consultation.status !== "MISSED") return null;
  return consultation.guestJoinedAt && !consultation.practitionerJoinedAt ? "practitioner" : "guest";
};

const toPractitionerSummary = (practitioner) =>
  practitioner
    ? { id: practitioner.id, name: practitioner.fullName, title: practitioner.title, photoUrl: publicPhotoPath(practitioner) }
    : null;

export function toConsultationSummary(consultation, now = new Date()) {
  const { appointment, programme, practitioner } = consultation;
  const config = PROGRAMMES[programme.type];
  const active = ACTIVE_CONSULTATION_STATUSES.includes(consultation.status);
  const opensAt = joinOpensAt(appointment.startsAt);
  const deadline = changeDeadline(appointment.startsAt);
  const reschedulesLeft = Math.max(0, CONSULTATION_RULES.maxReschedules - consultation.rescheduleCount);

  return {
    id: consultation.id,
    programme: programme.type,
    programmeTitle: config.title,
    practitionerType: config.practitionerType,
    kind: consultation.kind,
    status: consultation.status,
    missedBy: missedBy(consultation),
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    durationMinutes: Math.round((appointment.endsAt - appointment.startsAt) / 60_000),
    practitioner: toPractitionerSummary(practitioner),
    join: {
      opensAt: opensAt.toISOString(),
      closesAt: appointment.endsAt.toISOString(),
      available: active && now >= opensAt && now <= appointment.endsAt,
    },
    change: {
      deadline: deadline.toISOString(),
      canReschedule: consultation.status === "BOOKED" && now < deadline && reschedulesLeft > 0,
      canCancel: consultation.status === "BOOKED" && now < deadline,
      reschedulesLeft,
    },
    phoneFallbackRequestedAt: consultation.phoneFallbackRequestedAt?.toISOString() ?? null,
    cancelledAt: consultation.cancelledAt?.toISOString() ?? null,
  };
}

export function toConsultationDetail(consultation, now = new Date()) {
  const approved = Boolean(consultation.outcomeApprovedAt && consultation.approvedOutcomeEnc);
  return {
    ...toConsultationSummary(consultation, now),
    purpose: decryptText(consultation.purposeEnc),
    preparation: PROGRAMMES[consultation.programme.type].preparation,
    outcome: approved
      ? { text: decryptText(consultation.approvedOutcomeEnc), approvedAt: consultation.outcomeApprovedAt.toISOString() }
      : null,
  };
}

export function toConsultationsHub({ tracks, history, routeConfirmationDue }, now = new Date()) {
  return {
    rules: {
      durationMinutes: CONSULTATION_RULES.durationMinutes,
      changeCutoffHours: CONSULTATION_RULES.changeCutoffHours,
      maxReschedules: CONSULTATION_RULES.maxReschedules,
      joinOpensMinutesBefore: CONSULTATION_RULES.joinOpensMinutesBefore,
      missedAfterMinutes: CONSULTATION_RULES.missedAfterMinutes,
    },
    tracks: tracks.map((track) => ({
      programme: track.programme,
      programmeTitle: PROGRAMMES[track.programme].title,
      practitionerType: PROGRAMMES[track.programme].practitionerType,
      initialCompleted: track.initialCompleted,
      active: track.active ? toConsultationSummary(track.active, now) : null,
      previous: track.previous
        ? {
            consultationId: track.previous.id,
            startsAt: track.previous.appointment.startsAt.toISOString(),
            practitioner: toPractitionerSummary(track.previous.practitioner),
          }
        : null,
    })),
    history: history.map((consultation) => toConsultationSummary(consultation, now)),
    routeConfirmationDue,
  };
}

const maskPhone = (phone) => `${phone.slice(0, 3)} ••• ${phone.slice(-3)}`;

export const toJoinResponse = ({ consultation, video }) => ({
  consultation: toConsultationDetail(consultation),
  video,
});

export const toPhoneFallbackResponse = (consultation, guest) => ({
  consultation: toConsultationDetail(consultation),
  phone: maskPhone(guest.phoneE164),
});
