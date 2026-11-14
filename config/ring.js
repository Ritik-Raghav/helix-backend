export const RING_SOURCE_VENDOR = "MOYOUNG";

export const RING_SYNC_MAX_DAYS = 14;
export const BASELINE_WINDOW_DAYS = 28;
export const BASELINE_MIN_DAYS = 7;
export const STALE_AFTER_HOURS = 24;
export const OLD_AFTER_HOURS = 72;

export const RING_METRICS = Object.freeze({
  SLEEP_DURATION: { unit: "min", min: 0, max: 1080 },
  SLEEP_DEEP: { unit: "min", min: 0, max: 1080 },
  SLEEP_LIGHT: { unit: "min", min: 0, max: 1080 },
  SLEEP_REM: { unit: "min", min: 0, max: 1080 },
  SLEEP_AWAKE: { unit: "min", min: 0, max: 1080 },
  SLEEP_SCORE: { unit: "score", min: 0, max: 100 },
  STEPS: { unit: "steps", min: 0, max: 100000 },
  ACTIVE_MINUTES: { unit: "min", min: 0, max: 1440 },
  RESTING_HEART_RATE: { unit: "bpm", min: 25, max: 150 },
  HRV: { unit: "ms", min: 1, max: 300 },
  READINESS: { unit: "score", min: 0, max: 100 },
  TEMPERATURE_DEVIATION: { unit: "°C", min: -5, max: 5 },
  RESPIRATORY_RATE: { unit: "br/min", min: 4, max: 60 },
  SPO2: { unit: "%", min: 70, max: 100 },
  STRESS: { unit: "score", min: 0, max: 100 },
});

export const RING_METRIC_KEYS = Object.freeze(Object.keys(RING_METRICS));

export const OVERVIEW_METRICS = Object.freeze([
  "SLEEP_DURATION",
  "SLEEP_SCORE",
  "STEPS",
  "ACTIVE_MINUTES",
  "RESTING_HEART_RATE",
  "HRV",
  "SPO2",
  "TEMPERATURE_DEVIATION",
  "STRESS",
]);
