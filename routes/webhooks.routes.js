import { Router } from "express";
import { postHurdleWebhook, postPayPalWebhook } from "../controllers/webhooks.controller.js";
import { validateBody } from "../middleware/validate.js";
import { verifyHurdleWebhook } from "../middleware/verifyHurdleWebhook.js";
import { verifyPayPalWebhook } from "../middleware/verifyPayPalWebhook.js";
import { hurdleEventSchema, paypalEventSchema } from "../validators/webhooks.validator.js";

export const webhooksRouter = Router();

webhooksRouter.post("/hurdle", verifyHurdleWebhook, validateBody(hurdleEventSchema), postHurdleWebhook);
webhooksRouter.post("/paypal", validateBody(paypalEventSchema), verifyPayPalWebhook, postPayPalWebhook);
