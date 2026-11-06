import { z } from "zod";

export const hurdleEventSchema = z
  .object({
    eventType: z.string().trim().min(1).max(80),
    orderNumber: z.string().trim().min(1).max(40),
  })
  .passthrough();
