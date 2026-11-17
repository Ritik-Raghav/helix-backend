import { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { MESSAGE_RULES, TOPICS, topicsForStaff } from "../config/messages.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { staffPersonSelect } from "../utils/messages.mapper.js";
import { encryptBody } from "./messages.service.js";
import { hasUnreadThreadNotification, notifyGuest } from "./notification.service.js";

const LIST_SIZE = 200;

const guestSelect = { id: true, fullName: true, email: true };

const listInclude = {
  guest: { select: guestSelect },
  assignedStaff: { select: staffPersonSelect },
  messages: { orderBy: { sentAt: "desc" }, take: 1, select: { bodyEnc: true, senderType: true, sentAt: true } },
};

const conversationInclude = {
  guest: { select: guestSelect },
  assignedStaff: { select: staffPersonSelect },
  messages: {
    orderBy: { sentAt: "asc" },
    take: MESSAGE_RULES.pageSize,
    include: {
      senderStaff: { select: staffPersonSelect },
      senderGuest: { select: { fullName: true } },
      attachments: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true } },
    },
  },
};

const notFound = () => new AppError(404, "NOT_FOUND", "That conversation does not exist.");

const VIEWS = {
  waiting: () => ({ closedAt: null }),
  open: () => ({ closedAt: null }),
  mine: (staff) => ({ closedAt: null, assignedStaffId: staff.id }),
  closed: () => ({ closedAt: { not: null } }),
  all: () => ({}),
};

const searchWhere = (search) =>
  search
    ? {
        OR: [
          { subject: { contains: search, mode: "insensitive" } },
          { guest: { fullName: { contains: search, mode: "insensitive" } } },
          { guest: { email: { contains: search, mode: "insensitive" } } },
        ],
      }
    : {};

async function guestUnreadByThread(threadIds) {
  if (!threadIds.length) return new Map();
  const rows = await prisma.message.groupBy({
    by: ["threadId"],
    where: { threadId: { in: threadIds }, senderType: "GUEST", readAt: null },
    _count: { _all: true },
    _min: { sentAt: true },
  });
  return new Map(rows.map((row) => [row.threadId, { unread: row._count._all, waitingSince: row._min.sentAt }]));
}

export async function listStaffThreads(staff, { view, topic, search }) {
  const topics = topicsForStaff(staff).filter((key) => !topic || key === topic);
  const threads = await prisma.messageThread.findMany({
    where: { topic: { in: topics }, ...VIEWS[view](staff), ...searchWhere(search) },
    orderBy: [{ lastMessageAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    include: listInclude,
    take: LIST_SIZE,
  });
  const unread = await guestUnreadByThread(threads.map((thread) => thread.id));
  const rows = threads.map((thread) => ({ thread, ...(unread.get(thread.id) ?? { unread: 0, waitingSince: null }) }));

  if (view !== "waiting") return rows;
  return rows
    .filter((row) => row.thread.messages[0]?.senderType === "GUEST")
    .sort((a, b) => (a.thread.messages[0].sentAt?.getTime() ?? 0) - (b.thread.messages[0].sentAt?.getTime() ?? 0));
}

async function permittedThread(staff, threadId) {
  const thread = await prisma.messageThread.findFirst({
    where: { id: threadId, topic: { in: topicsForStaff(staff) } },
    select: { id: true, topic: true, guestId: true, assignedStaffId: true, closedAt: true },
  });
  if (!thread) throw notFound();
  return thread;
}

const audit = (db, staff, action, threadId, context, metadata) =>
  db.auditEvent.create({
    data: {
      actorType: "STAFF",
      actorId: staff.id,
      action,
      entityType: "MessageThread",
      entityId: threadId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

const assignableStaff = (topic) =>
  prisma.staffUser.findMany({
    where: { active: true, role: { in: TOPICS[topic].staffRoles } },
    select: { id: true, fullName: true, role: true },
    orderBy: { fullName: "asc" },
  });

async function loadStaffThread(threadId, topic) {
  const [thread, assignable] = await Promise.all([
    prisma.messageThread.findUnique({ where: { id: threadId }, include: conversationInclude }),
    assignableStaff(topic),
  ]);
  return { thread, assignable };
}

export async function openStaffThread(staff, threadId, context, now = new Date()) {
  const { topic } = await permittedThread(staff, threadId);
  await prisma.$transaction([
    prisma.message.updateMany({ where: { threadId, senderType: "GUEST", readAt: null }, data: { readAt: now } }),
    audit(prisma, staff, "message.thread_viewed", threadId, context, { topic }),
  ]);
  return loadStaffThread(threadId, topic);
}

async function notifyNewMessage(threadId, guestId) {
  try {
    if (await hasUnreadThreadNotification(guestId, threadId)) return;
    const guest = await prisma.guest.findUnique({ where: { id: guestId }, select: { id: true, email: true } });
    const link = `/messages/${threadId}`;
    await notifyGuest(guest, {
      category: "MESSAGES",
      type: "message.received",
      title: "You have a new message in HELIXA",
      deepLink: link,
      payload: { threadId },
      email: {
        subject: "You have a new message in HELIXA",
        content: {
          heading: "You have a new message",
          paragraphs: ["Your HELIXA team has sent you a secure message. For your privacy, the message itself is only shown after you sign in."],
          action: { label: "Read your message", url: `${env.FRONTEND_ORIGIN}${link}` },
        },
      },
    });
  } catch (error) {
    console.error("Message notification failed:", error.message);
  }
}

export async function replyAsStaff(staff, threadId, { body, clientRef }, context, now = new Date()) {
  const thread = await permittedThread(staff, threadId);
  if (clientRef) {
    const existing = await prisma.message.findUnique({ where: { threadId_clientRef: { threadId, clientRef } } });
    if (existing) return loadStaffThread(threadId, thread.topic);
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.message.create({
        data: { threadId, senderType: "STAFF", senderStaffId: staff.id, bodyEnc: encryptBody(body), clientRef: clientRef ?? null, sentAt: now },
      });
      await tx.message.updateMany({ where: { threadId, senderType: "GUEST", readAt: null }, data: { readAt: now } });
      await tx.messageThread.update({
        where: { id: threadId },
        data: { lastMessageAt: now, closedAt: null, assignedStaffId: thread.assignedStaffId ?? staff.id },
      });
      await audit(tx, staff, "message.sent", threadId, context, { topic: thread.topic });
    });
  } catch (error) {
    const duplicate = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
    if (!duplicate) throw error;
  }
  await notifyNewMessage(threadId, thread.guestId);
  return loadStaffThread(threadId, thread.topic);
}

export async function assignThread(staff, threadId, staffId, context) {
  const thread = await permittedThread(staff, threadId);
  if (staffId) {
    const target = await prisma.staffUser.findFirst({
      where: { id: staffId, active: true, role: { in: TOPICS[thread.topic].staffRoles } },
      select: { id: true },
    });
    if (!target) {
      throw new AppError(400, "STAFF_NOT_ASSIGNABLE", "That person can't take conversations on this topic.", { field: "staffId" });
    }
  }
  await prisma.$transaction([
    prisma.messageThread.update({ where: { id: threadId }, data: { assignedStaffId: staffId } }),
    audit(prisma, staff, "message.thread_assigned", threadId, context, { assignedStaffId: staffId }),
  ]);
  return loadStaffThread(threadId, thread.topic);
}

export async function setThreadClosed(staff, threadId, closed, context, now = new Date()) {
  const { topic } = await permittedThread(staff, threadId);
  await prisma.$transaction([
    prisma.messageThread.update({ where: { id: threadId }, data: { closedAt: closed ? now : null } }),
    audit(prisma, staff, closed ? "message.thread_closed" : "message.thread_reopened", threadId, context, {}),
  ]);
  return loadStaffThread(threadId, topic);
}
