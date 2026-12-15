import { esc, qs } from './dom';
import type { PanelCtx } from './panel';
import { fmtDuration, fmtStopwatch, todayStr } from '../lib/time';
import { sound } from '../lib/audio';
import type { FocusSound } from '../lib/types';

let swRunning = false;
let swStartAt = 0;
let swElapsed = 0;
let swTimer: ReturnType<typeof setInterval> | null = null;
let swLaps: number[] = [];

let cdEndsAt: number | null = null;
let cdRunning = false;
let cdTimer: ReturnType<typeof setInterval> | null = null;

const RING_C = 2 * Math.PI * 86;

export function renderFocus(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const d = store.data;
  const s = d.settings;
  const p = d.pomodoro;

  const remaining = p.running && p.endsAt ? Math.max(0, p.endsAt - Date.now()) : p.remainingMs;
  const plannedMs = Math.max(1000, p.plannedMin * 60000);
  const frac = Math.max(0, Math.min(1, remaining / plannedMs));
  const phaseLabel =
    p.phase === 'focus' ? 'Focus' : p.phase === 'break' ? 'Short break' : p.phase === 'longBreak' ? 'Long break' : 'Ready when you are';
  const cycleDots = Array.from({ length: s.cyclesBeforeLong }, (_, i) =>
    '<span class="cycle-dot' + (i < p.cycle ? ' done' : '') + (p.phase === 'focus' && i === p.cycle ? ' current' : '') + '"></span>',
  ).join('');

  const openTodos = d.todos.filter((t) => !t.done);
  const focusOptions =
    '<option value="">No linked task</option>' +
    openTodos
      .map((t) => '<option value="' + t.id + '"' + (p.focusTodoId === t.id ? ' selected' : '') + '>' + esc(t.title) + '</option>')
      .join('');

  const focusTodayMin = d.sessions.filter((x) => x.date === todayStr()).reduce((a, x) => a + x.minutes, 0);

  container.innerHTML =
    '<section class="card center-card"><p class="phase-label" id="pomodoroPhaseLabel">' + phaseLabel + '</p>' +
    '<div class="timer-ring-wrap"><svg viewBox="0 0 200 200" class="timer-ring">' +
    '<circle cx="100" cy="100" r="86" class="ring-track"/>' +
    '<circle cx="100" cy="100" r="86" class="ring-value" id="pomodoroRing" stroke-dasharray="' + RING_C.toFixed(1) + '" stroke-dashoffset="' + (RING_C * (1 - frac)).toFixed(1) + '"/>' +
    '</svg><div class="timer-big" id="pomodoroTime">' + fmtDuration(remaining) + '</div></div>' +
    '<div class="cycle-dots" aria-label="Cycle progress">' + cycleDots + '</div>' +
    (p.focusTodoId && openTodos.some((t) => t.id === p.focusTodoId)
      ? '<p class="muted">Focusing on: <strong>' + esc(openTodos.find((t) => t.id === p.focusTodoId)?.title ?? '') + '</strong></p>'
      : '') +
    '<div class="row center gap wrap">' +
    '<button type="button" class="btn btn-primary" id="pomoToggle">' + (p.running ? 'Pause' : p.phase === 'idle' ? 'Start focus' : 'Resume') + '</button>' +
    '<button type="button" class="btn" id="pomoSkip">Finish now</button>' +
    '<button type="button" class="btn ghost" id="pomoReset">Reset</button></div>' +
    '<p class="muted small">Focused today: ' + focusTodayMin + ' min · logged only on this device.</p></section>' +

    '<section class="card"><h3>Timer settings</h3><div class="grid-form">' +
    numField('workMin', 'Focus (min)', s.workMin, 1, 180) +
    numField('shortBreakMin', 'Short break (min)', s.shortBreakMin, 1, 60) +
    numField('longBreakMin', 'Long break (min)', s.longBreakMin, 1, 90) +
    numField('cyclesBeforeLong', 'Cycles before long break', s.cyclesBeforeLong, 1, 12) +
    '</div><label class="check-row"><input type="checkbox" id="autoStartBreaks"' + (s.autoStartBreaks ? ' checked' : '') + '> Start breaks automatically</label>' +
    '<label class="check-row"><input type="checkbox" id="autoStartFocus"' + (s.autoStartFocus ? ' checked' : '') + '> Start next focus automatically</label>' +
    '<label>Link a task <select id="focusTodoSelect">' + focusOptions + '</select></label></section>' +

    '<section class="card center-card"><h3>Stopwatch</h3><p class="timer-med" id="swTime">' + fmtStopwatch(swElapsed + (swRunning ? Date.now() - swStartAt : 0)) + '</p>' +
    '<div class="row center gap"><button type="button" class="btn btn-primary" id="swToggle">' + (swRunning ? 'Pause' : 'Start') + '</button>' +
    '<button type="button" class="btn" id="swLap">Lap</button><button type="button" class="btn" id="swLog">Log as focus</button><button type="button" class="btn ghost" id="swReset">Reset</button></div>' +
    '<ol class="laps" id="swLaps">' + swLaps.map((l, i) => '<li>Lap ' + (i + 1) + ' — ' + fmtStopwatch(l) + '</li>').join('') + '</ol></section>' +

    '<section class="card center-card"><h3>Countdown</h3><div class="row center gap end">' +
    '<label>Minutes <input type="number" id="cdMinutes" min="1" max="999" value="10" style="width:84px"></label>' +
    (cdRunning
      ? '<button type="button" class="btn btn-primary" id="cdToggle">Cancel</button>'
      : '<button type="button" class="btn btn-primary" id="cdToggle">Start countdown</button>') +
    '</div><p class="timer-med" id="cdTime">' + (cdRunning && cdEndsAt ? fmtDuration(cdEndsAt - Date.now()) : '—') + '</p></section>' +

    '<section class="card"><h3>Ambient sound</h3><p class="muted small">Generated live with WebAudio from oscillators/noise on this device. No audio files are fetched.</p>' +
    '<div class="row gap wrap">' +
    (['none', 'rain', 'waves', 'brown'] as FocusSound[])
      .map((v) => '<button type="button" class="btn btn-small' + (s.focusSound === v ? ' btn-primary' : '') + '" data-sound="' + v + '">' + (v === 'none' ? 'Off' : v[0].toUpperCase() + v.slice(1)) + '</button>')
      .join('') +
    '</div><label>Volume <input type="range" id="focusVolume" min="0" max="100" value="' + Math.round(s.focusVolume * 100) + '"></label></section>';

  const toggleBtn = qs<HTMLButtonElement>(container, '#pomoToggle');
  toggleBtn?.addEventListener('click', () => {
    store.update((dd) => {
      const pp = dd.pomodoro;
      const ss = dd.settings;
      if (pp.running) {
        pp.remainingMs = pp.endsAt ? Math.max(0, pp.endsAt - Date.now()) : pp.remainingMs;
        pp.endsAt = null;
        pp.running = false;
      } else {
        if (pp.phase === 'idle') {
          pp.phase = 'focus';
          pp.plannedMin = ss.workMin;
          pp.remainingMs = ss.workMin * 60000;
          pp.cycle = 0;
        }
        pp.running = true;
        pp.endsAt = Date.now() + pp.remainingMs;
      }
    });
    const np = store.data.pomodoro;
    if (np.running) {
      ctx.mood('focus', 4000);
      ctx.chime('start');
      sound.refresh(store.data.settings.focusSound, store.data.settings.focusVolume, store.data.settings.soundEnabled);
    }
  });

  qs<HTMLButtonElement>(container, '#pomoSkip')?.addEventListener('click', () => {
    // Force completion on the next central tick (single source of truth).
    store.updateSilent((dd) => {
      if (dd.pomodoro.phase !== 'idle') dd.pomodoro.endsAt = Date.now();
    });
    ctx.toast('Finishing this phase now…');
  });

  qs<HTMLButtonElement>(container, '#pomoReset')?.addEventListener('click', () => {
    store.update((dd) => {
      dd.pomodoro = {
        phase: 'idle',
        running: false,
        endsAt: null,
        remainingMs: dd.settings.workMin * 60000,
        plannedMin: dd.settings.workMin,
        cycle: 0,
        focusTodoId: dd.pomodoro.focusTodoId,
      };
    });
    ctx.mood('idle', 1500);
  });

  container.querySelectorAll<HTMLInputElement>('[data-setting-num]').forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.dataset.settingNum as 'workMin' | 'shortBreakMin' | 'longBreakMin' | 'cyclesBeforeLong';
      const v = Math.max(1, parseInt(input.value || '1', 10));
      store.update((dd) => {
        dd.settings[key] = v;
        store.syncIdlePomodoroDuration();
      });
    });
  });

  qs<HTMLInputElement>(container, '#autoStartBreaks')?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    store.updateSilent((dd) => {
      dd.settings.autoStartBreaks = checked;
    });
  });
  qs<HTMLInputElement>(container, '#autoStartFocus')?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    store.updateSilent((dd) => {
      dd.settings.autoStartFocus = checked;
    });
  });
  qs<HTMLSelectElement>(container, '#focusTodoSelect')?.addEventListener('change', (e) => {
    const v = (e.target as HTMLSelectElement).value || null;
    store.updateSilent((dd) => {
      dd.pomodoro.focusTodoId = v;
    });
    ctx.rerender();
  });

  // Stopwatch wiring
  qs<HTMLButtonElement>(container, '#swToggle')?.addEventListener('click', () => {
    if (swRunning) {
      swElapsed += Date.now() - swStartAt;
      swRunning = false;
      if (swTimer) clearInterval(swTimer);
      swTimer = null;
    } else {
      swStartAt = Date.now();
      swRunning = true;
      swTimer = setInterval(() => {
        const el = document.getElementById('swTime');
        if (el) el.textContent = fmtStopwatch(swElapsed + (Date.now() - swStartAt));
      }, 47);
    }
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#swLap')?.addEventListener('click', () => {
    if (!swRunning && swElapsed === 0) return;
    swLaps = [...swLaps, swElapsed + (swRunning ? Date.now() - swStartAt : 0)];
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#swReset')?.addEventListener('click', () => {
    swRunning = false;
    swElapsed = 0;
    swLaps = [];
    if (swTimer) clearInterval(swTimer);
    swTimer = null;
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#swLog')?.addEventListener('click', () => {
    const totalMs = swElapsed + (swRunning ? Date.now() - swStartAt : 0);
    const mins = Math.round(totalMs / 60000);
    if (mins < 1) {
      ctx.toast('Stopwatch needs at least a minute to log.');
      return;
    }
    const todoId = store.data.pomodoro.focusTodoId;
    const todo = todoId ? store.data.todos.find((t) => t.id === todoId) : undefined;
    store.update((dd) => {
      dd.sessions.push({ id: crypto.randomUUID(), date: todayStr(), minutes: mins, endedAt: Date.now(), todoId, todoTitle: todo?.title });
    });
    ctx.awardXp(5, 'Stopwatch focus logged');
    ctx.toast(mins + ' min logged as focus' + (todo ? ' on ' + todo.title : '') + '.');
  });

  // Countdown wiring
  qs<HTMLButtonElement>(container, '#cdToggle')?.addEventListener('click', () => {
    if (cdRunning) {
      cdRunning = false;
      cdEndsAt = null;
      if (cdTimer) clearInterval(cdTimer);
      cdTimer = null;
      ctx.rerender();
      return;
    }
    const mins = Math.max(1, parseInt(qs<HTMLInputElement>(container, '#cdMinutes')?.value ?? '10', 10) || 10);
    cdEndsAt = Date.now() + mins * 60000;
    cdRunning = true;
    ctx.chime('start');
    cdTimer = setInterval(() => {
      const el = document.getElementById('cdTime');
      if (!cdEndsAt) return;
      const remain = cdEndsAt - Date.now();
      if (remain <= 0) {
        if (cdTimer) clearInterval(cdTimer);
        cdTimer = null;
        cdRunning = false;
        cdEndsAt = null;
        ctx.chime('complete');
        ctx.notify('Countdown finished', mins + ' minutes are up.');
        ctx.say('Countdown finished. Well timed.', 'celebrate');
        ctx.rerender();
        return;
      }
      if (el) el.textContent = fmtDuration(remain);
    }, 250);
    ctx.rerender();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-sound]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.sound as FocusSound;
      store.updateSilent((dd) => {
        dd.settings.focusSound = v;
      });
      sound.refresh(v, store.data.settings.focusVolume, store.data.settings.soundEnabled);
      ctx.rerender();
    });
  });
  qs<HTMLInputElement>(container, '#focusVolume')?.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10) / 100;
    store.updateSilent((dd) => {
      dd.settings.focusVolume = v;
    });
    sound.refresh(store.data.settings.focusSound, v, store.data.settings.soundEnabled);
  });
}

function numField(key: string, label: string, value: number, min: number, max: number): string {
  return (
    '<label>' + label + ' <input type="number" data-setting-num="' + key + '" min="' + min + '" max="' + max + '" value="' + value + '"></label>'
  );
}