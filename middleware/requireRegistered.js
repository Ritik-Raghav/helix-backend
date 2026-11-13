import { AppError } from "../lib/errors.js";

export function requireRegistered(req, _res, next) {
  if (req.guest.onboardingStep !== "COMPLETE") {
    throw new AppError(409, "ONBOARDING_INCOMPLETE", "Please finish setting up your account first.");
  }
  next();
}
