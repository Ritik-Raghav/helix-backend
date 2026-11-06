const FLAGS = {
  NORMAL: "NORMAL",
  OPTIMAL: "NORMAL",
  ADEQUATE: "NORMAL",
  UNDETECTED: "NORMAL",
  LOW: "LOW",
  VERY_LOW: "LOW",
  DEFICIENT: "LOW",
  MILDLY_DEFICIENT: "LOW",
  SEVERELY_DEFICIENT: "LOW",
  INSUFFICIENT: "LOW",
  HIGH: "HIGH",
  BORDERLINE_HIGH: "HIGH",
  VERY_HIGH: "HIGH",
  CRITICAL: "CRITICAL",
  CRITICAL_LOW: "CRITICAL",
  CRITICAL_HIGH: "CRITICAL",
};

export function toValueFlag(interpretation) {
  return FLAGS[String(interpretation ?? "").toUpperCase()] ?? null;
}

const BOUND = /^(>=|<=|>|<)\s*(-?\d+(?:\.\d+)?)$/;

function rangeBand(rule) {
  if (rule?.rule !== "RANGE" || !rule.value) return null;
  return rule.value.NORMAL ?? rule.value.OPTIMAL ?? rule.value.ADEQUATE ?? null;
}

export function toReferenceRange(rule) {
  const band = rangeBand(rule);
  if (!band?.length) return { refLow: null, refHigh: null, refText: null };

  let refLow = null;
  let refHigh = null;
  for (const bound of band) {
    const match = BOUND.exec(String(bound).trim());
    if (!match) continue;
    if (match[1].startsWith(">")) refLow = Number(match[2]);
    else refHigh = Number(match[2]);
  }

  const refText =
    refLow !== null && refHigh !== null
      ? `${refLow}–${refHigh}`
      : band.map((bound) => String(bound).replace(/^(>=|<=|>|<)\s*/, "$1 ").replace(">=", "≥").replace("<=", "≤")).join(", ");

  return { refLow, refHigh, refText };
}

export function toNumber(result) {
  const value = Number(String(result ?? "").trim());
  return Number.isFinite(value) && String(result).trim() !== "" ? value : null;
}
