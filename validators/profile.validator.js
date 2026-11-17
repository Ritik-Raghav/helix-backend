import { z } from "zod";
import { isValidTimeZone } from "../lib/zonedTime.js";

const password = (message) => z.string().min(1, message).max(200);

export const contactSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.")).optional(),
    phone: z.string().trim().min(6, "Please enter a valid phone number.").max(24).optional(),
    timezone: z
      .string()
      .trim()
      .refine((value) => isValidTimeZone(value), "Please choose a valid time zone.")
      .optional(),
    currentPassword: z.string().max(200).optional(),
    phoneVerificationToken: z.string().max(1000).optional(),
    emailVerificationToken: z.string().max(1000).optional(),
  })
  .refine((body) => body.email !== undefined || body.phone !== undefined || body.timezone !== undefined, {
    message: "Nothing to change.",
  });

export const addressTypeParamsSchema = z.object({
  type: z.enum(["home", "delivery"]),
});

export const notificationsSchema = z.object({
  email: z.boolean(),
  sms: z.boolean(),
  push: z.boolean(),
});

export const consentKeyParamsSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{1,60}$/),
});

export const consentChoiceSchema = z.object({
  accepted: z.boolean(),
});

export const consentReviewSchema = z.object({
  version: z.string().trim().min(1).max(20),
});

export const sessionParamsSchema = z.object({
  sessionId: z.uuid(),
});

export const passwordChangeSchema = z.object({
  currentPassword: password("Please enter your current password."),
  newPassword: password("Please choose a new password."),
});

export const routeChangeSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(600)
    .transform((value) => value || null)
    .nullish()
    .transform((value) => value ?? null),
});

export const closureSchema = z.object({
  currentPassword: password("Please enter your password."),
  confirmation: z.literal("CLOSE", { error: "Type CLOSE to confirm." }),
});
