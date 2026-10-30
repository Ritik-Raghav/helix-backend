import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { toDbRoute } from "../utils/guest.mapper.js";

const STEP_ORDER = ["ACCOUNT", "ROUTE", "CONSENT", "ASSESSMENT", "DIAGNOSTICS", "PAYMENT", "COMPLETE"];

const isBefore = (step, other) => STEP_ORDER.indexOf(step) < STEP_ORDER.indexOf(other);

export function progressAfterCompleting(guest, step) {
  const next = STEP_ORDER[STEP_ORDER.indexOf(step) + 1];
  return {
    onboardingCompleted: guest.onboardingCompleted.includes(step)
      ? guest.onboardingCompleted
      : [...guest.onboardingCompleted, step],
    onboardingStep: isBefore(guest.onboardingStep, next) ? next : guest.onboardingStep,
  };
}

export async function selectRoute(guest, apiRoute, { ipAddress, userAgent }) {
  if (guest.onboardingStep === "COMPLETE") {
    throw new AppError(409, "ROUTE_LOCKED", "Your route can now only be changed by request.", { field: "route" });
  }

  const route = toDbRoute(apiRoute);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.guest.update({
      where: { id: guest.id },
      data: { route, routeStatus: "SELECTED", ...progressAfterCompleting(guest, "ROUTE") },
    });

    if (guest.route !== route) {
      await tx.auditEvent.create({
        data: {
          actorType: "GUEST",
          actorId: guest.id,
          action: "guest.route_selected",
          entityType: "Guest",
          entityId: guest.id,
          ipAddress,
          userAgent,
          metadata: { route, previousRoute: guest.route },
        },
      });
    }

    return updated;
  });
}
