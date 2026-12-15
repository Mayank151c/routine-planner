const dateParts = (value, timeZone) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(value);

  return Object.fromEntries(parts.map(part => [part.type, part.value]));
};

// Date keys represent a user's calendar date, not an instant. Never derive
// them with toISOString(), because UTC can be on a different day.
export const todayKey = (timeZone = "Asia/Kolkata", value = new Date()) => {
  const parts = dateParts(value, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
};

export const shiftDate = (days, timeZone = "Asia/Kolkata", value = new Date()) => {
  const current = todayKey(timeZone, value);
  const date = new Date(`${current}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const shiftCalendarDate = (dateKey, days) => {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const formatCalendarDate = (value, options = { month: "short", day: "numeric" }) =>
  new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, { ...options, timeZone: "UTC" });

export const utcTimestamp = () => new Date().toISOString();
