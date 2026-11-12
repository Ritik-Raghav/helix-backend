import { getConsentsForGuest, getDocumentsForCopy, recordConsents } from "../services/consent.service.js";
import { writeConsentPdf } from "../utils/consentPdf.js";
import { toConsentSet } from "../utils/consent.mapper.js";
import { toAuthUser, toOnboarding } from "../utils/guest.mapper.js";

export async function getConsents(req, res) {
  res.json(toConsentSet(await getConsentsForGuest(req.guest)));
}

export async function postConsents(req, res) {
  const guest = await recordConsents(req.guest, req.body, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? null,
  });
  res.json({ user: toAuthUser(guest), onboarding: toOnboarding(guest) });
}

export async function getConsentDocument(req, res) {
  const documents = await getDocumentsForCopy(req.validatedQuery.version);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="helixa-consent-v${documents[0].version}.pdf"`);
  res.setHeader("Cache-Control", "private, no-store");
  writeConsentPdf(res, documents, { guestName: req.guest.fullName });
}
