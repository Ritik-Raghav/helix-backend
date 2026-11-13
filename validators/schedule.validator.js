import { z } from "zod";

export const scheduleQuerySchema = z.object({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
});

export const scheduleParamsSchema = z.object({ appointmentId: z.uuid() });
