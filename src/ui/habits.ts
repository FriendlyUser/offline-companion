import { esc, qs, val } from './dom';
import type { PanelCtx } from './panel';
import { newId, type Habit } from '../lib/types';
import { currentStreak, bestStreak, lastNDays, todayStr, parseDateStr } from '../lib/time';

const MARKS = ['RD', 'EX', 'BK', 'MD', 'WT', 'MU', 'LN', 'WK'];

function weekDots(h: Habit): string {
  const days = lastNDays(7);
  return days
    .map((day) => {
      const done = h.completions.includes(day);
      const label = parseDateStr(day).toLocaleDateString([], { weekday: 'narrow' });
      return '<span class="week-dot' + (done ? ' done' : '') + '" title="' + day + '">' + label + '</span>';
    })
    .join('');
}

function monthDots(h: Habit): string {
  const days = lastNDays(28);
  return days
    .map((day) => '<span class="mini-dot' + (h.completions.includes(day) ? ' done' : '') + '" title="' + day + '"></span>')
    .join('');
}

export function renderHabits(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const today = todayStr();
  const habits = store.data.habits;

  const summary =
    habits.length === 0
      ? ''
      : '<section class="stats-grid">' +
        '<div class="stat"><span class="stat-value">' + habits.filter((h) => h.completions.includes(today)).length + '/' + habits.length + '</span><span class="stat-label">Done today</span></div>' +
        '<div class="stat"><span class="stat-value">' + Math.max(0, ...habits.map((h) => currentStreak(h.completions))) + 'd</span><span class="stat-label">Best current streak</span></div>' +
        '<div class="stat"><span class="stat-value">' + Math.max(0, ...habits.map((h) => bestStreak(h.completions))) + 'd</span><span class="stat-label">Best ever streak</span></div>' +
        '<div class="stat"><span class="stat-value">' + habits.reduce((a, h) => a + h.completions.length, 0) + '</span><span class="stat-label">Total check-ins</span></div></section>';

  const cards =
    habits.length === 0
      ? '<p class="muted center">No habits yet. Pick one small daily thing below.</p>'
      : habits
          .map((h) => {
            const doneToday = h.completions.includes(today);
            const cur = currentStreak(h.completions);
            const bst = bestStreak(h.completions);
            return (
              '<article class="habit-card"><header>' +
              '<span class="habit-mark lg">' + esc(h.mark) + '</span>' +
              '<span class="grow"><strong>' + esc(h.name) + '</strong><br><span class="muted small">' +
              cur + 'd streak · best ' + bst + 'd · ' + h.completions.length + ' check-ins</span></span>' +
              '<button type="button" class="btn btn-small' + (doneToday ? '' : ' btn-primary') + '" data-check="' + h.id + '">' +
              (doneToday ? 'Undo today' : 'Check in today') + '</button>' +
              '<button type="button" class="btn btn-small ghost" data-del-habit="' + h.id + '" aria-label="Delete habit">×</button></header>' +
              '<div class="week-row">' + weekDots(h) + '</div>' +
              '<div class="mini-row" aria-label="Last 28 days">' + monthDots(h) + '</div></article>'
            );
          })
          .join('');

  container.innerHTML =
    summary +
    '<section class="card"><h3>Your habits</h3><div class="habit-list">' + cards + '</div></section>' +
    '<section class="card"><h3>New habit</h3><form id="addHabitForm" class="add-form">' +
    '<input id="newHabitName" type="text" placeholder="e.g. Read 10 pages" maxlength="60" aria-label="Habit name" class="grow-input">' +
    '<select id="newHabitMark" aria-label="Habit mark">' +
    MARKS.map((m) => '<option value="' + m + '">' + m + '</option>').join('') +
    '</select><button type="submit" class="btn btn-primary">Add habit</button></form>' +
    '<p class="muted small">Marks: RD read · EX exercise · BK book · MD meditate · WT water · MU music · LN learn · WK walk. ' +
    'Streaks are calculated locally from dates only.</p></section>';

  qs(container, '#addHabitForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = val(container, '#newHabitName').trim();
    if (!name) return;
    const mark = val(container, '#newHabitMark') || 'RD';
    store.update((dd) => {
      dd.habits.push({ id: newId(), name, mark, createdAt: Date.now(), completions: [] });
    });
    const input = qs<HTMLInputElement>(container, '#newHabitName');
    if (input) input.focus();
    ctx.say('New habit logged locally. Small and daily wins.', 'happy');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-check]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.check ?? '';
      store.update((dd) => {
        const h = dd.habits.find((x) => x.id === id);
        if (!h) return;
        if (h.completions.includes(today)) h.completions = h.completions.filter((c) => c !== today);
        else h.completions = [...new Set([...h.completions, today].sort())];
      });
      const h = store.data.habits.find((x) => x.id === id);
      if (h && h.completions.includes(today)) {
        const streak = currentStreak(h.completions);
        ctx.awardXp(5, 'Habit check-in');
        ctx.mood(streak >= 7 ? 'celebrate' : 'happy', 2200);
        if (streak >= 3) ctx.say(streak + '-day streak for ' + h.name + '! Kept only on this device.', 'celebrate');
        ctx.chime('pet');
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-del-habit]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.delHabit ?? '';
      store.update((dd) => {
        dd.habits = dd.habits.filter((x) => x.id !== id);
      });
      ctx.toast('Habit removed.');
    });
  });

}