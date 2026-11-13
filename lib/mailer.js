import { env } from "../config/env.js";

const maskEmail = (email) => email.replace(/^(.).*(@.*)$/, "$1•••$2");

const transports = {
  log: async ({ to, subject, text }) => {
    console.info(`[mail] to=${maskEmail(to)} subject="${subject}"${env.isProduction ? "" : `\n${text}`}`);
  },
};

export async function sendEmail(message) {
  try {
    await transports[env.MAIL_TRANSPORT](message);
  } catch (error) {
    console.error(`[mail] delivery failed: ${error.message}`);
  }
}
