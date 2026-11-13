import { z } from "zod";

const booleanFlag = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
  ADMIN_ORIGIN: z.string().url().default("http://localhost:5174"),
  STAFF_MFA_REQUIRED: booleanFlag,
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),
  APP_SESSION_TTL_DAYS: z.coerce.number().int().positive().max(90).default(30),
  CONTACT_VERIFICATION_ENABLED: booleanFlag.refine((enabled) => !enabled, {
    message: "OTP verification is not implemented yet; keep CONTACT_VERIFICATION_ENABLED=false",
  }),
  SIGN_UP_RATE_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(10),
  STORAGE_DIR: z.string().min(1).default("storage"),
  MAX_UPLOAD_MB: z.coerce.number().int().positive().max(50).default(20),
  DATA_ENCRYPTION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, "base64").length === 32, {
      message: "must be 32 random bytes, base64-encoded (openssl rand -base64 32)",
    }),
  HURDLE_API_BASE_URL: z.string().url().default("https://api.sandbox.hurdle.bio"),
  HURDLE_API_KEY: z.string().min(1),
  HURDLE_BLOOD_TEST_PRODUCT_CODE: z.string().min(1).default("C1BLP00300"),
  VIDEO_PROVIDER: z.enum(["dev", "vonage"]).default("dev").refine((provider) => provider === "dev", {
    message: "Vonage Video is not connected yet; keep VIDEO_PROVIDER=dev",
  }),
  MAIL_TRANSPORT: z.enum(["log", "ses"]).default("log").refine((transport) => transport === "log", {
    message: "AWS SES is not connected yet; keep MAIL_TRANSPORT=log",
  }),
  HURDLE_WEBHOOK_SECRET: z.string().min(32, "must be at least 32 characters (openssl rand -hex 32)").optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
});
