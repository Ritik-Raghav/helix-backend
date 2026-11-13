import { getBloodTestPanel } from "../services/bloodTest.service.js";
import { confirmKitReceived, getBloodTestTracking } from "../services/bloodTestTracking.service.js";
import { toBloodTestTracking } from "../utils/bloodTestTracking.mapper.js";
import { listOrders } from "../services/orders.service.js";
import { RING_SIZES } from "../services/ringOrder.service.js";
import {
  changeRingAddress,
  changeRingSize,
  getRingTracking,
  RING_CHANGEABLE_STATUSES,
} from "../services/ringTracking.service.js";
import { toOrderList, toRingTracking } from "../utils/orders.mapper.js";

const panelOrNull = () => getBloodTestPanel().catch(() => null);

export async function getBloodTest(req, res) {
  const [{ order, lab }, panel] = await Promise.all([
    getBloodTestTracking(req.guest, req.params.orderId),
    panelOrNull(),
  ]);
  res.json(toBloodTestTracking(order, { lab, panel }));
}

export async function postKitReceived(req, res) {
  const [order, panel] = await Promise.all([
    confirmKitReceived(req.guest, req.params.orderId, { ipAddress: req.ip, userAgent: req.get("user-agent") ?? null }),
    panelOrNull(),
  ]);
  res.json(toBloodTestTracking(order, { lab: { reachable: true }, panel }));
}

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });
const ringBody = (order) => toRingTracking(order, { sizes: RING_SIZES, changeable: RING_CHANGEABLE_STATUSES });

export async function getOrders(req, res) {
  res.json(toOrderList(await listOrders(req.guest)));
}

export async function getRing(req, res) {
  res.json(ringBody(await getRingTracking(req.guest, req.params.orderId)));
}

export async function patchRingSize(req, res) {
  res.json(ringBody(await changeRingSize(req.guest, req.params.orderId, req.body, requestContext(req))));
}

export async function patchRingAddress(req, res) {
  res.json(ringBody(await changeRingAddress(req.guest, req.params.orderId, req.body, requestContext(req))));
}
