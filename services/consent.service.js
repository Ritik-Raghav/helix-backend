import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { progressAfterCompleting } from "./onboarding.service.js";

const CONTROLLED_CATEGORIES = [
  "ACCOUNT", "APPOINTMENTS", "ORDERS", "RESULTS", "MESSAGES", "MEDICATION", "RING", "BILLING", "CONSENT",
];

const CHANNELS = { email: "EMAIL", sms: "SMS", push: "PUSH" };

async function currentDocuments(db = prisma) {
  const latest = await db.consentDocument.findFirst({
    where: { retiredAt: null, effectiveAt: { lte: new Date() } },
    orderBy: { effectiveAt: "desc" },
    select: { version: true },
  });
  if (!latest) throw new AppError(503, "CONSENTS_UNAVAILABLE", "Consent information is not available right now.");

  return db.consentDocument.findMany({
    where: { version: latest.version, retiredAt: null },
    orderBy: { sortOrder: "asc" },
  });
}

async function acceptedKeys(guestId, documents) {
  const records = await prisma.consentRecord.findMany({
    where: { guestId, consentDocumentId: { in: documents.map((d) => d.id) } },
    orderBy: { createdAt: "desc" },
  });
  const latestByDocument = new Map();
  for (const record of records) {
    if (!latestByDocument.has(record.consentDocumentId)) latestByDocument.set(record.consentDocumentId, record);
  }
  return documents
    .filter((d) => {
      const record = latestByDocument.get(d.id);
      return record?.accepted && !record.withdrawnAt;
    })
    .map((d) => d.key);
}

export async function channelPreferences(guestId) {
  const rows = await prisma.notificationPreference.findMany({
    where: { guestId, category: { in: CONTROLLED_CATEGORIES } },
  });
  return Object.fromEntries(
    Object.entries(CHANNELS).map(([name, channel]) => {
      const forChannel = rows.filter((r) => r.channel === channel);
      return [name, forChannel.length > 0 && forChannel.every((r) => r.enabled)];
    }),
  );
}

export async function saveChannelPreferences(tx, guestId, preferences) {
  await tx.notificationPreference.deleteMany({
    where: { guestId, category: { in: CONTROLLED_CATEGORIES } },
  });
  await tx.notificationPreference.createMany({
    data: Object.entries(CHANNELS).flatMap(([name, channel]) =>
      CONTROLLED_CATEGORIES.map((category) => ({ guestId, category, channel, enabled: preferences[name] })),
    ),
  });
}

export async function getConsentsForGuest(guest) {
  const documents = await currentDocuments();
  const [accepted, notificationPreferences] = await Promise.all([
    acceptedKeys(guest.id, documents),
    channelPreferences(guest.id),
  ]);
  return {
    version: documents[0].version,
    effectiveAt: documents[0].effectiveAt,
    documents,
    accepted,
    notificationPreferences,
  };
}

export async function recordConsents(guest, { version, accepted, notificationPreferences }, { ipAddress, userAgent }) {
  return prisma.$transaction(async (tx) => {
    const documents = await currentDocuments(tx);

    if (documents[0].version !== version) {
      throw new AppError(409, "CONSENT_VERSION_OUTDATED", "The consent wording has been updated. Please review it again.");
    }

    const acceptedSet = new Set(accepted);
    const known = new Set(documents.map((d) => d.key));
    const unknown = [...acceptedSet].filter((key) => !known.has(key));
    if (unknown.length) {
      throw new AppError(400, "VALIDATION_ERROR", `Unknown consent: ${unknown.join(", ")}.`);
    }
    const missing = documents.filter((d) => d.required && !acceptedSet.has(d.key));
    if (missing.length) {
      throw new AppError(400, "REQUIRED_CONSENT_MISSING", "Please confirm every required item before continuing.");
    }

    const now = new Date();
    await tx.consentRecord.createMany({
      data: documents.map((d) => ({
        guestId: guest.id,
        consentDocumentId: d.id,
        accepted: acceptedSet.has(d.key),
        acceptedAt: acceptedSet.has(d.key) ? now : null,
        ipAddress: ipAddress ?? "unknown",
        userAgent: userAgent ?? "unknown",
      })),
    });

    await saveChannelPreferences(tx, guest.id, notificationPreferences);

    const updated = await tx.guest.update({
      where: { id: guest.id },
      data: progressAfterCompleting(guest, "CONSENT"),
    });

    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "consent.recorded",
        entityType: "Guest",
        entityId: guest.id,
        ipAddress,
        userAgent,
        metadata: { version, accepted: [...acceptedSet], notificationPreferences },
      },
    });

    return updated;
  });
}

export async function getDocumentsForCopy(version) {
  if (!version) return currentDocuments();
  const documents = await prisma.consentDocument.findMany({ where: { version }, orderBy: { sortOrder: "asc" } });
  if (!documents.length) throw new AppError(404, "NOT_FOUND", "That consent version does not exist.");
  return documents;
}

const HISTORY_LIMIT = 60;

export async function getConsentOverview(guest) {
  const documents = await currentDocuments();
  const records = await prisma.consentRecord.findMany({
    where: { guestId: guest.id },
    include: { consentDocument: { select: { key: true, title: true, version: true, required: true } } },
    orderBy: { createdAt: "desc" },
  });
  const latestByKey = new Map();
  for (const record of records) {
    if (!latestByKey.has(record.consentDocument.key)) latestByKey.set(record.consentDocument.key, record);
  }
  return { documents, latestByKey, history: records.slice(0, HISTORY_LIMIT) };
}

const consentAudit = (tx, guest, action, context, metadata) =>
  tx.auditEvent.create({
    data: {
      actorType: "GUEST",
      actorId: guest.id,
      action,
      entityType: "Guest",
      entityId: guest.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

export async function setOptionalConsent(guest, key, accepted, context) {
  await prisma.$transaction(async (tx) => {
    const documents = await currentDocuments(tx);
    const document = documents.find((d) => d.key === key);
    if (!document) throw new AppError(404, "NOT_FOUND", "We couldn't find that consent.");
    if (document.required) {
      throw new AppError(
        409,
        "CONSENT_REQUIRED",
        "This consent is needed to provide your care. To withdraw it, please contact the Concierge Desk.",
      );
    }
    const now = new Date();
    await tx.consentRecord.create({
      data: {
        guestId: guest.id,
        consentDocumentId: document.id,
        accepted,
        acceptedAt: accepted ? now : null,
        withdrawnAt: accepted ? null : now,
        ipAddress: context.ipAddress ?? "unknown",
        userAgent: context.userAgent ?? "unknown",
      },
    });
    await consentAudit(tx, guest, accepted ? "consent.given" : "consent.withdrawn", context, {
      key,
      version: document.version,
    });
  });
}

export async function acceptUpdatedConsents(guest, version, context) {
  await prisma.$transaction(async (tx) => {
    const documents = await currentDocuments(tx);
    if (documents[0].version !== version) {
      throw new AppError(409, "CONSENT_VERSION_OUTDATED", "The consent wording has been updated. Please review it again.");
    }
    const required = documents.filter((d) => d.required);
    const now = new Date();
    await tx.consentRecord.createMany({
      data: required.map((d) => ({
        guestId: guest.id,
        consentDocumentId: d.id,
        accepted: true,
        acceptedAt: now,
        ipAddress: context.ipAddress ?? "unknown",
        userAgent: context.userAgent ?? "unknown",
      })),
    });
    await consentAudit(tx, guest, "consent.updated_version_accepted", context, {
      version,
      accepted: required.map((d) => d.key),
    });
  });
}
