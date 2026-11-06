import { getDashboard as loadDashboard } from "../services/dashboard.service.js";
import { toDashboard } from "../utils/dashboard.mapper.js";
import { toAuthUser } from "../utils/guest.mapper.js";

export async function getDashboard(req, res) {
  const dashboard = await loadDashboard(req.guest);
  res.json({ user: toAuthUser(req.guest), ...toDashboard(req.guest, dashboard) });
}
