import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { paypalEnabled, verifyWebhook } from "../lib/paypal.js";

export async function verifyPayPalWebhook(req, _res, next) {
  if (!paypalEnabled() || !env.PAYPAL_WEBHOOK_ID) {
    throw new AppError(503, "WEBHOOKS_DISABLED", "Webhooks are not configured.");
  }
  if (!(await verifyWebhook(req.headers, req.body))) {
    throw new AppError(401, "INVALID_WEBHOOK_SIGNATURE", "Webhook not authorised.");
  }
  next();
}
