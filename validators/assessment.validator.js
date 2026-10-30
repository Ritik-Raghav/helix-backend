import { z } from "zod";

const answerValue = z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]);

export const assessmentDraftSchema = z.object({
  templateVersion: z.string().trim().min(1).max(20),
  answers: z.record(z.string().min(1).max(64), answerValue),
  completedSections: z.array(z.string().min(1).max(64)).max(20),
  currentSection: z.string().min(1).max(64).nullable(),
});
