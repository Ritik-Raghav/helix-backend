import { encryptJson } from "../lib/encryption.js";
import prisma from "../lib/prisma.js";

const isBot = (lead) => Boolean(lead.website);

export async function recordLead(lead, { ipAddress, userAgent }) {
  if (isBot(lead)) return;

  const now = new Date();
  await prisma.lead.create({
    data: {
      fullName: lead.fullName,
      email: lead.email,
      phone: lead.phone ?? null,
      source: lead.source,
      assessmentEnc: encryptJson({ profile: lead.profile, answers: lead.answers }),
      consentVersion: lead.consentVersion,
      contactConsentAt: now,
      marketingConsentAt: lead.marketingConsent ? now : null,
      utm: Object.keys(lead.utm).length ? lead.utm : undefined,
      ipAddress,
      userAgent,
    },
  });
}
