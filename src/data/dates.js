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

export const recurrencePeriod = (recurrence, dateKey) => {
  const date = new Date(`${dateKey}T12:00:00Z`);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();

  if (recurrence === "Weekly") {
    const day = date.getUTCDay() || 7;
    const monday = shiftCalendarDate(dateKey, 1 - day);
    return `week:${monday}`;
  }
  if (recurrence === "Monthly") return `month:${year}-${String(month + 1).padStart(2, "0")}`;
  if (recurrence === "Quarterly") return `quarter:${year}-Q${Math.floor(month / 3) + 1}`;
  if (recurrence === "Half-yearly") return `half:${year}-H${month < 6 ? 1 : 2}`;
  if (recurrence === "Yearly") return `year:${year}`;
  return `day:${dateKey}`;
};

export const recurrenceLabel = (recurrence, dateKey) => {
  if (recurrence === "Weekly") return recurrencePeriod(recurrence, dateKey).replace("week:", "Week of ");
  if (recurrence === "Monthly") return dateKey.slice(0, 7);
  if (recurrence === "Quarterly") return recurrencePeriod(recurrence, dateKey).replace("quarter:", "Quarter ");
  if (recurrence === "Half-yearly") return recurrencePeriod(recurrence, dateKey).replace("half:", "Half ");
  if (recurrence === "Yearly") return dateKey.slice(0, 4);
  return dateKey;
};

export const formatCalendarDate = (value, options = { month: "short", day: "numeric" }) =>
  new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, { ...options, timeZone: "UTC" });

export const utcTimestamp = () => new Date().toISOString();
