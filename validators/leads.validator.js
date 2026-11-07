import { z } from "zod";

const answer = z.object({
  question: z.string().trim().min(1).max(300),
  answer: z.string().trim().min(1).max(300),
});

const campaignValue = z.string().trim().max(200).optional();

export const leadSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.")),
  phone: z.string().trim().min(6, "Please enter a valid telephone number.").max(30).optional(),
  contactConsent: z.literal(true, { error: "Please agree so that we can contact you about your enquiry." }),
  marketingConsent: z.boolean(),
  consentVersion: z.string().trim().min(1).max(20),
  source: z.string().trim().min(1).max(60),
  profile: z.string().trim().min(1).max(120),
  answers: z.array(answer).min(1).max(20),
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
});
