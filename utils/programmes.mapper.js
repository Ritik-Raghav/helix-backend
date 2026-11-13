import { PROGRAMMES } from "../config/consultations.js";
import { decryptJson } from "../lib/encryption.js";
import { publicPhotoPath } from "./practitioner.mapper.js";

const SLUG = { CELLULAR_ADVANTAGE: "cellular-advantage", SACRED_VITALITY: "sacred-vitality" };

const DEFAULT_GOALS = {
  CELLULAR_ADVANTAGE: ["Energy", "Metabolic health", "Sleep", "Performance", "Healthy ageing"],
  SACRED_VITALITY: ["Hormonal health", "Sexual vitality", "Reproductive health", "Confidence", "Wellbeing"],
};

const iso = (date) => date?.toISOString() ?? null;
const lower = (value) => value?.toLowerCase() ?? null;

const text = (value, max = 2000) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);
const list = (value, read) => (Array.isArray(value) ? value.map(read).filter(Boolean) : []);
const strings = (value) => list(value, (item) => text(item, 300));

function readContent(payload) {
  if (!payload) return null;
  try {
    const content = decryptJson(payload);
    return content && typeof content === "object" ? content : null;
  } catch (error) {
    console.error("Approved content could not be read:", error.message);
    return null;
  }
}

function toSummary(content) {
  if (!content) return null;
  return {
    summary: text(content.summary),
    findings: list(content.findings, (item) =>
      text(item?.title, 200)
        ? {
            title: text(item.title, 200),
            detail: text(item.detail),
            source: item.source && text(item.source.label, 120) ? { label: text(item.source.label, 120), reportId: text(item.source.reportId, 64) } : null,
          }
        : null,
    ),
    recommendations: list(content.recommendations, (item) =>
      text(item?.title, 200) ? { title: text(item.title, 200), detail: text(item.detail) } : null,
    ),
    monitoring: list(content.monitoring, (item) =>
      text(item?.what, 200) ? { what: text(item.what, 200), frequency: text(item.frequency, 120) } : null,
    ),
    assessment:
      content.assessment && (text(content.assessment.constitution) || text(content.assessment.context))
        ? { constitution: text(content.assessment.constitution, 120), context: text(content.assessment.context) }
        : null,
    therapies: list(content.therapies, (item) => (text(item?.name, 120) ? { name: text(item.name, 120), detail: text(item.detail) } : null)),
    nutrition: strings(content.nutrition),
    lifestyle: strings(content.lifestyle),
  };
}

const toPractitioner = (staff) => (staff ? { name: staff.fullName, title: staff.title, photoUrl: publicPhotoPath(staff) } : null);

const toNextConsultation = (consultation) =>
  consultation
    ? {
        id: consultation.id,
        status: lower(consultation.status),
        startsAt: iso(consultation.appointment.startsAt),
        practitionerName: consultation.practitioner?.fullName ?? null,
      }
    : null;

function toPlanSummary(plan) {
  const version = plan?.currentVersion;
  if (!version) return null;
  const openTasks = version.tasks.filter((task) => !task.completedAt);
  return {
    status: lower(version.status),
    version: version.version,
    approvedAt: iso(version.approvedAt),
    nextReviewAt: iso(version.nextReviewAt),
    openTasks: openTasks.length,
  };
}

function toProgrammeCard(programme) {
  const config = PROGRAMMES[programme.type];
  return {
    type: programme.type,
    slug: SLUG[programme.type],
    title: config.title,
    practitionerType: config.practitionerType,
    status: lower(programme.status),
    goals: programme.goals.length ? programme.goals : DEFAULT_GOALS[programme.type],
    practitioner: toPractitioner(programme.practitioner),
    nextConsultation: toNextConsultation(programme.nextConsultation),
    nextReviewAt: iso(programme.nextReviewAt),
    hasApprovedSummary: Boolean(programme.approvedSummaryEnc),
  };
}

export function toProgrammesHub({ programmes, plan, diagnostics, review }) {
  const tasks = (plan?.currentVersion?.tasks ?? []).filter((task) => !task.completedAt).slice(0, 5);
  return {
    programmes: programmes.filter(Boolean).map(toProgrammeCard),
    plan: toPlanSummary(plan),
    diagnostics: Object.fromEntries(
      Object.entries(diagnostics).map(([key, order]) => [key, order ? { id: order.id, status: lower(order.status) } : null]),
    ),
    review: lower(review),
    tasks: tasks.map((task) => ({ id: task.id, title: task.title, programme: task.programme, isClinical: task.isClinical, dueAt: iso(task.dueAt) })),
  };
}

export function toProgrammeDetail({ programme, consultations, prescriptions, formulations, plan }) {
  const planContent = readContent(plan?.currentVersion?.contentEnc);
  const planSection = planContent ? text(planContent[programme.type === "CELLULAR_ADVANTAGE" ? "cellularAdvantage" : "sacredVitality"], 4000) : null;
  return {
    ...toProgrammeCard(programme),
    approved: toSummary(readContent(programme.approvedSummaryEnc)),
    plan: toPlanSummary(plan) && { ...toPlanSummary(plan), section: planSection },
    consultations: consultations.map((consultation) => ({
      id: consultation.id,
      kind: consultation.kind,
      status: lower(consultation.status),
      startsAt: iso(consultation.appointment.startsAt),
      practitionerName: consultation.practitioner?.fullName ?? null,
      notesShared: Boolean(consultation.outcomeApprovedAt),
    })),
    prescriptions: prescriptions.map((prescription) => ({
      id: prescription.id,
      medicines: prescription.items.map((item) => `${item.medicineName} ${item.strength}`.trim()),
      prescriber: prescription.prescriber.fullName,
      issuedAt: iso(prescription.issuedAt),
      status: lower(prescription.order.status),
    })),
    formulations: formulations.map((formulation) => ({
      id: formulation.id,
      name: formulation.name,
      practitioner: formulation.practitioner.fullName,
      approvedAt: iso(formulation.approvedAt),
      status: lower(formulation.order.status),
    })),
  };
}

export function toPlan(plan) {
  const version = plan?.currentVersion;
  if (!version) return { plan: null };
  const content = readContent(version.contentEnc) ?? {};
  return {
    plan: {
      status: lower(version.status),
      version: version.version,
      approvedAt: iso(version.approvedAt),
      approvedBy: version.approvedBy ? { name: version.approvedBy.fullName, title: version.approvedBy.title } : null,
      nextReviewAt: iso(version.nextReviewAt),
      goals: strings(content.goals),
      cellularAdvantage: text(content.cellularAdvantage, 4000),
      sacredVitality: text(content.sacredVitality, 4000),
      monitoring: list(content.monitoring, (item) =>
        text(item?.what, 200) ? { what: text(item.what, 200), frequency: text(item.frequency, 120) } : null,
      ),
      referrals: list(content.referrals, (item) => (text(item?.to, 200) ? { to: text(item.to, 200), reason: text(item.reason) } : null)),
      tasks: version.tasks.map((task) => ({
        id: task.id,
        title: task.title,
        description: task.description,
        programme: task.programme,
        isClinical: task.isClinical,
        dueAt: iso(task.dueAt),
        completedAt: iso(task.completedAt),
      })),
    },
  };
}
