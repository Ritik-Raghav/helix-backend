import {
  changeRingStatus,
  listBloodTests,
  listRings,
  markSizingKitSent,
  openBloodTest,
  openRing,
  setRingSize,
  syncBloodTest,
} from "../services/adminOrders.service.js";
import { toBloodTestDetail, toBloodTestRow, toRingDetail, toRingRow } from "../utils/adminOrders.mapper.js";

const context = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getBloodTests(req, res) {
  const { items, counts, nextCursor } = await listBloodTests(req.validatedQuery);
  res.json({ items: items.map(toBloodTestRow), counts, nextCursor });
}

export async function getBloodTest(req, res) {
  res.json(toBloodTestDetail(await openBloodTest(req.staff, req.params.orderId, context(req))));
}

export async function postBloodTestSync(req, res) {
  res.json(toBloodTestDetail(await syncBloodTest(req.staff, req.params.orderId, context(req))));
}

export async function getRings(req, res) {
  const { items, counts, nextCursor } = await listRings(req.validatedQuery);
  res.json({ items: items.map(toRingRow), counts, nextCursor });
}

export async function getRing(req, res) {
  res.json(toRingDetail(await openRing(req.staff, req.params.orderId, context(req))));
}

export async function postRingStatus(req, res) {
  res.json(toRingDetail(await changeRingStatus(req.staff, req.params.orderId, req.body, context(req))));
}

export async function patchRing(req, res) {
  res.json(toRingDetail(await setRingSize(req.staff, req.params.orderId, req.body, context(req))));
}

export async function postSizingKitSent(req, res) {
  res.json(toRingDetail(await markSizingKitSent(req.staff, req.params.orderId, context(req))));
}
