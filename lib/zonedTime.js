const formatters = new Map();

function formatterFor(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(
      timeZone,
      new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    );
  }
  return formatters.get(timeZone);
}

export function isValidTimeZone(timeZone) {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

export function wallClock(date, timeZone) {
  const parts = Object.fromEntries(
    formatterFor(timeZone)
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );
  return {
    date: `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`,
    minute: parts.hour * 60 + parts.minute,
    epochAsUtc: Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second),
  };
}

const offsetMs = (instant, timeZone) => wallClock(new Date(instant), timeZone).epochAsUtc - Math.floor(instant / 1000) * 1000;

export function zonedToUtc(localDate, minuteOfDay, timeZone) {
  const [year, month, day] = localDate.split("-").map(Number);
  const asUtc = Date.UTC(year, month - 1, day, 0, minuteOfDay);
  let instant = asUtc - offsetMs(asUtc, timeZone);
  instant = asUtc - offsetMs(instant, timeZone);
  const check = wallClock(new Date(instant), timeZone);
  return check.date === localDate && check.minute === minuteOfDay ? new Date(instant) : null;
}

export const localDateOf = (date, timeZone) => wallClock(date, timeZone).date;

export function addDays(localDate, days) {
  const [year, month, day] = localDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function isoWeekday(localDate) {
  const [year, month, day] = localDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7;
}
