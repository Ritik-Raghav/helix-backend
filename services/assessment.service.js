import { decryptJson, encryptJson } from "../lib/encryption.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import {
  allQuestions,
  answerableSections,
  isValidValue,
  keepVisibleAnswers,
  missingRequired,
} from "../utils/questionnaire.js";

async function publishedTemplate() {
  const template = await prisma.questionnaireTemplate.findFirst({
    where: { publishedAt: { not: null, lte: new Date() } },
    orderBy: { publishedAt: "desc" },
  });
  if (!template) throw new AppError(503, "ASSESSMENT_UNAVAILABLE", "The health assessment is not available right now.");
  return template;
}

async function findQuestionnaire(guestId) {
  return prisma.questionnaire.findUnique({ where: { guestId }, include: { template: true } });
}

function sectionIdAt(definition, position) {
  return definition.sections[position - 1]?.id ?? null;
}

export async function getAssessment(guest) {
  const questionnaire = await findQuestionnaire(guest.id);
  const template = questionnaire?.template ?? (await publishedTemplate());

  return {
    template,
    draft: {
      answers: questionnaire?.answersEnc ? decryptJson(questionnaire.answersEnc) : {},
      completedSections: questionnaire?.completedSections ?? [],
      currentSection: questionnaire ? sectionIdAt(template.definition, questionnaire.currentSection) : null,
      status: questionnaire?.status ?? "NOT_STARTED",
    },
  };
}

function validateAnswers(definition, answers) {
  const questions = new Map(
    allQuestions(definition)
      .filter((q) => q.type !== "registrationSummary")
      .map((q) => [q.id, q]),
  );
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

export async function saveAssessmentDraft(guest, { templateVersion, answers, completedSections, currentSection }) {
  const existing = await findQuestionnaire(guest.id);

  if (existing && existing.status !== "NOT_STARTED" && existing.status !== "IN_PROGRESS") {
    throw new AppError(409, "ASSESSMENT_SUBMITTED", "Your assessment has been submitted. Changes are made as amendments.");
  }

  const template = existing?.template ?? (await publishedTemplate());
  if (template.version !== templateVersion) {
    throw new AppError(409, "TEMPLATE_OUTDATED", "The assessment has been updated. Please refresh to continue.");
  }

  const { definition } = template;
  validateAnswers(definition, answers);
  const kept = keepVisibleAnswers(definition, answers);
  const finished = finishedSections(definition, completedSections, kept);

  const position = currentSection ? definition.sections.findIndex((s) => s.id === currentSection) + 1 : 1;
  if (position === 0) throw new AppError(400, "VALIDATION_ERROR", `Unknown section: ${currentSection}.`);

  const data = {
    answersEnc: encryptJson(kept),
    completedSections: finished,
    currentSection: position,
    progressPercent: Math.round((finished.length / answerableSections(definition).length) * 100),
    status: "IN_PROGRESS",
    lastSavedAt: new Date(),
  };

  const saved = await prisma.questionnaire.upsert({
    where: { guestId: guest.id },
    create: { guestId: guest.id, templateId: template.id, ...data },
    update: data,
  });

  return { savedAt: saved.lastSavedAt, completedSections: saved.completedSections };
}
