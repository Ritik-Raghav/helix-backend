import { z } from "zod";
import { isValidTimeZone } from "../lib/zonedTime.js";

export const staffConsultationParamsSchema = z.object({ consultationId: z.uuid() });

export const staffConsultationListQuerySchema = z.object({
  scope: z.enum(["today", "upcoming", "past"]).default("today"),
  timezone: z.string().max(64).refine(isValidTimeZone, "Unknown time zone").default("Europe/London"),
  practitionerId: z.uuid().optional(),
});

export const noteSchema = z.object({ text: z.string().trim().min(1).max(5000) });
