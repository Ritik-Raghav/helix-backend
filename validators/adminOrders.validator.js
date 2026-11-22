import { z } from "zod";
import { BLOOD_TEST_FILTERS, RING_FILTERS } from "../config/adminOrders.js";

const search = z.string().trim().max(120).optional();
const cursor = z.string().trim().max(200).optional();
const blankToUndefined = (value) => (value === "" ? undefined : value);
const optionalText = (max) => z.preprocess(blankToUndefined, z.string().trim().max(max).optional());

export const bloodTestListQuerySchema = z.object({
  status: z.enum([...Object.keys(BLOOD_TEST_FILTERS), "all"]).default("all"),
  q: search,
  cursor,
});

export const ringListQuerySchema = z.object({
  status: z.enum(RING_FILTERS).default("to_dispatch"),
  q: search,
  cursor,
});

export const orderParamsSchema = z.object({ orderId: z.uuid() });

const issueNote = z.string().trim().min(3, "Please say what happened.").max(300);

export const ringStatusSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("processing") }),
  z.object({
    status: z.literal("dispatched"),
    courier: z.string().trim().min(2, "Please enter the courier.").max(60),
    trackingNumber: optionalText(60),
    trackingUrl: z.preprocess(blankToUndefined, z.url({ protocol: /^https$/, message: "Please enter an https link." }).max(500).optional()),
  }),
  z.object({ status: z.literal("delivered") }),
  z.object({ status: z.literal("returned"), note: issueNote }),
  z.object({ status: z.literal("replacement"), note: issueNote }),
]);

export const ringSizeSchema = z.object({ size: z.number().int() });
