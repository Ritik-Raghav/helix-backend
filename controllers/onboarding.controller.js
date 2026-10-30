import { toAuthUser, toOnboarding } from "../utils/guest.mapper.js";
import { selectRoute } from "../services/onboarding.service.js";

export function getProgress(req, res) {
  res.json({ user: toAuthUser(req.guest), onboarding: toOnboarding(req.guest) });
}

export async function putRoute(req, res) {
  const guest = await selectRoute(req.guest, req.body.route, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? null,
  });
  res.json({ user: toAuthUser(guest), onboarding: toOnboarding(guest) });
}
