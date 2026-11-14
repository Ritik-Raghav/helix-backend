import { OLD_AFTER_HOURS, OVERVIEW_METRICS, RING_METRICS, STALE_AFTER_HOURS } from "../config/ring.js";

const HOUR_MS = 60 * 60 * 1000;
const iso = (date) => date?.toISOString() ?? null;
const isoDate = (date) => date.toISOString().slice(0, 10);
const round = (value, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;

function freshness(lastSyncAt, now = Date.now()) {
  if (!lastSyncAt) return "none";
  const hours = (now - lastSyncAt.getTime()) / HOUR_MS;
  return hours < STALE_AFTER_HOURS ? "fresh" : hours < OLD_AFTER_HOURS ? "stale" : "old";
}

const toBaseline = (baseline) =>
  baseline ? { median: round(Number(baseline.median)), low: round(Number(baseline.low)), high: round(Number(baseline.high)) } : null;

function position(value, baseline) {
  if (!baseline) return null;
  if (value < baseline.low) return "below";
  if (value > baseline.high) return "above";
  return "within";
}

function stateOf(order, connection) {
  if (connection?.status === "CONNECTED") return "connected";
  if (connection?.status === "DISCONNECTED") return "disconnected";
  if (!order) return "no_order";
  if (["DELIVERED", "CONNECTED"].includes(order.status)) return "not_connected";
  return "on_its_way";
}

export function toRingOverview({ order, connection, shared, latestByMetric, baselines, daysWithData }) {
  const baselineByMetric = Object.fromEntries(baselines.map((row) => [row.metric, toBaseline(row)]));
  const battery = order?.ringDevice?.batteryPercent ?? null;
  return {
    state: stateOf(order, connection),
    order: order
      ? { id: order.id, status: order.status.toLowerCase(), reference: order.referenceCode, size: order.ringDetails?.size ?? null }
      : null,
    device: order?.ringDevice
      ? {
          model: order.ringDevice.model,
          batteryPercent: battery !== null && battery <= 100 ? battery : null,
          charging: battery !== null && battery > 100,
        }
      : null,
    connection: connection
      ? {
          status: connection.status.toLowerCase(),
          connectedAt: iso(connection.connectedAt),
          lastSyncAt: iso(connection.lastSyncAt),
          freshness: freshness(connection.lastSyncAt),
        }
      : null,
    shared,
    daysWithData,
    today: OVERVIEW_METRICS.filter((metric) => latestByMetric[metric]).map((metric) => {
      const row = latestByMetric[metric];
      const value = round(Number(row.valueNum));
      const baseline = baselineByMetric[metric] ?? null;
      return { metric, value, unit: RING_METRICS[metric].unit, date: isoDate(row.date), baseline, position: position(value, baseline) };
    }),
  };
}

export function toMetricHistory({ metric, days, rows, baseline, connection }) {
  const values = rows.map((row) => Number(row.valueNum));
  const average = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  return {
    metric,
    unit: RING_METRICS[metric].unit,
    days,
    points: rows.map((row) => ({ date: isoDate(row.date), value: round(Number(row.valueNum)) })),
    baseline: toBaseline(baseline),
    summary: values.length
      ? { average: round(average), min: round(Math.min(...values)), max: round(Math.max(...values)), latest: round(values.at(-1)) }
      : null,
    source: { name: "HELIXA Monitoring Ring", lastSyncAt: iso(connection?.lastSyncAt) },
  };
}
