import { timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";

export const HURDLE_SECRET_HEADER = "x-helix-webhook-secret";

export function verifyHurdleWebhook(req, _res, next) {
  if (!env.HURDLE_WEBHOOK_SECRET) {
    throw new AppError(503, "WEBHOOKS_DISABLED", "Webhooks are not configured.");
  }
  const expected = Buffer.from(env.HURDLE_WEBHOOK_SECRET);
  const received = Buffer.from(String(req.get(HURDLE_SECRET_HEADER) ?? ""));
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    throw new AppError(401, "INVALID_WEBHOOK_SECRET", "Webhook not authorised.");
  }
  next();
}
