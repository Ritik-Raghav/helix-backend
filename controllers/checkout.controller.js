import { completeCheckout, getCheckout } from "../services/checkout.service.js";
import { toBloodTestRequest } from "../utils/bloodTest.mapper.js";
import { toAuthUser, toOnboarding } from "../utils/guest.mapper.js";
import { toRingOrder } from "../utils/ring.mapper.js";

function toCheckout({ bloodTest, ring }) {
  return {
    bloodTest: toBloodTestRequest(bloodTest),
    ring: toRingOrder(ring),
    completed: Boolean(bloodTest && ring && bloodTest.status !== "DRAFT" && ring.status !== "DRAFT"),
  };
}

export async function getCheckoutSummary(req, res) {
  res.json(toCheckout(await getCheckout(req.guest.id)));
}

export async function postCheckout(req, res) {
  const { guest, ...orders } = await completeCheckout(req.guest, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? null,
  });
  res.json({ user: toAuthUser(guest), onboarding: toOnboarding(guest), checkout: toCheckout(orders) });
}
