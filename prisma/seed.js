import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import * as consentsV2_1 from "./seed/consents/v2.1.js";
import * as consentsV2_2 from "./seed/consents/v2.2.js";
import { providers } from "./seed/providers.js";
import * as questionnaireV0_1 from "./seed/questionnaire/v0.1.js";
import * as questionnaireV0_2 from "./seed/questionnaire/v0.2.js";
import * as questionnaireV0_3 from "./seed/questionnaire/v0.3.js";
import * as questionnaireV0_4 from "./seed/questionnaire/v0.4.js";
import * as questionnaireV0_5 from "./seed/questionnaire/v0.5.js";
import * as questionnaireV0_6 from "./seed/questionnaire/v0.6.js";

const prisma = new PrismaClient();

const CONSENT_VERSIONS = [consentsV2_1, consentsV2_2];
const QUESTIONNAIRE_VERSIONS = [questionnaireV0_1, questionnaireV0_2, questionnaireV0_3, questionnaireV0_4, questionnaireV0_5, questionnaireV0_6];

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

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

async function seedQuestionnaireTemplates() {
  for (const { version, publishedAt, definition } of QUESTIONNAIRE_VERSIONS) {
    const existing = await prisma.questionnaireTemplate.findUnique({ where: { version } });

    if (!existing) {
      await prisma.questionnaireTemplate.create({ data: { version, publishedAt, definition } });
      console.log(`  + questionnaire template ${version}`);
    } else if (JSON.stringify(canonical(existing.definition)) !== JSON.stringify(canonical(definition))) {
      throw new Error(
        `Questionnaire template ${version} differs from the database. ` +
          "Published templates are immutable: publish a new version instead.",
      );
    }
    console.log(`Questionnaire template v${version}: up to date`);
  }
}

async function seedProviders() {
  for (const provider of providers) {
    const existing = await prisma.provider.findFirst({ where: { integrationKey: provider.integrationKey } });
    if (existing) {
      await prisma.provider.update({ where: { id: existing.id }, data: provider });
    } else {
      await prisma.provider.create({ data: provider });
      console.log(`  + provider ${provider.name}`);
    }
  }
  console.log(`Providers: up to date (${providers.length})`);
}

try {
  await seedConsents();
  await seedQuestionnaireTemplates();
  await seedProviders();
} finally {
  await prisma.$disconnect();
}
