import { randomInt } from "node:crypto";
import { env } from "../config/env.js";
import { sha256 } from "./crypto.js";
import { AppError } from "./errors.js";

const CODE_LENGTH = 6;

export const phoneVerificationEnabled = () => env.PHONE_VERIFICATION !== "off";

const unavailable = () =>
  new AppError(503, "SMS_UNAVAILABLE", "We couldn't send a text message just now. Please try again in a few minutes.");

const twilioErrors = {
  60200: () =>
    new AppError(400, "PHONE_INVALID", "We couldn't send a text to this number. Please check it, including the country code.", {
      field: "phone",
    }),
  21211: () =>
    new AppError(400, "PHONE_INVALID", "We couldn't send a text to this number. Please check it, including the country code.", {
      field: "phone",
    }),
  60205: () =>
    new AppError(400, "PHONE_NOT_MOBILE", "This number can't receive text messages. Please use a mobile number.", {
      field: "phone",
    }),
  60605: () =>
    new AppError(400, "PHONE_NOT_SUPPORTED", "We can't send texts to this country yet. Please contact the Concierge Desk.", {
      field: "phone",
    }),
  60410: () =>
    new AppError(400, "PHONE_NOT_SUPPORTED", "We can't send texts to this number. Please contact the Concierge Desk.", {
      field: "phone",
    }),
  60203: () => new AppError(429, "TOO_MANY_CODES", "Too many codes were sent. Please wait a while before asking for another."),
  60202: () => new AppError(429, "TOO_MANY_ATTEMPTS", "Too many wrong codes. Please ask for a new one."),
  20429: () => new AppError(429, "TOO_MANY_CODES", "Too many requests. Please wait a moment and try again."),
};

function twilioAuth() {
  const user = env.TWILIO_API_KEY_SID ?? env.TWILIO_ACCOUNT_SID;
  const secret = env.TWILIO_API_KEY_SID ? env.TWILIO_API_KEY_SECRET : env.TWILIO_AUTH_TOKEN;
  return `Basic ${Buffer.from(`${user}:${secret}`).toString("base64")}`;
}

async function twilio(path, form) {
  let response;
  try {
    response = await fetch(new URL(`/v2/Services/${env.TWILIO_VERIFY_SERVICE_SID}/${path}`, env.TWILIO_VERIFY_BASE_URL), {
      method: "POST",
      headers: { Authorization: twilioAuth(), "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("Twilio Verify unreachable:", error.message);
    throw unavailable();
  }
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

const devHash = (destination, code) => sha256(`${destination}:${code}`);

export async function sendCode(destination) {
  if (env.PHONE_VERIFICATION === "dev") {
    const code = String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");
    console.log(`[dev sms] code for ${destination}: ${code}`);
    return { provider: "dev", codeHash: devHash(destination, code) };
  }

  const { status, body } = await twilio("Verifications", { To: destination, Channel: "sms" });
  if (status >= 200 && status < 300) return { provider: "twilio", codeHash: null };
  const known = twilioErrors[body.code];
  if (known) throw known();
  console.error(`Twilio Verify send failed (${status}, code ${body.code}): ${body.message}`);
  throw unavailable();
}

export async function checkCode(challenge, code) {
  if (challenge.provider === "dev") {
    return devHash(challenge.destination, code) === challenge.codeHash ? "approved" : "wrong";
  }

  const { status, body } = await twilio("VerificationCheck", { To: challenge.destination, Code: code });
  if (status === 404 || body.code === 20404) return "expired";
  if (status >= 200 && status < 300) return body.status === "approved" ? "approved" : "wrong";
  const known = twilioErrors[body.code];
  if (known) throw known();
  console.error(`Twilio Verify check failed (${status}, code ${body.code}): ${body.message}`);
  throw unavailable();
}
