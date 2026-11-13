import { Router } from "express";
import {
  getHub,
  getOne,
  getSlots,
  postCancel,
  postConsultation,
  postJoin,
  postPhoneFallback,
  postReschedule,
} from "../controllers/consultations.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRegistered } from "../middleware/requireRegistered.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import {
  bookConsultationSchema,
  consultationParamsSchema,
  rescheduleConsultationSchema,
  slotsQuerySchema,
} from "../validators/consultations.validator.js";

export const consultationsRouter = Router();

consultationsRouter.use(requireAuth, requireRegistered);

consultationsRouter.get("/", getHub);
consultationsRouter.get("/slots", validateQuery(slotsQuerySchema), getSlots);
consultationsRouter.post("/", validateBody(bookConsultationSchema), postConsultation);

const byId = validateParams(consultationParamsSchema);
consultationsRouter.get("/:consultationId", byId, getOne);
consultationsRouter.post("/:consultationId/reschedule", byId, validateBody(rescheduleConsultationSchema), postReschedule);
consultationsRouter.post("/:consultationId/cancel", byId, postCancel);
consultationsRouter.post("/:consultationId/join", byId, postJoin);
consultationsRouter.post("/:consultationId/phone-fallback", byId, postPhoneFallback);
