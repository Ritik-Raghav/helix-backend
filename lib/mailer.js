import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { env } from "../config/env.js";
import { renderEmail, renderText } from "./emailLayout.js";

const maskEmail = (email) => email.replace(/^(.).*(@.*)$/, "$1•••$2");

let ses;
const sesClient = () =>
  (ses ??= new SESv2Client({
    region: env.SES_REGION ?? env.AWS_REGION,
    ...(env.AWS_ACCESS_KEY_ID ? { credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY } } : {}),
  }));

const transports = {
  log: async ({ to, subject, text }) => {
    console.info(`[mail] to=${maskEmail(to)} subject="${subject}"${env.isProduction ? "" : `\n${text}`}`);
  },
  ses: async ({ to, subject, text, html }) => {
    await sesClient().send(
      new SendEmailCommand({
        FromEmailAddress: env.MAIL_FROM,
        Destination: { ToAddresses: [to] },
        ...(env.MAIL_REPLY_TO ? { ReplyToAddresses: [env.MAIL_REPLY_TO] } : {}),
        ...(env.SES_CONFIGURATION_SET ? { ConfigurationSetName: env.SES_CONFIGURATION_SET } : {}),
        Content: {
          Simple: {
            Subject: { Data: subject, Charset: "UTF-8" },
            Body: { Text: { Data: text, Charset: "UTF-8" }, ...(html ? { Html: { Data: html, Charset: "UTF-8" } } : {}) },
          },
        },
      }),
    );
    console.info(`[mail] sent via SES to=${maskEmail(to)} subject="${subject}"`);
  },
};

const compose = ({ to, subject, text, content }) =>
  content ? { to, subject, text: renderText(content), html: renderEmail(content) } : { to, subject, text, html: renderEmail({ heading: subject, paragraphs: text.split(/\n{2,}/) }) };

export async function deliverEmail(message) {
  await transports[env.MAIL_TRANSPORT](compose(message));
}

export async function sendEmail(message) {
  try {
    await deliverEmail(message);
  } catch (error) {
    console.error(`[mail] delivery failed: ${error.name ?? ""} ${error.message}`);
  }
}
