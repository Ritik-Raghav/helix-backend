import { GROUP_ORDER, groupFor } from "./biomarkerGroups.js";

const isoDate = (date) => (date ? date.toISOString().slice(0, 10) : null);
const lower = (value) => (value ? value.toLowerCase() : null);

function toReportSummary(report) {
  return {
    id: report.id,
    title: report.title,
    type: lower(report.type),
    phase: lower(report.phase),
    source: report.provider?.name ?? null,
    reference: report.referenceCode,
    reportDate: isoDate(report.reportDate),
    collectionDate: isoDate(report.collectionDate),
    receivedAt: report.receivedAt.toISOString(),
    reviewStatus: lower(report.reviewStatus),
  };
}

export function toResultsList({ reports, lab }) {
  return {
    reports: reports.map((report) => ({ ...toReportSummary(report), valueCount: report._count.values })),
    awaitingReview: reports.some((report) => report.reviewStatus !== "REVIEWED"),
    lab: { reachable: lab.reachable },
  };
}

const LAB_FLAG_POSITION = { LOW: "below", HIGH: "above", NORMAL: "within", CRITICAL: null };

function rangePosition(value) {
  const number = value.valueNum === null ? null : Number(value.valueNum);
  const low = value.refLow === null ? null : Number(value.refLow);
  const high = value.refHigh === null ? null : Number(value.refHigh);
  if (number === null || (low === null && high === null)) return LAB_FLAG_POSITION[value.flag] ?? null;
  if (low !== null && number < low) return "below";
  if (high !== null && number > high) return "above";
  return "within";
}

function toValue(value) {
  return {
    id: value.id,
    name: value.name,
    code: value.analyteCode,
    value: value.valueText ?? (value.valueNum === null ? null : String(value.valueNum)),
    unit: value.unit,
    reference: value.refText,
    flag: lower(value.flag),
    position: rangePosition(value),
    verification: lower(value.verification),
  };
}

function groupValues(values) {
  const groups = new Map();
  for (const value of values) {
    const group = groupFor(value.analyteCode);
    if (!groups.has(group.id)) groups.set(group.id, { id: group.id, label: group.label, values: [] });
    groups.get(group.id).values.push(toValue(value));
  }
  return [...groups.values()].sort((a, b) => GROUP_ORDER.indexOf(a.id) - GROUP_ORDER.indexOf(b.id));
}

export function toReportDetail(report) {
  return {
    report: toReportSummary(report),
    document: report.document && {
      fileName: report.document.fileName,
      mimeType: report.document.mimeType,
      sizeBytes: report.document.sizeBytes,
    },
    valueGroups: groupValues(report.values),
    unverifiedCount: report.values.filter((value) => value.verification === "UNVERIFIED").length,
  };
}
