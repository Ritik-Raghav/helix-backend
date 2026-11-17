import { Prisma } from "@prisma/client";
import { emailVerificationEnabled } from "../lib/emailVerification.js";
import { AppError } from "../lib/errors.js";
import { verifyPassword } from "../lib/password.js";
import { toE164 } from "../lib/phone.js";
import { phoneVerificationEnabled } from "../lib/phoneVerification.js";
import prisma from "../lib/prisma.js";
import { channelPreferences, saveChannelPreferences } from "./consent.service.js";
import { claimVerifiedEmail, EMAIL_NOT_VERIFIED_TEXT, requireEmailProof } from "./emailVerification.service.js";
import { claimVerifiedNumber } from "./phoneVerification.service.js";

const ADDRESS_TYPES = { home: "HOME", delivery: "DELIVERY" };
const OPEN_REQUEST_STATUSES = ["REQUESTED", "PENDING_APPROVAL", "APPROVED"];
const SHARED_PROVIDER_TYPES = ["LABORATORY", "SCAN_CLINIC", "PHARMACY", "RING_VENDOR", "FORMULATION_MAKER"];

export const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export const audit = (db, guest, action, context, metadata, entity = { type: "Guest", id: guest.id }) =>
  db.auditEvent.create({
    data: {
      actorType: "GUEST",
      actorId: guest.id,
      action,
      entityType: entity.type,
      entityId: entity.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata,
    },
  });

export async function assertPassword(guest, password, field = "currentPassword") {
  const matches = password ? await verifyPassword(guest.passwordHash, password) : false;
  if (!matches) throw new AppError(400, "PASSWORD_INCORRECT", "That password isn't right.", { field });
}

export async function getProfile(guest) {
  const [fresh, addresses, notifications, routeRequest, accountRequests, providers] = await Promise.all([
    prisma.guest.findUniqueOrThrow({ where: { id: guest.id } }),
    prisma.address.findMany({
      where: { guestId: guest.id, type: { in: Object.values(ADDRESS_TYPES) }, isDefault: true },
      orderBy: { updatedAt: "desc" },
    }),
    channelPreferences(guest.id),
    prisma.routeChangeRequest.findFirst({ where: { guestId: guest.id }, orderBy: { createdAt: "desc" } }),
    prisma.accountRequest.findMany({ where: { guestId: guest.id }, orderBy: { requestedAt: "desc" } }),
    prisma.provider.findMany({
      where: { type: { in: SHARED_PROVIDER_TYPES }, orders: { some: { guestId: guest.id, orderedAt: { not: null } } } },
      select: { id: true, name: true, type: true, orders: { where: { guestId: guest.id }, select: { orderedAt: true }, orderBy: { orderedAt: "asc" }, take: 1 } },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    guest: fresh,
    addresses: {
      home: addresses.find((a) => a.type === "HOME") ?? null,
      delivery: addresses.find((a) => a.type === "DELIVERY") ?? null,
    },
    notifications,
    routeRequest,
    exportRequest: accountRequests.find((r) => r.type === "DATA_EXPORT") ?? null,
    closureRequest: accountRequests.find((r) => r.type === "ACCOUNT_CLOSURE" && r.status !== "CANCELLED") ?? null,
    providers,
  };
}

const emailTaken = () => new AppError(409, "EMAIL_TAKEN", "Another account already uses this email.", { field: "email" });

export async function updateContact(
  guest,
  { email, phone, timezone, currentPassword, phoneVerificationToken, emailVerificationToken },
  context,
) {
  const data = {};
  const changed = [];
  let verifiedPhone = null;
  let verifiedEmail = null;

  if (email !== undefined && email !== guest.email) {
    await assertPassword(guest, currentPassword);
    const owner = await prisma.guest.findUnique({ where: { email }, select: { id: true } });
    if (owner) throw emailTaken();
    const verify = emailVerificationEnabled();
    if (verify) requireEmailProof(emailVerificationToken, EMAIL_NOT_VERIFIED_TEXT.change);
    Object.assign(data, { email, emailVerifiedAt: verify ? new Date() : null });
    if (verify) verifiedEmail = email;
    changed.push("email");
  }
  if (phone !== undefined) {
    const phoneE164 = toE164(phone);
    if (!phoneE164) {
      throw new AppError(400, "PHONE_INVALID", "Please check the number and include the dialling code, e.g. +44.", {
        field: "phone",
      });
    }
    if (phoneE164 !== guest.phoneE164) {
      const verify = phoneVerificationEnabled();
      if (verify && !phoneVerificationToken) {
        throw new AppError(400, "PHONE_NOT_VERIFIED", "Please verify your new mobile number first.", { field: "phone" });
      }
      Object.assign(data, { phoneE164, phoneVerifiedAt: verify ? new Date() : null });
      if (verify) verifiedPhone = phoneE164;
      changed.push("phone");
    }
  }
  if (timezone !== undefined && timezone !== guest.timezone) {
    data.timezone = timezone;
    changed.push("timezone");
  }
  if (!changed.length) return guest;

  try {
    return await prisma.$transaction(async (tx) => {
      if (verifiedPhone) await claimVerifiedNumber(tx, phoneVerificationToken, verifiedPhone, guest.id);
      if (verifiedEmail) await claimVerifiedEmail(tx, emailVerificationToken, verifiedEmail, guest.id, EMAIL_NOT_VERIFIED_TEXT.change);
      const updated = await tx.guest.update({ where: { id: guest.id }, data });
      await audit(tx, guest, "profile.contact_changed", context, { changed, phoneVerified: Boolean(verifiedPhone), emailVerified: Boolean(verifiedEmail) });
      return updated;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw emailTaken();
    throw error;
  }
}

export async function saveAddress(guest, apiType, address, context) {
  const type = ADDRESS_TYPES[apiType];
  await prisma.$transaction(async (tx) => {
    const current = await tx.address.findFirst({
      where: { guestId: guest.id, type, isDefault: true },
      include: { _count: { select: { ordersShippedHere: true } } },
    });
    if (current && current._count.ordersShippedHere === 0) {
      await tx.address.update({ where: { id: current.id }, data: address });
    } else {
      if (current) await tx.address.update({ where: { id: current.id }, data: { isDefault: false } });
      await tx.address.create({ data: { ...address, type, guestId: guest.id, isDefault: true } });
    }
    await audit(tx, guest, "profile.address_saved", context, { type: apiType });
  });
}

export async function removeAddress(guest, apiType, context) {
  const type = ADDRESS_TYPES[apiType];
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.address.updateMany({
      where: { guestId: guest.id, type, isDefault: true },
      data: { isDefault: false },
    });
    if (count) await audit(tx, guest, "profile.address_removed", context, { type: apiType });
  });
}

export async function updateNotifications(guest, preferences, context) {
  await prisma.$transaction(async (tx) => {
    await saveChannelPreferences(tx, guest.id, preferences);
    await audit(tx, guest, "profile.notifications_changed", context, preferences);
  });
}

const OTHER_ROUTE = { VOYAGE: "NON_VOYAGE", NON_VOYAGE: "VOYAGE" };

export async function requestRouteChange(guest, { reason }, context) {
  if (!guest.route) throw new AppError(409, "NO_ROUTE", "Choose your route first.");
  await prisma.$transaction(async (tx) => {
    const open = await tx.routeChangeRequest.findFirst({
      where: { guestId: guest.id, status: { in: OPEN_REQUEST_STATUSES } },
    });
    if (open) throw new AppError(409, "ROUTE_CHANGE_PENDING", "You already have a route change request with the team.");
    const request = await tx.routeChangeRequest.create({
      data: { guestId: guest.id, fromRoute: guest.route, toRoute: OTHER_ROUTE[guest.route], reason },
    });
    await audit(tx, guest, "route.change_requested", context, { toRoute: request.toRoute }, {
      type: "RouteChangeRequest",
      id: request.id,
    });
  });
}

export async function cancelRouteChange(guest, context) {
  await prisma.$transaction(async (tx) => {
    const open = await tx.routeChangeRequest.findFirst({ where: { guestId: guest.id, status: "REQUESTED" } });
    if (!open) throw new AppError(409, "NOTHING_TO_CANCEL", "There's no route change request to cancel.");
    await tx.routeChangeRequest.update({ where: { id: open.id }, data: { status: "CANCELLED" } });
    await audit(tx, guest, "route.change_cancelled", context, null, { type: "RouteChangeRequest", id: open.id });
  });
}

async function openAccountRequest(tx, guestId, type) {
  return tx.accountRequest.findFirst({ where: { guestId, type, status: { in: OPEN_REQUEST_STATUSES } } });
}

export async function requestDataExport(guest, context) {
  await prisma.$transaction(async (tx) => {
    if (await openAccountRequest(tx, guest.id, "DATA_EXPORT")) {
      throw new AppError(409, "EXPORT_PENDING", "We're already preparing your data export.");
    }
    const request = await tx.accountRequest.create({ data: { guestId: guest.id, type: "DATA_EXPORT" } });
    await audit(tx, guest, "account.export_requested", context, null, { type: "AccountRequest", id: request.id });
  });
}

export async function requestClosure(guest, { currentPassword }, context) {
  await assertPassword(guest, currentPassword);
  await prisma.$transaction(async (tx) => {
    if (await openAccountRequest(tx, guest.id, "ACCOUNT_CLOSURE")) {
      throw new AppError(409, "CLOSURE_PENDING", "Your request to close the account is already with the team.");
    }
    const request = await tx.accountRequest.create({ data: { guestId: guest.id, type: "ACCOUNT_CLOSURE" } });
    await audit(tx, guest, "account.closure_requested", context, null, { type: "AccountRequest", id: request.id });
  });
}

export async function cancelClosure(guest, context) {
  await prisma.$transaction(async (tx) => {
    const open = await tx.accountRequest.findFirst({
      where: { guestId: guest.id, type: "ACCOUNT_CLOSURE", status: "REQUESTED" },
    });
    if (!open) throw new AppError(409, "NOTHING_TO_CANCEL", "There's no closure request to cancel.");
    await tx.accountRequest.update({ where: { id: open.id }, data: { status: "CANCELLED" } });
    await audit(tx, guest, "account.closure_cancelled", context, null, { type: "AccountRequest", id: open.id });
  });
}
