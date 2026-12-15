import { esc } from './dom';
import type { PanelCtx } from './panel';
import { addDays, fmtClockSeconds, fmtDateLong, greetingForHour, lastNDays, parseDateStr, relDayLabel, toDateStr, todayStr, bestStreak, currentStreak } from '../lib/time';
import { quoteOfDay, greetingLine } from '../lib/phrases';
import { levelInfo } from '../lib/insights';

export function renderHome(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const d = store.data;
  const s = d.settings;
  const now = new Date();
  const today = todayStr(now);
  const quote = quoteOfDay(today);

  const focusToday = d.sessions.filter((x) => x.date === today).reduce((a, x) => a + x.minutes, 0);
  const doneToday = d.todos.filter((t) => t.done && t.completedAt && todayStr(new Date(t.completedAt)) === today).length;
  const openTodos = d.todos.filter((t) => !t.done);
  const waterToday = d.water[today] ?? 0;
  const waterPct = Math.min(100, Math.round((waterToday / Math.max(1, s.waterGoalMl)) * 100));
  const habitTodayCount = d.habits.filter((h) => h.completions.includes(today)).length;
  const best = d.habits.reduce((a, h) => Math.max(a, bestStreak(h.completions)), 0);
  const curBest = d.habits.reduce((a, h) => Math.max(a, currentStreak(h.completions)), 0);

  const days = lastNDays(7, now);
  const byDay = days.map((day) => d.sessions.filter((x) => x.date === day).reduce((a, x) => a + x.minutes, 0));
  const maxDay = Math.max(1, ...byDay);
  const bars = days
    .map((day, i) => {
      const h = Math.round((byDay[i] / maxDay) * 56) + 3;
      const label = parseDateStr(day).toLocaleDateString([], { weekday: 'narrow' });
      const isToday = day === today;
      return (
        '<div class="bar-col' + (isToday ? ' today' : '') + '" title="' + esc(day) + ': ' + byDay[i] + ' min focused">' +
        '<div class="bar" style="height:' + h + 'px"></div><span>' + label + '</span></div>'
      );
    })
    .join('');

  const upcoming = d.reminders
    .filter((r) => !r.done && new Date(r.at).getTime() >= now.getTime() - 3600_000)
    .sort((a, b) => +new Date(a.at) - +new Date(b.at))
    .slice(0, 3);
  const soonTasks = [...openTodos]
    .sort((a, b) => {
      const av = a.due ?? '9999-12-31';
      const bv = b.due ?? '9999-12-31';
      return av.localeCompare(bv);
    })
    .slice(0, 3);

  // Focus heatmap (last 84 days, 12 weeks x 7 weekdays, column-major)
  const focusByDay = new Map<string, number>();
  for (const sess of d.sessions) focusByDay.set(sess.date, (focusByDay.get(sess.date) ?? 0) + sess.minutes);
  const heatCells = Array.from({ length: 84 }, (_, i) => {
    const day = toDateStr(addDays(now, -(83 - i)));
    const mins = focusByDay.get(day) ?? 0;
    const lvl = mins === 0 ? 0 : mins < 25 ? 1 : mins < 60 ? 2 : mins < 120 ? 3 : 4;
    return '<span class="heat-cell heat-' + lvl + '" title="' + day + ': ' + mins + ' min"></span>';
  }).join('');
  const heatSection =
    '<section class="card"><div class="card-head"><h3>Focus heatmap</h3><span class="muted small">Last 12 weeks</span></div>' +
    '<div class="heatmap" aria-label="Focus minutes per day, last 12 weeks">' + heatCells + '</div>' +
    '<p class="muted small">Darker squares = more focus minutes that day. Logged only on this device.</p></section>';

  // Week in review (all computed locally from your own data)
  const weekStart = toDateStr(addDays(now, -6));
  const prevStart = toDateStr(addDays(now, -13));
  const prevEnd = toDateStr(addDays(now, -7));
  const focusWeek = d.sessions.filter((x) => x.date >= weekStart).reduce((a, x) => a + x.minutes, 0);
  const focusPrev = d.sessions.filter((x) => x.date >= prevStart && x.date <= prevEnd).reduce((a, x) => a + x.minutes, 0);
  const focusDelta = focusWeek - focusPrev;
  const tasksWeek = d.todos.filter((t) => t.completedAt !== null && t.completedAt >= now.getTime() - 7 * 86400000).length;
  const journalWeek = d.journal.filter((e) => e.date >= weekStart);
  const avgMoodWeek = journalWeek.length ? journalWeek.reduce((a, e) => a + e.mood, 0) / journalWeek.length : 0;
  const cookedWeek = d.cookedLog.filter((c) => c.endedAt >= now.getTime() - 7 * 86400000).length;
  const habitWeek = d.habits.reduce((a, h) => a + h.completions.filter((c) => c >= weekStart).length, 0);
  const monthPrefix = today.slice(0, 7);
  const moneyNetCents = d.transactions.filter((t) => t.date.startsWith(monthPrefix)).reduce((a, t) => a + (t.kind === 'in' ? t.amountCents : -t.amountCents), 0);
  const sym = s.currencySymbol || '$';
  const fmtC = (cents: number) => (cents < 0 ? '-' : '') + sym + (Math.abs(cents) / 100).toFixed(2);
  const reviewRow = (label: string, value: string) =>
    '<div class="quick-row"><span class="grow">' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>';
  const reviewSection =
    '<section class="card"><h3>Week in review</h3>' +
    reviewRow('Focus minutes', focusWeek + ' min (' + (focusDelta >= 0 ? '+' : '') + focusDelta + ' vs last week)') +
    reviewRow('Tasks completed', String(tasksWeek)) +
    reviewRow('Journal', journalWeek.length + ' entries' + (avgMoodWeek ? ' · avg mood ' + avgMoodWeek.toFixed(1) + '/5' : '')) +
    reviewRow('Recipes cooked', String(cookedWeek)) +
    reviewRow('Habit check-ins', String(habitWeek)) +
    reviewRow('Money net this month', fmtC(moneyNetCents)) +
    reviewRow('Companion XP', d.xp + ' XP \u00b7 level ' + levelInfo(d.xp).level) +
    '<p class="muted small">Generated on this device from your local data. Nothing is shared.</p></section>';

  const onboard = !d.onboarded
    ? '<section class="card accent-card"><h3>Meet ' + esc(s.companionName) + '</h3>' +
      '<p>Your companion lives entirely on this device. No account, no cloud, no tracking — ' +
      'your tasks, notes and timers are stored locally' + (d.vault ? ' and encrypted with your vault passphrase' : '') + '.</p>' +
      '<div class="row gap"><button type="button" class="btn btn-primary" id="onboardOk">Got it</button>' +
      '<button type="button" class="btn" id="onboardCustomize">Customise companion</button></div></section>'
    : '';

  const habitsQuick =
    d.habits.length === 0
      ? '<p class="muted">No habits yet — add one in the Habits tab.</p>'
      : d.habits
          .map((h) => {
            const done = h.completions.includes(today);
            return (
              '<div class="quick-row"><span class="habit-mark" style="--h:210">' + esc(h.mark.slice(0, 2)) + '</span>' +
              '<span class="grow">' + esc(h.name) + ' <span class="muted">· ' + currentStreak(h.completions) + 'd streak</span></span>' +
              '<button type="button" class="btn btn-small" data-habit-toggle="' + h.id + '">' + (done ? 'Done today' : 'Check in') + '</button></div>'
            );
          })
          .join('');

  container.innerHTML =
    onboard +
    '<section class="card hero">' +
    '<div class="hero-clock"><svg viewBox="0 0 100 100" class="analog" aria-hidden="true">' +
    '<circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="3" opacity="0.5"/>' +
    '<line id="analogH" x1="50" y1="50" x2="50" y2="28" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>' +
    '<line id="analogM" x1="50" y1="50" x2="50" y2="16" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
    '<line id="analogS" x1="50" y1="54" x2="50" y2="14" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round"/>' +
    '<circle cx="50" cy="50" r="3.5" fill="currentColor"/></svg></div>' +
    '<div class="hero-text"><h2>' + greetingForHour(now.getHours()) + '.</h2>' +
    '<p class="big-clock" id="heroClock">' + fmtClockSeconds(now) + '</p>' +
    '<p class="muted">' + fmtDateLong(now) + '</p>' +
    '<p class="greeting-line">' + esc(greetingLine(now.getHours())) + '</p></div></section>' +

    '<section class="card quote-card"><p class="quote">“' + esc(quote.text) + '”</p><p class="muted">— ' + esc(quote.author) + '</p></section>' +

    '<section class="stats-grid">' +
    stat('Focus today', focusToday + ' min') +
    stat('Tasks done', String(doneToday)) +
    stat('Open tasks', String(openTodos.length)) +
    stat('Best streak', curBest + 'd / ' + best + 'd') +
    '</section>' +

    '<section class="card"><h3>Focus this week</h3><div class="bars">' + bars + '</div>' +
    '<p class="muted small">Minutes logged on this device (last 7 days).</p></section>' +

    '<section class="card"><h3>Up next</h3>' +
    (upcoming.length === 0 && soonTasks.length === 0
      ? '<p class="muted">Nothing scheduled. A clear horizon.</p>'
      : upcoming
          .map(
            (r) =>
              '<div class="quick-row"><span class="grow">' + esc(r.title) + '</span><span class="chip">' +
              relDayLabel(r.at.slice(0, 10)) + ' ' + new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '</span></div>',
          )
          .join('') +
        soonTasks
          .map(
            (t) =>
              '<div class="quick-row"><span class="grow">' + esc(t.title) + '</span>' +
              (t.due ? '<span class="chip' + (t.due < today && !t.done ? ' chip-danger' : '') + '">' + relDayLabel(t.due) + '</span>' : '') + '</div>',
          )
          .join('')) +
    '</section>' +

    '<section class="card"><div class="card-head"><h3>Water today</h3><span class="muted">' + waterToday + ' / ' + s.waterGoalMl + ' ml</span></div>' +
    '<div class="progress"><div class="progress-fill" style="width:' + waterPct + '%"></div></div>' +
    '<div class="row gap wrap">' +
    [150, 250, 500].map((ml) => '<button type="button" class="btn btn-small" data-water="' + ml + '">+' + ml + ' ml</button>').join('') +
    '<button type="button" class="btn btn-small ghost" data-water="-250">−250 ml</button></div></section>' +

    '<section class="card"><div class="card-head"><h3>Today’s habits</h3><span class="muted">' + habitTodayCount + '/' + d.habits.length + ' done</span></div>' + habitsQuick + '</section>' + heatSection + reviewSection;

  const ok = container.querySelector('#onboardOk');
  ok?.addEventListener('click', () => {
    store.update((dd) => {
      dd.onboarded = true;
    });
    ctx.say('Lovely to meet you properly! Everything stays on this device.', 'love');
  });
  container.querySelector('#onboardCustomize')?.addEventListener('click', () => {
    document.querySelector<HTMLButtonElement>('[data-tab="settings"]')?.click();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-water]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = parseInt(btn.dataset.water ?? '0', 10);
      store.update((dd) => {
        const cur = dd.water[today] ?? 0;
        dd.water[today] = Math.max(0, cur + delta);
      });
      if (delta > 0 && waterToday + delta >= s.waterGoalMl && waterToday < s.waterGoalMl) {
        ctx.say('Water goal reached. Hydration champion.', 'celebrate');
        ctx.awardXp(5, 'Water goal reached');
        ctx.chime('complete');
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-habit-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.habitToggle ?? '';
      store.update((dd) => {
        const h = dd.habits.find((x) => x.id === id);
        if (!h) return;
        if (h.completions.includes(today)) h.completions = h.completions.filter((c) => c !== today);
        else h.completions = [...h.completions, today].sort();
      });
      const h = store.data.habits.find((x) => x.id === id);
      if (h?.completions.includes(today)) {
        ctx.mood('happy', 2000);
        ctx.awardXp(5, 'Habit check-in');
        if (currentStreak(h.completions) >= 3) ctx.say(currentStreak(h.completions) + ' day streak for ' + h.name + '! Logged locally.', 'celebrate');
      }
    });
  });

}

function stat(label: string, value: string): string {
  return '<div class="stat"><span class="stat-value">' + esc(value) + '</span><span class="stat-label">' + esc(label) + '</span></div>';
}