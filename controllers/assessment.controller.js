import { getAssessment, saveAssessmentDraft } from "../services/assessment.service.js";
import { toAssessment } from "../utils/assessment.mapper.js";

export async function getAssessmentDraft(req, res) {
  res.json(toAssessment(await getAssessment(req.guest)));
}

export async function patchAssessmentDraft(req, res) {
  res.json(await saveAssessmentDraft(req.guest, req.body));
}
