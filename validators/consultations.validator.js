import { z } from "zod";
import { PRACTITIONER_CHOICES, PROGRAMME_TYPES } from "../config/consultations.js";
import { isValidTimeZone } from "../lib/zonedTime.js";

const programme = z.enum(PROGRAMME_TYPES);
const startsAt = z.iso.datetime({ offset: true });
const practitioner = z.union([z.enum(Object.values(PRACTITIONER_CHOICES)), z.uuid()]).default(PRACTITIONER_CHOICES.auto);

export const consultationParamsSchema = z.object({
  consultationId: z.uuid(),
});

export const slotsQuerySchema = z
  .object({
    programme: programme.optional(),
    consultationId: z.uuid().optional(),
    practitioner,
    timezone: z.string().max(64).refine(isValidTimeZone, "Unknown time zone").optional(),
  })
  .refine((query) => query.programme || query.consultationId, { message: "Choose a programme", path: ["programme"] });

export const bookConsultationSchema = z.object({
  programme,
  startsAt,
  practitioner,
  purpose: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((value) => value || undefined),
});

export const rescheduleConsultationSchema = z.object({
  startsAt,
  practitioner,
});
