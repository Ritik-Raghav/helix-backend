import prisma from "../lib/prisma.js";
import { findGuestBloodTest, syncBloodTestFromLab } from "./bloodTestTracking.service.js";

const SETTLED_BLOOD_TEST = ["RESULT_RECEIVED", "CANCELLED"];

async function syncActiveBloodTests(guestId) {
  const active = await prisma.order.findMany({
    where: { guestId, type: "BLOOD_TEST", status: { notIn: ["DRAFT", ...SETTLED_BLOOD_TEST] } },
    select: { id: true },
  });
  let reachable = true;
  for (const { id } of active) {
    try {
      const result = await syncBloodTestFromLab(await findGuestBloodTest(guestId, id));
      if (result?.reachable === false) reachable = false;
    } catch {
      reachable = false;
    }
  }
  return reachable;
}

export async function listOrders(guest, now = new Date()) {
  const reachable = await syncActiveBloodTests(guest.id);
  const orders = await prisma.order.findMany({
    where: { guestId: guest.id, status: { not: "DRAFT" } },
    orderBy: [{ orderedAt: "desc" }, { createdAt: "desc" }],
    include: {
      provider: { select: { name: true } },
      bloodTestDetails: { select: { panelName: true } },
      ringDetails: { select: { size: true, sizingKitRequested: true } },
      shipments: { orderBy: { createdAt: "desc" }, take: 1 },
      reports: { select: { id: true }, where: { visibleToGuestAt: { not: null } }, orderBy: { receivedAt: "desc" }, take: 1 },
      appointments: {
        where: { status: { notIn: ["CANCELLED", "COMPLETED", "MISSED"] }, endsAt: { gt: now } },
        orderBy: { startsAt: "asc" },
        take: 1,
        select: { id: true, startsAt: true, title: true },
      },
    },
  });
  return { orders, lab: { reachable } };
}
