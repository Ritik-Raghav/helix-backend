const MEASUREMENT_RANGES = { height: [100, 250], weight: [30, 300] };
const DEFAULT_TEXT_LIMIT = 500;
const NON_ANSWER_TYPES = new Set(["registrationSummary", "documentUpload", "heading"]);
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isAnswerQuestion(question) {
  return !NON_ANSWER_TYPES.has(question.type);
}

export function allQuestions(definition) {
  return definition.sections.flatMap((section) => section.questions);
}

export function answerableSections(definition) {
  return definition.sections.filter((section) => section.id !== "review");
}

export function isVisible(question, answers) {
  if (!question.showIf) return true;
  const { questionId, equals, includes, excludes } = question.showIf;
  const value = answers[questionId] ?? null;
  if (includes !== undefined) return Array.isArray(value) && value.includes(includes);
  if (excludes !== undefined) return Array.isArray(value) && value.length > 0 && !value.includes(excludes);
  return Array.isArray(equals) ? equals.includes(value) : equals === value;
}

export function hasAnswer(value) {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function isFilled(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function isComplete(question, value) {
  if (!hasAnswer(value)) return false;
  if (question.type !== "repeatGroup") return true;
  const required = question.fields.filter((field) => field.required);
  return value.every((item) => required.every((field) => isFilled(item[field.id])));
}

export function answerableQuestions(section, answers) {
  return section.questions.filter((q) => isAnswerQuestion(q) && isVisible(q, answers));
}

export function missingRequired(section, answers) {
  return answerableQuestions(section, answers)
    .filter((q) => q.required && !isComplete(q, answers[q.id]))
    .map((q) => q.id);
}

function isValidSelection(question, value) {
  if (!Array.isArray(value) || new Set(value).size !== value.length) return false;
  const options = new Map(question.options.map((option) => [option.value, option]));
  if (!value.every((v) => options.has(v))) return false;
  return value.length <= 1 || value.every((v) => !options.get(v).exclusive);
}

function isValidField(field, value) {
  if (typeof value !== "string") return false;
  if (value === "") return true;
  switch (field.type) {
    case "text":
      return value.length <= (field.maxLength ?? DEFAULT_TEXT_LIMIT);
    case "select":
      return field.options.some((option) => option.value === value);
    case "month":
      return MONTH_PATTERN.test(value) && value <= new Date().toISOString().slice(0, 7);
    default:
      return false;
  }
}

function isValidRepeat(question, value) {
  if (!Array.isArray(value) || value.length > (question.maxItems ?? 20)) return false;
  const fields = new Map(question.fields.map((field) => [field.id, field]));
  return value.every(
    (item) =>
      item !== null &&
      typeof item === "object" &&
      !Array.isArray(item) &&
      Object.entries(item).every(([key, v]) => fields.has(key) && isValidField(fields.get(key), v)),
  );
}

function isValidNumber(question, value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < question.min || value > question.max) return false;
  const steps = (value - question.min) / (question.step ?? 1);
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}

export function isValidValue(question, value) {
  if (value === null) return true;
  switch (question.type) {
    case "shortText":
    case "longText":
      return typeof value === "string" && value.length <= (question.maxLength ?? DEFAULT_TEXT_LIMIT);
    case "multiChoice":
      return isValidSelection(question, value);
    case "singleChoice":
      return typeof value === "string" && question.options.some((option) => option.value === value);
    case "yesNo":
      return typeof value === "boolean";
    case "measurement": {
      const [min, max] = MEASUREMENT_RANGES[question.measure];
      return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
    }
    case "repeatGroup":
      return isValidRepeat(question, value);
    case "number":
      return isValidNumber(question, value);
    default:
      return false;
  }
}

function withoutEmptyItems(question, value) {
  if (question.type !== "repeatGroup" || !Array.isArray(value)) return value;
  return value.filter((item) => Object.values(item).some(isFilled));
}

function visibleOnly(definition, answers) {
  const visible = new Set(definition.sections.flatMap((s) => answerableQuestions(s, answers).map((q) => q.id)));
  return Object.fromEntries(Object.entries(answers).filter(([id]) => visible.has(id)));
}

export function settleAnswers(definition, answers) {
  let settled = answers;
  for (;;) {
    const next = visibleOnly(definition, settled);
    if (Object.keys(next).length === Object.keys(settled).length) return settled;
    settled = next;
  }
}

export function keepVisibleAnswers(definition, answers) {
  const questions = new Map(allQuestions(definition).map((q) => [q.id, q]));
  return Object.fromEntries(
    Object.entries(settleAnswers(definition, answers))
      .map(([id, value]) => [id, withoutEmptyItems(questions.get(id), value)])
      .filter(([, value]) => hasAnswer(value)),
  );
}

export function forRoute(definition, route) {
  return {
    ...definition,
    sections: definition.sections.map((section) => ({
      ...section,
      questions: section.questions.filter((q) => !q.routes || q.routes.includes(route)),
    })),
  };
}

function matchesRule(rule, answers) {
  const value = answers[rule.when.questionId];
  return Array.isArray(value) && rule.when.includesAny.some((option) => value.includes(option));
}

export function triggeredSafetyRules(definition, answers) {
  return (definition.urgentSafetyRules ?? []).filter((rule) => matchesRule(rule, answers));
}

export function incompleteSections(definition, answers) {
  return answerableSections(definition)
    .filter((section) => missingRequired(section, answers).length > 0)
    .map((section) => section.id);
}
