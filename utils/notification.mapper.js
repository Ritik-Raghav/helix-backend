export const toNotification = (notification) => ({
  id: notification.id,
  category: notification.category,
  type: notification.type,
  title: notification.title,
  deepLink: notification.deepLink,
  requiresAck: notification.requiresAck,
  acknowledgedAt: notification.acknowledgedAt?.toISOString() ?? null,
  readAt: notification.readAt?.toISOString() ?? null,
  createdAt: notification.createdAt.toISOString(),
});
