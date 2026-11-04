import { randomInt } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { getProduct } from "../lib/hurdle.js";
import prisma from "../lib/prisma.js";
import { collectionFor, toBloodTestPanel, toDbTimeSlot } from "../utils/bloodTest.mapper.js";

const PRODUCT_CACHE_MS = 60 * 60 * 1000;
const EARLIEST_VISIT_DAYS = 3;
const LONGEST_WINDOW_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

const orderInclude = { address: true, bloodTestDetails: true };

let cachedProduct = null;

async function loadProduct() {
  if (cachedProduct && Date.now() - cachedProduct.fetchedAt < PRODUCT_CACHE_MS) return cachedProduct.product;

  const product = await getProduct(env.HURDLE_BLOOD_TEST_PRODUCT_CODE);
  if (!collectionFor(product)) {
    console.error(`Hurdle product ${product.productCode} uses unsupported phlebotomy type ${product.phlebotomyType}`);
    throw new AppError(503, "LAB_PRODUCT_UNAVAILABLE", "The blood test is not available right now.");
  }
  cachedProduct = { product, fetchedAt: Date.now() };
  return product;
}

export async function getBloodTestPanel() {
  return toBloodTestPanel(await loadProduct());
}

export function findBloodTestOrder(guestId, db = prisma) {
  return db.order.findFirst({
    where: { guestId, type: "BLOOD_TEST", cancelledAt: null },
    orderBy: { createdAt: "desc" },
    include: orderInclude,
  });
}

async function uniqueReferenceCode(tx) {
  for (;;) {
    const referenceCode = `HLX-BT-${randomInt(10_000, 100_000)}`;
    if (!(await tx.order.findUnique({ where: { referenceCode }, select: { id: true } }))) return referenceCode;
  }
}

function assertVisitPreferences(panel, { preferredWindow, preferredTimeSlot }) {
  if (panel.collection !== "home_visit") return;

  if (!preferredWindow) {
    throw new AppError(400, "VALIDATION_ERROR", "Please choose when the phlebotomist could visit.", {
      field: "preferredWindow",
    });
  }
  if (!preferredTimeSlot) {
    throw new AppError(400, "VALIDATION_ERROR", "Please choose a preferred time of day.", {
      field: "preferredTimeSlot",
    });
  }

  const today = new Date(new Date().toISOString().slice(0, 10));
  const from = new Date(preferredWindow.from);
  const to = new Date(preferredWindow.to);
  if (from < new Date(today.getTime() + EARLIEST_VISIT_DAYS * DAY_MS)) {
    throw new AppError(400, "VALIDATION_ERROR", `The earliest visit date is ${EARLIEST_VISIT_DAYS} days from today.`, {
      field: "preferredWindow",
    });
  }
  if (to < from || to.getTime() - from.getTime() > LONGEST_WINDOW_DAYS * DAY_MS) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `Please choose a window of up to ${LONGEST_WINDOW_DAYS} days, ending on or after the first date.`,
      { field: "preferredWindow" },
    );
  }
}

export async function saveBloodTestRequest(guest, input, { ipAddress, userAgent }) {
  const panel = await getBloodTestPanel();

  if (!panel.countries.includes(input.address.countryCode)) {
    throw new AppError(
      422,
      "COLLECTION_REGION_UNSUPPORTED",
      "Home blood test kits can only be sent to an address in the United Kingdom at the moment.",
      { field: "address.countryCode" },
    );
  }
  assertVisitPreferences(panel, input);

  const homeVisit = panel.collection === "home_visit";
  const details = {
    productCode: panel.productCode,
    panelName: panel.name,
    biomarkers: panel.biomarkerGroups.flatMap((group) => group.biomarkers.map((biomarker) => biomarker.name)),
    preferredFrom: homeVisit ? new Date(input.preferredWindow.from) : null,
    preferredTo: homeVisit ? new Date(input.preferredWindow.to) : null,
    preferredTimeSlot: homeVisit ? toDbTimeSlot(input.preferredTimeSlot) : null,
  };
  const address = { ...input.address, type: "COLLECTION" };

  return prisma.$transaction(async (tx) => {
    const existing = await findBloodTestOrder(guest.id, tx);

    if (existing && existing.status !== "DRAFT") {
      throw new AppError(
        409,
        "BLOOD_TEST_ALREADY_REQUESTED",
        "Your blood test has already been sent to the laboratory. Please contact the Concierge Desk to change it.",
      );
    }

    let order;
    if (existing) {
      const addressId = existing.addressId
        ? (await tx.address.update({ where: { id: existing.addressId }, data: address })).id
        : (await tx.address.create({ data: { ...address, guestId: guest.id } })).id;

      order = await tx.order.update({
        where: { id: existing.id },
        data: { addressId, title: panel.name, bloodTestDetails: { update: details } },
        include: orderInclude,
      });
    } else {
      const { id: addressId } = await tx.address.create({ data: { ...address, guestId: guest.id } });
      const provider = await tx.provider.findFirst({
        where: { integrationKey: "hurdle", active: true },
        select: { id: true },
      });

      order = await tx.order.create({
        data: {
          guestId: guest.id,
          type: "BLOOD_TEST",
          status: "DRAFT",
          providerId: provider?.id ?? null,
          addressId,
          referenceCode: await uniqueReferenceCode(tx),
          title: panel.name,
          included: true,
          bloodTestDetails: { create: details },
          statusEvents: { create: { toStatus: "DRAFT", source: "GUEST" } },
        },
        include: orderInclude,
      });
    }

    await tx.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: existing ? "blood_test.request_updated" : "blood_test.request_created",
        entityType: "Order",
        entityId: order.id,
        ipAddress,
        userAgent,
        metadata: { productCode: panel.productCode, collection: panel.collection },
      },
    });

    return order;
  });
}
