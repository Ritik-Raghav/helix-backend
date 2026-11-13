import { ACTIVE_CONSULTATION_STATUSES, PROGRAMMES } from "../config/consultations.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { settleStatuses } from "./consultation.service.js";
import { reviewStatus } from "./dashboard.service.js";

export const PROGRAMME_SLUGS = { "cellular-advantage": "CELLULAR_ADVANTAGE", "sacred-vitality": "SACRED_VITALITY" };

const practitionerSelect = { id: true, fullName: true, title: true, photoKey: true, photoUpdatedAt: true, publicProfile: true, active: true };

const planInclude = {
  currentVersion: {
    include: {
      approvedBy: { select: { fullName: true, title: true } },
      tasks: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
    },
  },
};

const findPlan = (guestId) => prisma.plan.findUnique({ where: { guestId }, include: planInclude });

async function lastPractitioner(programmeId) {
  const consultation = await prisma.consultation.findFirst({
    where: { programmeId, practitionerId: { not: null }, status: { in: ["COMPLETED", ...ACTIVE_CONSULTATION_STATUSES] } },
    orderBy: { appointment: { startsAt: "desc" } },
    select: { practitioner: { select: practitionerSelect } },
  });
  return consultation?.practitioner ?? null;
}

async function nextConsultation(programmeId, now = new Date()) {
  return prisma.consultation.findFirst({
    where: { programmeId, status: { in: ACTIVE_CONSULTATION_STATUSES }, appointment: { endsAt: { gt: now } } },
    orderBy: { appointment: { startsAt: "asc" } },
    select: { id: true, status: true, appointment: { select: { startsAt: true } }, practitioner: { select: { fullName: true } } },
  });
}

async function withPractitioner(programme) {
  return {
    ...programme,
    practitioner: programme.responsibleStaff ?? (await lastPractitioner(programme.id)),
    nextConsultation: await nextConsultation(programme.id),
  };
}

const programmeInclude = { responsibleStaff: { select: practitionerSelect } };

export async function getProgrammesHub(guest) {
  await settleStatuses({ guestId: guest.id });
  const [programmes, plan, orders, reports] = await Promise.all([
    prisma.programme.findMany({ where: { guestId: guest.id }, include: programmeInclude }),
    findPlan(guest.id),
    prisma.order.findMany({
      where: { guestId: guest.id, type: { in: ["BLOOD_TEST", "SCAN", "RING"] }, status: { not: "DRAFT" } },
      orderBy: [{ orderedAt: "desc" }, { createdAt: "desc" }],
      select: { id: true, type: true, status: true },
    }),
    prisma.report.findMany({ where: { guestId: guest.id }, select: { reviewStatus: true } }),
  ]);
  const byType = Object.fromEntries(programmes.map((programme) => [programme.type, programme]));
  const both = await Promise.all(
    Object.keys(PROGRAMMES).map((type) => (byType[type] ? withPractitioner(byType[type]) : null)),
  );
  const latest = (type) => orders.find((order) => order.type === type) ?? null;

  return {
    programmes: both,
    plan,
    diagnostics: { bloodTest: latest("BLOOD_TEST"), scan: latest("SCAN"), ring: latest("RING") },
    review: reviewStatus(reports),
  };
}

export async function getProgramme(guest, slug) {
  const type = PROGRAMME_SLUGS[slug];
  if (!type) throw new AppError(404, "NOT_FOUND", "We couldn't find that programme.");
  await settleStatuses({ guestId: guest.id });

  const programme = await prisma.programme.findUnique({
    where: { guestId_type: { guestId: guest.id, type } },
    include: programmeInclude,
  });
  if (!programme) throw new AppError(404, "NOT_FOUND", "We couldn't find that programme.");

  const [detail, consultations, prescriptions, formulations, plan] = await Promise.all([
    withPractitioner(programme),
    prisma.consultation.findMany({
      where: { programmeId: programme.id, status: { notIn: ["CANCELLED"] } },
      orderBy: { appointment: { startsAt: "desc" } },
      take: 12,
      select: {
        id: true,
        kind: true,
        status: true,
        outcomeApprovedAt: true,
        appointment: { select: { startsAt: true } },
        practitioner: { select: { fullName: true } },
      },
    }),
    type === "CELLULAR_ADVANTAGE"
      ? prisma.prescription.findMany({
          where: { guestId: guest.id, programmeId: programme.id },
          orderBy: { issuedAt: "desc" },
          include: { items: true, order: { select: { status: true } }, prescriber: { select: { fullName: true } } },
        })
      : [],
    type === "SACRED_VITALITY"
      ? prisma.formulation.findMany({
          where: { guestId: guest.id, programmeId: programme.id, interactionReviewStatus: "COMPLETED" },
          orderBy: { approvedAt: "desc" },
          include: { order: { select: { status: true } }, practitioner: { select: { fullName: true } } },
        })
      : [],
    findPlan(guest.id),
  ]);
  return { programme: detail, consultations, prescriptions, formulations, plan };
}

export async function getPlan(guest) {
  return findPlan(guest.id);
}

export async function setTaskDone(guest, taskId, done, { ipAddress, userAgent }) {
  const plan = await findPlan(guest.id);
  const task = plan?.currentVersion?.tasks.find((item) => item.id === taskId);
  if (!task) throw new AppError(404, "NOT_FOUND", "We couldn't find that task.");
  if (task.isClinical) {
    throw new AppError(409, "CLINICAL_TASK", "Your HELIXA professional marks this one as done.");
  }
  await prisma.$transaction([
    prisma.planTask.update({ where: { id: task.id }, data: { completedAt: done ? new Date() : null } }),
    prisma.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: done ? "plan_task.completed" : "plan_task.reopened",
        entityType: "PlanTask",
        entityId: task.id,
        ipAddress,
        userAgent,
      },
    }),
  ]);
  return findPlan(guest.id);
}
