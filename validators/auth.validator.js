import { z } from "zod";

const mustConfirm = (message) => z.literal(true, { error: message });

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.")),
  phone: z.string().trim().min(6, "Please enter a valid phone number.").max(20),
  dateOfBirth: z.iso.date("Please enter a valid date of birth."),
  countryOfResidence: z.string().trim().toUpperCase().length(2),
  password: z.string().min(1).max(200),
  phoneVerificationToken: z.string().max(1000).optional(),
  emailVerificationToken: z.string().max(1000).optional(),
  eligibility: z.object({
    isAdult: mustConfirm("Please confirm you are 18 or older."),
    isResident: mustConfirm("Please confirm your country of residence is supported."),
    canReceiveMedication: mustConfirm("Please confirm you can receive deliveries at your address."),
  }),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.")),
  password: z.string().min(1, "Please enter your password.").max(200),
});

const code = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code.");

export const verifyContactSchema = z.object({
  phoneCode: code,
  emailCode: z.string().optional(),
});

export const resendCodeSchema = z.object({
  channel: z.literal("phone", { error: "Only SMS codes are sent for now." }),
});

export const changePhoneSchema = z.object({
  phone: z.string().trim().min(6, "Please enter a valid phone number.").max(24),
});

export const phoneCodeSendSchema = z.object({
  phone: z.string().trim().min(6, "Please enter your mobile number.").max(24),
});

export const phoneCodeVerifySchema = z.object({
  phone: z.string().trim().min(6).max(24),
  code,
});

const emailAddress = z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address."));

export const emailCodeSendSchema = z.object({ email: emailAddress });

export const emailCodeVerifySchema = z.object({ email: emailAddress, code });

export const passwordForgotSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.")),
});

export const passwordResendSchema = z.object({
  token: z.string().min(20).max(1000),
});

export const passwordResetSchema = z.object({
  token: z.string().min(20).max(1000),
  code,
  newPassword: z.string().min(1).max(200),
});
