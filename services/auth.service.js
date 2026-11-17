import { Prisma } from "@prisma/client";
import { SUPPORTED_COUNTRIES } from "../config/supportedCountries.js";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { hashPassword, isStrongEnough, verifyPassword } from "../lib/password.js";
import { toE164 } from "../lib/phone.js";
import prisma from "../lib/prisma.js";
import { emailVerificationEnabled } from "../lib/emailVerification.js";
import { phoneVerificationEnabled } from "../lib/phoneVerification.js";
import { createSession, revokeSession, WEB_SESSION_HOURS } from "../lib/session.js";
import { claimVerifiedEmail, EMAIL_NOT_VERIFIED_TEXT, requireEmailProof } from "./emailVerification.service.js";
import { progressAfterCompleting } from "./onboarding.service.js";
import {
  checkPhoneCode,
  claimVerifiedNumber,
  maskPhone,
  resendAvailableIn,
  sendPhoneCode,
} from "./phoneVerification.service.js";

const MIN_AGE = 18;
const MAX_AGE = 120;

function ageOn(dateOfBirth, today = new Date()) {
  let age = today.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (today.getUTCMonth() === dateOfBirth.getUTCMonth() && today.getUTCDate() < dateOfBirth.getUTCDate());
  return beforeBirthday ? age - 1 : age;
}

function checkEligibility({ dateOfBirth, countryOfResidence, phone, password }) {
  const dob = new Date(`${dateOfBirth}T00:00:00Z`);
  const age = ageOn(dob);
  if (dob > new Date() || age > MAX_AGE) {
    throw new AppError(400, "INVALID_DATE_OF_BIRTH", "Please enter a valid date of birth.", { field: "dateOfBirth" });
  }
  if (age < MIN_AGE) {
    throw new AppError(400, "UNDERAGE", "You must be 18 or older to join HELIXA.", { field: "dateOfBirth" });
  }
  if (!SUPPORTED_COUNTRIES.has(countryOfResidence)) {
    throw new AppError(400, "COUNTRY_NOT_SUPPORTED", "HELIXA is not yet available in this country.", { field: "country" });
  }
  const phoneE164 = toE164(phone);
  if (!phoneE164) {
    throw new AppError(400, "PHONE_INVALID", "Please check your phone number and dialling code.", { field: "phoneNumber" });
  }
  if (!isStrongEnough(password)) {
    throw new AppError(400, "PASSWORD_TOO_WEAK", "Please choose a stronger password.", { field: "password" });
  }
  return { dob, phoneE164 };
}

const emailTaken = () =>
  new AppError(409, "EMAIL_TAKEN", "An account already exists with this email.", { field: "email" });

export async function registerGuest(input, { ipAddress, userAgent, lifetimeHours = WEB_SESSION_HOURS, client = "web" }) {
  const { dob, phoneE164 } = checkEligibility(input);

  const existing = await prisma.guest.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw emailTaken();

  const phoneVerified = phoneVerificationEnabled();
  if (phoneVerified && !input.phoneVerificationToken) {
    throw new AppError(400, "PHONE_NOT_VERIFIED", "Please verify your mobile number before continuing.", { field: "phone" });
  }
  const emailVerified = emailVerificationEnabled();
  if (emailVerified) requireEmailProof(input.emailVerificationToken, EMAIL_NOT_VERIFIED_TEXT.signUp);
  const passwordHash = await hashPassword(input.password);
  const verificationRequired = false;
  const now = new Date();

  try {
    return await prisma.$transaction(async (tx) => {
      const guest = await tx.guest.create({
        data: {
          email: input.email,
          phoneE164,
          fullName: input.fullName,
          dateOfBirth: dob,
          countryCode: input.countryOfResidence,
          passwordHash,
          eligibilityConfirmedAt: now,
          phoneVerifiedAt: phoneVerified ? now : null,
          emailVerifiedAt: emailVerified ? now : null,
          status: "ACTIVE",
          onboardingStep: "ROUTE",
          onboardingCompleted: ["ACCOUNT"],
          programmes: { create: [{ type: "CELLULAR_ADVANTAGE" }, { type: "SACRED_VITALITY" }] },
        },
      });

      if (phoneVerified) await claimVerifiedNumber(tx, input.phoneVerificationToken, phoneE164, guest.id, now);
      if (emailVerified) {
        await claimVerifiedEmail(tx, input.emailVerificationToken, input.email, guest.id, EMAIL_NOT_VERIFIED_TEXT.signUp, now);
      }

      const session = await createSession(tx, {
        guestId: guest.id,
        verifiedOnly: false,
        ipAddress,
        userAgent,
        lifetimeHours,
      });

      await tx.auditEvent.create({
        data: {
          actorType: "GUEST",
          actorId: guest.id,
          action: "guest.registered",
          entityType: "Guest",
          entityId: guest.id,
          ipAddress,
          userAgent,
          metadata: { countryCode: guest.countryCode, phoneVerified, emailVerified, client },
        },
      });

      return { guest, session, verificationRequired };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw emailTaken();
    throw error;
  }
}

const MAX_FAILED_SIGN_INS = 5;
const LOCK_MINUTES = 15;

let timingHash;
const dummyHash = () => (timingHash ??= hashPassword("helixa-timing-equaliser"));

const invalidCredentials = () =>
  new AppError(401, "INVALID_CREDENTIALS", "The email or password you entered is incorrect.");

export async function signIn(
  { email, password },
  { ipAddress, userAgent, previousToken, lifetimeHours = WEB_SESSION_HOURS, client = "web" },
) {
  const guest = await prisma.guest.findUnique({ where: { email } });

  if (!guest || guest.deletedAt) {
    await verifyPassword(await dummyHash(), password).catch(() => false);
    throw invalidCredentials();
  }

  const now = new Date();
  const lockedForFailures = env.GUEST_SIGN_IN_LOCKOUT && guest.lockedUntil && guest.lockedUntil > now;
  if (guest.status === "LOCKED" || lockedForFailures) {
    throw new AppError(423, "ACCOUNT_LOCKED", "Your account is temporarily locked. Please contact the Concierge Desk.");
  }

  const valid = await verifyPassword(guest.passwordHash, password).catch(() => false);
  if (!valid) {
    const failures = guest.failedLoginCount + 1;
    const locked = env.GUEST_SIGN_IN_LOCKOUT && failures >= MAX_FAILED_SIGN_INS;
    await prisma.guest.update({
      where: { id: guest.id },
      data: {
        failedLoginCount: locked ? 0 : failures,
        lockedUntil: locked ? new Date(now.getTime() + LOCK_MINUTES * 60 * 1000) : guest.lockedUntil,
      },
    });
    await prisma.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: locked ? "auth.locked" : "auth.sign_in_failed",
        entityType: "Guest",
        entityId: guest.id,
        ipAddress,
        userAgent,
      },
    });
    throw invalidCredentials();
  }

  const pending = guest.status === "PENDING_VERIFICATION" && phoneVerificationEnabled();
  if (guest.status !== "ACTIVE" && !pending) throw invalidCredentials();

  return prisma.$transaction(async (tx) => {
    await revokeSession(tx, previousToken);
    const updated = await tx.guest.update({
      where: { id: guest.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
    const session = await createSession(tx, { guestId: guest.id, verifiedOnly: pending, ipAddress, userAgent, lifetimeHours });
    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "auth.signed_in",
        entityType: "Guest",
        entityId: guest.id,
        ipAddress,
        userAgent,
        metadata: { client, pendingVerification: pending },
      },
    });
    return { guest: updated, session, pendingVerification: pending };
  });
}

export async function sendSignUpCode(guest, context) {
  try {
    const sent = await sendPhoneCode(guest, "SIGN_UP_VERIFICATION", context);
    return { phone: sent.sentTo, email: null, resendAvailableIn: sent.resendAvailableIn, notice: null };
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    return {
      phone: maskPhone(guest.phoneE164),
      email: null,
      resendAvailableIn: error.retryAfter ?? 0,
      notice: { code: error.code, message: error.message },
    };
  }
}

export async function signUpVerificationStatus(guest) {
  return {
    phone: maskPhone(guest.phoneE164),
    email: null,
    resendAvailableIn: await resendAvailableIn(guest.id, "SIGN_UP_VERIFICATION"),
    verified: Boolean(guest.phoneVerifiedAt) && guest.status === "ACTIVE",
  };
}

export async function resendSignUpCode(guest, context) {
  const sent = await sendPhoneCode(guest, "SIGN_UP_VERIFICATION", context);
  return { resendAvailableIn: sent.resendAvailableIn };
}

export async function changePendingPhone(guest, phone, context) {
  if (guest.status !== "PENDING_VERIFICATION") {
    throw new AppError(409, "ALREADY_VERIFIED", "Your number is already verified. You can change it in your profile.");
  }
  const phoneE164 = toE164(phone);
  if (!phoneE164) {
    throw new AppError(400, "PHONE_INVALID", "Please check your phone number and dialling code.", { field: "phone" });
  }
  const updated = await prisma.guest.update({ where: { id: guest.id }, data: { phoneE164, phoneVerifiedAt: null } });
  await prisma.auditEvent.create({
    data: {
      actorType: "GUEST",
      actorId: guest.id,
      action: "guest.phone_changed_before_verification",
      entityType: "Guest",
      entityId: guest.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    },
  });
  return { guest: updated, verification: await sendSignUpCode(updated, context) };
}

export async function completeSignUpVerification(session, guest, phoneCode, context) {
  if (guest.status === "ACTIVE" && !session.verifiedOnly) return guest;
  await checkPhoneCode(guest, "SIGN_UP_VERIFICATION", phoneCode, context);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.guest.update({
      where: { id: guest.id },
      data: { phoneVerifiedAt: new Date(), status: "ACTIVE", ...progressAfterCompleting(guest, "ACCOUNT") },
    });
    await tx.session.update({ where: { id: session.id }, data: { verifiedOnly: false } });
    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "guest.phone_verified",
        entityType: "Guest",
        entityId: guest.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      },
    });
    return updated;
  });
}

export async function signOut(token) {
  await revokeSession(prisma, token);
}
