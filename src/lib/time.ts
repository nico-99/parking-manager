export function nowISO() {
  return new Date().toISOString();
}

export function toDate(iso: string) {
  return new Date(iso);
}

export function formatDateTime(iso: string) {
  const d = toDate(iso);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function minutesBetween(startISO: string, endISO: string) {
  const a = toDate(startISO).getTime();
  const b = toDate(endISO).getTime();
  return Math.max(0, Math.floor((b - a) / 60000));
}

export function humanDurationFromMinutes(totalMinutes: number) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
