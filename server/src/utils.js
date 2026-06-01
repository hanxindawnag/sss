export function toDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function durationMinutes(start, end) {
  const ms = end.getTime() - start.getTime();
  return Math.max(0, Math.round(ms / 60000));
}

export function getErrorMessage(error, fallback = "Server error") {
  return error?.message || fallback;
}
