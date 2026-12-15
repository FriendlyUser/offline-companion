export function todayStr(d: Date = new Date()): string {
  return toDateStr(d);
}

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

/** Parse yyyy-mm-dd in local time (avoids UTC shift bugs). */
export function parseDateStr(s: string): Date {
  const parts = s.split('-').map((n) => parseInt(n, 10));
  return new Date(parts[0] || 1970, (parts[1] || 1) - 1, parts[2] || 1);
}

export function addDays(d: Date, days: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + days);
  return c;
}

export function lastNDays(n: number, from: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(toDateStr(addDays(from, -i)));
  return out;
}

/** Current streak: consecutive days ending today (or yesterday if today pending). */
export function currentStreak(completions: string[]): number {
  const set = new Set(completions);
  let cur = new Date();
  if (!set.has(toDateStr(cur))) cur = addDays(cur, -1);
  let streak = 0;
  while (set.has(toDateStr(cur))) {
    streak++;
    cur = addDays(cur, -1);
  }
  return streak;
}

export function bestStreak(completions: string[]): number {
  if (completions.length === 0) return 0;
  const sorted = [...new Set(completions)].sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const diff = Math.round(
      (parseDateStr(sorted[i]).getTime() - parseDateStr(sorted[i - 1]).getTime()) / 86400000,
    );
    run = diff === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

export function fmtClock(d: Date = new Date()): string {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function fmtClockSeconds(d: Date = new Date()): string {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function fmtDateLong(d: Date = new Date()): string {
  return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** mm:ss (or h:mm:ss) for countdowns. */
export function fmtDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
}

/** Stopwatch display with centiseconds. */
export function fmtStopwatch(ms: number): string {
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const base =
    String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
  return h > 0 ? h + ':' + base : base;
}

export function greetingForHour(hour: number): string {
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 22) return 'Good evening';
  return 'Good night';
}

export function relDayLabel(dateStr: string): string {
  const today = todayStr();
  const tomorrow = toDateStr(addDays(new Date(), 1));
  const yesterday = toDateStr(addDays(new Date(), -1));
  if (dateStr === today) return 'Today';
  if (dateStr === tomorrow) return 'Tomorrow';
  if (dateStr === yesterday) return 'Yesterday';
  return parseDateStr(dateStr).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

export function relTime(ts: number): string {
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return Math.floor(diffSec / 60) + 'm ago';
  if (diffSec < 86400) return Math.floor(diffSec / 3600) + 'h ago';
  if (diffSec < 86400 * 7) return Math.floor(diffSec / 86400) + 'd ago';
  return new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

/** Monday-first month grid; nulls pad the first/last week. */
export function monthGrid(year: number, month: number): Array<Date | null> {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<Date | null> = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}