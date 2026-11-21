import { z } from "zod";
import { MESSAGE_RULES, TOPIC_KEYS } from "../config/messages.js";

const body = z
  .string()
  .trim()
  .min(1, "Please write a message.")
  .max(MESSAGE_RULES.maxBodyLength, `Please keep messages to ${MESSAGE_RULES.maxBodyLength} characters.`);

const attachmentIds = z
  .array(z.uuid())
  .max(MESSAGE_RULES.maxAttachmentsPerMessage, `You can attach up to ${MESSAGE_RULES.maxAttachmentsPerMessage} files.`)
  .default([]);

export const threadParamsSchema = z.object({
  threadId: z.uuid(),
});

export const attachmentParamsSchema = z.object({
  documentId: z.uuid(),
});

export const attachmentQuerySchema = z.object({
  download: z.enum(["1"]).optional(),
});

export const sharedAttachmentQuerySchema = z.object({
  token: z.string().min(20).max(1000),
});

export const sendMessageSchema = z.object({
  body,
  attachmentIds,
  clientRef: z.uuid().optional(),
});

export const startThreadSchema = z.object({
  topic: z.enum(TOPIC_KEYS),
  subject: z.string().trim().max(MESSAGE_RULES.maxSubjectLength).optional(),
  body,
  attachmentIds,
  clientRef: z.uuid().optional(),
});

export const staffThreadListQuerySchema = z.object({
  view: z.enum(["waiting", "open", "mine", "closed", "all"]).default("waiting"),
  topic: z.enum(TOPIC_KEYS).optional(),
  search: z.string().trim().max(120).optional(),
});

export const staffReplySchema = z.object({
  body,
  clientRef: z.uuid().optional(),
});

export const staffAssignSchema = z.object({
  staffId: z.uuid().nullable(),
});

export const notificationParamsSchema = z.object({
  notificationId: z.uuid(),
});
