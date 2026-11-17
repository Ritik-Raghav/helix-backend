import { randomInt } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";
import { deliverEmail } from "./mailer.js";
import { keyedHash } from "./signedToken.js";

const CODE_LENGTH = 6;
const HASH_PURPOSE = "email-code";

export const emailVerificationEnabled = () => env.EMAIL_VERIFICATION === "on";

export const hashEmailCode = (email, code) => keyedHash(HASH_PURPOSE, `${email}:${code}`);

export const maskEmail = (email) => {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}${"•".repeat(Math.max(2, Math.min(name.length - 1, 5)))}@${domain}`;
};

const unavailable = () =>
  new AppError(503, "EMAIL_UNAVAILABLE", "We couldn't send an email just now. Please try again in a few minutes.");

export async function sendEmailCode(email, { minutes }) {
  const code = String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");
  try {
    await deliverEmail({
      to: email,
      subject: `${code} is your HELIXA verification code`,
      content: {
        heading: "Confirm your email",
        paragraphs: ["Enter this code on the HELIXA form to confirm your email address."],
        code,
        footnote: `The code expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email.`,
      },
    });
  } catch (error) {
    console.error(`[mail] verification code not sent: ${error.name ?? ""} ${error.message}`);
    throw unavailable();
  }
  return { provider: env.MAIL_TRANSPORT === "ses" ? "ses" : "log", codeHash: hashEmailCode(email, code) };
}
