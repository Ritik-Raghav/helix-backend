import { z } from "zod";

export const paypalOrderParamsSchema = z.object({ orderId: z.string().regex(/^[A-Z0-9]{10,40}$/) });

export const paypalSubscriptionParamsSchema = z.object({ subscriptionId: z.string().regex(/^I-[A-Z0-9]{6,40}$/) });

export const paypalStartSchema = z.object({ client: z.enum(["web", "app"]).default("web") }).default({ client: "web" });
