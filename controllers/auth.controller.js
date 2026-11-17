import { APP_SESSION_HOURS, clearSessionCookie, readSessionToken, SESSION_COOKIE, setSessionCookie } from "../lib/session.js";
import { toAuthUser, toOnboarding } from "../utils/guest.mapper.js";
import {
  changePendingPhone,
  completeSignUpVerification,
  registerGuest,
  resendSignUpCode,
  sendSignUpCode,
  signIn,
  signOut,
  signUpVerificationStatus,
} from "../services/auth.service.js";
import { emailVerificationEnabled } from "../lib/emailVerification.js";
import { phoneVerificationEnabled } from "../lib/phoneVerification.js";
import { sendAddressCode, verifyAddressCode } from "../services/emailVerification.service.js";
import { completePasswordReset, resendPasswordReset, startPasswordReset } from "../services/passwordReset.service.js";
import { sendNumberCode, verifyNumberCode } from "../services/phoneVerification.service.js";

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function signUp(req, res) {
  const { guest, session, verificationRequired } = await registerGuest(req.body, context(req));
  setSessionCookie(res, session);
  res.status(201).json({
    user: toAuthUser(guest),
    onboarding: toOnboarding(guest),
    verification: verificationRequired ? await sendSignUpCode(guest, context(req)) : null,
  });
}

export async function appSignUp(req, res) {
  const { guest, session, verificationRequired } = await registerGuest(req.body, {
    ...context(req),
    lifetimeHours: APP_SESSION_HOURS,
    client: "app",
  });

  res.status(201).json({
    token: session.token,
    expiresAt: session.expiresAt.toISOString(),
    user: toAuthUser(guest),
    onboarding: toOnboarding(guest),
    verification: verificationRequired ? await sendSignUpCode(guest, context(req)) : null,
  });
}

export async function postSignIn(req, res) {
  const result = await signIn(req.body, { ...context(req), previousToken: req.cookies?.[SESSION_COOKIE] });
  setSessionCookie(res, result.session);
  res.json({
    user: toAuthUser(result.guest),
    onboarding: toOnboarding(result.guest),
    verification: result.pendingVerification ? await sendSignUpCode(result.guest, context(req)) : null,
  });
}

export async function postAppSignIn(req, res) {
  const result = await signIn(req.body, {
    ...context(req),
    previousToken: readSessionToken(req),
    lifetimeHours: APP_SESSION_HOURS,
    client: "app",
  });
  res.json({
    token: result.session.token,
    expiresAt: result.session.expiresAt.toISOString(),
    user: toAuthUser(result.guest),
    onboarding: toOnboarding(result.guest),
    verification: result.pendingVerification ? await sendSignUpCode(result.guest, context(req)) : null,
  });
}

export async function getVerifyContact(req, res) {
  res.json(await signUpVerificationStatus(req.guest));
}

export async function postVerifyContact(req, res) {
  const guest = await completeSignUpVerification(req.session, req.guest, req.body.phoneCode, context(req));
  res.json({ user: toAuthUser(guest), onboarding: toOnboarding(guest) });
}

export async function postVerifyContactResend(req, res) {
  res.json(await resendSignUpCode(req.guest, context(req)));
}

export async function postVerifyContactPhone(req, res) {
  const { guest, verification } = await changePendingPhone(req.guest, req.body.phone, context(req));
  res.json({ user: toAuthUser(guest), verification });
}

export function getMe(req, res) {
  res.json({ user: toAuthUser(req.guest), onboarding: toOnboarding(req.guest) });
}

export async function postSignOut(req, res) {
  await signOut(readSessionToken(req));
  clearSessionCookie(res);
  res.status(204).end();
}

export function getSignUpOptions(_req, res) {
  res.json({ phoneVerification: phoneVerificationEnabled(), emailVerification: emailVerificationEnabled() });
}

export async function postPhoneCode(req, res) {
  if (!phoneVerificationEnabled()) return res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
  res.json(await sendNumberCode(req.body.phone, context(req)));
}

export async function postPhoneVerify(req, res) {
  if (!phoneVerificationEnabled()) return res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
  res.json(await verifyNumberCode(req.body.phone, req.body.code, context(req)));
}

export async function postEmailCode(req, res) {
  if (!emailVerificationEnabled()) return res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
  res.json(await sendAddressCode(req.body.email, context(req)));
}

export async function postEmailVerify(req, res) {
  if (!emailVerificationEnabled()) return res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
  res.json(await verifyAddressCode(req.body.email, req.body.code, context(req)));
}

export async function postPasswordForgot(req, res) {
  res.json(await startPasswordReset(req.body.email, context(req)));
}

export async function postPasswordResend(req, res) {
  res.json(await resendPasswordReset(req.body.token, context(req)));
}

export async function postPasswordReset(req, res) {
  await completePasswordReset(req.body, context(req));
  clearSessionCookie(res);
  res.status(204).end();
}
