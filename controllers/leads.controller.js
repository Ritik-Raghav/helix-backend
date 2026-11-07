import { recordLead } from "../services/leads.service.js";

export async function postLead(req, res) {
  await recordLead(req.body, { ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });
  res.status(201).json({ received: true });
}
