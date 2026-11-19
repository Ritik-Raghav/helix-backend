import { HARMONY } from "../config/leads.js";
import { encryptBytes, encryptJson } from "../lib/encryption.js";
import prisma from "../lib/prisma.js";

const isBot = (lead) => Boolean(lead.website);

const consentFields = (lead, now) => ({
  fullName: lead.fullName,
  email: lead.email,
  consentVersion: lead.consentVersion,
  contactConsentAt: now,
  marketingConsentAt: lead.marketingConsent ? now : null,
  utm: Object.keys(lead.utm).length ? lead.utm : undefined,
});

export async function recordLead(lead, { ipAddress, userAgent }) {
  if (isBot(lead)) return;

  await prisma.lead.create({
    data: {
      ...consentFields(lead, new Date()),
      form: "ASSESSMENT",
      phone: lead.phone,
      source: lead.source,
      assessmentEnc: encryptJson({ profile: lead.profile, answers: lead.answers }),
      ipAddress,
      userAgent,
    },
  });
}

export async function recordHarmonyRequest(request, { ipAddress, userAgent }) {
  if (isBot(request)) return;

  await prisma.lead.create({
    data: {
      ...consentFields(request, new Date()),
      form: "HARMONY",
      phone: request.phone,
      source: HARMONY.source,
      partySize: request.partySize,
      messageEnc: request.message ? encryptBytes(Buffer.from(request.message, "utf8")) : null,
      ipAddress,
      userAgent,
    },
  });
}
