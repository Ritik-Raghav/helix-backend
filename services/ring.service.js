import {
  BASELINE_MIN_DAYS,
  BASELINE_WINDOW_DAYS,
  OVERVIEW_METRICS,
  RING_METRICS,
  RING_SOURCE_VENDOR,
} from "../config/ring.js";
import { AppError } from "../lib/errors.js";
import prisma from "../lib/prisma.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const RING_CONSENT_KEY = "ring_data_processing";

const dayStart = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
const daysAgo = (days, from = new Date()) => new Date(dayStart(from).getTime() - days * DAY_MS);

function findRingOrder(db, guestId) {
  return db.order.findFirst({
    where: { guestId, type: "RING", status: { not: "DRAFT" }, cancelledAt: null },
    orderBy: [{ orderedAt: "desc" }, { createdAt: "desc" }],
    include: { ringDetails: true, ringDevice: true },
  });
}

const findConnection = (db, guestId) =>
  db.ringConnection.findFirst({ where: { guestId }, orderBy: { updatedAt: "desc" } });

async function ringSharingConsent(guestId) {
  const record = await prisma.consentRecord.findFirst({
    where: { guestId, consentDocument: { key: RING_CONSENT_KEY } },
    orderBy: { createdAt: "desc" },
    select: { accepted: true, withdrawnAt: true },
  });
  return Boolean(record?.accepted && !record.withdrawnAt);
}

export async function getRingOverview(guest) {
  const [order, connection, shared, latest, baselines, dayCount] = await Promise.all([
    findRingOrder(prisma, guest.id),
    findConnection(prisma, guest.id),
    ringSharingConsent(guest.id),
    prisma.ringDailyMetric.findMany({
      where: { guestId: guest.id, metric: { in: OVERVIEW_METRICS }, date: { gte: daysAgo(BASELINE_WINDOW_DAYS) } },
      orderBy: { date: "desc" },
    }),
    prisma.ringBaseline.findMany({ where: { guestId: guest.id } }),
    prisma.ringDailyMetric.groupBy({ by: ["date"], where: { guestId: guest.id } }),
  ]);
  const latestByMetric = {};
  for (const row of latest) latestByMetric[row.metric] ??= row;
  return { order, connection, shared, latestByMetric, baselines, daysWithData: dayCount.length };
}

export async function getMetricHistory(guest, metric, days) {
  if (!RING_METRICS[metric]) throw new AppError(404, "NOT_FOUND", "We don't track that measure.");
  const [rows, baseline, connection] = await Promise.all([
    prisma.ringDailyMetric.findMany({
      where: { guestId: guest.id, metric, date: { gt: daysAgo(days) } },
      orderBy: { date: "asc" },
    }),
    prisma.ringBaseline.findUnique({ where: { guestId_metric: { guestId: guest.id, metric } } }),
    findConnection(prisma, guest.id),
  ]);
  return { metric, days, rows, baseline, connection };
}

function quantile(sorted, q) {
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

async function recomputeBaselines(tx, guestId, metrics) {
  for (const metric of metrics) {
    const rows = await tx.ringDailyMetric.findMany({
      where: { guestId, metric, date: { gt: daysAgo(BASELINE_WINDOW_DAYS) } },
      select: { valueNum: true },
    });
    if (rows.length < BASELINE_MIN_DAYS) {
      await tx.ringBaseline.deleteMany({ where: { guestId, metric } });
      continue;
    }
    const values = rows.map((row) => Number(row.valueNum)).sort((a, b) => a - b);
    const data = {
      windowDays: BASELINE_WINDOW_DAYS,
      median: quantile(values, 0.5),
      low: quantile(values, 0.25),
      high: quantile(values, 0.75),
      computedAt: new Date(),
    };
    await tx.ringBaseline.upsert({
      where: { guestId_metric: { guestId, metric } },
      create: { guestId, metric, ...data },
      update: data,
    });
  }
}

export async function syncFromApp(guest, { device, days }, { ipAddress, userAgent }) {
  const order = await findRingOrder(prisma, guest.id);
  if (!order) throw new AppError(409, "NO_RING_ORDER", "There is no HELIXA ring on this account to sync.");

  const touched = new Set();
  const rows = days.flatMap(({ date, metrics }) =>
    Object.entries(metrics).map(([metric, value]) => {
      touched.add(metric);
      return {
        guestId: guest.id,
        metric,
        date: new Date(`${date}T00:00:00Z`),
        valueNum: value,
        unit: RING_METRICS[metric].unit,
        source: RING_SOURCE_VENDOR,
      };
    }),
  );
  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const deviceData = {
        model: device.model ?? undefined,
        serialNumber: device.serialNumber ?? undefined,
        batteryPercent: device.batteryPercent ?? undefined,
        status: "ACTIVE",
      };
      const ringDevice = order.ringDevice
        ? await tx.ringDevice.update({ where: { id: order.ringDevice.id }, data: deviceData })
        : await tx.ringDevice.create({
            data: {
              ...deviceData,
              guestId: guest.id,
              orderId: order.id,
              vendor: RING_SOURCE_VENDOR,
              size: order.ringDetails?.size ?? 0,
            },
          });

      const existing = await findConnection(tx, guest.id);
      const connectionData = {
        deviceId: ringDevice.id,
        vendor: RING_SOURCE_VENDOR,
        status: "CONNECTED",
        lastSyncAt: now,
        lastError: null,
        disconnectedAt: null,
      };
      const connection = existing
        ? await tx.ringConnection.update({
            where: { id: existing.id },
            data: { ...connectionData, connectedAt: existing.connectedAt ?? now },
          })
        : await tx.ringConnection.create({ data: { ...connectionData, guestId: guest.id, connectedAt: now } });

      for (const { date, metrics } of days) {
        await tx.ringDailyMetric.deleteMany({
          where: { guestId: guest.id, date: new Date(`${date}T00:00:00Z`), metric: { in: Object.keys(metrics) } },
        });
      }
      if (rows.length) await tx.ringDailyMetric.createMany({ data: rows });
      await recomputeBaselines(tx, guest.id, [...touched]);

      await tx.ringSyncRun.create({
        data: { connectionId: connection.id, status: "SUCCEEDED", startedAt: now, finishedAt: new Date(), recordsUpserted: rows.length },
      });

      if (["DISPATCHED", "DELIVERED"].includes(order.status)) {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "CONNECTED",
            completedAt: now,
            statusEvents: { create: { fromStatus: order.status, toStatus: "CONNECTED", source: "GUEST", note: "First sync from the HELIXA app" } },
          },
        });
      }
      await tx.auditEvent.create({
        data: {
          actorType: "GUEST",
          actorId: guest.id,
          action: "ring.synced",
          entityType: "RingConnection",
          entityId: connection.id,
          ipAddress,
          userAgent,
          metadata: { days: days.length, records: rows.length },
        },
      });
      return { records: rows.length, lastSyncAt: now.toISOString() };
    },
    { timeout: 20_000 },
  );
}

export async function disconnectRing(guest, { ipAddress, userAgent }) {
  const connection = await findConnection(prisma, guest.id);
  if (!connection || connection.status === "DISCONNECTED") return;
  await prisma.$transaction([
    prisma.ringConnection.update({
      where: { id: connection.id },
      data: { status: "DISCONNECTED", disconnectedAt: new Date() },
    }),
    prisma.auditEvent.create({
      data: {
        actorType: "GUEST",
        actorId: guest.id,
        action: "ring.disconnected",
        entityType: "RingConnection",
        entityId: connection.id,
        ipAddress,
        userAgent,
      },
    }),
  ]);
}
