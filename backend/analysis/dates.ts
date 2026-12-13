const DAY = 86_400_000;
export const toTime = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const fromTime = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fromTime(toTime(d) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((toTime(b) - toTime(a)) / DAY);
export const monthOf = (d: string) => d.slice(0, 7);
export function addMonths(d: string, n: number): string {
  const [y, m, day] = d.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return fromTime(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(day, last)));
}
export const monthStart = (m: string) => `${m}-01`;
export const monthEnd = (m: string) => addDays(addMonths(`${m}-01`, 1), -1);
export const monthLabel = (m: string, long = false) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleString("en-IN", { month: long ? "long" : "short", year: "numeric", timeZone: "UTC" });
export const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = monthOf(from); m <= monthOf(to); m = monthOf(addMonths(`${m}-01`, 1))) out.push(m);
  return out;
}
export const median = (xs: number[]) => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
};
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export const cv = (xs: number[]) => {
  const m = mean(xs);
  return m === 0 ? 0 : Math.sqrt(mean(xs.map((x) => (x - m) ** 2))) / m;
};
