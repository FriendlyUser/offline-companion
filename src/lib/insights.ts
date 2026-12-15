import { addDays, lastNDays, parseDateStr, toDateStr, todayStr } from './time';
import type { FocusSession, JournalEntry, RecurKind, Todo, Transaction, XpLogEntry } from './types';

// Pure analytics + progression helpers. No DOM, no store access —
// every function takes plain data so behaviour is easy to verify.

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface WeekdayFocus {
  label: string;
  totalMin: number;
  activeDays: number;
  avgMin: number;
}

export function focusByWeekday(sessions: FocusSession[]): WeekdayFocus[] {
  const byDate = new Map<string, number>();
  for (const s of sessions) byDate.set(s.date, (byDate.get(s.date) ?? 0) + s.minutes);
  const totals = new Array<number>(7).fill(0);
  const days = new Array<number>(7).fill(0);
  for (const [date, mins] of byDate) {
    const idx = (parseDateStr(date).getDay() + 6) % 7; // Monday = 0
    totals[idx] += mins;
    days[idx] += 1;
  }
  return WEEKDAY_LABELS.map((label, i) => ({
    label,
    totalMin: totals[i],
    activeDays: days[i],
    avgMin: days[i] > 0 ? Math.round(totals[i] / days[i]) : 0,
  }));
}

export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3 || ys.length !== n) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return Math.max(-1, Math.min(1, num / Math.sqrt(dx * dy)));
}

export interface MoodFocusStats {
  pairs: number;
  correlation: number | null;
  avgFocusHigh: number; // mood >= 4 days
  avgFocusLow: number; // mood <= 2 days
  highDays: number;
  lowDays: number;
}

export function moodFocusStats(journal: JournalEntry[], sessions: FocusSession[]): MoodFocusStats {
  const focusByDay = new Map<string, number>();
  for (const s of sessions) focusByDay.set(s.date, (focusByDay.get(s.date) ?? 0) + s.minutes);
  const xs: number[] = [];
  const ys: number[] = [];
  let highSum = 0;
  let highDays = 0;
  let lowSum = 0;
  let lowDays = 0;
  for (const e of journal) {
    const focus = focusByDay.get(e.date) ?? 0;
    xs.push(e.mood);
    ys.push(focus);
    if (e.mood >= 4) {
      highSum += focus;
      highDays++;
    } else if (e.mood <= 2) {
      lowSum += focus;
      lowDays++;
    }
  }
  return {
    pairs: xs.length,
    correlation: pearson(xs, ys),
    avgFocusHigh: highDays ? Math.round(highSum / highDays) : 0,
    avgFocusLow: lowDays ? Math.round(lowSum / lowDays) : 0,
    highDays,
    lowDays,
  };
}

export interface PriorityStats {
  priority: number;
  label: string;
  total: number;
  done: number;
  pct: number;
}

export function tasksByPriority(todos: Todo[]): PriorityStats[] {
  const labels = ['Normal', 'Low', 'Medium', 'High'];
  return labels.map((label, p) => {
    const group = todos.filter((t) => t.priority === p);
    const done = group.filter((t) => t.done).length;
    return {
      priority: p,
      label,
      total: group.length,
      done,
      pct: group.length ? Math.round((done / group.length) * 100) : 0,
    };
  });
}

export interface MonthMoney {
  month: string; // yyyy-mm
  inCents: number;
  outCents: number;
  netCents: number;
}

export function monthlyMoney(transactions: Transaction[], months = 6): MonthMoney[] {
  const now = new Date();
  const out: MonthMoney[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    let inC = 0;
    let outC = 0;
    for (const t of transactions) {
      if (!t.date.startsWith(key)) continue;
      if (t.kind === 'in') inC += t.amountCents;
      else outC += t.amountCents;
    }
    out.push({ month: key, inCents: inC, outCents: outC, netCents: inC - outC });
  }
  return out;
}

export interface DayTotal {
  date: string;
  total: number;
}

export function xpByDay(xpLog: XpLogEntry[], days = 14): DayTotal[] {
  const totals = new Map<string, number>();
  for (const e of xpLog) {
    const ds = toDateStr(new Date(e.at));
    totals.set(ds, (totals.get(ds) ?? 0) + e.amount);
  }
  return lastNDays(days).map((date) => ({ date, total: totals.get(date) ?? 0 }));
}

// --- Companion XP levels -------------------------------------------------
// Cumulative XP needed to reach level L (L >= 1) is 50 * L * (L - 1):
// level 2 at 100 XP, level 3 at 300, level 4 at 600, level 5 at 1000...
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export interface LevelInfo {
  level: number;
  baseXp: number; // XP at which this level started
  nextLevelXp: number; // XP needed for the next level
  intoLevel: number; // XP earned within this level
  neededForNext: number; // XP span of this level
  progress: number; // 0..1
}

export function levelInfo(xp: number): LevelInfo {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  while (total >= xpForLevel(level + 1)) level++;
  const baseXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const neededForNext = nextLevelXp - baseXp;
  const intoLevel = total - baseXp;
  return {
    level,
    baseXp,
    nextLevelXp,
    intoLevel,
    neededForNext,
    progress: neededForNext > 0 ? Math.min(1, intoLevel / neededForNext) : 1,
  };
}

// --- Recurrence ------------------------------------------------------------
export function nextOccurrenceDue(dueStr: string | null, recur: RecurKind, from: Date = new Date()): string {
  const base = dueStr ? parseDateStr(dueStr) : new Date(from);
  if (recur === 'daily') return toDateStr(addDays(base, 1));
  if (recur === 'weekly') return toDateStr(addDays(base, 7));
  if (recur === 'monthly') {
    const y = base.getFullYear();
    const m = base.getMonth() + 1;
    const dim = new Date(y, m + 1, 0).getDate();
    return toDateStr(new Date(y, m, Math.min(base.getDate(), dim)));
  }
  return toDateStr(base);
}

// --- Projects & goals --------------------------------------------------------
export interface ProjectProgress {
  total: number;
  done: number;
  open: number;
  overdue: number;
  pct: number;
}

export function projectProgress(todos: Todo[], projectId: string, today = todayStr()): ProjectProgress {
  const inProj = todos.filter((t) => t.projectId === projectId);
  const done = inProj.filter((t) => t.done).length;
  const overdue = inProj.filter((t) => !t.done && t.due !== null && t.due < today).length;
  return {
    total: inProj.length,
    done,
    open: inProj.length - done,
    overdue,
    pct: inProj.length ? Math.round((done / inProj.length) * 100) : 0,
  };
}

export function goalProgress(current: number, target: number): number {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

export function daysUntil(dateStr: string, from: Date = new Date()): number {
  const a = parseDateStr(dateStr).getTime();
  const b = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  return Math.round((a - b) / 86400000);
}