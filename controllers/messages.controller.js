import {
  createAttachmentLink,
  getGuestAttachment,
  getSharedAttachment,
  removePendingAttachment,
  uploadMessageAttachment,
} from "../services/messageAttachment.service.js";
import { listThreads, openThread, sendGuestMessage, startThread } from "../services/messages.service.js";
import { toAttachment, toGuestMessage, toGuestThread, toThreadSummary, toTopic } from "../utils/messages.mapper.js";

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getInbox(req, res) {
  const { threads, unread, topics } = await listThreads(req.guest);
  res.json({
    threads: threads.map((thread) => toThreadSummary(thread, unread.get(thread.id) ?? 0)),
    unread: [...unread.values()].reduce((total, count) => total + count, 0),
    topics: topics.map(toTopic),
  });
}

export async function getThread(req, res) {
  const thread = await openThread(req.guest, req.params.threadId);
  res.json(toGuestThread(thread, thread.topic));
}

export async function postThread(req, res) {
  const threadId = await startThread(req.guest, req.body, context(req));
  const thread = await openThread(req.guest, threadId);
  res.status(201).json(toGuestThread(thread, thread.topic));
}

export async function postMessage(req, res) {
  const message = await sendGuestMessage(req.guest, req.params.threadId, req.body, context(req));
  res.status(201).json({ message: toGuestMessage(message) });
}

export async function postAttachment(req, res) {
  res.status(201).json({ attachment: toAttachment(await uploadMessageAttachment(req.guest, req.file, context(req))) });
}

export async function deleteAttachment(req, res) {
  await removePendingAttachment(req.guest, req.params.documentId);
  res.status(204).end();
}

export async function postAttachmentLink(req, res) {
  res.status(201).json(await createAttachmentLink(req.guest, req.params.documentId));
}

export async function getSharedAttachmentFile(req, res) {
  res.setHeader("Referrer-Policy", "no-referrer");
  sendAttachment(res, await getSharedAttachment(req.query.token, req.params.documentId, context(req)), false);
}

export function sendAttachment(res, { document, bytes }, download) {
  const fileName = document.fileName.replace(/["\r\n]/g, "");
  res.setHeader("Content-Type", document.mimeType);
  res.setHeader("Content-Length", bytes.length);
  res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${fileName}"`);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.send(bytes);
}

export async function getAttachment(req, res) {
  const download = req.query.download === "1";
  sendAttachment(res, await getGuestAttachment(req.guest, req.params.documentId, { download, ...context(req) }), download);
}
