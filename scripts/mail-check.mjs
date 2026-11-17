import { env } from "../config/env.js";
import { deliverEmail } from "../lib/mailer.js";

const to = process.argv[2];
if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
  console.error("Usage: npm run mail:check -- you@example.com");
  process.exit(1);
}

const HINTS = {
  AccessDeniedException: "The server's IAM role needs ses:SendEmail on the domain identity in this region.",
  MessageRejected:
    "SES refused the message: the domain may still be pending verification, or the account is in the SES sandbox and this recipient is not verified.",
  MailFromDomainNotVerifiedException: "The custom MAIL FROM domain is not verified yet.",
  NotFoundException: "SES_CONFIGURATION_SET names a configuration set that does not exist in this region.",
  CredentialsProviderError: "No AWS credentials found: attach the IAM role to this EC2 instance (or set keys locally).",
};

console.log(`Sending a test email via ${env.MAIL_TRANSPORT}${env.MAIL_TRANSPORT === "ses" ? ` (${env.SES_REGION ?? env.AWS_REGION}, from ${env.MAIL_FROM})` : ""}`);
try {
  await deliverEmail({
    to,
    subject: "HELIXA email check",
    content: {
      heading: "Email is working",
      paragraphs: ["This is a test message from the HELIXA server. No action is needed."],
    },
  });
  console.log(env.MAIL_TRANSPORT === "ses" ? "Accepted by SES. Check the inbox (and spam)." : "Printed above (MAIL_TRANSPORT=log sends nothing).");
} catch (error) {
  console.error(`  failed: ${error.name}: ${error.message}`);
  if (HINTS[error.name]) console.error(`  ${HINTS[error.name]}`);
  process.exitCode = 1;
}
