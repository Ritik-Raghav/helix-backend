import { disconnectRing, getMetricHistory, getRingOverview, syncFromApp } from "../services/ring.service.js";
import { toMetricHistory, toRingOverview } from "../utils/ring.metrics.mapper.js";

const requestContext = (req) => ({ ipAddress: req.ip, userAgent: req.get("user-agent") ?? null });

export async function getOverview(req, res) {
  res.json(toRingOverview(await getRingOverview(req.guest)));
}

export async function getMetric(req, res) {
  const metric = req.params.metric.toUpperCase().replace(/-/g, "_");
  res.json(toMetricHistory(await getMetricHistory(req.guest, metric, req.validatedQuery.days)));
}

export async function postSync(req, res) {
  res.json(await syncFromApp(req.guest, req.body, requestContext(req)));
}

export async function postDisconnect(req, res) {
  await disconnectRing(req.guest, requestContext(req));
  res.json(toRingOverview(await getRingOverview(req.guest)));
}
