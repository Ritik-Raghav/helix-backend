import { Router } from "express";
import {
  getResult,
  getResultDocument,
  getResults,
  getSharedDocument,
  postDocumentLink,
} from "../controllers/results.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validateParams, validateQuery } from "../middleware/validate.js";
import { reportParamsSchema, sharedDocumentQuerySchema } from "../validators/results.validator.js";

export const resultsRouter = Router();

resultsRouter.get(
  "/:reportId/document/shared",
  validateParams(reportParamsSchema),
  validateQuery(sharedDocumentQuerySchema),
  getSharedDocument,
);

resultsRouter.use(requireAuth);

resultsRouter.get("/", getResults);
resultsRouter.get("/:reportId", validateParams(reportParamsSchema), getResult);
resultsRouter.get("/:reportId/document", validateParams(reportParamsSchema), getResultDocument);
resultsRouter.post("/:reportId/document-link", validateParams(reportParamsSchema), postDocumentLink);
