import { getAssessment, saveAssessmentDraft, submitAssessment } from "../services/assessment.service.js";
import {
  deleteQuestionnaireDocument,
  listQuestionnaireDocuments,
  uploadQuestionnaireDocument,
} from "../services/assessmentDocument.service.js";
import { toAssessment, toAssessmentDocument } from "../utils/assessment.mapper.js";
import { toAuthUser, toOnboarding } from "../utils/guest.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getAssessmentDraft(req, res) {
  const assessment = await getAssessment(req.guest);
  const documents = assessment.questionnaireId ? await listQuestionnaireDocuments(assessment.questionnaireId) : [];
  res.json(toAssessment(assessment, documents));
}

export async function patchAssessmentDraft(req, res) {
  res.json(await saveAssessmentDraft(req.guest, req.body, requestContext(req)));
}

export async function postAssessmentSubmission(req, res) {
  const guest = await submitAssessment(req.guest, req.body, requestContext(req));
  res.json({ user: toAuthUser(guest), onboarding: toOnboarding(guest) });
}

export async function postAssessmentDocument(req, res) {
  const document = await uploadQuestionnaireDocument(req.guest, req.file, requestContext(req));
  res.status(201).json({ document: toAssessmentDocument(document) });
}

export async function removeAssessmentDocument(req, res) {
  await deleteQuestionnaireDocument(req.guest, req.params.documentId, requestContext(req));
  res.status(204).end();
}
