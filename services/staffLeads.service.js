import { LEAD_FORMS, LEAD_RULES, LEAD_STATUSES } from "../config/leads.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";

const notFound = () => new AppError(404, "NOT_FOUND", "This enquiry could not be found.");

const searchFilter = (q) =>
  q
    ? {
        OR: ["fullName", "email", "phone"].map((field) => ({ [field]: { contains: q, mode: "insensitive" } })),
      }
    : {};

const detailInclude = {
  activity: { orderBy: { createdAt: "desc" }, include: { staff: { select: { fullName: true } } } },
};

async function countByStatus(where) {
  const groups = await prisma.lead.groupBy({ by: ["status"], where, _count: { _all: true } });
  const counts = Object.fromEntries(Object.keys(LEAD_STATUSES).map((key) => [key, 0]));
  for (const group of groups) counts[group.status.toLowerCase()] = group._count._all;
  return { ...counts, all: groups.reduce((total, group) => total + group._count._all, 0) };
}

export async function listLeads({ form, status, q, cursor }) {
  const scope = { form: LEAD_FORMS[form], ...searchFilter(q) };
  const oldestFirst = status === "new";
  const where = {
    ...scope,
    ...(status === "all" ? {} : { status: LEAD_STATUSES[status] }),
    ...(cursor ? { id: oldestFirst ? { gt: cursor } : { lt: cursor } } : {}),
  };

  const [rows, counts] = await Promise.all([
    prisma.lead.findMany({ where, orderBy: { id: oldestFirst ? "asc" : "desc" }, take: LEAD_RULES.pageSize + 1 }),
    countByStatus(scope),
  ]);
  const items = rows.slice(0, LEAD_RULES.pageSize);
  return { items, counts, nextCursor: rows.length > LEAD_RULES.pageSize ? items.at(-1).id : null };
}

const audit = (db, staff, action, leadId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "STAFF",
      actorId: staff.id,
      action,
      entityType: "Lead",
      entityId: leadId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

export async function openLead(staff, leadId, context) {
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, include: detailInclude });
  if (!lead) throw notFound();
  await audit(prisma, staff, "staff.lead_viewed", lead.id, context, { form: lead.form });
  return lead;
}

export async function changeLeadStatus(staff, leadId, { status, note }, context) {
  return prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findUnique({ where: { id: leadId }, select: { id: true, status: true } });
    if (!lead) throw notFound();
    const next = LEAD_STATUSES[status];
    await tx.lead.update({ where: { id: lead.id }, data: { status: next } });
    await tx.leadActivity.create({ data: { leadId: lead.id, status: next, staffId: staff.id, note } });
    await audit(tx, staff, "staff.lead_status_changed", lead.id, context, { from: lead.status, to: next });
    return tx.lead.findUnique({ where: { id: lead.id }, include: detailInclude });
  });
}
