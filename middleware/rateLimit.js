import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

export const signUpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.SIGN_UP_RATE_LIMIT_PER_HOUR,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again later.", code: "RATE_LIMITED" },
});
