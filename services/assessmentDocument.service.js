import { randomUUID } from "node:crypto";
import { sha256 } from "../lib/crypto.js";
import { AppError } from "../lib/errors.js";
import { detectMimeType } from "../lib/fileType.js";
import prisma from "../lib/prisma.js";
import { deleteObject, putObject } from "../lib/storage.js";
import { ensureQuestionnaire } from "./assessment.service.js";

const MAX_DOCUMENTS = 10;
const EXTENSIONS = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/heic": "heic" };

function cleanFileName(name) {
  const base = Buffer.from(name, "latin1").toString("utf8").replace(/[\\/\0]/g, "").trim();
  return (base || "document").slice(0, 120);
}

export function listQuestionnaireDocuments(questionnaireId) {
  return prisma.document.findMany({
    where: { questionnaireId, kind: "QUESTIONNAIRE_UPLOAD" },
    orderBy: { createdAt: "asc" },
  });
}

export async function uploadQuestionnaireDocument(guest, file, { ipAddress, userAgent }) {
  if (!file) throw new AppError(400, "INVALID_UPLOAD", "Please choose a file to upload.");

  const mimeType = detectMimeType(file.buffer);
  if (!mimeType) throw new AppError(415, "UNSUPPORTED_FILE_TYPE", "Please upload a PDF, JPG, PNG or HEIC file.");

  const questionnaire = await ensureQuestionnaire(guest);
  const existing = await prisma.document.count({ where: { questionnaireId: questionnaire.id } });
  if (existing >= MAX_DOCUMENTS) {
    throw new AppError(409, "TOO_MANY_DOCUMENTS", `You can upload up to ${MAX_DOCUMENTS} documents here.`);
  }

  const key = `guests/${guest.id}/questionnaire/${randomUUID()}.${EXTENSIONS[mimeType]}`;
  await putObject(key, file.buffer);

  try {
    return await prisma.$transaction(async (tx) => {
      const document = await tx.document.create({
        data: {
          guestId: guest.id,
          questionnaireId: questionnaire.id,
          kind: "QUESTIONNAIRE_UPLOAD",
          s3Key: key,
          fileName: cleanFileName(file.originalname),
          mimeType,
          sizeBytes: file.size,
          sha256: sha256(file.buffer),
          uploadedByType: "GUEST",
          uploadedById: guest.id,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "GUEST",
          actorId: guest.id,
          action: "document.uploaded",
          entityType: "Document",
          entityId: document.id,
          ipAddress,
          userAgent,
          metadata: { kind: document.kind, mimeType, sizeBytes: file.size },
        },
      });
      return document;
    });
  } catch (error) {
    await deleteObject(key);
    throw error;
  }
}

export async function deleteQuestionnaireDocument(guest, documentId, { ipAddress, userAgent }) {
  const document = await prisma.document.findFirst({
    where: { id: documentId, guestId: guest.id, kind: "QUESTIONNAIRE_UPLOAD" },
    include: { questionnaire: { select: { status: true } } },
  });
  if (!document) throw new AppError(404, "NOT_FOUND", "That document does not exist.");
  if (document.questionnaire && !["NOT_STARTED", "IN_PROGRESS"].includes(document.questionnaire.status)) {
    throw new AppError(409, "ASSESSMENT_SUBMITTED", "Documents can't be removed after your assessment is submitted.");
  }

  await prisma.$transaction([
    prisma.document.delete({ where: { id: document.id } }),
    prisma.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "document.deleted",
        entityType: "Document",
        entityId: document.id,
        ipAddress,
        userAgent,
        metadata: { kind: document.kind },
      },
    }),
  ]);
  await deleteObject(document.s3Key);
}
