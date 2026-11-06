import { Router } from "express";
import { getResult, getResultDocument, getResults } from "../controllers/results.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validateParams } from "../middleware/validate.js";
import { reportParamsSchema } from "../validators/results.validator.js";

export const resultsRouter = Router();

resultsRouter.use(requireAuth);

resultsRouter.get("/", getResults);
resultsRouter.get("/:reportId", validateParams(reportParamsSchema), getResult);
resultsRouter.get("/:reportId/document", validateParams(reportParamsSchema), getResultDocument);
