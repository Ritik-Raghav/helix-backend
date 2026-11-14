import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { randomToken, sha256 } from "./crypto.js";

export const STAFF_SESSION_COOKIE = "helix_staff_session";

const SESSION_HOURS = 8;
const MFA_TOKEN_MINUTES = 5;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

const mfaKey = Buffer.from(
  hkdfSync("sha256", Buffer.from(env.DATA_ENCRYPTION_KEY, "base64"), Buffer.alloc(0), "helixa-staff-mfa-token", 32),
);

const sign = (payload) => createHmac("sha256", mfaKey).update(payload).digest("base64url");

export function createMfaToken(staffId) {
  const payload = Buffer.from(
    JSON.stringify({ sub: staffId, exp: Date.now() + MFA_TOKEN_MINUTES * 60 * 1000, n: randomToken(8) }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readMfaToken(token) {
  const [payload, signature] = String(token).split(".");
  if (!payload || !signature) return { valid: false };
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { valid: false };
  try {
    const { sub, exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return { valid: true, staffId: sub, expired: Date.now() > exp };
  } catch {
    return { valid: false };
  }
}

export const readStaffSessionToken = (req) => req.cookies?.[STAFF_SESSION_COOKIE] ?? null;

export async function createStaffSession(tx, { staffId, ipAddress, userAgent }) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  await tx.staffSession.create({ data: { staffId, tokenHash: sha256(token), ipAddress, userAgent, expiresAt } });
  return { token, expiresAt };
}

const cookieOptions = { httpOnly: true, secure: env.COOKIE_SECURE, sameSite: "strict", path: "/" };

export const setStaffSessionCookie = (res, { token, expiresAt }) =>
  res.cookie(STAFF_SESSION_COOKIE, token, { ...cookieOptions, expires: expiresAt });

export const clearStaffSessionCookie = (res) => res.clearCookie(STAFF_SESSION_COOKIE, cookieOptions);

export async function findLiveStaffSession(db, token) {
  if (!token) return null;
  const session = await db.staffSession.findUnique({ where: { tokenHash: sha256(token) }, include: { staff: true } });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    db.staffSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }
  return session;
}

export async function revokeStaffSession(db, token) {
  if (!token) return;
  await db.staffSession.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } });
}
