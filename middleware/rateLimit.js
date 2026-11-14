import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

export const signUpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.SIGN_UP_RATE_LIMIT_PER_HOUR,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again later.", code: "RATE_LIMITED" },
});

const tooManySignIns = { error: "Too many attempts. Please wait a moment before trying again.", code: "RATE_LIMITED" };

export const signInIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: tooManySignIns,
});

export const signInEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: (req) => `sign-in:${String(req.body?.email ?? "").trim().toLowerCase()}`,
  message: tooManySignIns,
});

const tooManyLeads = { error: "Too many attempts. Please try again later.", code: "RATE_LIMITED" };

export const leadIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: tooManyLeads,
});

export const leadEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: (req) => `lead:${req.body.email}`,
  message: tooManyLeads,
});

export const staffSignInLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: tooManySignIns,
});

export const passwordCheckLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `password-check:${req.guest.id}`,
  message: { error: "Too many attempts. Please wait a few minutes before trying again.", code: "RATE_LIMITED" },
});
