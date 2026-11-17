import { AppError } from "../lib/errors.js";
import { sendEmail } from "../lib/mailer.js";
import prisma from "../lib/prisma.js";

const LIST_SIZE = 100;
const INBOX_EXCLUDES = ["MESSAGES"];

async function emailAllowed(guestId, category) {
  const preference = await prisma.notificationPreference.findUnique({
    where: { guestId_category_channel: { guestId, category, channel: "EMAIL" } },
  });
  return preference?.enabled !== false;
}

export async function notifyGuest(guest, { category, type, title, deepLink, payload, email }) {
  await prisma.notification.create({
    data: { guestId: guest.id, category, type, title, deepLink, payload },
  });
  if (email && (await emailAllowed(guest.id, category))) await sendEmail({ to: guest.email, ...email });
}

const inboxWhere = (guestId) => ({ guestId, category: { notIn: INBOX_EXCLUDES } });

export async function listNotifications(guest) {
  const [notifications, unread] = await Promise.all([
    prisma.notification.findMany({ where: inboxWhere(guest.id), orderBy: { createdAt: "desc" }, take: LIST_SIZE }),
    prisma.notification.count({ where: { ...inboxWhere(guest.id), readAt: null } }),
  ]);
  return { notifications, unread };
}

export async function unreadCounts(guest) {
  const [messages, notifications] = await Promise.all([
    prisma.message.count({ where: { senderType: "STAFF", readAt: null, thread: { guestId: guest.id } } }),
    prisma.notification.count({ where: { ...inboxWhere(guest.id), readAt: null } }),
  ]);
  return { messages, notifications };
}

async function ownNotification(guest, notificationId) {
  const notification = await prisma.notification.findFirst({ where: { id: notificationId, guestId: guest.id } });
  if (!notification) throw new AppError(404, "NOT_FOUND", "That notification does not exist.");
  return notification;
}

export async function markNotificationRead(guest, notificationId, now = new Date()) {
  const notification = await ownNotification(guest, notificationId);
  if (notification.readAt) return notification;
  return prisma.notification.update({ where: { id: notification.id }, data: { readAt: now } });
}

export async function markAllNotificationsRead(guest, now = new Date()) {
  await prisma.notification.updateMany({
    where: { ...inboxWhere(guest.id), readAt: null, requiresAck: false },
    data: { readAt: now },
  });
  return listNotifications(guest);
}

export async function acknowledgeNotification(guest, notificationId, { ipAddress, userAgent }, now = new Date()) {
  const notification = await ownNotification(guest, notificationId);
  if (!notification.requiresAck) {
    throw new AppError(409, "NOTHING_TO_ACKNOWLEDGE", "This notification doesn't need acknowledging.");
  }
  if (notification.acknowledgedAt) return notification;
  const [updated] = await prisma.$transaction([
    prisma.notification.update({
      where: { id: notification.id },
      data: { acknowledgedAt: now, readAt: notification.readAt ?? now },
    }),
    prisma.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "notification.acknowledged",
        entityType: "Notification",
        entityId: notification.id,
        ipAddress,
        userAgent,
        metadata: { type: notification.type },
      },
    }),
  ]);
  return updated;
}

export function markThreadNotificationsRead(guestId, threadId, now = new Date()) {
  return prisma.notification.updateMany({
    where: { guestId, category: "MESSAGES", readAt: null, payload: { path: ["threadId"], equals: threadId } },
    data: { readAt: now },
  });
}

export function hasUnreadThreadNotification(guestId, threadId) {
  return prisma.notification
    .count({ where: { guestId, category: "MESSAGES", readAt: null, payload: { path: ["threadId"], equals: threadId } } })
    .then((count) => count > 0);
}
