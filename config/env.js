import { z } from "zod";

const booleanFlag = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const optional = (type) => z.preprocess((value) => (value === "" ? undefined : value), type.optional());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
  ADMIN_ORIGIN: z.string().url().default("http://localhost:5174"),
  CORS_EXTRA_ORIGINS: z
    .string()
    .default("")
    .transform((value) => value.split(",").map((origin) => origin.trim().replace(/\/+$/, "")).filter(Boolean))
    .pipe(z.array(z.string().url("must be a comma-separated list of origins, e.g. https://helixa.com"))),
  COOKIE_SECURE: optional(z.enum(["true", "false"])),
  STAFF_MFA_REQUIRED: booleanFlag,
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),
  APP_SESSION_TTL_DAYS: z.coerce.number().int().positive().max(90).default(30),
  CONTACT_VERIFICATION_ENABLED: booleanFlag.refine((enabled) => !enabled, {
    message: "OTP verification is not implemented yet; keep CONTACT_VERIFICATION_ENABLED=false",
  }),
  SIGN_UP_RATE_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(10),
  STORAGE_DRIVER: optional(z.enum(["disk", "s3"])),
  STORAGE_DIR: z.string().min(1).default("storage"),
  S3_BUCKET: optional(z.string().trim().min(3)),
  S3_PREFIX: z
    .string()
    .trim()
    .regex(/^([a-z0-9-]+\/)*$/, "must be empty or end with a slash, e.g. production/")
    .default(""),
  S3_ENDPOINT: optional(z.string().url()),
  CDN_BASE_URL: optional(z.string().url().refine((value) => value.startsWith("https://"), "must start with https://")),
  AWS_REGION: z.string().trim().min(1).default("eu-west-2"),
  AWS_ACCESS_KEY_ID: optional(z.string().trim().min(16)),
  AWS_SECRET_ACCESS_KEY: optional(z.string().trim().min(16)),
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

const parsed = schema
  .transform((config) => ({
    ...config,
    STORAGE_DRIVER: config.STORAGE_DRIVER ?? (config.NODE_ENV === "production" ? "s3" : "disk"),
    COOKIE_SECURE: config.COOKIE_SECURE ? config.COOKIE_SECURE === "true" : config.NODE_ENV === "production",
  }))
  .refine((config) => config.STORAGE_DRIVER !== "s3" || config.S3_BUCKET, {
    path: ["S3_BUCKET"],
    message: "is required for S3 storage (the default when NODE_ENV=production; set STORAGE_DRIVER=disk to keep files on this machine)",
  })
  .refine((config) => Boolean(config.AWS_ACCESS_KEY_ID) === Boolean(config.AWS_SECRET_ACCESS_KEY), {
    path: ["AWS_SECRET_ACCESS_KEY"],
    message: "set both AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY, or neither (to use the EC2 instance role)",
  })
  .safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
});
