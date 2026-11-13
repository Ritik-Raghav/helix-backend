import { Router } from "express";
import { getCalendarFile, getItem, getSchedule, postAcknowledge } from "../controllers/schedule.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRegistered } from "../middleware/requireRegistered.js";
import { validateParams, validateQuery } from "../middleware/validate.js";
import { scheduleParamsSchema, scheduleQuerySchema } from "../validators/schedule.validator.js";

export const scheduleRouter = Router();

scheduleRouter.use(requireAuth, requireRegistered);

const byId = validateParams(scheduleParamsSchema);
scheduleRouter.get("/", validateQuery(scheduleQuerySchema), getSchedule);
scheduleRouter.get("/:appointmentId", byId, getItem);
scheduleRouter.get("/:appointmentId/calendar.ics", byId, getCalendarFile);
scheduleRouter.post("/:appointmentId/acknowledge-change", byId, postAcknowledge);
