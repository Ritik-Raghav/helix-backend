import { Router } from "express";
import { getPhoto, getPractitioners } from "../controllers/practitioners.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRegistered } from "../middleware/requireRegistered.js";
import { validateParams } from "../middleware/validate.js";
import { practitionerParamsSchema } from "../validators/adminPractitioners.validator.js";

export const practitionersRouter = Router();

practitionersRouter.get("/:practitionerId/photo", validateParams(practitionerParamsSchema), getPhoto);
practitionersRouter.get("/", requireAuth, requireRegistered, getPractitioners);
