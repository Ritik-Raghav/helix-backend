import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { findLiveSession, readSessionToken } from "../lib/session.js";

export async function requirePendingSession(req, _res, next) {
  const session = await findLiveSession(prisma, readSessionToken(req));
  if (!session || !["PENDING_VERIFICATION", "ACTIVE"].includes(session.guest.status)) {
    throw new AppError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  }
  req.session = session;
  req.guest = session.guest;
  next();
}
