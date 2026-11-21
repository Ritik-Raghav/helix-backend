import { z } from "zod";
import { isValidTimeZone } from "../lib/zonedTime.js";

const PRACTITIONER_ROLES = ["CLINICIAN", "PRACTITIONER"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

const tags = z
  .array(z.string().trim().min(1).max(60))
  .max(12)
  .transform((items) => [...new Set(items)]);

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .nullable()
  .transform((value) => (value ? value : null))
  .pipe(z.email().max(254).nullable());

const profile = {
  fullName: z.string().trim().min(2).max(120),
  email: optionalEmail,
  role: z.enum(PRACTITIONER_ROLES),
  title: z.string().trim().min(2).max(80),
  bio: optionalText(1200),
  qualifications: optionalText(300),
  specialties: tags,
  languages: tags,
  timezone: z.string().max(64).refine(isValidTimeZone, "Unknown time zone"),
  publicProfile: z.boolean(),
};

export const practitionerParamsSchema = z.object({ practitionerId: z.uuid() });
export const timeOffParamsSchema = z.object({ practitionerId: z.uuid(), timeOffId: z.uuid() });

export const practitionerListQuerySchema = z.object({
  filter: z.enum(["all", "listed", "hidden", "inactive"]).default("all"),
  search: z.string().trim().max(100).optional(),
});

export const createPractitionerSchema = z.object({
  ...profile,
  email: optionalEmail.default(null),
  specialties: tags.default([]),
  languages: tags.default([]),
  timezone: profile.timezone.default("Europe/London"),
  publicProfile: z.boolean().default(false),
});

export const updatePractitionerSchema = z
  .object({ ...profile, active: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: "Nothing to update" });

const minutesOf = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

export const hoursSchema = z
  .object({
    timezone: z.string().max(64).refine(isValidTimeZone, "Unknown time zone"),
    windows: z
      .array(
        z
          .object({ weekday: z.number().int().min(1).max(7), start: z.string().regex(TIME), end: z.string().regex(TIME) })
          .transform(({ weekday, start, end }) => ({ weekday, startMinute: minutesOf(start), endMinute: minutesOf(end) }))
          .refine((window) => window.startMinute % 15 === 0 && window.endMinute % 15 === 0, {
            message: "Use quarter-hour times",
          })
          .refine((window) => window.endMinute - window.startMinute >= 45, {
            message: "Each window must be at least 45 minutes long",
          }),
      )
      .max(42),
  })
  .superRefine((body, ctx) => {
    for (let weekday = 1; weekday <= 7; weekday += 1) {
      const day = body.windows.filter((w) => w.weekday === weekday).sort((a, b) => a.startMinute - b.startMinute);
      for (let i = 1; i < day.length; i += 1) {
        if (day[i].startMinute < day[i - 1].endMinute) {
          ctx.addIssue({ code: "custom", path: ["windows"], message: "Windows on the same day can't overlap" });
          return;
        }
      }
    }
  });

export const timeOffSchema = z
  .object({
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
    reason: optionalText(200),
  })
  .refine((body) => new Date(body.startsAt) < new Date(body.endsAt), {
    message: "The end must be after the start",
    path: ["endsAt"],
  });
