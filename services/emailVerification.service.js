import { timingSafeEqual } from "node:crypto";
import { AppError } from "../lib/errors.js";
import { hashEmailCode, maskEmail, sendEmailCode } from "../lib/emailVerification.js";
import prisma from "../lib/prisma.js";
import { createSignedToken, readSignedToken } from "../lib/signedToken.js";
import { CODE_MINUTES, MAX_ATTEMPTS, MAX_SENDS_PER_HOUR, RESEND_SECONDS } from "./phoneVerification.service.js";

const SECOND = 1000;
const EMAIL_PROOF = "email-verified";
const PROOF_MINUTES = 30;
const SIGN_UP = "SIGN_UP_VERIFICATION";

const secondsUntil = (date, now) => Math.max(0, Math.ceil((date.getTime() - now.getTime()) / SECOND));

const audit = (db, action, challengeId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "SYSTEM",
      action,
      entityType: "OtpChallenge",
      entityId: challengeId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: { channel: "EMAIL", ...metadata },
    },
  });

const latestForEmail = (destination) =>
  prisma.otpChallenge.findFirst({
    where: { destination, guestId: null, purpose: SIGN_UP, channel: "EMAIL" },
    orderBy: { createdAt: "desc" },
  });

const emailTaken = () => new AppError(409, "EMAIL_TAKEN", "An account already exists with this email.", { field: "email" });

const expired = () => new AppError(410, "CODE_EXPIRED", "This code has expired. Please ask for a new one.");

const tooManyAttempts = () => new AppError(429, "TOO_MANY_ATTEMPTS", "Too many wrong codes. Please ask for a new one.");

const sameHash = (a, b) => Boolean(a && b) && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function sendAddressCode(email, context, now = new Date()) {
  const owner = await prisma.guest.findUnique({ where: { email }, select: { id: true } });
  if (owner) throw emailTaken();

  const last = await latestForEmail(email);
  const wait = last ? secondsUntil(new Date(last.createdAt.getTime() + RESEND_SECONDS * SECOND), now) : 0;
  if (wait > 0) {
    throw new AppError(429, "RESEND_TOO_SOON", `Please wait ${wait} seconds before asking for another code.`, { retryAfter: wait });
  }
  const sentLastHour = await prisma.otpChallenge.count({
    where: { destination: email, channel: "EMAIL", createdAt: { gte: new Date(now.getTime() - 60 * 60 * SECOND) } },
  });
  if (sentLastHour >= MAX_SENDS_PER_HOUR) {
    throw new AppError(429, "TOO_MANY_CODES", "Several codes were sent to this email. Please wait an hour, or contact the Concierge Desk.");
  }

  const { provider, codeHash } = await sendEmailCode(email, { minutes: CODE_MINUTES });

  await prisma.$transaction(async (tx) => {
    await tx.otpChallenge.updateMany({
      where: { destination: email, guestId: null, purpose: SIGN_UP, channel: "EMAIL", consumedAt: null },
      data: { consumedAt: now },
    });
    const created = await tx.otpChallenge.create({
      data: {
        purpose: SIGN_UP,
        channel: "EMAIL",
        provider,
        destination: email,
        codeHash,
        expiresAt: new Date(now.getTime() + CODE_MINUTES * 60 * SECOND),
      },
    });
    await audit(tx, "verification.code_sent", created.id, context, { purpose: SIGN_UP, provider, beforeAccount: true });
  });

  return { sentTo: maskEmail(email), resendAvailableIn: RESEND_SECONDS, expiresInMinutes: CODE_MINUTES };
}

export async function verifyAddressCode(email, code, context, now = new Date()) {
  const challenge = await latestForEmail(email);
  if (!challenge || challenge.consumedAt || challenge.verifiedAt) throw expired();
  if (challenge.expiresAt <= now) {
    await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: now } });
    throw expired();
  }

  const { count } = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (!count) throw tooManyAttempts();

  if (!sameHash(hashEmailCode(email, code), challenge.codeHash)) {
    const left = MAX_ATTEMPTS - (challenge.attempts + 1);
    await audit(prisma, "verification.code_rejected", challenge.id, context, { purpose: SIGN_UP, attemptsLeft: left });
    if (left <= 0) {
      await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: now } });
      throw tooManyAttempts();
    }
    throw new AppError(400, "INVALID_EMAIL_CODE", `That code isn't right. ${left === 1 ? "1 try" : `${left} tries`} left.`, {
      field: "emailCode",
    });
  }

  await prisma.$transaction([
    prisma.otpChallenge.update({ where: { id: challenge.id }, data: { verifiedAt: now } }),
    audit(prisma, "verification.code_accepted", challenge.id, context, { purpose: SIGN_UP, beforeAccount: true }),
  ]);

  return {
    verificationToken: createSignedToken(EMAIL_PROOF, { email, cid: challenge.id }, PROOF_MINUTES),
    expiresInMinutes: PROOF_MINUTES,
  };
}

const notVerified = (message) => new AppError(400, "EMAIL_NOT_VERIFIED", message, { field: "email" });

export const EMAIL_NOT_VERIFIED_TEXT = {
  signUp: "Please verify your email address before continuing.",
  change: "Please verify your new email address first.",
};

export async function claimVerifiedEmail(tx, token, email, guestId, message, now = new Date()) {
  const proof = readSignedToken(EMAIL_PROOF, token);
  if (!proof || proof.email !== email) throw notVerified(message);
  const { count } = await tx.otpChallenge.updateMany({
    where: { id: proof.cid, destination: email, channel: "EMAIL", guestId: null, verifiedAt: { not: null }, consumedAt: null },
    data: { guestId, consumedAt: now },
  });
  if (!count) throw notVerified(message);
}

export const requireEmailProof = (token, message) => {
  if (!token) throw notVerified(message);
};
