import { AppError } from "../lib/errors.js";
import { hashPassword, isStrongEnough, verifyPassword } from "../lib/password.js";
import prisma from "../lib/prisma.js";
import { assertPassword, audit } from "./profile.service.js";

const SESSION_LIMIT = 20;

const liveSessions = (guestId, now = new Date()) => ({
  guestId,
  revokedAt: null,
  verifiedOnly: false,
  expiresAt: { gt: now },
});

export function listSessions(guest) {
  return prisma.session.findMany({
    where: liveSessions(guest.id),
    orderBy: { lastSeenAt: "desc" },
    take: SESSION_LIMIT,
  });
}

export async function revokeSessionById(guest, currentSessionId, sessionId, context) {
  if (sessionId === currentSessionId) {
    throw new AppError(409, "CURRENT_SESSION", "To end this session, sign out instead.");
  }
  const { count } = await prisma.session.updateMany({
    where: { id: sessionId, ...liveSessions(guest.id) },
    data: { revokedAt: new Date() },
  });
  if (!count) throw new AppError(404, "NOT_FOUND", "That session has already ended.");
  await audit(prisma, guest, "session.revoked", context, null, { type: "Session", id: sessionId });
}

export async function revokeOtherSessions(guest, currentSessionId, context) {
  const { count } = await prisma.session.updateMany({
    where: { ...liveSessions(guest.id), id: { not: currentSessionId } },
    data: { revokedAt: new Date() },
  });
  await audit(prisma, guest, "session.revoked_others", context, { count });
  return count;
}

export async function changePassword(guest, currentSessionId, { currentPassword, newPassword }, context) {
  await assertPassword(guest, currentPassword);
  if (!isStrongEnough(newPassword)) {
    throw new AppError(400, "PASSWORD_TOO_WEAK", "Please choose a stronger password.", { field: "newPassword" });
  }
  if (await verifyPassword(guest.passwordHash, newPassword)) {
    throw new AppError(400, "PASSWORD_UNCHANGED", "Choose a password you haven't used here before.", {
      field: "newPassword",
    });
  }
  const passwordHash = await hashPassword(newPassword);
  const now = new Date();
  await prisma.$transaction([
    prisma.guest.update({ where: { id: guest.id }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } }),
    prisma.session.updateMany({
      where: { ...liveSessions(guest.id, now), id: { not: currentSessionId } },
      data: { revokedAt: now },
    }),
    prisma.passwordResetToken.updateMany({ where: { guestId: guest.id, consumedAt: null }, data: { consumedAt: now } }),
    audit(prisma, guest, "account.password_changed", context),
  ]);
}
