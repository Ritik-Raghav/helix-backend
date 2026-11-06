import { getBloodTestPanel } from "../services/bloodTest.service.js";
import { confirmKitReceived, getBloodTestTracking } from "../services/bloodTestTracking.service.js";
import { toBloodTestTracking } from "../utils/bloodTestTracking.mapper.js";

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
