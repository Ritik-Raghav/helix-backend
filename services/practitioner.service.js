import { randomUUID } from "node:crypto";
import { ACTIVE_CONSULTATION_STATUSES } from "../config/consultations.js";
import { AppError } from "../lib/errors.js";
import { detectMimeType } from "../lib/fileType.js";
import prisma from "../lib/prisma.js";
import {
  deleteObject,
  deletePublicObject,
  getObject,
  getPublicObject,
  isPublicKey,
  PUBLIC_PREFIX,
  putPublicObject,
} from "../lib/storage.js";

export const PRACTITIONER_ROLES = ["CLINICIAN", "PRACTITIONER"];
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const notFound = () => new AppError(404, "NOT_FOUND", "We couldn't find that practitioner.");

const upcomingConsultations = (from = new Date()) => ({
  where: { status: { in: ACTIVE_CONSULTATION_STATUSES }, appointment: { endsAt: { gt: from } } },
});

const detailInclude = () => ({
  availability: { orderBy: [{ weekday: "asc" }, { startMinute: "asc" }] },
  timeOff: { where: { endsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } },
  _count: { select: { consultations: upcomingConsultations() } },
});

const audit = (db, staff, action, practitionerId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "STAFF",
      actorId: staff.id,
      action,
      entityType: "StaffUser",
      entityId: practitionerId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

const FILTERS = {
  all: {},
  listed: { active: true, publicProfile: true },
  hidden: { active: true, publicProfile: false },
  inactive: { active: false },
};

export async function listPractitioners({ filter, search }) {
  const base = { role: { in: PRACTITIONER_ROLES } };
  const matching = search
    ? {
        OR: [
          { fullName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { title: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};

  const [items, ...counts] = await Promise.all([
    prisma.staffUser.findMany({
      where: { ...base, ...FILTERS[filter], ...matching },
      orderBy: [{ active: "desc" }, { fullName: "asc" }],
      include: { availability: true, _count: { select: { consultations: upcomingConsultations() } } },
    }),
    ...Object.values(FILTERS).map((where) => prisma.staffUser.count({ where: { ...base, ...where } })),
  ]);
  return { items, counts: Object.fromEntries(Object.keys(FILTERS).map((key, index) => [key, counts[index]])) };
}

export async function getPractitioner(practitionerId) {
  const practitioner = await prisma.staffUser.findFirst({
    where: { id: practitionerId, role: { in: PRACTITIONER_ROLES } },
    include: detailInclude(),
  });
  if (!practitioner) throw notFound();
  return practitioner;
}

const emailTaken = () => new AppError(409, "EMAIL_TAKEN", "Another staff member already uses this email.", { field: "email" });

const emailNeededToSignIn = () =>
  new AppError(400, "EMAIL_REQUIRED", "This person signs in to the console with this email, so it can't be removed.", { field: "email" });

const emailInUse = async (email) => Boolean(email && (await prisma.staffUser.findUnique({ where: { email }, select: { id: true } })));

export async function createPractitioner(staff, body, context) {
  if (await emailInUse(body.email)) throw emailTaken();
  const created = await prisma.$transaction(async (tx) => {
    const practitioner = await tx.staffUser.create({ data: { ...body, mfaRequired: true } });
    await audit(tx, staff, "practitioner.created", practitioner.id, context);
    return practitioner;
  });
  return getPractitioner(created.id);
}

export async function updatePractitioner(staff, practitionerId, body, context) {
  const current = await getPractitioner(practitionerId);
  if (body.email === null && current.email && current.passwordHash) throw emailNeededToSignIn();
  if (body.email && body.email !== current.email && (await emailInUse(body.email))) throw emailTaken();
  if (body.role && body.role !== current.role && current._count.consultations > 0) {
    throw new AppError(
      409,
      "HAS_UPCOMING_CONSULTATIONS",
      "This practitioner has upcoming consultations, so their programme can't change yet.",
      { field: "role" },
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.staffUser.update({ where: { id: practitionerId }, data: body });
    if (body.timezone && body.timezone !== current.timezone) {
      await tx.practitionerAvailability.updateMany({ where: { staffId: practitionerId }, data: { timezone: body.timezone } });
    }
    await audit(tx, staff, "practitioner.updated", practitionerId, context, { fields: Object.keys(body) });
  });
  return getPractitioner(practitionerId);
}

export async function replaceHours(staff, practitionerId, { timezone, windows }, context) {
  await getPractitioner(practitionerId);
  await prisma.$transaction(async (tx) => {
    await tx.staffUser.update({ where: { id: practitionerId }, data: { timezone } });
    await tx.practitionerAvailability.deleteMany({ where: { staffId: practitionerId } });
    if (windows.length) {
      await tx.practitionerAvailability.createMany({
        data: windows.map((window) => ({ ...window, timezone, staffId: practitionerId })),
      });
    }
    await audit(tx, staff, "practitioner.hours_updated", practitionerId, context, { windows: windows.length, timezone });
  });
  return getPractitioner(practitionerId);
}

export async function addTimeOff(staff, practitionerId, { startsAt, endsAt, reason }, context) {
  await getPractitioner(practitionerId);
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (end <= new Date()) {
    throw new AppError(422, "TIME_OFF_IN_PAST", "Time off must end in the future.", { field: "endsAt" });
  }
  await prisma.$transaction(async (tx) => {
    const block = await tx.practitionerTimeOff.create({ data: { staffId: practitionerId, startsAt: start, endsAt: end, reason } });
    await audit(tx, staff, "practitioner.time_off_added", practitionerId, context, { timeOffId: block.id });
  });
  const practitioner = await getPractitioner(practitionerId);
  const clashes = await prisma.consultation.count({
    where: {
      practitionerId,
      status: { in: ACTIVE_CONSULTATION_STATUSES },
      appointment: { startsAt: { lt: end }, endsAt: { gt: start } },
    },
  });
  return { practitioner, clashes };
}

export async function removeTimeOff(staff, practitionerId, timeOffId, context) {
  const { count } = await prisma.practitionerTimeOff.deleteMany({ where: { id: timeOffId, staffId: practitionerId } });
  if (!count) throw new AppError(404, "NOT_FOUND", "That time off no longer exists.");
  await audit(prisma, staff, "practitioner.time_off_removed", practitionerId, context, { timeOffId });
  return getPractitioner(practitionerId);
}

const PHOTO_EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const photoKeyFor = (practitionerId, mimeType) =>
  `${PUBLIC_PREFIX}practitioners/${practitionerId}/${randomUUID()}.${PHOTO_EXTENSIONS[mimeType] ?? "img"}`;

export const readStoredPhoto = (key) => (isPublicKey(key) ? getPublicObject(key) : getObject(key));

const removeStoredPhoto = (key) => (isPublicKey(key) ? deletePublicObject(key) : deleteObject(key)).catch(() => {});

export async function savePhoto(staff, practitionerId, file, context) {
  const current = await getPractitioner(practitionerId);
  if (!file) throw new AppError(400, "INVALID_UPLOAD", "Choose a photo to upload.");
  if (file.size > MAX_PHOTO_BYTES) throw new AppError(413, "FILE_TOO_LARGE", "Photos must be 5 MB or smaller.");
  const mimeType = detectMimeType(file.buffer);
  if (!PHOTO_TYPES.includes(mimeType)) {
    throw new AppError(415, "UNSUPPORTED_FILE_TYPE", "Please upload a JPEG, PNG or WebP photo.");
  }

  const key = photoKeyFor(practitionerId, mimeType);
  await putPublicObject(key, file.buffer, mimeType);
  await prisma.$transaction([
    prisma.staffUser.update({
      where: { id: practitionerId },
      data: { photoKey: key, photoMimeType: mimeType, photoUpdatedAt: new Date() },
    }),
    audit(prisma, staff, "practitioner.photo_updated", practitionerId, context),
  ]);
  if (current.photoKey) await removeStoredPhoto(current.photoKey);
  return getPractitioner(practitionerId);
}

export async function removePhoto(staff, practitionerId, context) {
  const current = await getPractitioner(practitionerId);
  if (current.photoKey) {
    await prisma.$transaction([
      prisma.staffUser.update({
        where: { id: practitionerId },
        data: { photoKey: null, photoMimeType: null, photoUpdatedAt: new Date() },
      }),
      audit(prisma, staff, "practitioner.photo_removed", practitionerId, context),
    ]);
    await removeStoredPhoto(current.photoKey);
  }
  return getPractitioner(practitionerId);
}

async function readPhoto(where) {
  const practitioner = await prisma.staffUser.findFirst({
    where: { ...where, role: { in: PRACTITIONER_ROLES }, photoKey: { not: null } },
    select: { photoKey: true, photoMimeType: true },
  });
  if (!practitioner) throw new AppError(404, "NOT_FOUND", "No photo.");
  const bytes = await readStoredPhoto(practitioner.photoKey).catch(() => {
    throw new AppError(404, "NOT_FOUND", "No photo.");
  });
  return { bytes, mimeType: practitioner.photoMimeType };
}

export const getPractitionerPhotoForStaff = (practitionerId) => readPhoto({ id: practitionerId });

export const getPublicPractitionerPhoto = (practitionerId) =>
  readPhoto({ id: practitionerId, active: true, publicProfile: true });

export const listPublicPractitioners = () =>
  prisma.staffUser.findMany({
    where: { role: { in: PRACTITIONER_ROLES }, active: true, publicProfile: true },
    orderBy: [{ role: "asc" }, { fullName: "asc" }],
    include: { availability: { select: { id: true } } },
  });
