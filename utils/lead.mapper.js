import { decryptBytes, decryptJson } from "../lib/encryption.js";

const lower = (value) => value.toLowerCase();

const assessmentOf = (lead) => (lead.assessmentEnc ? decryptJson(lead.assessmentEnc) : null);

export function toLeadRow(lead) {
  return {
    id: lead.id,
    form: lower(lead.form),
    fullName: lead.fullName,
    email: lead.email,
    phone: lead.phone,
    profile: assessmentOf(lead)?.profile ?? null,
    partySize: lead.partySize,
    status: lower(lead.status),
    marketingConsent: Boolean(lead.marketingConsentAt),
    source: lead.source,
    receivedAt: lead.createdAt.toISOString(),
  };
}

const toActivity = (entry) => ({
  id: entry.id,
  status: lower(entry.status),
  staffName: entry.staff.fullName,
  note: entry.note,
  at: entry.createdAt.toISOString(),
});

export function toLeadDetail(lead) {
  return {
    ...toLeadRow(lead),
    answers: assessmentOf(lead)?.answers ?? [],
    message: lead.messageEnc ? decryptBytes(lead.messageEnc).toString("utf8") : null,
    consentVersion: lead.consentVersion,
    contactConsentAt: lead.contactConsentAt.toISOString(),
    marketingConsentAt: lead.marketingConsentAt?.toISOString() ?? null,
    utm: lead.utm ?? null,
    activity: [
      ...lead.activity.map(toActivity),
      { id: `${lead.id}-received`, status: "new", staffName: null, note: null, at: lead.createdAt.toISOString() },
    ],
  };
}
