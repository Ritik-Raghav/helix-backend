import { topicsForStaff } from "../config/messages.js";
import { getStaffAttachment } from "../services/messageAttachment.service.js";
import { assignThread, listStaffThreads, openStaffThread, replyAsStaff, setThreadClosed } from "../services/staffMessages.service.js";
import { toStaffThread, toStaffThreadRow, toTopic } from "../utils/messages.mapper.js";
import { sendAttachment } from "./messages.controller.js";

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

const respond = (res, { thread, assignable }) => res.json(toStaffThread(thread, assignable));

export async function getList(req, res) {
  const rows = await listStaffThreads(req.staff, req.validatedQuery ?? req.query);
  res.json({
    threads: rows.map(({ thread, unread, waitingSince }) => toStaffThreadRow(thread, { unread, waitingSince })),
    topics: topicsForStaff(req.staff).map(toTopic),
  });
}

export async function getOne(req, res) {
  respond(res, await openStaffThread(req.staff, req.params.threadId, context(req)));
}

export async function postReply(req, res) {
  respond(res, await replyAsStaff(req.staff, req.params.threadId, req.body, context(req)));
}

export async function putAssignee(req, res) {
  respond(res, await assignThread(req.staff, req.params.threadId, req.body.staffId, context(req)));
}

export async function postClose(req, res) {
  respond(res, await setThreadClosed(req.staff, req.params.threadId, true, context(req)));
}

export async function postReopen(req, res) {
  respond(res, await setThreadClosed(req.staff, req.params.threadId, false, context(req)));
}

export async function getAttachment(req, res) {
  const download = req.query.download === "1";
  const file = await getStaffAttachment(req.staff, topicsForStaff(req.staff), req.params.documentId, { download, ...context(req) });
  sendAttachment(res, file, download);
}
