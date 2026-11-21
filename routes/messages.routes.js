import { Router } from "express";
import {
  deleteAttachment,
  getAttachment,
  getInbox,
  getSharedAttachmentFile,
  getThread,
  postAttachment,
  postAttachmentLink,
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
  sharedAttachmentQuerySchema,
  startThreadSchema,
  threadParamsSchema,
} from "../validators/messages.validator.js";

export const messagesRouter = Router();

const byThread = validateParams(threadParamsSchema);
const byAttachment = validateParams(attachmentParamsSchema);

messagesRouter.get(
  "/attachments/:documentId/shared",
  byAttachment,
  validateQuery(sharedAttachmentQuerySchema),
  getSharedAttachmentFile,
);

messagesRouter.use(requireAuth, requireRegistered);

messagesRouter.get("/", getInbox);
messagesRouter.post("/", messageSendLimiter, validateBody(startThreadSchema), postThread);
messagesRouter.post("/attachments", messageUploadLimiter, uploadSingleFile, postAttachment);
messagesRouter.get("/attachments/:documentId", byAttachment, validateQuery(attachmentQuerySchema), getAttachment);
messagesRouter.delete("/attachments/:documentId", byAttachment, deleteAttachment);
messagesRouter.post("/attachments/:documentId/link", byAttachment, postAttachmentLink);
messagesRouter.get("/:threadId", byThread, getThread);
messagesRouter.post("/:threadId/messages", byThread, messageSendLimiter, validateBody(sendMessageSchema), postMessage);
