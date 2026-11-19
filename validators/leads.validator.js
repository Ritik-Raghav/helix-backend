import { z } from "zod";
import { HARMONY, LEAD_FORMS, LEAD_RULES, LEAD_STATUSES } from "../config/leads.js";

const answer = z.object({
  question: z.string().trim().min(1).max(300),
  answer: z.string().trim().min(1).max(300),
});

const campaignValue = z.string().trim().max(200).optional();

const contact = {
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.")),
  contactConsent: z.literal(true, { error: "Please agree so that we can contact you about your enquiry." }),
  marketingConsent: z.boolean(),
  consentVersion: z.string().trim().min(1).max(20),
  utm: z
    .object({
      utm_source: campaignValue,
      utm_medium: campaignValue,
      utm_campaign: campaignValue,
      utm_term: campaignValue,
      utm_content: campaignValue,
    })
    .default({}),
  website: z.string().max(200).optional(),
};

const phone = z.string().trim().min(6, "Please enter your telephone number.").max(30);

export const leadSchema = z.object({
  ...contact,
  phone,
  source: z.string().trim().min(1).max(60),
  profile: z.string().trim().min(1).max(120),
  answers: z.array(answer).min(1).max(20),
});

export const harmonyRequestSchema = z.object({
  ...contact,
  phone: z.union([z.literal(""), phone]).optional().transform((value) => value || null),
  partySize: z.enum(HARMONY.partySizes, { error: "Please choose how many guests will travel." }),
  message: z
    .string()
    .trim()
    .max(LEAD_RULES.maxMessageLength, `Please keep this to ${LEAD_RULES.maxMessageLength} characters.`)
    .optional()
    .transform((value) => value || null),
});

export const staffLeadListQuerySchema = z.object({
  form: z.enum(Object.keys(LEAD_FORMS)).default("assessment"),
  status: z.enum([...Object.keys(LEAD_STATUSES), "all"]).default("new"),
  q: z.string().trim().max(120).optional(),
  cursor: z.uuid().optional(),
});

export const leadParamsSchema = z.object({
  leadId: z.uuid(),
});

export const leadStatusSchema = z.object({
  status: z.enum(Object.keys(LEAD_STATUSES)),
  note: z
    .string()
    .trim()
    .max(LEAD_RULES.maxNoteLength, `Please keep notes to ${LEAD_RULES.maxNoteLength} characters.`)
    .optional()
    .transform((value) => value || null),
});
