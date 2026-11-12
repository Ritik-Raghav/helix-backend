import { APP_SESSION_HOURS, clearSessionCookie, readSessionToken, SESSION_COOKIE, setSessionCookie } from "../lib/session.js";
import { toAuthUser, toOnboarding } from "../utils/guest.mapper.js";
import { registerGuest, signIn, signOut } from "../services/auth.service.js";

export async function signUp(req, res) {
  const { guest, session } = await registerGuest(req.body, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? null,
  });

  setSessionCookie(res, session);
  res.status(201).json({
    user: toAuthUser(guest),
    onboarding: toOnboarding(guest),
    verification: null,
  });
}

export async function appSignUp(req, res) {
  const { guest, session } = await registerGuest(req.body, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? null,
    lifetimeHours: APP_SESSION_HOURS,
    client: "app",
  });

  res.status(201).json({
    token: session.token,
    expiresAt: session.expiresAt.toISOString(),
    user: toAuthUser(guest),
    onboarding: toOnboarding(guest),
    verification: null,
  });
}

export async function postSignIn(req, res) {
  const { guest, session } = await signIn(req.body, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? null,
    previousToken: req.cookies?.[SESSION_COOKIE],
  });

  setSessionCookie(res, session);
  res.json({ user: toAuthUser(guest), onboarding: toOnboarding(guest) });
}

export async function postAppSignIn(req, res) {
  const { guest, session } = await signIn(req.body, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? null,
    previousToken: readSessionToken(req),
    lifetimeHours: APP_SESSION_HOURS,
    client: "app",
  });

  res.json({
    token: session.token,
    expiresAt: session.expiresAt.toISOString(),
    user: toAuthUser(guest),
    onboarding: toOnboarding(guest),
  });
}

export function getMe(req, res) {
  res.json({ user: toAuthUser(req.guest), onboarding: toOnboarding(req.guest) });
}

export async function postSignOut(req, res) {
  await signOut(readSessionToken(req));
  clearSessionCookie(res);
  res.status(204).end();
}
