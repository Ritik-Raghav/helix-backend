export function toAssessmentDocument(document) {
  return {
    id: document.id,
    fileName: document.fileName,
    mimeType: document.mimeType,
    sizeBytes: document.sizeBytes,
    uploadedAt: document.createdAt,
  };
}

export function toAssessment({ template, draft }, documents) {
  return {
    template: {
      version: template.version,
      sections: template.definition.sections,
      urgentSafetyRules: template.definition.urgentSafetyRules ?? [],
    },
    draft: {
      answers: draft.answers,
      completedSections: draft.completedSections,
      currentSection: draft.currentSection,
      submitted: draft.status === "SUBMITTED" || draft.status === "AMENDMENT_IN_PROGRESS",
      submittedAt: draft.submittedAt,
      documents: documents.map(toAssessmentDocument),
    },
  };
}
