import { z } from "zod";

export const hurdleEventSchema = z
  .object({
    eventType: z.string().trim().min(1).max(80),
    orderNumber: z.string().trim().min(1).max(40),
  })
  .passthrough();

export const paypalEventSchema = z
  .object({
    id: z.string().min(1).max(100),
    event_type: z.string().min(1).max(100),
    resource: z.record(z.string(), z.unknown()),
  })
  .passthrough();
