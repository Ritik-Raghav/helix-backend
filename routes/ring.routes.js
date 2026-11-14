import { Router } from "express";
import { getMetric, getOverview, postDisconnect, postSync } from "../controllers/ring.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRegistered } from "../middleware/requireRegistered.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import { metricParamsSchema, metricQuerySchema, ringSyncSchema } from "../validators/ring.validator.js";

export const ringRouter = Router();

ringRouter.use(requireAuth, requireRegistered);

ringRouter.get("/", getOverview);
ringRouter.get("/metrics/:metric", validateParams(metricParamsSchema), validateQuery(metricQuerySchema), getMetric);
ringRouter.post("/sync", validateBody(ringSyncSchema), postSync);
ringRouter.post("/disconnect", postDisconnect);
