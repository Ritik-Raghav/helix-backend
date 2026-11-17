import { Prisma } from "@prisma/client";
import { MESSAGE_RULES, topicsForGuest } from "../config/messages.js";
import { encryptBytes } from "../lib/encryption.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { staffPersonSelect } from "../utils/messages.mapper.js";
import { claimPendingAttachments } from "./messageAttachment.service.js";
import { markThreadNotificationsRead } from "./notification.service.js";

const lastMessage = { orderBy: { sentAt: "desc" }, take: 1, select: { bodyEnc: true, senderType: true, sentAt: true } };

export const threadListInclude = { assignedStaff: { select: staffPersonSelect }, messages: lastMessage };

export const conversationInclude = {
  assignedStaff: { select: staffPersonSelect },
  messages: {
    orderBy: { sentAt: "asc" },
    take: MESSAGE_RULES.pageSize,
    include: {
      senderStaff: { select: staffPersonSelect },
      attachments: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true } },
    },
  },
};

const messageInclude = conversationInclude.messages.include;

const notFound = () => new AppError(404, "NOT_FOUND", "That conversation does not exist.");

export const encryptBody = (body) => encryptBytes(Buffer.from(body, "utf8"));

const isDuplicateClientRef = (error) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

async function unreadByThread(guestId) {
  const rows = await prisma.message.groupBy({
    by: ["threadId"],
    where: { senderType: "STAFF", readAt: null, thread: { guestId } },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.threadId, row._count._all]));
}

export async function listThreads(guest) {
  const [threads, unread] = await Promise.all([
    prisma.messageThread.findMany({
      where: { guestId: guest.id },
      orderBy: [{ lastMessageAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      include: threadListInclude,
    }),
    unreadByThread(guest.id),
  ]);
  return { threads, unread, topics: topicsForGuest(guest) };
}

async function ownThread(guest, threadId) {
  const thread = await prisma.messageThread.findFirst({ where: { id: threadId, guestId: guest.id }, select: { id: true } });
  if (!thread) throw notFound();
  return thread;
}

export async function openThread(guest, threadId, now = new Date()) {
  await ownThread(guest, threadId);
  await prisma.message.updateMany({ where: { threadId, senderType: "STAFF", readAt: null }, data: { readAt: now } });
  await markThreadNotificationsRead(guest.id, threadId, now);
  return prisma.messageThread.findUnique({ where: { id: threadId }, include: conversationInclude });
}

const audit = (db, guest, action, threadId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "GUEST",
      actorId: guest.id,
      action,
      entityType: "MessageThread",
      entityId: threadId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

async function createGuestMessage(tx, guest, threadId, { body, attachmentIds, clientRef }, now) {
  const message = await tx.message.create({
    data: {
      threadId,
      senderType: "GUEST",
      senderGuestId: guest.id,
      bodyEnc: encryptBody(body),
      clientRef: clientRef ?? null,
      sentAt: now,
    },
  });
  await claimPendingAttachments(tx, guest, attachmentIds, message.id);
  await tx.messageThread.update({ where: { id: threadId }, data: { lastMessageAt: now, closedAt: null } });
  return message;
}

const findByClientRef = (threadId, clientRef) =>
  clientRef ? prisma.message.findUnique({ where: { threadId_clientRef: { threadId, clientRef } }, include: messageInclude }) : null;

export async function sendGuestMessage(guest, threadId, input, context, now = new Date()) {
  await ownThread(guest, threadId);
  const existing = await findByClientRef(threadId, input.clientRef);
  if (existing) return existing;

  try {
    const message = await prisma.$transaction(async (tx) => {
      const created = await createGuestMessage(tx, guest, threadId, input, now);
      await audit(tx, guest, "message.sent", threadId, context, { attachments: input.attachmentIds.length });
      return created;
    });
    return prisma.message.findUnique({ where: { id: message.id }, include: messageInclude });
  } catch (error) {
    if (isDuplicateClientRef(error)) return findByClientRef(threadId, input.clientRef);
    throw error;
  }
}

export async function startThread(guest, { topic, subject, ...input }, context, now = new Date()) {
  if (!topicsForGuest(guest).includes(topic)) {
    throw new AppError(400, "TOPIC_UNAVAILABLE", "Please choose who you'd like to message.", { field: "topic" });
  }
  if (input.clientRef) {
    const existing = await prisma.message.findFirst({
      where: { clientRef: input.clientRef, senderGuestId: guest.id },
      select: { threadId: true },
    });
    if (existing) return existing.threadId;
  }

  return prisma.$transaction(async (tx) => {
    const thread = await tx.messageThread.create({
      data: { guestId: guest.id, topic, subject: subject || null, lastMessageAt: now, createdAt: now },
    });
    await createGuestMessage(tx, guest, thread.id, input, now);
    await audit(tx, guest, "message.thread_started", thread.id, context, { topic, attachments: input.attachmentIds.length });
    return thread.id;
  });
}
