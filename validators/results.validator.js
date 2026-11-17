import { z } from "zod";

export const reportParamsSchema = z.object({
  reportId: z.uuid(),
});

export const sharedDocumentQuerySchema = z.object({
  token: z.string().min(20).max(1000),
});
