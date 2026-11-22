import { parseArgs } from "node:util";
import prisma from "../lib/prisma.js";
import { deleteObject, storageDescription } from "../lib/storage.js";

const { values: args } = parseArgs({
  options: { email: { type: "string" }, id: { type: "string" }, apply: { type: "boolean", default: false } },
});

if (!args.email === !args.id) {
  console.error(
    "Usage: npm run guest:delete -- --email guest@example.com           (shows what would be deleted)\n" +
      "       npm run guest:delete -- --email guest@example.com --apply   (deletes it, permanently)\n" +
      "       --id <guest id> can be used instead of --email",
  );
  process.exit(1);
}

const LIVE_MEMBERSHIP = ["ACTIVE", "PAST_DUE"];

const quote = (name) => `"${name.replace(/"/g, '""')}"`;
const tableName = (schema, table) => `${quote(schema)}.${quote(table)}`;

async function foreignKeys() {
  return prisma.$queryRaw`
    SELECT cn.nspname AS child_schema, cl.relname AS child_table, a.attname AS child_column,
           pn.nspname AS parent_schema, pl.relname AS parent_table, c.confdeltype AS on_delete
    FROM pg_constraint c
    JOIN pg_class cl ON cl.oid = c.conrelid JOIN pg_namespace cn ON cn.oid = cl.relnamespace
    JOIN pg_class pl ON pl.oid = c.confrelid JOIN pg_namespace pn ON pn.oid = pl.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
    WHERE c.contype = 'f' AND array_length(c.conkey, 1) = 1 AND c.confdeltype NOT IN ('n', 'd')`;
}

async function tablesWithId() {
  const rows = await prisma.$queryRaw`
    SELECT table_schema || '.' || table_name AS name FROM information_schema.columns WHERE column_name = 'id'`;
  return new Set(rows.map((row) => row.name));
}

async function collectRows(guestId) {
  const [fks, withId] = await Promise.all([foreignKeys(), tablesWithId()]);
  const steps = [];
  const seen = new Set();

  async function visit(schema, table, ids) {
    for (const fk of fks.filter((key) => key.parent_schema === schema && key.parent_table === table)) {
      const child = tableName(fk.child_schema, fk.child_table);
      const label = `${fk.child_schema}.${fk.child_table}`;
      if (!withId.has(label)) {
        const [{ count }] = await prisma.$queryRawUnsafe(
          `SELECT count(*)::int AS count FROM ${child} WHERE ${quote(fk.child_column)}::text = ANY($1)`,
          ids,
        );
        if (count) steps.push({ label, table: child, column: fk.child_column, ids, count });
        continue;
      }
      const rows = await prisma.$queryRawUnsafe(
        `SELECT id::text AS id FROM ${child} WHERE ${quote(fk.child_column)}::text = ANY($1)`,
        ids,
      );
      const fresh = rows.map((row) => row.id).filter((id) => !seen.has(`${label}:${id}`));
      if (!fresh.length) continue;
      fresh.forEach((id) => seen.add(`${label}:${id}`));
      await visit(fk.child_schema, fk.child_table, fresh);
      steps.push({ label, table: child, column: "id", ids: fresh, count: fresh.length });
    }
  }

  await visit("identity", "Guest", [guestId]);
  return steps;
}

const idsOf = (steps, label) => steps.filter((step) => step.label === label && step.column === "id").flatMap((step) => step.ids);

async function relatedRecords(guest, steps) {
  const orderIds = idsOf(steps, "care.Order");
  const [orders, payments, subscriptions, documents] = await Promise.all([
    prisma.order.findMany({ where: { id: { in: orderIds }, externalRef: { not: null } }, select: { externalRef: true } }),
    prisma.payment.findMany({ where: { guestId: guest.id }, select: { paypalOrderId: true, paypalCaptureId: true } }),
    prisma.subscription.findMany({ where: { guestId: guest.id }, select: { paypalSubscriptionId: true } }),
    prisma.document.findMany({ where: { guestId: guest.id }, select: { id: true, s3Key: true } }),
  ]);
  const providerRefs = [
    ...orders.map((order) => order.externalRef),
    ...payments.flatMap((payment) => [payment.paypalOrderId, payment.paypalCaptureId]),
    ...subscriptions.map((subscription) => subscription.paypalSubscriptionId),
  ].filter((ref) => ref && ref.length >= 6);

  const webhookIds = providerRefs.length
    ? (
        await prisma.$queryRaw`
          SELECT id::text AS id FROM "audit"."WebhookEvent"
          WHERE payload::text ~ ANY(${providerRefs.map((ref) => ref.replace(/[^A-Za-z0-9-]/g, ""))})`
      ).map((row) => row.id)
    : [];
  const contacts = [guest.email, guest.phoneE164].filter(Boolean);
  const entityIds = [guest.id, ...steps.filter((step) => step.column === "id").flatMap((step) => step.ids)];

  const [otpChallenges, waitlist, auditEvents, enquiries] = await Promise.all([
    prisma.otpChallenge.count({ where: { guestId: null, destination: { in: contacts } } }),
    prisma.waitlistEntry.count({ where: { email: guest.email } }),
    prisma.auditEvent.count({ where: { OR: [{ actorId: guest.id }, { entityId: { in: entityIds } }] } }),
    prisma.lead.count({ where: { email: { equals: guest.email, mode: "insensitive" } } }),
  ]);

  return { documents, webhookIds, contacts, entityIds, otpChallenges, waitlist, auditEvents, enquiries };
}

function summarise(steps) {
  const totals = new Map();
  for (const step of steps) totals.set(step.label, (totals.get(step.label) ?? 0) + step.count);
  return [...totals.entries()].sort(([a], [b]) => a.localeCompare(b));
}

async function deleteEverything(guest, steps, related) {
  const rows = steps.reduce((total, step) => total + step.count, 0) + 1;
  await prisma.$transaction(
    async (tx) => {
      for (const step of steps) {
        await tx.$executeRawUnsafe(`DELETE FROM ${step.table} WHERE ${quote(step.column)}::text = ANY($1)`, step.ids);
      }
      await tx.otpChallenge.deleteMany({ where: { guestId: null, destination: { in: related.contacts } } });
      await tx.waitlistEntry.deleteMany({ where: { email: guest.email } });
      await tx.webhookEvent.deleteMany({ where: { id: { in: related.webhookIds } } });
      await tx.auditEvent.deleteMany({ where: { OR: [{ actorId: guest.id }, { entityId: { in: related.entityIds } }] } });
      await tx.$executeRaw`DELETE FROM "identity"."Guest" WHERE id = ${guest.id}::uuid`;
      await tx.auditEvent.create({
        data: {
          actorType: "SYSTEM",
          action: "guest.deleted",
          entityType: "Guest",
          entityId: guest.id,
          metadata: { rows, files: related.documents.length, by: "scripts/delete-guest.mjs" },
        },
      });
    },
    { timeout: 120_000, maxWait: 10_000 },
  );

  const failed = [];
  for (const document of related.documents) {
    try {
      await deleteObject(document.s3Key);
    } catch (error) {
      failed.push(`${document.s3Key} (${error.message})`);
    }
  }
  return { rows, failed };
}

try {
  const guest = await prisma.guest.findFirst({
    where: args.id ? { id: args.id } : { email: args.email.trim().toLowerCase() },
    select: { id: true, email: true, fullName: true, phoneE164: true, createdAt: true },
  });
  if (!guest) {
    console.error("No guest found.");
    process.exit(1);
  }

  const liveMembership = await prisma.subscription.findFirst({
    where: { guestId: guest.id, status: { in: LIVE_MEMBERSHIP }, paypalSubscriptionId: { not: null } },
    select: { paypalSubscriptionId: true },
  });
  if (liveMembership) {
    console.error(
      `This guest has a live PayPal membership (${liveMembership.paypalSubscriptionId}), and PayPal would keep charging them.\n` +
        "Cancel it first in the staff console (Subscriptions → Cancel membership), then run this again.",
    );
    process.exit(1);
  }

  const steps = await collectRows(guest.id);
  const related = await relatedRecords(guest, steps);

  console.log(`\nGuest ${guest.fullName} <${guest.email}>  id ${guest.id}  joined ${guest.createdAt.toISOString().slice(0, 10)}\n`);
  console.log("Records:");
  for (const [label, count] of summarise(steps)) console.log(`  ${label.padEnd(40)} ${count}`);
  console.log(`  ${"identity.Guest".padEnd(40)} 1`);
  console.log(`  ${"audit.AuditEvent (this guest's trail)".padEnd(40)} ${related.auditEvents}`);
  if (related.otpChallenges) console.log(`  ${"identity.OtpChallenge (before sign-up)".padEnd(40)} ${related.otpChallenges}`);
  if (related.waitlist) console.log(`  ${"identity.WaitlistEntry".padEnd(40)} ${related.waitlist}`);
  if (related.webhookIds.length) console.log(`  ${"audit.WebhookEvent (lab / PayPal)".padEnd(40)} ${related.webhookIds.length}`);
  console.log(`\nStored files: ${related.documents.length} (${storageDescription()})`);
  if (related.enquiries) {
    console.log(`Kept: ${related.enquiries} website enquiry(s) with this email. They are separate records; manage them in the console.`);
  }
  console.log("Not touched: PayPal and Hurdle keep their own records of payments and lab orders.");

  if (!args.apply) {
    console.log("\nDry run: nothing was deleted. Add --apply to delete all of the above permanently (take a backup first).\n");
    process.exit(0);
  }

  const { rows, failed } = await deleteEverything(guest, steps, related);
  console.log(`\nDeleted ${rows} records and ${related.documents.length - failed.length} of ${related.documents.length} files.`);
  if (failed.length) {
    console.error(`These files could not be removed from storage; delete them by hand:\n  ${failed.join("\n  ")}`);
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`Nothing was deleted: ${error.message}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
