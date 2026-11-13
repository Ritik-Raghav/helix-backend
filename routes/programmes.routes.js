import { Router } from "express";
import { getHub, getMyPlan, getOne, patchTask } from "../controllers/programmes.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRegistered } from "../middleware/requireRegistered.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import { programmeParamsSchema, taskBodySchema, taskParamsSchema } from "../validators/programmes.validator.js";

export const programmesRouter = Router();

programmesRouter.use(requireAuth, requireRegistered);

programmesRouter.get("/", getHub);
programmesRouter.get("/plan", getMyPlan);
programmesRouter.patch("/plan/tasks/:taskId", validateParams(taskParamsSchema), validateBody(taskBodySchema), patchTask);
programmesRouter.get("/:slug", validateParams(programmeParamsSchema), getOne);
