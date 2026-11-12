import { decryptJson, encryptJson } from "../lib/encryption.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import {
  allQuestions,
  answerableSections,
  incompleteSections,
  isAnswerQuestion,
  isValidValue,
  forRoute,
  keepVisibleAnswers,
  missingRequired,
  triggeredSafetyRules,
} from "../utils/questionnaire.js";
import { progressAfterCompleting } from "./onboarding.service.js";

const EDITABLE_STATUSES = new Set(["NOT_STARTED", "IN_PROGRESS"]);

async function publishedTemplate() {
  const template = await prisma.questionnaireTemplate.findFirst({
    where: { publishedAt: { not: null, lte: new Date() } },
    orderBy: { publishedAt: "desc" },
  });
  if (!template) throw new AppError(503, "ASSESSMENT_UNAVAILABLE", "The health assessment is not available right now.");
  return template;
}

const forGuest = (template, guest) => ({ ...template, definition: forRoute(template.definition, guest.route) });

async function findQuestionnaire(guestId) {
  return prisma.questionnaire.findUnique({ where: { guestId }, include: { template: true } });
}

function sectionIdAt(definition, position) {
  return definition.sections[position - 1]?.id ?? null;
}

function sectionPosition(definition, sectionId) {
  return definition.sections.findIndex((s) => s.id === sectionId) + 1;
}

function progressPercent(definition, finished) {
  return Math.round((finished.length / answerableSections(definition).length) * 100);
}

function answerQuestions(definition) {
  return new Map(
    allQuestions(definition)
      .filter(isAnswerQuestion)
      .map((q) => [q.id, q]),
  );
}

function compatibleAnswers(definition, answers) {
  const questions = answerQuestions(definition);
  const valid = Object.entries(answers).filter(([id, value]) => questions.has(id) && isValidValue(questions.get(id), value));
  return keepVisibleAnswers(definition, Object.fromEntries(valid));
}

async function upgradeToLatestTemplate(questionnaire, guest) {
  if (!questionnaire || !EDITABLE_STATUSES.has(questionnaire.status)) return questionnaire;
  const latest = await publishedTemplate();
  if (latest.id === questionnaire.templateId) return questionnaire;

  const { definition } = forGuest(latest, guest);
  const previous = questionnaire.template.definition;
  const answers = compatibleAnswers(definition, questionnaire.answersEnc ? decryptJson(questionnaire.answersEnc) : {});
  const stillExisting = questionnaire.completedSections.filter((id) => sectionPosition(definition, id) > 0);
  const finished = finishedSections(definition, stillExisting, answers);
  const current = sectionPosition(definition, sectionIdAt(previous, questionnaire.currentSection)) || 1;

  return prisma.questionnaire.update({
    where: { id: questionnaire.id },
    data: {
      templateId: latest.id,
      answersEnc: encryptJson(answers),
      completedSections: finished,
      currentSection: current,
      progressPercent: progressPercent(definition, finished),
    },
    include: { template: true },
  });
}

export async function ensureQuestionnaire(guest) {
  const existing = await upgradeToLatestTemplate(await findQuestionnaire(guest.id), guest);
  if (existing) return existing;
  const template = await publishedTemplate();
  return prisma.questionnaire.create({
    data: { guestId: guest.id, templateId: template.id, status: "IN_PROGRESS" },
    include: { template: true },
  });
}

export async function getAssessment(guest) {
  const questionnaire = await upgradeToLatestTemplate(await findQuestionnaire(guest.id), guest);
  const template = forGuest(questionnaire?.template ?? (await publishedTemplate()), guest);

  return {
    template,
    questionnaireId: questionnaire?.id ?? null,
    draft: {
      answers: questionnaire?.answersEnc ? decryptJson(questionnaire.answersEnc) : {},
      completedSections: questionnaire?.completedSections ?? [],
      currentSection: questionnaire ? sectionIdAt(template.definition, questionnaire.currentSection) : null,
      status: questionnaire?.status ?? "NOT_STARTED",
      submittedAt: questionnaire?.submittedAt ?? null,
    },
  };
}

function validateAnswers(definition, answers) {
  const questions = answerQuestions(definition);
  for (const [id, value] of Object.entries(answers)) {
    const question = questions.get(id);
    if (!question) throw new AppError(400, "VALIDATION_ERROR", `Unknown question: ${id}.`);
    if (!isValidValue(question, value)) throw new AppError(400, "VALIDATION_ERROR", `Invalid answer for ${id}.`);
  }
}

function finishedSections(definition, requested, answers) {
  const sections = new Map(definition.sections.map((s) => [s.id, s]));
  for (const id of requested) {
    if (!sections.has(id)) throw new AppError(400, "VALIDATION_ERROR", `Unknown section: ${id}.`);
  }
  return [...new Set(requested)].filter((id) => {
    const section = sections.get(id);
    return section.questions.length > 0 && missingRequired(section, answers).length === 0;
  });
}

async function editableDraft(guest, templateVersion) {
  const existing = await upgradeToLatestTemplate(await findQuestionnaire(guest.id), guest);

  if (existing && !EDITABLE_STATUSES.has(existing.status)) {
    throw new AppError(409, "ASSESSMENT_SUBMITTED", "Your assessment has been submitted. Changes are made as amendments.");
  }

  const template = forGuest(existing?.template ?? (await publishedTemplate()), guest);
  if (template.version !== templateVersion) {
    throw new AppError(409, "TEMPLATE_OUTDATED", "The assessment has been updated. Please refresh to continue.");
  }
  return { existing, template };
}

function prepareDraft(definition, { answers, completedSections, currentSection }) {
  validateAnswers(definition, answers);
  const kept = keepVisibleAnswers(definition, answers);
  const finished = finishedSections(definition, completedSections, kept);

  const position = currentSection ? sectionPosition(definition, currentSection) : 1;
  if (position === 0) throw new AppError(400, "VALIDATION_ERROR", `Unknown section: ${currentSection}.`);

  return { answers: kept, finished, position };
}

function safetyUpdate(existing, definition, answers) {
  if (existing?.urgentSafetyTriggeredAt) return null;
  const triggered = triggeredSafetyRules(definition, answers);
  return triggered.length ? { at: new Date(), ruleIds: triggered.map((rule) => rule.id) } : null;
}

function safetyAudit(guest, questionnaireId, safety, context) {
  return {
    actorType: "GUEST",
    actorId: guest.id,
    action: "assessment.urgent_safety_triggered",
    entityType: "Questionnaire",
    entityId: questionnaireId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: { rules: safety.ruleIds },
  };
}

export async function saveAssessmentDraft(guest, payload, context = {}) {
  const { existing, template } = await editableDraft(guest, payload.templateVersion);
  const { definition } = template;
  const { answers, finished, position } = prepareDraft(definition, payload);
  const safety = safetyUpdate(existing, definition, answers);

  const data = {
    answersEnc: encryptJson(answers),
    completedSections: finished,
    currentSection: position,
    progressPercent: progressPercent(definition, finished),
    status: "IN_PROGRESS",
    lastSavedAt: new Date(),
    ...(safety && { urgentSafetyTriggeredAt: safety.at }),
  };

  const saved = await prisma.$transaction(async (tx) => {
    const row = await tx.questionnaire.upsert({
      where: { guestId: guest.id },
      create: { guestId: guest.id, templateId: template.id, ...data },
      update: data,
    });
    if (safety) await tx.auditEvent.create({ data: safetyAudit(guest, row.id, safety, context) });
    return row;
  });

  return { savedAt: saved.lastSavedAt, completedSections: saved.completedSections };
}

export async function submitAssessment(guest, payload, context) {
  const { existing, template } = await editableDraft(guest, payload.templateVersion);
  const { definition } = template;
  const { answers } = prepareDraft(definition, { ...payload, completedSections: [], currentSection: null });

  const incomplete = incompleteSections(definition, answers);
  if (incomplete.length) {
    const error = new AppError(400, "ASSESSMENT_INCOMPLETE", "Some required answers are still missing.");
    error.issues = incomplete.map((sectionId) => ({ path: sectionId, message: "Required answers missing" }));
    throw error;
  }

  const safety = safetyUpdate(existing, definition, answers);
  const finished = answerableSections(definition)
    .filter((section) => section.questions.length > 0)
    .map((section) => section.id);
  const now = new Date();
  const encrypted = encryptJson(answers);

  return prisma.$transaction(async (tx) => {
    const data = {
      answersEnc: encrypted,
      submittedSnapshotEnc: encrypted,
      completedSections: finished,
      currentSection: sectionPosition(definition, "review"),
      progressPercent: 100,
      status: "SUBMITTED",
      submittedAt: now,
      lastSavedAt: now,
      ...(safety && { urgentSafetyTriggeredAt: safety.at }),
    };
    const questionnaire = await tx.questionnaire.upsert({
      where: { guestId: guest.id },
      create: { guestId: guest.id, templateId: template.id, ...data },
      update: data,
    });
    if (safety) await tx.auditEvent.create({ data: safetyAudit(guest, questionnaire.id, safety, context) });

    const updatedGuest = await tx.guest.update({
      where: { id: guest.id },
      data: progressAfterCompleting(guest, "ASSESSMENT"),
    });

    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "assessment.submitted",
        entityType: "Questionnaire",
        entityId: questionnaire.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { templateVersion: template.version, urgentSafetyTriggered: Boolean(questionnaire.urgentSafetyTriggeredAt) },
      },
    });

    return updatedGuest;
  });
}
