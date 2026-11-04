import { findBloodTestOrder, getBloodTestPanel, saveBloodTestRequest } from "../services/bloodTest.service.js";
import { toBloodTestRequest } from "../utils/bloodTest.mapper.js";

export async function getBloodTest(req, res) {
  const [test, order] = await Promise.all([getBloodTestPanel(), findBloodTestOrder(req.guest.id)]);
  res.json({
    test,
    request: toBloodTestRequest(order),
    defaults: { countryCode: req.guest.countryCode },
  });
}

export async function putBloodTest(req, res) {
  const order = await saveBloodTestRequest(req.guest, req.body, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? null,
  });
  res.json({ request: toBloodTestRequest(order) });
}
