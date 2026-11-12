import { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { SUPPORTED_COUNTRIES } from "../config/supportedCountries.js";
import { AppError } from "../lib/errors.js";
import { hashPassword, isStrongEnough, verifyPassword } from "../lib/password.js";
import { toE164 } from "../lib/phone.js";
import prisma from "../lib/prisma.js";
import { createSession, revokeSession, WEB_SESSION_HOURS } from "../lib/session.js";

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

  const passwordHash = await hashPassword(input.password);
  const verificationRequired = env.CONTACT_VERIFICATION_ENABLED;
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
          status: verificationRequired ? "PENDING_VERIFICATION" : "ACTIVE",
          onboardingStep: verificationRequired ? "ACCOUNT" : "ROUTE",
          onboardingCompleted: verificationRequired ? [] : ["ACCOUNT"],
          programmes: { create: [{ type: "CELLULAR_ADVANTAGE" }, { type: "SACRED_VITALITY" }] },
        },
      });

      const session = await createSession(tx, {
        guestId: guest.id,
        verifiedOnly: verificationRequired,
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
          metadata: { countryCode: guest.countryCode, verificationRequired, client },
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
  if (guest.status === "LOCKED" || (guest.lockedUntil && guest.lockedUntil > now)) {
    throw new AppError(423, "ACCOUNT_LOCKED", "Your account is temporarily locked. Please contact the Concierge Desk.");
  }

  const valid = await verifyPassword(guest.passwordHash, password).catch(() => false);
  if (!valid) {
    const failures = guest.failedLoginCount + 1;
    const locked = failures >= MAX_FAILED_SIGN_INS;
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

  if (guest.status !== "ACTIVE") throw invalidCredentials();

  return prisma.$transaction(async (tx) => {
    await revokeSession(tx, previousToken);
    const updated = await tx.guest.update({
      where: { id: guest.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
    const session = await createSession(tx, { guestId: guest.id, ipAddress, userAgent, lifetimeHours });
    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "auth.signed_in",
        entityType: "Guest",
        entityId: guest.id,
        ipAddress,
        userAgent,
        metadata: { client },
      },
    });
    return { guest: updated, session };
  });
}

export async function signOut(token) {
  await revokeSession(prisma, token);
}
