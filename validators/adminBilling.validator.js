import { z } from "zod";
import { PAYMENT_FILTERS, SUBSCRIPTION_FILTERS } from "../config/billing.js";

const search = z.string().trim().max(120).optional();

export const paymentListQuerySchema = z.object({
  status: z.enum([...Object.keys(PAYMENT_FILTERS), "all"]).default("all"),
  kind: z.enum(["package", "membership", "all"]).default("all"),
  q: search,
  cursor: z.uuid().optional(),
});

export const subscriptionListQuerySchema = z.object({
  status: z.enum([...Object.keys(SUBSCRIPTION_FILTERS), "all"]).default("all"),
  kind: z.enum(["package", "membership", "all"]).default("all"),
  q: search,
  cursor: z.uuid().optional(),
});

export const paymentParamsSchema = z.object({ paymentId: z.uuid() });
export const subscriptionParamsSchema = z.object({ subscriptionId: z.uuid() });

export const reasonSchema = z.object({
  reason: z.string().trim().min(3, "Please give a short reason.").max(300),
});
