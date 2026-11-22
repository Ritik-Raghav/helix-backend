import { Router } from "express";
import {
  getAssessmentDraft,
  patchAssessmentDraft,
  postAssessmentSubmission,
  postAssessmentDocument,
  removeAssessmentDocument,
} from "../controllers/assessment.controller.js";
import {
  getCheckoutSummary,
  getPayPalOrderStatus,
  getPayPalSubscriptionStatus,
  postCheckout,
  postPayPalCapture,
  postPayPalOrder,
  postPayPalSubscription,
  postPayPalSubscriptionConfirm,
} from "../controllers/checkout.controller.js";
import { getConsentDocument, getConsents, postConsents } from "../controllers/consent.controller.js";
import { getBloodTest, getRing, putBloodTest, putRing } from "../controllers/diagnostics.controller.js";
import { getProgress, putRoute } from "../controllers/onboarding.controller.js";
import { paymentCheckLimiter, paymentStartLimiter } from "../middleware/rateLimit.js";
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
import {
  paypalOrderParamsSchema,
  paypalStartSchema,
  paypalSubscriptionParamsSchema,
} from "../validators/payment.validator.js";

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
onboardingRouter.post("/checkout/paypal/order", paymentStartLimiter, validateBody(paypalStartSchema), postPayPalOrder);
onboardingRouter.get(
  "/checkout/paypal/order/:orderId",
  paymentCheckLimiter,
  validateParams(paypalOrderParamsSchema),
  getPayPalOrderStatus,
);
onboardingRouter.post(
  "/checkout/paypal/order/:orderId/capture",
  paymentCheckLimiter,
  validateParams(paypalOrderParamsSchema),
  postPayPalCapture,
);
onboardingRouter.post("/checkout/paypal/subscription", paymentStartLimiter, validateBody(paypalStartSchema), postPayPalSubscription);
onboardingRouter.get(
  "/checkout/paypal/subscription/:subscriptionId",
  paymentCheckLimiter,
  validateParams(paypalSubscriptionParamsSchema),
  getPayPalOrderStatus,
  getPayPalSubscriptionStatus,
);
onboardingRouter.post(
  "/checkout/paypal/subscription/:subscriptionId/confirm",
  paymentCheckLimiter,
  validateParams(paypalSubscriptionParamsSchema),
  postPayPalSubscriptionConfirm,
);
