export function toAssessment({ template, draft }) {
  return {
    template: { version: template.version, sections: template.definition.sections },
    draft: {
      answers: draft.answers,
      completedSections: draft.completedSections,
      currentSection: draft.currentSection,
      submitted: draft.status === "SUBMITTED" || draft.status === "AMENDMENT_IN_PROGRESS",
    },
  };
}
