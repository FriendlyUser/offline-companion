import { esc, qs } from './dom';
import type { PanelCtx } from './panel';
import { todayStr } from '../lib/time';
import { STRETCH_SUGGESTIONS, WATER_NUDGES } from '../lib/phrases';
import { sound } from '../lib/audio';
import type { FocusSound } from '../lib/types';

type PatternId = 'box' | '478' | 'calm';
const PATTERNS: Record<PatternId, Array<{ label: string; sec: number; scale: number }>> = {
  box: [
    { label: 'Breathe in', sec: 4, scale: 1.35 },
    { label: 'Hold', sec: 4, scale: 1.35 },
    { label: 'Breathe out', sec: 4, scale: 1 },
    { label: 'Hold', sec: 4, scale: 1 },
  ],
  '478': [
    { label: 'Breathe in', sec: 4, scale: 1.35 },
    { label: 'Hold', sec: 7, scale: 1.35 },
    { label: 'Breathe out', sec: 8, scale: 1 },
  ],
  calm: [
    { label: 'Breathe in', sec: 5, scale: 1.3 },
    { label: 'Breathe out', sec: 5, scale: 1 },
  ],
};

let breathTimer: ReturnType<typeof setInterval> | null = null;
let breathRunning = false;
let breathCycles = 0;
let stretchIdx = 0;

export function renderCalm(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const s = store.data.settings;
  const today = todayStr();
  const waterToday = store.data.water[today] ?? 0;
  const waterPct = Math.min(100, Math.round((waterToday / Math.max(1, s.waterGoalMl)) * 100));

  container.innerHTML =
    '<section class="card center-card"><h3>Breathing</h3>' +
    '<div class="breath-wrap"><div id="breathCircle" class="breath-circle"><span id="breathLabel">Ready</span></div></div>' +
    '<p class="muted" id="breathMeta">' + (breathRunning ? 'Follow the circle…' : 'Press start and breathe with the circle.') + ' · Completed cycles: ' + breathCycles + '</p>' +
    '<div class="row center gap wrap"><button type="button" class="btn btn-primary" id="breathToggle">' + (breathRunning ? 'Stop' : 'Start breathing') + '</button>' +
    '<select id="breathPattern" aria-label="Breathing pattern"><option value="box">Box 4·4·4·4</option><option value="478">4·7·8 sleep</option><option value="calm">Calm 5·5</option></select></div></section>' +

    '<section class="card"><h3>Ambient sound</h3><p class="muted small">Generated locally with WebAudio — rain, waves or brown noise. No files, no streaming.</p>' +
    '<div class="row gap wrap">' +
    (['none', 'rain', 'waves', 'brown'] as FocusSound[])
      .map((v) => '<button type="button" class="btn btn-small' + (s.focusSound === v ? ' btn-primary' : '') + '" data-sound="' + v + '">' + (v === 'none' ? 'Off' : v[0].toUpperCase() + v.slice(1)) + '</button>')
      .join('') +
    '</div><label>Volume <input type="range" id="calmVolume" min="0" max="100" value="' + Math.round(s.focusVolume * 100) + '"></label>' +
    '<label class="check-row"><input type="checkbox" id="soundEnabled"' + (s.soundEnabled ? ' checked' : '') + '> Sound effects on</label></section>' +

    '<section class="card"><div class="card-head"><h3>Water</h3><span class="muted">' + waterToday + ' / ' + s.waterGoalMl + ' ml</span></div>' +
    '<div class="progress"><div class="progress-fill" style="width:' + waterPct + '%"></div></div>' +
    '<div class="row gap wrap">' +
    [150, 250, 350, 500].map((ml) => '<button type="button" class="btn btn-small" data-water="' + ml + '">+' + ml + ' ml</button>').join('') +
    '<button type="button" class="btn btn-small ghost" data-water="-250">−250 ml</button></div>' +
    '<p class="muted small" id="waterNudge">' + esc(WATER_NUDGES[new Date().getDate() % WATER_NUDGES.length]) + '</p></section>' +

    '<section class="card"><h3>Reminders to self</h3>' +
    remField('waterReminderMin', 'Sip of water every (min, 0 = off)', s.waterReminderMin) +
    remField('breakReminderMin', 'Micro-break every (min, 0 = off)', s.breakReminderMin) +
    remField('postureReminderMin', 'Posture check every (min, 0 = off)', s.postureReminderMin) +
    '<h3>Stretch idea</h3><p id="stretchText">' + esc(STRETCH_SUGGESTIONS[stretchIdx % STRETCH_SUGGESTIONS.length]) + '</p>' +
    '<button type="button" class="btn btn-small" id="stretchBtn">Another stretch</button></section>';

  qs<HTMLButtonElement>(container, '#breathToggle')?.addEventListener('click', () => {
    const circle = qs<HTMLElement>(container, '#breathCircle');
    const label = qs(container, '#breathLabel');
    const meta = qs(container, '#breathMeta');
    if (breathRunning) {
      stopBreath();
      if (circle) circle.style.transform = 'scale(1)';
      if (label) label.textContent = 'Ready';
      if (meta) meta.textContent = 'Paused. Cycles completed: ' + breathCycles;
      ctx.rerender();
      return;
    }
    const patternId = (qs<HTMLSelectElement>(container, '#breathPattern')?.value as PatternId) || 'box';
    const steps = PATTERNS[patternId] ?? PATTERNS.box;
    breathRunning = true;
    ctx.rerender();
    ctx.mood('calm', 3000);
    let stepIdx = 0;
    let stepStart = Date.now();
    const tick = () => {
      if (!breathRunning) return;
      const cEl = document.getElementById('breathCircle');
      const lEl = document.getElementById('breathLabel');
      const mEl = document.getElementById('breathMeta');
      const step = steps[stepIdx % steps.length];
      const elapsed = (Date.now() - stepStart) / 1000;
      if (elapsed >= step.sec) {
        stepIdx++;
        stepStart = Date.now();
        if (stepIdx % steps.length === 0) breathCycles++;
      }
      const cur = steps[stepIdx % steps.length];
      const next = steps[(stepIdx + 1) % steps.length];
      const remain = Math.max(0, cur.sec - (Date.now() - stepStart) / 1000);
      // Smooth scale interpolation toward target within the step.
      const from = cEl ? parseFloat(cEl.style.transform.replace('scale(', '').replace(')', '') || '1') : 1;
      const target = cur.label === 'Breathe out' ? next.scale : cur.scale;
      const eased = store.data.settings.reduceMotion ? 1 : from + (target - from) * 0.03;
      if (cEl) cEl.style.transform = 'scale(' + eased.toFixed(3) + ')';
      if (lEl) lEl.textContent = cur.label + ' · ' + Math.ceil(remain);
      if (mEl) mEl.textContent = 'Cycles completed: ' + breathCycles;
    };
    breathTimer = setInterval(tick, 120);
    tick();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-sound]').forEach((b) => {
    b.addEventListener('click', () => {
      const v = b.dataset.sound as FocusSound;
      store.updateSilent((dd) => {
        dd.settings.focusSound = v;
      });
      sound.refresh(v, store.data.settings.focusVolume, store.data.settings.soundEnabled);
      ctx.rerender();
    });
  });
  qs<HTMLInputElement>(container, '#calmVolume')?.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10) / 100;
    store.updateSilent((dd) => {
      dd.settings.focusVolume = v;
    });
    sound.refresh(store.data.settings.focusSound, v, store.data.settings.soundEnabled);
  });
  qs<HTMLInputElement>(container, '#soundEnabled')?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    store.updateSilent((dd) => {
      dd.settings.soundEnabled = checked;
    });
    sound.enabled = checked;
    sound.refresh(store.data.settings.focusSound, store.data.settings.focusVolume, checked);
    if (!checked) sound.setNoise('none', 0);
    ctx.rerender();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-water]').forEach((b) => {
    b.addEventListener('click', () => {
      const delta = parseInt(b.dataset.water ?? '0', 10);
      const prevTotal = store.data.water[today] ?? 0;
      store.update((dd) => {
        dd.water[today] = Math.max(0, (dd.water[today] ?? 0) + delta);
      });
      const nowTotal = store.data.water[today] ?? 0;
      if (delta > 0 && nowTotal >= s.waterGoalMl && prevTotal < s.waterGoalMl) {
        ctx.say('Water goal reached today. Excellent.', 'celebrate');
        ctx.awardXp(5, 'Water goal reached');
      }
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-rem-min]').forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.dataset.remMin as 'waterReminderMin' | 'breakReminderMin' | 'postureReminderMin';
      const v = Math.max(0, parseInt(input.value || '0', 10));
      store.updateSilent((dd) => {
        dd.settings[key] = v;
      });
      ctx.toast('Reminder interval saved locally.');
    });
  });

  qs<HTMLButtonElement>(container, '#stretchBtn')?.addEventListener('click', () => {
    stretchIdx++;
    const el = qs(container, '#stretchText');
    if (el) el.textContent = STRETCH_SUGGESTIONS[stretchIdx % STRETCH_SUGGESTIONS.length];
    ctx.mood('calm', 2500);
  });
}

function stopBreath(): void {
  breathRunning = false;
  if (breathTimer) clearInterval(breathTimer);
  breathTimer = null;
}

function remField(key: string, label: string, value: number): string {
  return '<label>' + label + ' <input type="number" data-rem-min="' + key + '" min="0" max="480" value="' + value + '"></label>';
}