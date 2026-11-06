import { findBloodTestOrder, getBloodTestPanel, saveBloodTestRequest } from "../services/bloodTest.service.js";
import { getRingSetup, RING_SIZES, saveRingOrder } from "../services/ringOrder.service.js";
import { toAddress } from "../utils/address.mapper.js";
import { toBloodTestRequest } from "../utils/bloodTest.mapper.js";
import { toRingOrder } from "../utils/ring.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getBloodTest(req, res) {
  const [test, order] = await Promise.all([getBloodTestPanel(), findBloodTestOrder(req.guest.id)]);
  res.json({
    test,
    request: toBloodTestRequest(order),
    defaults: { countryCode: req.guest.countryCode },
  });
}

export async function putBloodTest(req, res) {
  const order = await saveBloodTestRequest(req.guest, req.body, requestContext(req));
  res.json({ request: toBloodTestRequest(order) });
}

export async function getRing(req, res) {
  const { order, suggestedAddress } = await getRingSetup(req.guest);
  res.json({
    sizes: RING_SIZES,
    order: toRingOrder(order),
    defaults: { countryCode: req.guest.countryCode, address: toAddress(suggestedAddress) },
  });
}

export async function putRing(req, res) {
  const order = await saveRingOrder(req.guest, req.body, requestContext(req));
  res.json({ order: toRingOrder(order) });
}
