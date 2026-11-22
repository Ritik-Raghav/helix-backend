import { z } from "zod";

const booleanFlag = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const booleanFlagOn = z
  .enum(["true", "false"])
  .default("true")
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
  GUEST_SIGN_IN_LOCKOUT: booleanFlagOn,
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),
  APP_SESSION_TTL_DAYS: z.coerce.number().int().positive().max(90).default(30),
  PHONE_VERIFICATION: z.enum(["off", "dev", "twilio"]).default("off"),
  TWILIO_ACCOUNT_SID: optional(z.string().trim().regex(/^AC[0-9a-f]{32}$/, "must start with AC (Twilio Console)")),
  TWILIO_AUTH_TOKEN: optional(z.string().trim().min(16)),
  TWILIO_API_KEY_SID: optional(z.string().trim().regex(/^SK[0-9a-f]{32}$/, "must start with SK")),
  TWILIO_API_KEY_SECRET: optional(z.string().trim().min(16)),
  TWILIO_VERIFY_SERVICE_SID: optional(z.string().trim().regex(/^VA[0-9a-f]{32}$/, "must start with VA")),
  TWILIO_VERIFY_BASE_URL: z.string().url().default("https://verify.twilio.com"),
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
  VIDEO_PROVIDER: z.enum(["dev", "chime"]).default("dev"),
  CHIME_REGION: z.string().trim().min(1).default("eu-west-2"),
  CHIME_MEDIA_REGION: z.string().trim().min(1).default("eu-west-2"),
  MAIL_TRANSPORT: z.enum(["log", "ses"]).default("log"),
  SES_REGION: optional(z.string().trim().min(1)),
  MAIL_FROM: z.string().trim().min(3).default("HELIXA <no-reply@helixacruises.com>"),
  MAIL_REPLY_TO: optional(z.string().trim().email()),
  SES_CONFIGURATION_SET: optional(z.string().trim().min(1)),
  EMAIL_VERIFICATION: z.enum(["off", "on"]).default("off"),
  HURDLE_WEBHOOK_SECRET: z.string().min(32, "must be at least 32 characters (openssl rand -hex 32)").optional(),
  PAYPAL_ENV: z.enum(["sandbox", "live"]).default("sandbox"),
  PAYPAL_SANDBOX_IN_PRODUCTION: booleanFlag,
  PAYPAL_CLIENT_ID: optional(z.string().trim().min(1)),
  PAYPAL_CLIENT_SECRET: optional(z.string().trim().min(1)),
  PAYPAL_WEBHOOK_ID: optional(z.string().trim().min(1)),
});

const parsed = schema
  .transform((config) => ({
    ...config,
    STORAGE_DRIVER: config.STORAGE_DRIVER ?? (config.NODE_ENV === "production" ? "s3" : "disk"),
    COOKIE_SECURE: config.COOKIE_SECURE ? config.COOKIE_SECURE === "true" : config.NODE_ENV === "production",
  }))
  .refine((config) => config.PHONE_VERIFICATION !== "twilio" || config.TWILIO_VERIFY_SERVICE_SID, {
    path: ["TWILIO_VERIFY_SERVICE_SID"],
    message: "is required when PHONE_VERIFICATION=twilio",
  })
  .refine(
    (config) =>
      config.PHONE_VERIFICATION !== "twilio" ||
      (config.TWILIO_ACCOUNT_SID && config.TWILIO_AUTH_TOKEN) ||
      (config.TWILIO_API_KEY_SID && config.TWILIO_API_KEY_SECRET),
    {
      path: ["TWILIO_AUTH_TOKEN"],
      message: "set TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN, or TWILIO_API_KEY_SID + TWILIO_API_KEY_SECRET",
    },
  )
  .refine((config) => !(config.NODE_ENV === "production" && config.EMAIL_VERIFICATION === "on" && config.MAIL_TRANSPORT !== "ses"), {
    path: ["EMAIL_VERIFICATION"],
    message: "needs MAIL_TRANSPORT=ses in production (log only prints the codes)",
  })
  .refine((config) => !(config.NODE_ENV === "production" && config.PHONE_VERIFICATION === "dev"), {
    path: ["PHONE_VERIFICATION"],
    message: "dev prints codes to the log; use twilio (or off) in production",
  })
  .refine((config) => config.STORAGE_DRIVER !== "s3" || config.S3_BUCKET, {
    path: ["S3_BUCKET"],
    message: "is required for S3 storage (the default when NODE_ENV=production; set STORAGE_DRIVER=disk to keep files on this machine)",
  })
  .refine((config) => Boolean(config.PAYPAL_CLIENT_ID) === Boolean(config.PAYPAL_CLIENT_SECRET), {
    path: ["PAYPAL_CLIENT_SECRET"],
    message: "set both PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET, or neither (checkout then places orders without payment)",
  })
  .refine(
    (config) =>
      !(
        config.NODE_ENV === "production" &&
        config.PAYPAL_CLIENT_ID &&
        config.PAYPAL_ENV !== "live" &&
        !config.PAYPAL_SANDBOX_IN_PRODUCTION
      ),
    {
      path: ["PAYPAL_ENV"],
      message: "must be live in production (sandbox takes no real money); set PAYPAL_SANDBOX_IN_PRODUCTION=true to test with sandbox",
    },
  )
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

if (env.isProduction && env.PAYPAL_CLIENT_ID && env.PAYPAL_ENV === "sandbox") {
  console.warn("PayPal is in SANDBOX mode: payments are tests and no real money is taken.");
}
