import { esc, qs } from './dom';
import type { PanelCtx } from './panel';
import { newId, type JournalEntry } from '../lib/types';
import { addDays, monthGrid, parseDateStr, todayStr, toDateStr } from '../lib/time';

let selectedDate = todayStr();
let viewYear = new Date().getFullYear();
let viewMonth = new Date().getMonth();
let saveFlash = '';

export function selectJournalDate(ds: string): void {
  selectedDate = ds;
  const d = parseDateStr(ds);
  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
}

const MOOD_LABELS = ['Low', 'Down', 'Okay', 'Good', 'Great'];
const PROMPTS = [
  'One good thing from today, however small…',
  'What took most of your energy today?',
  'Something small you noticed and liked…',
  'A kind thing — given or received — today…',
  'What would tomorrow-you thank today-you for?',
  'What is sitting in your mind right now?',
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function promptFor(ds: string): string {
  let h = 0;
  for (let i = 0; i < ds.length; i++) h = (h * 31 + ds.charCodeAt(i)) >>> 0;
  return PROMPTS[h % PROMPTS.length];
}

export function renderJournal(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const entries = store.data.journal;
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const entry: JournalEntry | undefined = byDate.get(selectedDate);
  const today = todayStr();
  const isToday = selectedDate === today;

  // Stats
  let streak = 0;
  {
    let cur = new Date();
    if (!byDate.has(toDateStr(cur))) cur = addDays(cur, -1);
    while (byDate.has(toDateStr(cur))) {
      streak++;
      cur = addDays(cur, -1);
    }
  }
  const last30 = entries.filter((e) => Date.now() - parseDateStr(e.date).getTime() < 30 * 86400000);
  const avgMood = last30.length ? last30.reduce((a, e) => a + e.mood, 0) / last30.length : 0;
  const avgEnergy = last30.length ? last30.reduce((a, e) => a + e.energy, 0) / last30.length : 0;

  const cells = monthGrid(viewYear, viewMonth);
  const cellHtml = (d: Date | null): string => {
    if (!d) return '<span class="cal-cell empty"></span>';
    const ds = toDateStr(d);
    const e = byDate.get(ds);
    const cls =
      'cal-cell journal-cell' +
      (e ? ' jmood-' + e.mood : '') +
      (ds === today ? ' today' : '') +
      (ds === selectedDate ? ' selected' : '');
    return '<button type="button" class="' + cls + '" data-jday="' + ds + '">' + d.getDate() + '</button>';
  };

  const moodButtons = MOOD_LABELS.map((label, i) => {
    const v = i + 1;
    const active = (entry?.mood ?? 0) === v;
    return (
      '<button type="button" class="mood-btn jmood-btn-' + v + (active ? ' active' : '') + '" data-mood="' + v + '">' +
      '<span class="mood-face mood-face-' + v + '"></span>' + label + '</button>'
    );
  }).join('');

  const energyButtons = [1, 2, 3, 4, 5]
    .map(
      (v) =>
        '<button type="button" class="chip-btn' + ((entry?.energy ?? 0) === v ? ' active' : '') + '" data-energy="' + v + '">' + v + '</button>',
    )
    .join('');

  const words = (entry?.note ?? '').trim().split(/\s+/).filter(Boolean).length;

  container.innerHTML =
    '<section class="stats-grid">' +
    '<div class="stat"><span class="stat-value">' + streak + 'd</span><span class="stat-label">Journal streak</span></div>' +
    '<div class="stat"><span class="stat-value">' + (avgMood ? avgMood.toFixed(1) + ' / 5' : '—') + '</span><span class="stat-label">Mood · 30 days</span></div>' +
    '<div class="stat"><span class="stat-value">' + (avgEnergy ? avgEnergy.toFixed(1) + ' / 5' : '—') + '</span><span class="stat-label">Energy · 30 days</span></div>' +
    '<div class="stat"><span class="stat-value">' + entries.length + '</span><span class="stat-label">Entries</span></div></section>' +

    '<section class="card"><div class="card-head"><h3>' +
    (isToday ? 'Today' : esc(parseDateStr(selectedDate).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }))) +
    '</h3>' + (entry ? '<span class="muted small">' + saveFlash + '</span>' : '') + '</div>' +
    '<p class="muted journal-prompt">' + esc(promptFor(selectedDate)) + '</p>' +
    '<div class="mood-row">' + moodButtons + '</div>' +
    '<div class="row gap center wrap section-gap"><span class="muted">Energy</span>' + energyButtons + '<span class="muted small">1 low · 5 buzzing</span></div>' +
    '<label class="section-gap">Note<textarea id="journalNote" rows="5" placeholder="Write a few honest lines — stored only on this device…" aria-label="Journal note">' +
    esc(entry?.note ?? '') + '</textarea></label>' +
    '<div class="row gap wrap"><span class="muted small" id="journalMeta">' + words + ' words</span><span class="grow"></span>' +
    (entry ? '<button type="button" class="btn btn-small danger" id="journalDelete">Delete entry</button>' : '') +
    '</div></section>' +

    '<section class="card"><div class="row gap center">' +
    '<button type="button" class="btn btn-small" id="jPrev" aria-label="Previous month">‹</button>' +
    '<strong class="grow center-text">' + MONTHS[viewMonth] + ' ' + viewYear + '</strong>' +
    '<button type="button" class="btn btn-small" id="jNext" aria-label="Next month">›</button>' +
    '<button type="button" class="btn btn-small ghost" id="jToday">Today</button></div>' +
    '<div class="cal-head"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>' +
    '<div class="cal-grid">' + cells.map(cellHtml).join('') + '</div>' +
    '<div class="row gap wrap mood-legend"><span class="muted small">Mood:</span>' +
    MOOD_LABELS.map((l, i) => '<span class="chip jmood-' + (i + 1) + '">' + l + '</span>').join('') +
    '</div><p class="muted small">Tap any day to view or write that entry. Journal is summarised in your weekly review on Home.</p></section>';

  function upsert(patch: Partial<JournalEntry>, silent: boolean): void {
    const apply = (dd: typeof store.data) => {
      const existing = dd.journal.find((e) => e.date === selectedDate);
      if (existing) {
        Object.assign(existing, patch, { updatedAt: Date.now() });
      } else {
        dd.journal.push({
          id: newId(),
          date: selectedDate,
          mood: 3,
          energy: 3,
          note: '',
          updatedAt: Date.now(),
          ...patch,
        });
      }
    };
    if (silent) store.updateSilent(apply);
    else store.update(apply);
  }

  container.querySelectorAll<HTMLButtonElement>('[data-mood]').forEach((b) => {
    b.addEventListener('click', () => {
      const noteEl = qs<HTMLTextAreaElement>(container, '#journalNote');
      upsert({ mood: parseInt(b.dataset.mood ?? '3', 10), note: noteEl?.value ?? entry?.note ?? '' }, false);
      saveFlash = 'Saved locally';
      if (!entry) ctx.awardXp(5, 'Journal entry');
      ctx.mood('calm', 1600);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-energy]').forEach((b) => {
    b.addEventListener('click', () => {
      const noteEl = qs<HTMLTextAreaElement>(container, '#journalNote');
      upsert({ energy: parseInt(b.dataset.energy ?? '3', 10), note: noteEl?.value ?? entry?.note ?? '' }, false);
      saveFlash = 'Saved locally';
    });
  });

  qs<HTMLTextAreaElement>(container, '#journalNote')?.addEventListener('input', (e) => {
    const v = (e.target as HTMLTextAreaElement).value;
    upsert({ note: v }, true);
    saveFlash = 'Saved locally';
    const meta = qs(container, '#journalMeta');
    if (meta) meta.textContent = v.trim().split(/\s+/).filter(Boolean).length + ' words · saved locally';
  });

  qs<HTMLButtonElement>(container, '#journalDelete')?.addEventListener('click', () => {
    store.update((dd) => {
      dd.journal = dd.journal.filter((x) => x.date !== selectedDate);
    });
    saveFlash = '';
    ctx.toast('Journal entry deleted.');
  });

  qs<HTMLButtonElement>(container, '#jPrev')?.addEventListener('click', () => {
    viewMonth--;
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#jNext')?.addEventListener('click', () => {
    viewMonth++;
    if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#jToday')?.addEventListener('click', () => {
    const n = new Date();
    viewYear = n.getFullYear();
    viewMonth = n.getMonth();
    selectedDate = todayStr(n);
    saveFlash = '';
    ctx.rerender();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-jday]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedDate = b.dataset.jday ?? selectedDate;
      saveFlash = '';
      ctx.rerender();
    });
  });
}