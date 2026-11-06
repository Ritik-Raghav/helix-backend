import { z } from "zod";

const mustConfirm = (message) => z.literal(true, { error: message });

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.")),
  phone: z.string().trim().min(6, "Please enter a valid phone number.").max(20),
  dateOfBirth: z.iso.date("Please enter a valid date of birth."),
  countryOfResidence: z.string().trim().toUpperCase().length(2),
  password: z.string().min(1).max(200),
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
