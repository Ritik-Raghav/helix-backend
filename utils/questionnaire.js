const MEASUREMENT_RANGES = { height: [100, 250], weight: [30, 300] };
const DEFAULT_TEXT_LIMIT = 500;

export function allQuestions(definition) {
  return definition.sections.flatMap((section) => section.questions);
}

export function answerableSections(definition) {
  return definition.sections.filter((section) => section.id !== "review");
}

export function isVisible(question, answers) {
  if (question.type === "registrationSummary" || !question.showIf) return true;
  const { questionId, equals } = question.showIf;
  const value = answers[questionId] ?? null;
  return Array.isArray(equals) ? equals.includes(value) : equals === value;
}

export function hasAnswer(value) {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return true;
}

export function answerableQuestions(section, answers) {
  return section.questions.filter((q) => q.type !== "registrationSummary" && isVisible(q, answers));
}

export function missingRequired(section, answers) {
  return answerableQuestions(section, answers)
    .filter((q) => q.required && !hasAnswer(answers[q.id]))
    .map((q) => q.id);
}

export function isValidValue(question, value) {
  if (value === null) return true;
  switch (question.type) {
    case "shortText":
      return typeof value === "string" && value.length <= (question.maxLength ?? DEFAULT_TEXT_LIMIT);
    case "singleChoice":
      return typeof value === "string" && question.options.some((option) => option.value === value);
    case "yesNo":
      return typeof value === "boolean";
    case "measurement": {
      const [min, max] = MEASUREMENT_RANGES[question.measure];
      return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
    }
    default:
      return false;
  }
}

export function keepVisibleAnswers(definition, answers) {
  const visible = new Set(definition.sections.flatMap((s) => answerableQuestions(s, answers).map((q) => q.id)));
  return Object.fromEntries(Object.entries(answers).filter(([id, value]) => visible.has(id) && hasAnswer(value)));
}
