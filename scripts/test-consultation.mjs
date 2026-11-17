import { parseArgs } from "node:util";
import { PrismaClient } from "@prisma/client";
import { ACTIVE_CONSULTATION_STATUSES, CONSULTATION_RULES, PROGRAMMES } from "../config/consultations.js";
import { env } from "../config/env.js";

const PROGRAMME_FOR_ROLE = { CLINICIAN: "CELLULAR_ADVANTAGE", PRACTITIONER: "SACRED_VITALITY" };
const MARK = "consultation.test_booked";

const { values } = parseArgs({
  options: {
    guest: { type: "string" },
    practitioner: { type: "string" },
    in: { type: "string", default: "5" },
    cancel: { type: "boolean", default: false },
  },
});

const usage = () => {
  console.error(
    "Book a video test call that starts soon (skips the 24-hour notice; no emails are sent):\n" +
      "  npm run consultation:test -- --guest guest@example.com --practitioner doctor@example.com [--in 5]\n" +
      "Cancel this guest's open test calls:\n" +
      "  npm run consultation:test -- --guest guest@example.com --cancel",
  );
  process.exit(1);
};

const guestEmail = values.guest?.trim().toLowerCase();
const minutes = Number(values.in);
if (!guestEmail || (!values.cancel && !values.practitioner) || !Number.isFinite(minutes) || minutes < 0 || minutes > 120) usage();

const prisma = new PrismaClient();
const fail = async (message) => {
  console.error(message);
  await prisma.$disconnect();
  process.exit(1);
};

const guest = await prisma.guest.findUnique({ where: { email: guestEmail } });
if (!guest) await fail(`No guest account uses ${guestEmail}.`);

const testIds = async () =>
  (await prisma.auditEvent.findMany({ where: { action: MARK, metadata: { path: ["guestId"], equals: guest.id } }, select: { entityId: true } })).map(
    (event) => event.entityId,
  );

if (values.cancel) {
  const open = await prisma.consultation.findMany({
    where: { id: { in: await testIds() }, status: { in: ACTIVE_CONSULTATION_STATUSES } },
    select: { id: true, appointmentId: true },
  });
  for (const consultation of open) {
    await prisma.$transaction([
      prisma.consultation.update({
        where: { id: consultation.id },
        data: { status: "CANCELLED", cancelledAt: new Date(), cancelledBy: "STAFF" },
      }),
      prisma.appointment.update({ where: { id: consultation.appointmentId }, data: { status: "CANCELLED" } }),
    ]);
  }
  console.log(`Cancelled ${open.length} open test call(s) for ${guestEmail}.`);
  await prisma.$disconnect();
  process.exit(0);
}

if (guest.onboardingStep !== "COMPLETE") await fail(`${guestEmail} hasn't finished onboarding, so it can't open consultations.`);

const staff = await prisma.staffUser.findUnique({ where: { email: values.practitioner.trim().toLowerCase() } });
const programmeType = staff && PROGRAMME_FOR_ROLE[staff.role];
if (!staff || !staff.active || !programmeType) {
  await fail(`${values.practitioner} must be an active staff account with the CLINICIAN or PRACTITIONER role.`);
}
const config = PROGRAMMES[programmeType];

const programme = await prisma.programme.findFirst({ where: { guestId: guest.id, type: programmeType }, select: { id: true } });
if (!programme) await fail(`${guestEmail} has no ${config.title} programme.`);

const active = await prisma.consultation.findFirst({
  where: { programmeId: programme.id, status: { in: ACTIVE_CONSULTATION_STATUSES } },
  select: { id: true },
});
if (active) {
  const isTest = (await testIds()).includes(active.id);
  await fail(
    `${guestEmail} already has an open ${config.title} consultation (${active.id}).` +
      (isTest ? " It's an earlier test call: run with --cancel first." : " Cancel or finish it in the app first."),
  );
}

const startsAt = new Date(Math.ceil((Date.now() + minutes * 60_000) / 60_000) * 60_000);
const endsAt = new Date(startsAt.getTime() + CONSULTATION_RULES.durationMinutes * 60_000);

const consultation = await prisma.$transaction(async (tx) => {
  const created = await tx.consultation.create({
    data: {
      guest: { connect: { id: guest.id } },
      programme: { connect: { id: programme.id } },
      practitioner: { connect: { id: staff.id } },
      kind: "INITIAL",
      status: "BOOKED",
      appointment: {
        create: {
          guest: { connect: { id: guest.id } },
          category: "CONSULTATION",
          status: "CONFIRMED",
          title: config.appointmentTitle,
          startsAt,
          endsAt,
          timezone: guest.timezone,
          locationName: "Video consultation",
          responsibleTeam: config.title,
        },
      },
    },
  });
  await tx.auditEvent.create({
    data: {
      actorType: "SYSTEM",
      action: MARK,
      entityType: "Consultation",
      entityId: created.id,
      metadata: { guestId: guest.id, practitionerId: staff.id, startsAt: startsAt.toISOString() },
    },
  });
  return created;
});

const time = (date) => date.toISOString().slice(11, 16);
console.log(`Test call booked: ${config.title}, ${time(startsAt)}–${time(endsAt)} UTC (id ${consultation.id}).`);
console.log(`Guest (${guestEmail}): ${env.FRONTEND_ORIGIN}/consultations/${consultation.id} (Join opens ${CONSULTATION_RULES.joinOpensMinutesBefore} min before)`);
console.log(`Practitioner (${staff.email}): ${env.ADMIN_ORIGIN}/consultations/${consultation.id} (Start opens 15 min before)`);
console.log(`When finished: npm run consultation:test -- --guest ${guestEmail} --cancel  (or Complete it in the console)`);
await prisma.$disconnect();
