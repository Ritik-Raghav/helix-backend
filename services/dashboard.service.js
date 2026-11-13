import { ACTIVE_CONSULTATION_STATUSES } from "../config/consultations.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { findBloodTestOrder } from "./bloodTest.service.js";
import { findGuestBloodTest, syncBloodTestFromLab } from "./bloodTestTracking.service.js";
import { getCheckout } from "./checkout.service.js";

export function reviewStatus(reports) {
  if (!reports.length) return "AWAITING_RESULTS";
  return reports.every((report) => report.reviewStatus === "REVIEWED") ? "REVIEWED" : "REVIEW_IN_PROGRESS";
}

export async function getDashboard(guest) {
  if (guest.onboardingStep !== "COMPLETE") {
    throw new AppError(409, "ONBOARDING_INCOMPLETE", "Please finish setting up your account first.");
  }

  const bloodTest = await findBloodTestOrder(guest.id);
  if (bloodTest) await syncBloodTestFromLab(await findGuestBloodTest(guest.id, bloodTest.id));

  const [orders, programmes, reports, unreadNotifications, consultations] = await Promise.all([
    getCheckout(guest.id),
    prisma.programme.findMany({ where: { guestId: guest.id }, orderBy: { type: "asc" } }),
    prisma.report.findMany({ where: { guestId: guest.id }, select: { reviewStatus: true } }),
    prisma.notification.count({ where: { guestId: guest.id, readAt: null } }),
    prisma.consultation.findMany({
      where: {
        guestId: guest.id,
        status: { in: ACTIVE_CONSULTATION_STATUSES },
        appointment: { endsAt: { gt: new Date() } },
      },
      orderBy: { appointment: { startsAt: "asc" } },
      include: { appointment: true, programme: { select: { type: true } }, practitioner: { select: { fullName: true } } },
    }),
  ]);

  return { ...orders, programmes, review: reviewStatus(reports), unreadNotifications, consultations };
}
