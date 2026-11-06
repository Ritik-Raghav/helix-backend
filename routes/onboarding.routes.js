import { Router } from "express";
import {
  getAssessmentDraft,
  patchAssessmentDraft,
  postAssessmentSubmission,
  postAssessmentDocument,
  removeAssessmentDocument,
} from "../controllers/assessment.controller.js";
import { getCheckoutSummary, postCheckout } from "../controllers/checkout.controller.js";
import { getConsentDocument, getConsents, postConsents } from "../controllers/consent.controller.js";
import { getBloodTest, getRing, putBloodTest, putRing } from "../controllers/diagnostics.controller.js";
import { getProgress, putRoute } from "../controllers/onboarding.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { uploadSingleFile } from "../middleware/upload.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import {
  assessmentDraftSchema,
  assessmentSubmitSchema,
  documentParamsSchema,
} from "../validators/assessment.validator.js";
import { consentDocumentQuerySchema, consentSubmissionSchema } from "../validators/consent.validator.js";
import { bloodTestRequestSchema, ringOrderSchema } from "../validators/diagnostics.validator.js";
import { routeSchema } from "../validators/onboarding.validator.js";

export const onboardingRouter = Router();

onboardingRouter.use(requireAuth);

onboardingRouter.get("/progress", getProgress);
onboardingRouter.put("/route", validateBody(routeSchema), putRoute);

onboardingRouter.get("/consents", getConsents);
onboardingRouter.post("/consents", validateBody(consentSubmissionSchema), postConsents);
onboardingRouter.get("/consents/document", validateQuery(consentDocumentQuerySchema), getConsentDocument);

onboardingRouter.get("/assessment", getAssessmentDraft);
onboardingRouter.patch("/assessment", validateBody(assessmentDraftSchema), patchAssessmentDraft);
onboardingRouter.post("/assessment/submit", validateBody(assessmentSubmitSchema), postAssessmentSubmission);
onboardingRouter.post("/assessment/documents", uploadSingleFile, postAssessmentDocument);
onboardingRouter.delete(
  "/assessment/documents/:documentId",
  validateParams(documentParamsSchema),
  removeAssessmentDocument,
);

onboardingRouter.get("/diagnostics/blood-test", getBloodTest);
onboardingRouter.put("/diagnostics/blood-test", validateBody(bloodTestRequestSchema), putBloodTest);
onboardingRouter.get("/diagnostics/ring", getRing);
onboardingRouter.put("/diagnostics/ring", validateBody(ringOrderSchema), putRing);

onboardingRouter.get("/checkout", getCheckoutSummary);
onboardingRouter.post("/checkout", postCheckout);
