import { Router } from "express";
import { postHurdleWebhook } from "../controllers/webhooks.controller.js";
import { validateBody } from "../middleware/validate.js";
import { verifyHurdleWebhook } from "../middleware/verifyHurdleWebhook.js";
import { hurdleEventSchema } from "../validators/webhooks.validator.js";

export const webhooksRouter = Router();

webhooksRouter.post("/hurdle", verifyHurdleWebhook, validateBody(hurdleEventSchema), postHurdleWebhook);
