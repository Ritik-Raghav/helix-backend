import "dotenv/config";
import { parseArgs } from "node:util";
import { PrismaClient } from "@prisma/client";
import { encryptBytes } from "../lib/encryption.js";
import { hashPassword } from "../lib/password.js";
import { randomToken } from "../lib/crypto.js";
import { generateTotpSecret, totpUri } from "../lib/totp.js";

const ROLES = ["ADMIN", "OPS", "CLINICIAN", "PRACTITIONER", "SUPPORT", "VOYAGE_OPS"];

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "ADMIN" },
    reset: { type: "boolean", default: false },
  },
});

const email = values.email?.trim().toLowerCase();
if (!email || (!values.reset && !values.name) || !ROLES.includes(values.role)) {
  console.error(
    'Usage: npm run staff:create -- --email you@helixa.com --name "Full Name" [--role ADMIN|OPS|…]\n' +
      "       npm run staff:create -- --email you@helixa.com --reset   (new password and authenticator secret)\n" +
      "Set STAFF_PASSWORD to choose the password; otherwise one is generated.",
  );
  process.exit(1);
}

const mfaRequired = process.env.STAFF_MFA_REQUIRED === "true";
const password = process.env.STAFF_PASSWORD ?? `${randomToken(12)}7a`;
if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error("STAFF_PASSWORD must be at least 8 characters with a letter and a number.");
  process.exit(1);
}

const prisma = new PrismaClient();
const secret = mfaRequired ? generateTotpSecret() : null;
const credentials = {
  passwordHash: await hashPassword(password),
  totpSecretEnc: secret ? encryptBytes(Buffer.from(secret, "utf8")) : null,
  lastTotpStep: null,
  failedLoginCount: 0,
  lockedUntil: null,
};

const existing = await prisma.staffUser.findUnique({ where: { email } });
if (values.reset && !existing) {
  console.error(`No staff member with the email ${email}.`);
  process.exit(1);
}
if (!values.reset && existing?.passwordHash) {
  console.error(`${email} can already sign in. Use --reset to issue a new password and authenticator secret.`);
  process.exit(1);
}

const staff = existing
  ? await prisma.staffUser.update({ where: { email }, data: credentials })
  : await prisma.staffUser.create({ data: { email, fullName: values.name.trim(), role: values.role, ...credentials } });

await prisma.staffSession.updateMany({ where: { staffId: staff.id, revokedAt: null }, data: { revokedAt: new Date() } });
await prisma.auditEvent.create({
  data: { actorType: "SYSTEM", action: existing ? "staff.credentials_reset" : "staff.created", entityType: "StaffUser", entityId: staff.id },
});
await prisma.$disconnect();

console.log(`
${staff.fullName} (${staff.role}) can now sign in to the staff console.

  Email      ${email}
  Password   ${process.env.STAFF_PASSWORD ? "(the STAFF_PASSWORD you set)" : password}

${
  secret
    ? `Add HELIXA to an authenticator app (Google Authenticator, 1Password, Authy…):
  Setup key  ${secret}
  or open    ${totpUri(secret, email)}

These are shown once. Store the password in a password manager.`
    : "Two-step sign-in is off (STAFF_MFA_REQUIRED=false): the password is enough. Turn it on before real staff use the console, then run this again with --reset."
}
`);
