import { Router } from "express";
import {
  getNotifications,
  getUnread,
  postAcknowledge,
  postRead,
  postReadAll,
} from "../controllers/notifications.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRegistered } from "../middleware/requireRegistered.js";
import { validateParams } from "../middleware/validate.js";
import { notificationParamsSchema } from "../validators/messages.validator.js";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth, requireRegistered);

const byId = validateParams(notificationParamsSchema);

notificationsRouter.get("/", getNotifications);
notificationsRouter.get("/unread", getUnread);
notificationsRouter.post("/read-all", postReadAll);
notificationsRouter.post("/:notificationId/read", byId, postRead);
notificationsRouter.post("/:notificationId/acknowledge", byId, postAcknowledge);
