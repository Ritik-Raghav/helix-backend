export function toConsentSet({ version, effectiveAt, documents, accepted, notificationPreferences }) {
  return {
    version,
    effectiveAt: effectiveAt.toISOString().slice(0, 10),
    consents: documents.map((d) => ({
      key: d.key,
      title: d.title,
      summary: d.summary,
      body: d.body,
      required: d.required,
    })),
    accepted,
    notificationPreferences,
  };
}
