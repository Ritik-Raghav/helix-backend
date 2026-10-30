import { Router } from "express";
import { getAssessmentDraft, patchAssessmentDraft } from "../controllers/assessment.controller.js";
import { getConsentDocument, getConsents, postConsents } from "../controllers/consent.controller.js";
import { getProgress, putRoute } from "../controllers/onboarding.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { assessmentDraftSchema } from "../validators/assessment.validator.js";
import { consentDocumentQuerySchema, consentSubmissionSchema } from "../validators/consent.validator.js";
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
