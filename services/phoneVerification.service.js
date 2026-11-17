import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { AppError } from "../lib/errors.js";
import { checkCode, sendCode } from "../lib/phoneVerification.js";
import { toE164 } from "../lib/phone.js";
import { createSignedToken, readSignedToken } from "../lib/signedToken.js";
import prisma from "../lib/prisma.js";

export const CODE_MINUTES = 10;
export const RESEND_SECONDS = 60;
export const MAX_SENDS_PER_HOUR = 5;
export const MAX_ATTEMPTS = 5;

const SECOND = 1000;

export function maskPhone(e164) {
  if (!e164) return null;
  const parsed = parsePhoneNumberFromString(e164);
  return `+${parsed?.countryCallingCode ?? ""} ••• ••• ${e164.slice(-3)}`;
}

const secondsUntil = (date, now = new Date()) => Math.max(0, Math.ceil((date.getTime() - now.getTime()) / SECOND));

const audit = (db, guest, action, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "GUEST",
      actorId: guest.id,
      action,
      entityType: "Guest",
      entityId: guest.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

const latestChallenge = (guestId, purpose) =>
  prisma.otpChallenge.findFirst({
    where: { guestId, purpose, channel: "PHONE" },
    orderBy: { createdAt: "desc" },
  });

export async function resendAvailableIn(guestId, purpose, now = new Date()) {
  const last = await latestChallenge(guestId, purpose);
  return last ? secondsUntil(new Date(last.createdAt.getTime() + RESEND_SECONDS * SECOND), now) : 0;
}

export async function sendPhoneCode(guest, purpose, context, { destination = guest.phoneE164, now = new Date() } = {}) {
  const last = await latestChallenge(guest.id, purpose);
  const sameNumber = !last || last.destination === destination;
  const wait = last && sameNumber ? secondsUntil(new Date(last.createdAt.getTime() + RESEND_SECONDS * SECOND), now) : 0;
  if (wait > 0) {
    throw new AppError(429, "RESEND_TOO_SOON", `Please wait ${wait} seconds before asking for another code.`, {
      retryAfter: wait,
    });
  }
  const sentLastHour = await prisma.otpChallenge.count({
    where: { guestId: guest.id, channel: "PHONE", createdAt: { gte: new Date(now.getTime() - 60 * 60 * SECOND) } },
  });
  if (sentLastHour >= MAX_SENDS_PER_HOUR) {
    throw new AppError(429, "TOO_MANY_CODES", "You've asked for several codes. Please wait an hour, or contact the Concierge Desk.");
  }

  const { provider, codeHash } = await sendCode(destination);

  const challenge = await prisma.$transaction(async (tx) => {
    await tx.otpChallenge.updateMany({
      where: { guestId: guest.id, purpose, channel: "PHONE", consumedAt: null },
      data: { consumedAt: now },
    });
    const created = await tx.otpChallenge.create({
      data: {
        guestId: guest.id,
        purpose,
        channel: "PHONE",
        provider,
        destination,
        codeHash,
        expiresAt: new Date(now.getTime() + CODE_MINUTES * 60 * SECOND),
      },
    });
    await audit(tx, guest, "verification.code_sent", context, { purpose, provider });
    return created;
  });

  return { challenge, sentTo: maskPhone(destination), resendAvailableIn: RESEND_SECONDS, expiresInMinutes: CODE_MINUTES };
}

const expired = () => new AppError(410, "CODE_EXPIRED", "This code has expired. Please ask for a new one.");

async function attemptCode(challenge, code, now, onRejected) {
  if (!challenge || challenge.consumedAt || challenge.verifiedAt) throw expired();
  if (challenge.expiresAt <= now) {
    await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: now } });
    throw expired();
  }

  const { count } = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (!count) {
    throw new AppError(429, "TOO_MANY_ATTEMPTS", "Too many wrong codes. Please ask for a new one.");
  }
  const attempts = challenge.attempts + 1;

  const result = await checkCode(challenge, code);
  if (result === "approved") return;
  if (result === "expired") {
    await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: now } });
    throw expired();
  }

  const left = MAX_ATTEMPTS - attempts;
  await onRejected(left);
  if (left <= 0) {
    await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: now } });
    throw new AppError(429, "TOO_MANY_ATTEMPTS", "Too many wrong codes. Please ask for a new one.");
  }
  throw new AppError(
    400,
    "INVALID_PHONE_CODE",
    `That code isn't right. ${left === 1 ? "1 try" : `${left} tries`} left.`,
    { field: "phoneCode" },
  );
}

export async function checkPhoneCode(guest, purpose, code, context, now = new Date()) {
  const challenge = await latestChallenge(guest.id, purpose);

  await attemptCode(challenge, code, now, (attemptsLeft) =>
    audit(prisma, guest, "verification.code_rejected", context, { purpose, attemptsLeft }),
  );
  await prisma.$transaction([
    prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: now, verifiedAt: now } }),
    audit(prisma, guest, "verification.code_accepted", context, { purpose }),
  ]);
  return challenge;
}

const PHONE_PROOF = "phone-verified";
const PROOF_MINUTES = 30;
const SIGN_UP = "SIGN_UP_VERIFICATION";

const systemAudit = (db, action, challengeId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "SYSTEM",
      action,
      entityType: "OtpChallenge",
      entityId: challengeId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

function numberFrom(phone) {
  const destination = toE164(phone ?? "");
  if (!destination) {
    throw new AppError(400, "PHONE_INVALID", "Please check your mobile number and dialling code.", { field: "phone" });
  }
  return destination;
}

const latestForNumber = (destination) =>
  prisma.otpChallenge.findFirst({
    where: { destination, guestId: null, purpose: SIGN_UP, channel: "PHONE" },
    orderBy: { createdAt: "desc" },
  });

export async function sendNumberCode(phone, context, now = new Date()) {
  const destination = numberFrom(phone);
  const last = await latestForNumber(destination);
  const wait = last ? secondsUntil(new Date(last.createdAt.getTime() + RESEND_SECONDS * SECOND), now) : 0;
  if (wait > 0) {
    throw new AppError(429, "RESEND_TOO_SOON", `Please wait ${wait} seconds before asking for another code.`, {
      retryAfter: wait,
    });
  }
  const sentLastHour = await prisma.otpChallenge.count({
    where: { destination, channel: "PHONE", createdAt: { gte: new Date(now.getTime() - 60 * 60 * SECOND) } },
  });
  if (sentLastHour >= MAX_SENDS_PER_HOUR) {
    throw new AppError(429, "TOO_MANY_CODES", "Several codes were sent to this number. Please wait an hour, or contact the Concierge Desk.");
  }

  const { provider, codeHash } = await sendCode(destination);

  await prisma.$transaction(async (tx) => {
    await tx.otpChallenge.updateMany({
      where: { destination, guestId: null, purpose: SIGN_UP, channel: "PHONE", consumedAt: null },
      data: { consumedAt: now },
    });
    const created = await tx.otpChallenge.create({
      data: {
        purpose: SIGN_UP,
        channel: "PHONE",
        provider,
        destination,
        codeHash,
        expiresAt: new Date(now.getTime() + CODE_MINUTES * 60 * SECOND),
      },
    });
    await systemAudit(tx, "verification.code_sent", created.id, context, { purpose: SIGN_UP, provider, beforeAccount: true });
  });

  return { sentTo: maskPhone(destination), resendAvailableIn: RESEND_SECONDS, expiresInMinutes: CODE_MINUTES };
}

export async function verifyNumberCode(phone, code, context, now = new Date()) {
  const destination = numberFrom(phone);
  const challenge = await latestForNumber(destination);

  await attemptCode(challenge, code, now, (attemptsLeft) =>
    systemAudit(prisma, "verification.code_rejected", challenge.id, context, { purpose: SIGN_UP, attemptsLeft }),
  );
  await prisma.$transaction([
    prisma.otpChallenge.update({ where: { id: challenge.id }, data: { verifiedAt: now } }),
    systemAudit(prisma, "verification.code_accepted", challenge.id, context, { purpose: SIGN_UP, beforeAccount: true }),
  ]);

  return {
    verificationToken: createSignedToken(PHONE_PROOF, { phone: destination, cid: challenge.id }, PROOF_MINUTES),
    expiresInMinutes: PROOF_MINUTES,
  };
}

const notVerified = () =>
  new AppError(400, "PHONE_NOT_VERIFIED", "Please verify your mobile number before continuing.", { field: "phone" });

export async function claimVerifiedNumber(tx, token, phoneE164, guestId, now = new Date()) {
  const proof = readSignedToken(PHONE_PROOF, token);
  if (!proof || proof.phone !== phoneE164) throw notVerified();
  const { count } = await tx.otpChallenge.updateMany({
    where: { id: proof.cid, destination: phoneE164, guestId: null, verifiedAt: { not: null }, consumedAt: null },
    data: { guestId, consumedAt: now },
  });
  if (!count) throw notVerified();
}
