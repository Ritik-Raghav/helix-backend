import { recordHarmonyRequest, recordLead } from "../services/leads.service.js";

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function postLead(req, res) {
  await recordLead(req.body, context(req));
  res.status(201).json({ received: true });
}

export async function postHarmonyRequest(req, res) {
  await recordHarmonyRequest(req.body, context(req));
  res.status(201).json({ received: true });
}
