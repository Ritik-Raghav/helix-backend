import { changeLeadStatus, listLeads, openLead } from "../services/staffLeads.service.js";
import { toLeadDetail, toLeadRow } from "../utils/lead.mapper.js";

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getList(req, res) {
  const { items, counts, nextCursor } = await listLeads(req.validatedQuery);
  res.json({ items: items.map(toLeadRow), counts, nextCursor });
}

export async function getOne(req, res) {
  res.json(toLeadDetail(await openLead(req.staff, req.params.leadId, context(req))));
}

export async function postStatus(req, res) {
  res.json(toLeadDetail(await changeLeadStatus(req.staff, req.params.leadId, req.body, context(req))));
}
