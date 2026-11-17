import { Router } from "express";
import {
  deleteAttachment,
  getAttachment,
  getInbox,
  getThread,
  postAttachment,
  postMessage,
  postThread,
} from "../controllers/messages.controller.js";
import { messageSendLimiter, messageUploadLimiter } from "../middleware/rateLimit.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRegistered } from "../middleware/requireRegistered.js";
import { uploadSingleFile } from "../middleware/upload.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import {
  attachmentParamsSchema,
  attachmentQuerySchema,
  sendMessageSchema,
  startThreadSchema,
  threadParamsSchema,
} from "../validators/messages.validator.js";

export const messagesRouter = Router();

messagesRouter.use(requireAuth, requireRegistered);

const byThread = validateParams(threadParamsSchema);
const byAttachment = validateParams(attachmentParamsSchema);

messagesRouter.get("/", getInbox);
messagesRouter.post("/", messageSendLimiter, validateBody(startThreadSchema), postThread);
messagesRouter.post("/attachments", messageUploadLimiter, uploadSingleFile, postAttachment);
messagesRouter.get("/attachments/:documentId", byAttachment, validateQuery(attachmentQuerySchema), getAttachment);
messagesRouter.delete("/attachments/:documentId", byAttachment, deleteAttachment);
messagesRouter.get("/:threadId", byThread, getThread);
messagesRouter.post("/:threadId/messages", byThread, messageSendLimiter, validateBody(sendMessageSchema), postMessage);
