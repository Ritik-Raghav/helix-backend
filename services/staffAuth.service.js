import { env } from "../config/env.js";
import { decryptBytes } from "../lib/encryption.js";
import { AppError } from "../lib/errors.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import prisma from "../lib/prisma.js";
import {
  createMfaToken,
  createStaffSession,
  findLiveStaffSession,
  readMfaToken,
  revokeStaffSession,
} from "../lib/staffSession.js";
import { verifyTotp } from "../lib/totp.js";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

const invalidCredentials = () => new AppError(401, "INVALID_CREDENTIALS", "The details you entered aren't right.");
const locked = () => new AppError(423, "ACCOUNT_LOCKED", "This account is locked for 15 minutes after too many attempts.");

let dummy;
const dummyHash = async () => (dummy ??= await hashPassword("not-a-real-password-1"));

const audit = (staff, action, { ipAddress, userAgent }) =>
  prisma.auditEvent.create({
    data: { actorType: "STAFF", actorId: staff.id, action, entityType: "StaffUser", entityId: staff.id, ipAddress, userAgent },
  });

async function recordFailure(staff, context) {
  const failures = staff.failedLoginCount + 1;
  const lockNow = failures >= MAX_FAILURES;
  await prisma.staffUser.update({
    where: { id: staff.id },
    data: {
      failedLoginCount: lockNow ? 0 : failures,
      lockedUntil: lockNow ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : staff.lockedUntil,
    },
  });
  await audit(staff, lockNow ? "staff.locked" : "staff.sign_in_failed", context);
}

const isLocked = (staff) => staff.lockedUntil && staff.lockedUntil > new Date();

function openSession(staff, step, context) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.staffUser.updateMany({
      where: {
        id: staff.id,
        ...(step === null ? {} : { OR: [{ lastTotpStep: null }, { lastTotpStep: { lt: step } }] }),
      },
      data: {
        ...(step === null ? {} : { lastTotpStep: step }),
        failedLoginCount: 0,
        lockedUntil: null,
        lastSignInAt: new Date(),
      },
    });
    if (count !== 1) throw invalidCredentials();
    const session = await createStaffSession(tx, { staffId: staff.id, ...context });
    await tx.auditEvent.create({
      data: {
        actorType: "STAFF",
        actorId: staff.id,
        action: "staff.signed_in",
        entityType: "StaffUser",
        entityId: staff.id,
        ...context,
        metadata: { secondStep: step !== null },
      },
    });
    return { staff, session };
  });
}

export async function startStaffSignIn({ email, password }, context) {
  const staff = await prisma.staffUser.findUnique({ where: { email } });
  if (!staff?.passwordHash || (env.STAFF_MFA_REQUIRED && !staff.totpSecretEnc)) {
    await verifyPassword(await dummyHash(), password).catch(() => false);
    throw invalidCredentials();
  }
  if (isLocked(staff)) throw locked();

  if (!(await verifyPassword(staff.passwordHash, password).catch(() => false))) {
    await recordFailure(staff, context);
    throw invalidCredentials();
  }
  if (!staff.active) throw new AppError(403, "STAFF_INACTIVE", "This staff account is no longer active.");
  if (!env.STAFF_MFA_REQUIRED) return openSession(staff, null, context);
  return { mfaToken: createMfaToken(staff.id) };
}

export async function completeStaffSignIn({ mfaToken, code }, context) {
  if (!env.STAFF_MFA_REQUIRED) throw new AppError(404, "NOT_FOUND", "Not found");
  const token = readMfaToken(mfaToken);
  if (!token.valid) throw invalidCredentials();
  if (token.expired) throw new AppError(401, "MFA_EXPIRED", "That took too long. Please sign in again.");

  const staff = await prisma.staffUser.findUnique({ where: { id: token.staffId } });
  if (!staff?.totpSecretEnc) throw invalidCredentials();
  if (isLocked(staff)) throw locked();
  if (!staff.active) throw new AppError(403, "STAFF_INACTIVE", "This staff account is no longer active.");

  const step = verifyTotp(decryptBytes(staff.totpSecretEnc).toString("utf8"), code, { lastStep: staff.lastTotpStep });
  if (step === null) {
    await recordFailure(staff, context);
    throw invalidCredentials();
  }

  return openSession(staff, step, context);
}

export async function endStaffSession(token, context) {
  const session = await findLiveStaffSession(prisma, token);
  await revokeStaffSession(prisma, token);
  if (session) await audit(session.staff, "staff.signed_out", context);
}
