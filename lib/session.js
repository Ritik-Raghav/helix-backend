import { env } from "../config/env.js";
import { randomToken, sha256 } from "./crypto.js";

export const SESSION_COOKIE = "helix_session";

const HOUR_MS = 60 * 60 * 1000;
const BEARER_PREFIX = "Bearer ";

export const WEB_SESSION_HOURS = env.SESSION_TTL_HOURS;
export const APP_SESSION_HOURS = env.APP_SESSION_TTL_DAYS * 24;

export function readSessionToken(req) {
  const header = req.get("authorization");
  if (header?.startsWith(BEARER_PREFIX)) return header.slice(BEARER_PREFIX.length).trim() || null;
  return req.cookies?.[SESSION_COOKIE] ?? null;
}

export async function createSession(
  tx,
  { guestId, verifiedOnly = false, ipAddress, userAgent, lifetimeHours = WEB_SESSION_HOURS },
) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + lifetimeHours * HOUR_MS);

  await tx.session.create({
    data: { guestId, tokenHash: sha256(token), verifiedOnly, ipAddress, userAgent, expiresAt },
  });

  return { token, expiresAt };
}

export function setSessionCookie(res, { token, expiresAt }) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export async function findLiveSession(db, token) {
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { guest: true } });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;

  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }
  return session;
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: env.COOKIE_SECURE, sameSite: "lax", path: "/" });
}

export async function revokeSession(db, token) {
  if (!token) return;
  await db.session.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } });
}
