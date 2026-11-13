import { z } from "zod";

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullish()
    .transform((value) => value ?? null);

const isoDate = z.iso.date({ error: "Please choose a valid date." });

export const addressSchema = z.object({
  line1: z.string().trim().min(1, "Please enter the first line of the address.").max(120),
  line2: optionalText(120),
  city: z.string().trim().min(1, "Please enter the town or city.").max(80),
  region: optionalText(80),
  postcode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Please enter the postcode.")
    .max(12)
    .regex(/^[A-Z0-9][A-Z0-9 -]*$/, "Please enter a valid postcode."),
  countryCode: z.string().trim().toUpperCase().length(2, "Please choose a country."),
  accessNotes: optionalText(300),
});

export const bloodTestRequestSchema = z.object({
  address: addressSchema,
  preferredWindow: z.object({ from: isoDate, to: isoDate }).nullish().transform((value) => value ?? null),
  preferredTimeSlot: z
    .enum(["morning", "midday", "afternoon"])
    .nullish()
    .transform((value) => value ?? null),
});

export const ringOrderSchema = z
  .object({
    size: z.number().int().min(6).max(13).nullable(),
    sizingKit: z.boolean(),
    address: addressSchema,
  })
  .refine((value) => value.sizingKit !== (value.size !== null), {
    message: "Please choose a ring size, or ask for a sizing kit.",
    path: ["size"],
  });
