import { TOPICS } from "../config/messages.js";
import { decryptBytes } from "../lib/encryption.js";
import { publicPhotoPath } from "./practitioner.mapper.js";

const PREVIEW_LENGTH = 140;

export const staffPersonSelect = {
  id: true,
  fullName: true,
  title: true,
  role: true,
  photoKey: true,
  photoUpdatedAt: true,
  publicProfile: true,
  active: true,
};

export const readBody = (message) => decryptBytes(message.bodyEnc).toString("utf8");

const preview = (body) => {
  const line = body.replace(/\s+/g, " ").trim();
  return line.length > PREVIEW_LENGTH ? `${line.slice(0, PREVIEW_LENGTH - 1).trimEnd()}…` : line;
};

const iso = (date) => date?.toISOString() ?? null;

const toStaffPerson = (staff) =>
  staff ? { name: staff.fullName, title: staff.title ?? null, photoUrl: publicPhotoPath(staff) } : null;

export const toTopic = (key) => ({ key, title: TOPICS[key].title, description: TOPICS[key].description });

export const toAttachment = (document) => ({
  id: document.id,
  fileName: document.fileName,
  mimeType: document.mimeType,
  sizeBytes: document.sizeBytes,
});

const toLastMessage = (message) =>
  message ? { preview: preview(readBody(message)), sentAt: iso(message.sentAt), fromGuest: message.senderType === "GUEST" } : null;

export function toThreadSummary(thread, unread = 0) {
  return {
    id: thread.id,
    topic: thread.topic,
    title: TOPICS[thread.topic].title,
    subject: thread.subject,
    staff: toStaffPerson(thread.assignedStaff),
    lastMessage: toLastMessage(thread.messages?.[0]),
    lastMessageAt: iso(thread.lastMessageAt ?? thread.createdAt),
    unread,
    closed: Boolean(thread.closedAt),
    createdAt: iso(thread.createdAt),
  };
}

export function toGuestMessage(message) {
  const fromGuest = message.senderType === "GUEST";
  return {
    id: message.id,
    from: fromGuest ? "guest" : "staff",
    sender: fromGuest ? null : toStaffPerson(message.senderStaff),
    body: readBody(message),
    sentAt: iso(message.sentAt),
    readAt: iso(message.readAt),
    clientRef: message.clientRef,
    attachments: (message.attachments ?? []).map(toAttachment),
  };
}

export const toGuestThread = (thread, topic) => ({
  thread: { ...toThreadSummary({ ...thread, messages: thread.messages.slice(-1) }), about: toTopic(topic) },
  messages: thread.messages.map(toGuestMessage),
});

const toGuestPerson = (guest) => ({ id: guest.id, fullName: guest.fullName, email: guest.email });

export function toStaffThreadRow(thread, { unread, waitingSince }) {
  return {
    ...toThreadSummary(thread, unread),
    guest: toGuestPerson(thread.guest),
    assignedStaff: thread.assignedStaff ? { id: thread.assignedStaff.id, fullName: thread.assignedStaff.fullName } : null,
    waitingSince: iso(waitingSince),
  };
}

export const toStaffMessage = (message) => ({
  ...toGuestMessage(message),
  sender:
    message.senderType === "GUEST"
      ? { name: message.senderGuest?.fullName ?? "Guest", title: null, photoUrl: null }
      : toStaffPerson(message.senderStaff),
});

export const toStaffThread = (thread, assignable) => ({
  thread: {
    ...toStaffThreadRow({ ...thread, messages: thread.messages.slice(-1) }, { unread: 0, waitingSince: null }),
    about: toTopic(thread.topic),
  },
  messages: thread.messages.map(toStaffMessage),
  assignable: assignable.map((staff) => ({ id: staff.id, fullName: staff.fullName, role: staff.role })),
});
