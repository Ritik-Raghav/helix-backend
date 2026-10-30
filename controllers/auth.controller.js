import { setSessionCookie } from "../lib/session.js";
import { toAuthUser, toOnboarding } from "../utils/guest.mapper.js";
import { registerGuest } from "../services/auth.service.js";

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
