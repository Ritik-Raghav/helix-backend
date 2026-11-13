import { joinOpensAt } from "../services/consultation.service.js";

const PROGRAMME = { CELLULAR_ADVANTAGE: "cellular-advantage", SACRED_VITALITY: "sacred-vitality" };

const isoDateTime = (date) => (date ? date.toISOString() : null);

export function toDashboard(guest, { bloodTest, ring, programmes, review, unreadNotifications, consultations }) {
  const next = consultations[0];
  return {
    firstName: guest.fullName.trim().split(/\s+/)[0],
    diagnostics: {
      bloodTest: bloodTest && {
        id: bloodTest.id,
        reference: bloodTest.referenceCode,
        status: bloodTest.status.toLowerCase(),
        panelName: bloodTest.bloodTestDetails?.panelName ?? bloodTest.title,
        labOrderNumber: bloodTest.externalRef,
        orderedAt: isoDateTime(bloodTest.orderedAt),
        reportId: bloodTest.reports?.[0]?.id ?? null,
      },
      ring: ring && {
        id: ring.id,
        reference: ring.referenceCode,
        status: ring.status.toLowerCase(),
        size: ring.ringDetails?.size ?? null,
        sizingKit: ring.ringDetails?.sizingKitRequested ?? false,
        orderedAt: isoDateTime(ring.orderedAt),
      },
    },
    programmes: programmes.map((programme) => ({
      type: PROGRAMME[programme.type],
      status: programme.status.toLowerCase(),
      nextReviewAt: isoDateTime(programme.nextReviewAt),
    })),
    review: { status: review.toLowerCase() },
    consultations: {
      upcoming: consultations.length,
      next: next && {
        id: next.id,
        programme: PROGRAMME[next.programme.type],
        status: next.status.toLowerCase(),
        startsAt: next.appointment.startsAt.toISOString(),
        joinOpensAt: joinOpensAt(next.appointment.startsAt).toISOString(),
        practitionerName: next.practitioner?.fullName ?? null,
      },
    },
    unreadNotifications,
  };
}
