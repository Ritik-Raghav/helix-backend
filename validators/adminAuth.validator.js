import { z } from "zod";

export const staffSignInSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});

export const staffVerifySchema = z.object({
  mfaToken: z.string().min(10).max(500),
  code: z.string().trim().regex(/^\d{6}$/),
});
