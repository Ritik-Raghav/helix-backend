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

export const codeCheckLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please wait a few minutes before trying again.", code: "RATE_LIMITED" },
});

export const phoneCodeSendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many codes requested. Please try again later.", code: "RATE_LIMITED" },
});

export const emailCodeSendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many codes requested. Please try again later.", code: "RATE_LIMITED" },
});

export const messageSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `message-send:${req.guest.id}`,
  message: { error: "You've sent a lot of messages. Please wait a few minutes before sending another.", code: "RATE_LIMITED" },
});

export const messageUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `message-upload:${req.guest.id}`,
  message: { error: "You've attached a lot of files. Please wait a while before adding more.", code: "RATE_LIMITED" },
});

const tooManyPayments = { error: "Too many payment attempts. Please wait a few minutes and try again.", code: "RATE_LIMITED" };

export const paymentStartLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `payment-start:${req.guest.id}`,
  message: tooManyPayments,
});

export const paymentCheckLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 400,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `payment-check:${req.guest.id}`,
  message: tooManyPayments,
});
