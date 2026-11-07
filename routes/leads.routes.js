import { Router } from "express";
import { postLead } from "../controllers/leads.controller.js";
import { leadEmailLimiter, leadIpLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { leadSchema } from "../validators/leads.validator.js";

export const leadsRouter = Router();

leadsRouter.post("/", leadIpLimiter, validateBody(leadSchema), leadEmailLimiter, postLead);
