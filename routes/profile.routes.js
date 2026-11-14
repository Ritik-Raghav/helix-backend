import { Router } from "express";
import {
  deleteAddress,
  deleteClosure,
  deleteRouteChange,
  deleteSession,
  getConsents,
  getProfileOverview,
  getSessions,
  patchContact,
  postClosure,
  postConsentReview,
  postExport,
  postPassword,
  postRevokeOtherSessions,
  postRouteChange,
  putAddress,
  putConsent,
  putNotifications,
} from "../controllers/profile.controller.js";
import { passwordCheckLimiter } from "../middleware/rateLimit.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import { addressSchema } from "../validators/diagnostics.validator.js";
import {
  addressTypeParamsSchema,
  closureSchema,
  consentChoiceSchema,
  consentKeyParamsSchema,
  consentReviewSchema,
  contactSchema,
  notificationsSchema,
  passwordChangeSchema,
  routeChangeSchema,
  sessionParamsSchema,
} from "../validators/profile.validator.js";

export const profileRouter = Router();

profileRouter.use(requireAuth);

profileRouter.get("/", getProfileOverview);
profileRouter.patch("/contact", passwordCheckLimiter, validateBody(contactSchema), patchContact);
profileRouter.put("/addresses/:type", validateParams(addressTypeParamsSchema), validateBody(addressSchema), putAddress);
profileRouter.delete("/addresses/:type", validateParams(addressTypeParamsSchema), deleteAddress);
profileRouter.put("/notifications", validateBody(notificationsSchema), putNotifications);

profileRouter.get("/consents", getConsents);
profileRouter.post("/consents/review", validateBody(consentReviewSchema), postConsentReview);
profileRouter.put("/consents/:key", validateParams(consentKeyParamsSchema), validateBody(consentChoiceSchema), putConsent);

profileRouter.get("/sessions", getSessions);
profileRouter.post("/sessions/revoke-others", postRevokeOtherSessions);
profileRouter.delete("/sessions/:sessionId", validateParams(sessionParamsSchema), deleteSession);
profileRouter.post("/password", passwordCheckLimiter, validateBody(passwordChangeSchema), postPassword);

profileRouter.post("/route-change", validateBody(routeChangeSchema), postRouteChange);
profileRouter.delete("/route-change", deleteRouteChange);

profileRouter.post("/export", postExport);
profileRouter.post("/closure", passwordCheckLimiter, validateBody(closureSchema), postClosure);
profileRouter.delete("/closure", deleteClosure);
