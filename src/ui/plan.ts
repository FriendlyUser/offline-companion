import { esc, qs } from './dom';
import type { PanelCtx } from './panel';
import { newId } from '../lib/types';
import { monthGrid, parseDateStr, relDayLabel, todayStr, toDateStr } from '../lib/time';

let viewYear = new Date().getFullYear();
let viewMonth = new Date().getMonth();
let selectedDay = todayStr();

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function renderPlan(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const today = todayStr();
  const cells = monthGrid(viewYear, viewMonth);
  const withReminders = new Set(store.data.reminders.filter((r) => !r.done).map((r) => r.at.slice(0, 10)));
  const withEvents = new Set(store.data.events.map((e) => e.date));

  const dayCell = (d: Date | null): string => {
    if (!d) return '<span class="cal-cell empty"></span>';
    const ds = toDateStr(d);
    const cls =
      'cal-cell' + (ds === today ? ' today' : '') + (ds === selectedDay ? ' selected' : '') + (withReminders.has(ds) ? ' has-reminder' : '');
    const dots =
      (withReminders.has(ds) ? '<span class="cal-dot"></span>' : '') +
      (withEvents.has(ds) ? '<span class="cal-dot cal-dot-event"></span>' : '');
    return '<button type="button" class="' + cls + '" data-day="' + ds + '">' + d.getDate() + dots + '</button>';
  };

  const monthHtml =
    '<div class="row gap center"><button type="button" class="btn btn-small" id="calPrev" aria-label="Previous month">‹</button>' +
    '<strong class="grow center-text">' + MONTHS[viewMonth] + ' ' + viewYear + '</strong>' +
    '<button type="button" class="btn btn-small" id="calNext" aria-label="Next month">›</button>' +
    '<button type="button" class="btn btn-small ghost" id="calToday">Today</button></div>' +
    '<div class="cal-head"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>' +
    '<div class="cal-grid">' + cells.map(dayCell).join('') + '</div>';

  const dayReminders = store.data.reminders
    .filter((r) => r.at.slice(0, 10) === selectedDay)
    .sort((a, b) => a.at.localeCompare(b.at));

  const dayList =
    dayReminders.length === 0
      ? '<p class="muted">No reminders on ' + esc(relDayLabel(selectedDay)) + '.</p>'
      : dayReminders
          .map(
            (r) =>
              '<div class="quick-row"><input type="checkbox" data-rem-done="' + r.id + '"' + (r.done ? ' checked' : '') + ' aria-label="Done">' +
              '<span class="grow' + (r.done ? ' strike' : '') + '">' + esc(r.title) + '</span>' +
              '<span class="chip">' + new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '</span>' +
              '<button type="button" class="btn btn-small ghost" data-rem-del="' + r.id + '" aria-label="Delete reminder">×</button></div>',
          )
          .join('');

  const dayEvents = store.data.events
    .filter((e) => e.date === selectedDay)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
  const dayEventsHtml =
    dayEvents.length === 0
      ? '<p class="muted">No events on this day.</p>'
      : dayEvents
          .map(
            (e) =>
              '<div class="quick-row"><span class="grow">' + esc(e.title) +
              (e.note ? ' <small class="task-notes">' + esc(e.note) + '</small>' : '') + '</span>' +
              (e.time ? '<span class="chip">' + esc(e.time) + '</span>' : '<span class="chip">All day</span>') +
              '<button type="button" class="btn btn-small ghost" data-ev-del="' + e.id + '" aria-label="Delete event">×</button></div>',
          )
          .join('');
  const upcomingEvents = store.data.events
    .filter((e) => e.date >= today)
    .sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))
    .slice(0, 6);
  const upcomingEventsHtml =
    upcomingEvents.length === 0
      ? '<p class="muted">No upcoming events.</p>'
      : upcomingEvents
          .map(
            (e) =>
              '<div class="quick-row"><span class="grow">' + esc(e.title) + '</span><span class="chip">' +
              relDayLabel(e.date) + (e.time ? ' ' + esc(e.time) : '') + '</span></div>',
          )
          .join('');

  const upcoming = store.data.reminders
    .filter((r) => !r.done && new Date(r.at).getTime() >= Date.now() - 3600_000)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, 6);

  const upcomingHtml =
    upcoming.length === 0
      ? '<p class="muted">Nothing coming up.</p>'
      : upcoming
          .map(
            (r) =>
              '<div class="quick-row"><span class="grow">' + esc(r.title) + '</span><span class="chip">' +
              relDayLabel(r.at.slice(0, 10)) + ' ' + new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '</span></div>',
          )
          .join('');

  container.innerHTML =
    '<section class="card">' + monthHtml + '</section>' +
    '<section class="card"><h3>' + esc(parseDateStr(selectedDay).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })) + '</h3>' +
    dayList +
    '<form id="addReminderForm" class="add-form">' +
    '<input id="remTitle" type="text" placeholder="Reminder title" maxlength="120" aria-label="Reminder title" class="grow-input">' +
    '<input id="remWhen" type="datetime-local" aria-label="Reminder date and time">' +
    '<button type="submit" class="btn btn-primary">Add</button></form>' +
    '<p class="muted small">Reminders fire in-app (and via OS notifications only if you grant permission). Nothing is sent to a server.</p></section>' +
    '<section class="card"><h3>Events on ' + esc(relDayLabel(selectedDay)) + '</h3>' + dayEventsHtml +
    '<form id="addEventForm" class="add-form">' +
    '<input id="evTitle" type="text" placeholder="Event title" maxlength="120" aria-label="Event title" class="grow-input">' +
    '<input id="evTime" type="time" aria-label="Event time (optional)">' +
    '<input id="evNote" type="text" placeholder="Note (optional)" maxlength="120" aria-label="Event note" class="w-tag">' +
    '<button type="submit" class="btn btn-primary">Add event</button></form>' +
    '<p class="muted small">Events are plan markers (time optional) — the second dot on the calendar. Unlike reminders they never fire notifications.</p></section>' +
    '<section class="card"><h3>Coming up</h3>' + upcomingHtml +
    '<h3 class="section-gap">Upcoming events</h3>' + upcomingEventsHtml + '</section>';

  qs<HTMLButtonElement>(container, '#calPrev')?.addEventListener('click', () => {
    viewMonth--;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear--;
    }
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#calNext')?.addEventListener('click', () => {
    viewMonth++;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear++;
    }
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#calToday')?.addEventListener('click', () => {
    const n = new Date();
    viewYear = n.getFullYear();
    viewMonth = n.getMonth();
    selectedDay = todayStr(n);
    ctx.rerender();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-day]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedDay = b.dataset.day ?? selectedDay;
      ctx.rerender();
    });
  });

  const whenInput = qs<HTMLInputElement>(container, '#remWhen');
  if (whenInput && !whenInput.value) {
    const base = selectedDay + 'T09:00';
    whenInput.value = base;
  }

  qs(container, '#addReminderForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = qs<HTMLInputElement>(container, '#remTitle')?.value.trim() ?? '';
    const when = whenInput?.value ?? '';
    if (!title || !when) {
      ctx.toast('Give the reminder a title and a time.');
      return;
    }
    store.update((dd) => {
      dd.reminders.push({ id: newId(), title, at: new Date(when).toISOString(), done: false, fired: false });
    });
    ctx.toast('Reminder set for ' + relDayLabel(when.slice(0, 10)) + '.');
    ctx.say('Reminder saved locally. I will nudge you when it is time.', 'happy');
  });

  container.querySelectorAll<HTMLInputElement>('[data-rem-done]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = cb.dataset.remDone ?? '';
      store.update((dd) => {
        const r = dd.reminders.find((x) => x.id === id);
        if (r) r.done = !r.done;
      });
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-rem-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.remDel ?? '';
      store.update((dd) => {
        dd.reminders = dd.reminders.filter((x) => x.id !== id);
      });
    });
  });

  qs(container, '#addEventForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = qs<HTMLInputElement>(container, '#evTitle')?.value.trim() ?? '';
    if (!title) {
      ctx.toast('Give the event a title first.');
      return;
    }
    store.update((dd) => {
      dd.events.push({
        id: newId(),
        title,
        date: selectedDay,
        time: qs<HTMLInputElement>(container, '#evTime')?.value || null,
        note: qs<HTMLInputElement>(container, '#evNote')?.value.trim() ?? '',
        createdAt: Date.now(),
      });
    });
    ctx.toast('Event added to ' + relDayLabel(selectedDay) + '.');
  });
  container.querySelectorAll<HTMLButtonElement>('[data-ev-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.evDel ?? '';
      store.update((dd) => {
        dd.events = dd.events.filter((x) => x.id !== id);
      });
    });
  });
}