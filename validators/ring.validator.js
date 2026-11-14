import { z } from "zod";
import { RING_METRICS, RING_SYNC_MAX_DAYS } from "../config/ring.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export const metricParamsSchema = z.object({
  metric: z.string().transform((value) => value.toUpperCase().replace(/-/g, "_")).pipe(z.enum(Object.keys(RING_METRICS))),
});

export const metricQuerySchema = z.object({
  days: z.coerce.number().int().refine((value) => [7, 30, 90, 365].includes(value), "Use 7, 30, 90 or 365").default(30),
});

const metricsSchema = z
  .record(z.string(), z.number().finite())
  .superRefine((metrics, ctx) => {
    for (const [metric, value] of Object.entries(metrics)) {
      const config = RING_METRICS[metric];
      if (!config) ctx.addIssue({ code: "custom", path: [metric], message: "Unknown metric" });
      else if (value < config.min || value > config.max) {
        ctx.addIssue({ code: "custom", path: [metric], message: `Must be between ${config.min} and ${config.max}` });
      }
    }
  });

export const ringSyncSchema = z.object({
  device: z
    .object({
      model: z.string().trim().max(80).optional(),
      serialNumber: z.string().trim().max(80).optional(),
      firmware: z.string().trim().max(40).optional(),
      batteryPercent: z.number().int().min(0).max(255).optional(),
    })
    .default({}),
  days: z
    .array(
      z.object({
        date: z.iso.date().refine((value) => {
          const time = new Date(`${value}T00:00:00Z`).getTime();
          return time <= Date.now() + DAY_MS && time > Date.now() - (RING_SYNC_MAX_DAYS + 1) * DAY_MS;
        }, `Dates must be within the last ${RING_SYNC_MAX_DAYS} days`),
        metrics: metricsSchema,
      }),
    )
    .max(RING_SYNC_MAX_DAYS)
    .refine((days) => new Set(days.map((day) => day.date)).size === days.length, "Each date can appear once"),
});
