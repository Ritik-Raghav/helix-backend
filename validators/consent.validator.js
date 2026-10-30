import { z } from "zod";

export const consentSubmissionSchema = z.object({
  version: z.string().trim().min(1).max(20),
  accepted: z.array(z.string().trim().min(1).max(64)).max(50),
  notificationPreferences: z.object({
    email: z.boolean(),
    sms: z.boolean(),
    push: z.boolean(),
  }),
});

export const consentDocumentQuerySchema = z.object({
  version: z.string().trim().min(1).max(20).optional(),
});
