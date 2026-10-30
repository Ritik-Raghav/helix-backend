import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import * as consentsV2_1 from "./seed/consents/v2.1.js";

const prisma = new PrismaClient();

const CONSENT_VERSIONS = [consentsV2_1];

const FIELDS = ["title", "summary", "body", "required", "sortOrder"];

async function seedConsents() {
  for (const { version, effectiveAt, consents } of CONSENT_VERSIONS) {
    for (const consent of consents) {
      const existing = await prisma.consentDocument.findUnique({
        where: { key_version: { key: consent.key, version } },
      });

      if (!existing) {
        await prisma.consentDocument.create({ data: { ...consent, version, effectiveAt } });
        console.log(`  + ${version} ${consent.key}`);
        continue;
      }

      const changed = FIELDS.filter((field) => existing[field] !== consent[field]);
      if (changed.length) {
        throw new Error(
          `Consent ${consent.key} v${version} differs in [${changed.join(", ")}]. ` +
            "Published versions are immutable: publish a new version instead.",
        );
      }
    }
    console.log(`Consents v${version}: up to date (${consents.length} documents)`);
  }
}

try {
  await seedConsents();
} finally {
  await prisma.$disconnect();
}
