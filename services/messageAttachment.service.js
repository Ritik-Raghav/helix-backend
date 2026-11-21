import { randomUUID } from "node:crypto";
import { sha256 } from "../lib/crypto.js";
import { AppError } from "../lib/errors.js";
import { detectMimeType } from "../lib/fileType.js";
import prisma from "../lib/prisma.js";
import { createSignedToken, readSignedToken } from "../lib/signedToken.js";
import { deleteObject, getObject, putObject } from "../lib/storage.js";

const KIND = "MESSAGE_ATTACHMENT";
const MAX_PENDING = 20;
const EXTENSIONS = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/heic": "heic" };

const cleanFileName = (name) =>
  (Buffer.from(name ?? "", "latin1").toString("utf8").replace(/[\\/\0]/g, "").trim() || "attachment").slice(0, 120);

const notFound = () => new AppError(404, "NOT_FOUND", "That attachment does not exist.");

const audit = (db, actor, action, documentId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: actor.type,
      actorId: actor.id,
      action,
      entityType: "Document",
      entityId: documentId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

export async function uploadMessageAttachment(guest, file, context) {
  if (!file) throw new AppError(400, "INVALID_UPLOAD", "Please choose a file to attach.");
  const mimeType = detectMimeType(file.buffer);
  if (!mimeType) throw new AppError(415, "UNSUPPORTED_FILE_TYPE", "Please attach a PDF, JPG, PNG or HEIC file.");

  const pending = await prisma.document.count({ where: { guestId: guest.id, kind: KIND, messageId: null } });
  if (pending >= MAX_PENDING) {
    throw new AppError(409, "TOO_MANY_DOCUMENTS", "Please send or remove the files you've already attached first.");
  }

  const key = `guests/${guest.id}/messages/${randomUUID()}.${EXTENSIONS[mimeType]}`;
  await putObject(key, file.buffer);
  try {
    return await prisma.$transaction(async (tx) => {
      const document = await tx.document.create({
        data: {
          guestId: guest.id,
          kind: KIND,
          s3Key: key,
          fileName: cleanFileName(file.originalname),
          mimeType,
          sizeBytes: file.size,
          sha256: sha256(file.buffer),
          uploadedByType: "GUEST",
          uploadedById: guest.id,
        },
      });
      await audit(tx, { type: "GUEST", id: guest.id }, "document.uploaded", document.id, context, {
        kind: KIND,
        mimeType,
        sizeBytes: file.size,
      });
      return document;
    });
  } catch (error) {
    await deleteObject(key);
    throw error;
  }
}

export async function removePendingAttachment(guest, documentId) {
  const document = await prisma.document.findFirst({
    where: { id: documentId, guestId: guest.id, kind: KIND, messageId: null },
  });
  if (!document) throw notFound();
  await prisma.document.delete({ where: { id: document.id } });
  await deleteObject(document.s3Key).catch(() => undefined);
}

export async function claimPendingAttachments(tx, guest, attachmentIds, messageId) {
  if (!attachmentIds.length) return;
  const { count } = await tx.document.updateMany({
    where: { id: { in: attachmentIds }, guestId: guest.id, kind: KIND, messageId: null, uploadedByType: "GUEST" },
    data: { messageId },
  });
  if (count !== new Set(attachmentIds).size) {
    throw new AppError(400, "ATTACHMENT_INVALID", "One of the attached files is no longer available. Please attach it again.", {
      field: "attachmentIds",
    });
  }
}

async function readAttachment(document, actor, download, context) {
  const bytes = await getObject(document.s3Key).catch(() => {
    throw new AppError(404, "NOT_FOUND", "That attachment is not available just now.");
  });
  await audit(prisma, actor, download ? "document.downloaded" : "document.viewed", document.id, context, { kind: KIND });
  return { document, bytes };
}

export async function getGuestAttachment(guest, documentId, { download, ...context }) {
  const document = await prisma.document.findFirst({ where: { id: documentId, guestId: guest.id, kind: KIND } });
  if (!document) throw notFound();
  return readAttachment(document, { type: "GUEST", id: guest.id }, download, context);
}

const ATTACHMENT_LINK = "message-attachment";
const ATTACHMENT_LINK_MINUTES = 5;

export async function createAttachmentLink(guest, documentId) {
  const document = await prisma.document.findFirst({
    where: { id: documentId, guestId: guest.id, kind: KIND },
    select: { id: true },
  });
  if (!document) throw notFound();
  const token = createSignedToken(ATTACHMENT_LINK, { sub: guest.id, did: document.id }, ATTACHMENT_LINK_MINUTES);
  return {
    path: `/messages/attachments/${document.id}/shared?token=${encodeURIComponent(token)}`,
    expiresAt: new Date(Date.now() + ATTACHMENT_LINK_MINUTES * 60 * 1000).toISOString(),
  };
}

export async function getSharedAttachment(token, documentId, context) {
  const data = readSignedToken(ATTACHMENT_LINK, token);
  const expired = () =>
    new AppError(410, "LINK_EXPIRED", "This link has expired. Please open the file again in the HELIXA app.");
  if (!data || data.did !== documentId) throw expired();
  const guest = await prisma.guest.findUnique({ where: { id: data.sub } });
  if (!guest || guest.deletedAt) throw expired();
  return getGuestAttachment(guest, documentId, { download: false, ...context });
}

export async function getStaffAttachment(staff, topics, documentId, { download, ...context }) {
  const document = await prisma.document.findFirst({
    where: { id: documentId, kind: KIND, message: { thread: { topic: { in: topics } } } },
  });
  if (!document) throw notFound();
  return readAttachment(document, { type: "STAFF", id: staff.id }, download, context);
}
