import {
  acknowledgeNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  unreadCounts,
} from "../services/notification.service.js";
import { toNotification } from "../utils/notification.mapper.js";

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

const toList = ({ notifications, unread }) => ({ notifications: notifications.map(toNotification), unread });

export async function getNotifications(req, res) {
  res.json(toList(await listNotifications(req.guest)));
}

export async function getUnread(req, res) {
  res.json(await unreadCounts(req.guest));
}

export async function postRead(req, res) {
  res.json({ notification: toNotification(await markNotificationRead(req.guest, req.params.notificationId)) });
}

export async function postReadAll(req, res) {
  res.json(toList(await markAllNotificationsRead(req.guest)));
}

export async function postAcknowledge(req, res) {
  const notification = await acknowledgeNotification(req.guest, req.params.notificationId, context(req));
  res.json({ notification: toNotification(notification) });
}
