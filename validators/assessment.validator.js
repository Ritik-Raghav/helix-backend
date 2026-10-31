import { z } from "zod";

const answerValue = z.union([
  z.string().max(2000),
  z.number(),
  z.boolean(),
  z.array(z.string().min(1).max(64)).max(50),
  z.array(z.record(z.string().min(1).max(32), z.string().max(1000))).max(30),
  z.null(),
]);

export const assessmentDraftSchema = z.object({
  templateVersion: z.string().trim().min(1).max(20),
  answers: z.record(z.string().min(1).max(64), answerValue),
  completedSections: z.array(z.string().min(1).max(64)).max(20),
  currentSection: z.string().min(1).max(64).nullable(),
});

export const assessmentSubmitSchema = assessmentDraftSchema.omit({ currentSection: true, completedSections: true }).extend({
  confirmed: z.literal(true, { error: "Please confirm your answers are accurate." }),
});

export const documentParamsSchema = z.object({
  documentId: z.uuid(),
});
