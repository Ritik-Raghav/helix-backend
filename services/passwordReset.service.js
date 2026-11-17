import { AppError } from "../lib/errors.js";
import { hashPassword, isStrongEnough } from "../lib/password.js";
import { phoneVerificationEnabled } from "../lib/phoneVerification.js";
import prisma from "../lib/prisma.js";
import { createSignedToken, readSignedToken } from "../lib/signedToken.js";
import { checkPhoneCode, CODE_MINUTES, RESEND_SECONDS, sendPhoneCode } from "./phoneVerification.service.js";

const PURPOSE = "PASSWORD_RESET";
const TOKEN = "password-reset";
const TOKEN_MINUTES = 20;

const unavailable = () =>
  new AppError(503, "RESET_UNAVAILABLE", "Resetting a password by text message isn't available yet. Please contact the Concierge Desk.");

const expired = () =>
  new AppError(410, "RESET_EXPIRED", "This reset has timed out. Please enter your email again to get a new code.");

const wrongCode = () =>
  new AppError(400, "INVALID_PHONE_CODE", "That code isn't right. Please check it and try again.", { field: "code" });

async function resettableGuest(email) {
  const guest = await prisma.guest.findUnique({ where: { email } });
  return guest && !guest.deletedAt && guest.status !== "LOCKED" && guest.phoneE164 ? guest : null;
}

function textCode(guest, context) {
  sendPhoneCode(guest, PURPOSE, context).catch((error) => {
    if (!(error instanceof AppError)) console.error("Password reset code failed:", error.message);
  });
}

export async function startPasswordReset(email, context) {
  if (!phoneVerificationEnabled()) throw unavailable();
  const guest = await resettableGuest(email);
  if (guest) textCode(guest, context);
  return {
    token: createSignedToken(TOKEN, { email }, TOKEN_MINUTES),
    resendAvailableIn: RESEND_SECONDS,
    expiresInMinutes: CODE_MINUTES,
  };
}

export async function resendPasswordReset(token, context) {
  if (!phoneVerificationEnabled()) throw unavailable();
  const data = readSignedToken(TOKEN, token);
  if (!data) throw expired();
  return startPasswordReset(data.email, context);
}

export async function completePasswordReset({ token, code, newPassword }, { ipAddress, userAgent }, now = new Date()) {
  const data = readSignedToken(TOKEN, token);
  if (!data) throw expired();
  if (!isStrongEnough(newPassword)) {
    throw new AppError(400, "PASSWORD_TOO_WEAK", "Please choose a stronger password.", { field: "newPassword" });
  }
  const guest = await resettableGuest(data.email);
  if (!guest) throw wrongCode();

  await checkPhoneCode(guest, PURPOSE, code, { ipAddress, userAgent });

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.guest.update({
      where: { id: guest.id },
      data: { passwordHash, failedLoginCount: 0, lockedUntil: null, phoneVerifiedAt: guest.phoneVerifiedAt ?? now },
    }),
    prisma.session.updateMany({ where: { guestId: guest.id, revokedAt: null }, data: { revokedAt: now } }),
    prisma.passwordResetToken.updateMany({ where: { guestId: guest.id, consumedAt: null }, data: { consumedAt: now } }),
    prisma.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "account.password_reset",
        entityType: "Guest",
        entityId: guest.id,
        ipAddress,
        userAgent,
        metadata: { channel: "sms" },
      },
    }),
  ]);
}
