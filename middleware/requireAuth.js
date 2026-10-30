import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { findLiveSession, SESSION_COOKIE } from "../lib/session.js";

export async function requireAuth(req, _res, next) {
  const session = await findLiveSession(prisma, req.cookies?.[SESSION_COOKIE]);

  if (!session) {
    throw new AppError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  }
  if (session.verifiedOnly) {
    throw new AppError(403, "VERIFICATION_REQUIRED", "Please verify your email and phone to continue.");
  }
  if (session.guest.status === "LOCKED") {
    throw new AppError(423, "ACCOUNT_LOCKED", "Your account is temporarily locked. Please contact the Concierge Desk.");
  }
  if (session.guest.status !== "ACTIVE") {
    throw new AppError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  }

  req.session = session;
  req.guest = session.guest;
  next();
}
