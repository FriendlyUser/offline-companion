import { esc } from './dom';
import type { PanelCtx } from './panel';
import { parseDateStr, relTime, todayStr } from '../lib/time';
import {
  focusByWeekday,
  levelInfo,
  monthlyMoney,
  moodFocusStats,
  projectProgress,
  tasksByPriority,
  xpByDay,
} from '../lib/insights';

function barCol(label: string, value: number, max: number, title: string, danger = false): string {
  const h = Math.round((value / Math.max(1, max)) * 56) + 3;
  return (
    '<div class="bar-col" title="' + esc(title) + '"><div class="bar' + (danger ? ' bar-danger' : '') + '" style="height:' + h + 'px"></div><span>' + esc(label) + '</span></div>'
  );
}

function strengthWord(r: number): string {
  const a = Math.abs(r);
  const dir = r >= 0 ? 'positive' : 'negative';
  if (a < 0.2) return 'negligible ' + dir;
  if (a < 0.4) return 'weak ' + dir;
  if (a < 0.7) return 'moderate ' + dir;
  return 'strong ' + dir;
}

export function renderInsights(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const d = store.data;
  const sym = d.settings.currencySymbol || '$';
  const today = todayStr();

  const lvl = levelInfo(d.xp);
  const totalFocus = d.sessions.reduce((a, s) => a + s.minutes, 0);
  const totalDone = d.todos.filter((t) => t.done).length;
  const weekday = focusByWeekday(d.sessions);
  const wdMax = Math.max(1, ...weekday.map((w) => w.totalMin));
  const weekdayBars = weekday
    .map((w) => barCol(w.label, w.totalMin, wdMax, w.label + ': ' + w.totalMin + ' min total, avg ' + w.avgMin + ' min over ' + w.activeDays + ' active days'))
    .join('');

  const mf = moodFocusStats(d.journal, d.sessions);
  const mfMax = Math.max(1, mf.avgFocusHigh, mf.avgFocusLow);
  const mfRows =
    mf.pairs >= 3
      ? '<div class="cat-row"><span class="cat-label">High mood (4–5)</span><span class="progress cat-bar"><span class="progress-fill" style="width:' + Math.round((mf.avgFocusHigh / mfMax) * 100) + '%"></span></span><span class="cat-amount">' + mf.avgFocusHigh + 'm · ' + mf.highDays + 'd</span></div>' +
        '<div class="cat-row"><span class="cat-label">Low mood (1–2)</span><span class="progress cat-bar"><span class="progress-fill" style="width:' + Math.round((mf.avgFocusLow / mfMax) * 100) + '%"></span></span><span class="cat-amount">' + mf.avgFocusLow + 'm · ' + mf.lowDays + 'd</span></div>' +
        (mf.correlation !== null
          ? '<p class="muted small">Correlation between daily mood and focus minutes over ' + mf.pairs + ' journalled days: <strong>r = ' + mf.correlation.toFixed(2) + '</strong> (' + strengthWord(mf.correlation) + '). Small samples wobble — treat as a hint, not a verdict.</p>'
          : '<p class="muted small">Correlation needs variance in both mood and focus; keep journalling on varied days.</p>')
      : '<p class="muted">Not enough overlapping data yet — journal your mood on days you also run focus sessions (' + mf.pairs + ' paired day(s) so far, need at least 3). Correlating your own local data is private by construction: nothing leaves this device.</p>';

  const prio = tasksByPriority(d.todos);
  const prioRows = prio
    .map(
      (p) =>
        '<div class="cat-row"><span class="cat-label">' + esc(p.label) + '</span>' +
        '<span class="progress cat-bar"><span class="progress-fill" style="width:' + p.pct + '%"></span></span>' +
        '<span class="cat-amount">' + p.done + '/' + p.total + '</span></div>',
    )
    .join('');

  const money = monthlyMoney(d.transactions, 6);
  const moneyMax = Math.max(1, ...money.map((m) => Math.abs(m.netCents)));
  const moneyBars = money
    .map((m) => {
      const dt = parseDateStr(m.month + '-01');
      const label = dt.toLocaleDateString([], { month: 'short' });
      const net = (m.netCents / 100).toFixed(0);
      const title = m.month + ': in ' + sym + (m.inCents / 100).toFixed(2) + ', out ' + sym + (m.outCents / 100).toFixed(2) + ', net ' + sym + net;
      return barCol(label, Math.abs(m.netCents), moneyMax, title, m.netCents < 0);
    })
    .join('');

  const xpDays = xpByDay(d.xpLog, 14);
  const xpMax = Math.max(1, ...xpDays.map((x) => x.total));
  const xpBars = xpDays
    .map((x) => {
      const label = parseDateStr(x.date).toLocaleDateString([], { weekday: 'narrow' });
      return barCol(label, x.total, xpMax, x.date + ': +' + x.total + ' XP');
    })
    .join('');
  const recentXp = [...d.xpLog]
    .sort((a, b) => b.at - a.at)
    .slice(0, 8)
    .map(
      (e) =>
        '<div class="quick-row"><span class="grow">' + esc(e.reason) + '</span><span class="muted small">' + relTime(e.at) + '</span><strong class="money-in">+' + e.amount + ' XP</strong></div>',
    )
    .join('');

  const activeProjects = d.projects.filter((p) => !p.archived);
  const projectRows =
    activeProjects.length === 0
      ? '<p class="muted">No active projects. Create one in Goals and assign tasks to it in Tasks.</p>'
      : activeProjects
          .map((p) => {
            const prog = projectProgress(d.todos, p.id, today);
            return (
              '<div class="cat-row"><span class="cat-label"><span class="proj-dot" style="background:' + esc(p.color) + '"></span>' + esc(p.name) + '</span>' +
              '<span class="progress cat-bar"><span class="progress-fill" style="width:' + prog.pct + '%"></span></span>' +
              '<span class="cat-amount">' + prog.done + '/' + prog.total + '</span></div>'
            );
          })
          .join('');

  container.innerHTML =
    '<section class="stats-grid">' +
    '<div class="stat"><span class="stat-value">Lv ' + lvl.level + '</span><span class="stat-label">' + d.xp + ' XP</span></div>' +
    '<div class="stat"><span class="stat-value">' + Math.round(totalFocus / 60) + 'h ' + (totalFocus % 60) + 'm</span><span class="stat-label">Focus all time</span></div>' +
    '<div class="stat"><span class="stat-value">' + totalDone + '</span><span class="stat-label">Tasks completed</span></div>' +
    '<div class="stat"><span class="stat-value">' + d.journal.length + '</span><span class="stat-label">Journal entries</span></div></section>' +

    '<section class="card"><div class="card-head"><h3>Companion level</h3><span class="muted small">Level ' + lvl.level + ' · ' + lvl.intoLevel + ' / ' + lvl.neededForNext + ' XP to Lv ' + (lvl.level + 1) + '</span></div>' +
    '<div class="progress"><div class="progress-fill" style="width:' + Math.round(lvl.progress * 100) + '%"></div></div>' +
    '<p class="muted small">XP is earned locally: completing tasks (+10), focus sessions (+15), habit check-ins (+5), journal entries (+5), cooking (+15), water goals (+5), goal milestones. It only ever lives on this device.</p></section>' +

    '<section class="card"><h3>Focus by weekday</h3><div class="bars">' + weekdayBars + '</div>' +
    '<p class="muted small">Total minutes per weekday across all logged sessions. Your best days, made visible.</p></section>' +

    '<section class="card"><h3>Mood &amp; focus</h3>' + mfRows + '</section>' +

    '<section class="card"><h3>Task completion by priority</h3>' + prioRows + '</section>' +

    '<section class="card"><h3>Money trend — net per month</h3><div class="bars">' + moneyBars + '</div>' +
    '<p class="muted small">Last 6 months (red = spending exceeded income). Open Money for detail.</p></section>' +

    '<section class="card"><h3>Projects progress</h3>' + projectRows + '</section>' +

    '<section class="card"><h3>Activity &amp; XP — last 14 days</h3><div class="bars">' + xpBars + '</div>' +
    (recentXp ? '<h3 class="section-gap">Recent XP</h3>' + recentXp : '<p class="muted small">Complete a task, a focus session or a habit check-in to start earning XP.</p>') +
    '</section>';
}