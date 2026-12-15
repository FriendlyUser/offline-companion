import './styles.css';
import { Store } from './lib/storage';
import { avatarSvg } from './components/companion';
import { MOOD_LABELS, PET_PHRASES, greetingLine, randomPhrase, WATER_NUDGES, BREAK_NUDGES, POSTURE_NUDGES, type Mood } from './lib/phrases';
import { fmtClock, fmtDuration, todayStr } from './lib/time';
import { sound } from './lib/audio';
import { esc, qs } from './ui/dom';
import type { PanelCtx, TabId } from './ui/panel';
import { renderHome } from './ui/home';
import { renderFocus } from './ui/focus';
import { renderTasks } from './ui/tasks';
import { renderNotes } from './ui/notes';
import { renderHabits } from './ui/habits';
import { renderPlan } from './ui/plan';
import { renderCalm } from './ui/calm';
import { renderSettings } from './ui/settings';
import { renderCook, selectRecipe } from './ui/cook';
import { renderJournal, selectJournalDate } from './ui/journal';
import { renderMoney } from './ui/money';
import { renderVault } from './ui/vault';
import { selectNote } from './ui/notes';
import { renderGoals } from './ui/goals';
import { renderInsights } from './ui/insights';
import { levelInfo } from './lib/insights';
import type { CompanionAPI } from './vite-env';

const TAB_ORDER: TabId[] = [
  'home', 'focus', 'tasks', 'notes', 'habits', 'plan',
  'goals', 'cook', 'journal', 'money', 'insights', 'calm', 'vault', 'settings',
];
const PANELS: Record<TabId, (c: HTMLElement, ctx: PanelCtx) => void> = {
  home: renderHome,
  focus: renderFocus,
  tasks: renderTasks,
  notes: renderNotes,
  habits: renderHabits,
  plan: renderPlan,
  goals: renderGoals,
  cook: renderCook,
  journal: renderJournal,
  money: renderMoney,
  insights: renderInsights,
  calm: renderCalm,
  vault: renderVault,
  settings: renderSettings,
};

const api: CompanionAPI | undefined = window.companion;

let store!: Store;
let activeTab: TabId = 'home';
let moodOverride: Mood | null = null;
let moodUntil = 0;
let lastRenderedMood: Mood = 'idle';
let bubbleTimer: ReturnType<typeof setTimeout> | null = null;
let lastInteract = Date.now();
let lastActivity = Date.now();
let nextWaterAt = 0;
let nextBreakAt = 0;
let nextPostureAt = 0;
let appliedTransparent: boolean | null = null;
let appliedAlwaysOnTop: boolean | null = null;
let transparentTimer: ReturnType<typeof setTimeout> | null = null;

const $panel = () => document.getElementById('panel') as HTMLElement;
const $avatarBox = () => document.getElementById('avatarBox') as HTMLButtonElement;

function effectiveMood(): Mood {
  const now = Date.now();
  if (moodOverride && now < moodUntil) return moodOverride;
  const p = store?.data.pomodoro;
  if (p?.running && p.phase === 'focus') return 'focus';
  if (p?.running && (p.phase === 'break' || p.phase === 'longBreak')) return 'calm';
  if (now - lastInteract > 90000) return 'sleepy';
  return 'idle';
}

function renderCompanion(): void {
  const s = store.data.settings;
  const mood = effectiveMood();
  lastRenderedMood = mood;
  const box = $avatarBox();
  box.innerHTML = '<span class="avatar-inner">' + avatarSvg(s.avatar, mood) + '</span>';
  const nameEl = document.getElementById('companionName');
  if (nameEl) nameEl.textContent = s.companionName;
  const moodEl = document.getElementById('moodLabel');
  if (moodEl) moodEl.textContent = '· ' + MOOD_LABELS[mood] + ' \u00b7 Lv ' + levelInfo(store.data.xp).level;
  const bubble = document.getElementById('bubble');
  if (bubble && (!s.showBubble || !s.speechEnabled)) bubble.classList.add('hidden');
  box.classList.toggle('petting', mood === 'love');
}

function applySettingsToDom(): void {
  const s = store.data.settings;
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.dataset.compact = s.compact ? 'true' : 'false';
  root.dataset.reduceMotion = s.reduceMotion ? 'true' : 'false';
  root.style.setProperty('--companion-scale', String(s.companionScale));
  const app = document.getElementById('app');
  if (app) app.style.setProperty('--window-opacity', String(s.opacity / 100));
  root.classList.toggle('frameless', Boolean(api && s.transparent));
  sound.enabled = s.soundEnabled;
}

function watcherSideEffects(): void {
  if (!api) return;
  const s = store.data.settings;
  if (appliedAlwaysOnTop === null) appliedAlwaysOnTop = s.alwaysOnTop;
  if (appliedTransparent === null) appliedTransparent = s.transparent;
  if (s.alwaysOnTop !== appliedAlwaysOnTop) {
    appliedAlwaysOnTop = s.alwaysOnTop;
    void api.setAlwaysOnTop(s.alwaysOnTop);
  }
  if (s.transparent !== appliedTransparent) {
    const target = s.transparent;
    appliedTransparent = target;
    if (transparentTimer) clearTimeout(transparentTimer);
    transparentTimer = setTimeout(() => {
      void store.saveNow().then(() => api.setTransparent(target));
    }, 650);
  }
}

function render(): void {
  applySettingsToDom();
  watcherSideEffects();
  renderCompanion();
  document.querySelectorAll<HTMLButtonElement>('#tabs [data-tab]').forEach((b) => {
    const on = b.dataset.tab === activeTab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  const panel = $panel();
  const overlay = document.getElementById('lockOverlay');
  if (store.locked) {
    panel.innerHTML = '';
    overlay?.classList.remove('hidden');
    const la = document.getElementById('lockAvatar');
    if (la) la.innerHTML = avatarSvg(store.data.settings.avatar, 'sleepy');
    setTimeout(() => qs<HTMLInputElement>(document, '#lockPass')?.focus(), 30);
    return;
  }
  overlay?.classList.add('hidden');
  PANELS[activeTab](panel, ctx);
}

function say(text: string, mood?: Mood): void {
  if (mood) {
    moodOverride = mood;
    moodUntil = Date.now() + 4000;
  }
  const s = store.data.settings;
  renderCompanion();
  if (!s.speechEnabled || !s.showBubble) return;
  const bubble = document.getElementById('bubble');
  const bt = document.getElementById('bubbleText');
  if (!bubble || !bt) return;
  bt.textContent = text;
  bubble.classList.remove('hidden');
  if (bubbleTimer) clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubble.classList.add('hidden'), 5200);
}

function setMood(m: Mood, ms = 2500): void {
  moodOverride = m;
  moodUntil = Date.now() + ms;
  renderCompanion();
}

function toast(text: string): void {
  const wrap = document.getElementById('toasts');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  wrap.appendChild(el);
  setTimeout(() => el.classList.add('leaving'), 3200);
  setTimeout(() => el.remove(), 3800);
}

function notify(title: string, body: string): void {
  toast(body ? title + ' — ' + body : title);
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      /* notifications unavailable in this context */
    }
  }
}

function chime(kind: 'complete' | 'start' | 'reminder' | 'pet'): void {
  if (!store.data.settings.soundEnabled) return;
  sound.enabled = true;
  sound.chime(kind);
}

function lockApp(): void {
  if (!store.data.vault || store.locked) return;
  moodOverride = 'sleepy';
  moodUntil = Date.now() + 3000;
  store.lock();
  toast('Vault locked.');
}

function awardXp(amount: number, reason: string): void {
  if (!store || amount <= 0) return;
  const beforeLevel = levelInfo(store.data.xp).level;
  store.update((dd) => {
    dd.xp += amount;
    dd.xpLog.push({ id: crypto.randomUUID(), at: Date.now(), amount, reason });
    if (dd.xpLog.length > 500) dd.xpLog = dd.xpLog.slice(-500);
  });
  const afterLevel = levelInfo(store.data.xp).level;
  if (afterLevel > beforeLevel) {
    chime('complete');
    say('Level up! I am now level ' + afterLevel + '. Grown entirely on this device.', 'celebrate');
    toast('Companion leveled up to ' + afterLevel + ' (+' + amount + ' XP)');
  }
}

const ctx: PanelCtx = {
  get store() {
    return store;
  },
  say: (t, m) => say(t, m),
  mood: (m, ms) => setMood(m, ms),
  toast,
  notify,
  lockApp,
  rerender: () => render(),
  goTab: (t) => setTab(t),
  awardXp: (amount, reason) => awardXp(amount, reason),
  chime,
};

interface PaletteItem {
  kind: string;
  label: string;
  action: () => void;
}

let paletteItems: PaletteItem[] = [];
let paletteIndex = 0;

function buildPaletteItems(queryRaw: string): PaletteItem[] {
  const q = queryRaw.trim().toLowerCase();
  const commands: PaletteItem[] = [
    { kind: 'Command', label: store.data.pomodoro.running ? 'Pause Pomodoro' : 'Start Pomodoro', action: () => togglePomodoroFromTray() },
    { kind: 'Command', label: 'Pet ' + store.data.settings.companionName, action: () => $avatarBox().click() },
    { kind: 'Command', label: 'Go to Tasks', action: () => setTab('tasks') },
    { kind: 'Command', label: 'Go to Notes', action: () => setTab('notes') },
    { kind: 'Command', label: 'Go to Cook', action: () => setTab('cook') },
    { kind: 'Command', label: 'Go to Insights', action: () => setTab('insights') },
    { kind: 'Command', label: 'Go to Goals', action: () => setTab('goals') },
  ];
  if (store.data.vault) {
    commands.push({ kind: 'Command', label: 'Lock vault', action: () => lockApp() });
  }
  commands.push({
    kind: 'Command',
    label: 'Export backup (JSON)',
    action: () => {
      const blob = new Blob([store.exportJson()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'companion-backup.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
  });
  if (q.length < 2) return commands.slice(0, 8);
  const d = store.data;
  const out: PaletteItem[] = [];
  const push = (kind: string, label: string, action: () => void) => {
    if (out.length < 8) out.push({ kind, label, action });
  };
  for (const t of d.todos) if ((t.title + ' ' + t.notes + ' ' + t.tag).toLowerCase().includes(q)) push('Task', t.title, () => setTab('tasks'));
  for (const n of d.notes) if ((n.title + ' ' + n.body).toLowerCase().includes(q)) push('Note', n.title || 'Untitled note', () => { selectNote(n.id); setTab('notes'); });
  for (const r of d.recipes) if ((r.title + ' ' + r.description).toLowerCase().includes(q)) push('Recipe', r.title, () => { selectRecipe(r.id); setTab('cook'); });
  for (const e of d.journal) if (e.note.toLowerCase().includes(q) || e.date.includes(q)) push('Journal', e.date + ' — ' + e.note.slice(0, 60), () => { selectJournalDate(e.date); setTab('journal'); });
  for (const t of d.transactions) if ((t.category + ' ' + t.note).toLowerCase().includes(q)) push('Money', t.category + (t.note ? ' — ' + t.note : ''), () => setTab('money'));
  for (const h of d.habits) if (h.name.toLowerCase().includes(q)) push('Habit', h.name, () => setTab('habits'));
  for (const ev of d.events) if ((ev.title + ' ' + ev.note).toLowerCase().includes(q)) push('Event', ev.title, () => setTab('plan'));
  for (const sec of d.secrets) if (sec.title.toLowerCase().includes(q)) push('Vault', sec.title + ' (secret not searchable)', () => setTab('vault'));
  for (const cmd of commands) {
    if (cmd.label.toLowerCase().includes(q)) push(cmd.kind, cmd.label, cmd.action);
  }
  return out;
}

function renderPaletteResults(): void {
  const wrap = document.getElementById('paletteResults');
  if (!wrap) return;
  if (paletteItems.length === 0) {
    wrap.innerHTML = '<p class="muted palette-empty">No matches — try different words, or a command like Pomodoro.</p>';
    return;
  }
  wrap.innerHTML = paletteItems
    .map((it, i) => '<button type="button" class="palette-item' + (i === paletteIndex ? ' active' : '') + '" data-palette-idx="' + i + '"><span class="chip">' + esc(it.kind) + '</span><span>' + esc(it.label) + '</span></button>')
    .join('');
  wrap.querySelectorAll<HTMLButtonElement>('[data-palette-idx]').forEach((b) => {
    b.addEventListener('click', () => choosePaletteItem(parseInt(b.dataset.paletteIdx ?? '0', 10)));
  });
}

function choosePaletteItem(i: number): void {
  const item = paletteItems[i];
  if (!item) return;
  closePalette();
  item.action();
}

function openPalette(): void {
  const overlay = document.getElementById('palette');
  const input = document.getElementById('paletteInput') as HTMLInputElement | null;
  if (!overlay) return;
  overlay.classList.remove('hidden');
  paletteItems = [];
  paletteIndex = 0;
  if (input) {
    input.value = '';
    input.focus();
  }
  renderPaletteResults();
}

function closePalette(): void {
  document.getElementById('palette')?.classList.add('hidden');
}

function setTab(tab: TabId): void {
  activeTab = tab;
  lastInteract = Date.now();
  render();
}

function togglePomodoroFromTray(): void {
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
  if (store.data.pomodoro.running) chime('start');
}

function completePomodoroPhase(): void {
  const before = store.data.pomodoro;
  const phase = before.phase;
  if (phase === 'idle') return;
  const s = store.data.settings;
  const locked = store.locked;
  const planned = before.plannedMin;
  const focusTodo = before.focusTodoId
    ? store.data.todos.find((t) => t.id === before.focusTodoId)
    : undefined;

  store.update((dd) => {
    const p = dd.pomodoro;
    const ss = dd.settings;
    if (phase === 'focus') {
      dd.sessions.push({
        id: crypto.randomUUID(),
        date: todayStr(),
        minutes: planned,
        endedAt: Date.now(),
        todoId: before.focusTodoId,
        todoTitle: focusTodo && !locked ? focusTodo.title : undefined,
      });
      p.cycle += 1;
      const isLong = p.cycle >= ss.cyclesBeforeLong;
      const nextPhase = isLong ? 'longBreak' : 'break';
      const nextMin = isLong ? ss.longBreakMin : ss.shortBreakMin;
      p.plannedMin = nextMin;
      p.remainingMs = nextMin * 60000;
      if (ss.autoStartBreaks) {
        p.phase = nextPhase;
        p.running = true;
        p.endsAt = Date.now() + p.remainingMs;
      } else {
        p.phase = nextPhase;
        p.running = false;
        p.endsAt = null;
      }
    } else {
      const wasLong = phase === 'longBreak';
      if (wasLong) p.cycle = 0;
      p.plannedMin = ss.workMin;
      p.remainingMs = ss.workMin * 60000;
      if (ss.autoStartFocus) {
        p.phase = 'focus';
        p.running = true;
        p.endsAt = Date.now() + p.remainingMs;
      } else {
        p.phase = 'idle';
        p.running = false;
        p.endsAt = null;
      }
    }
  });

  chime('complete');
  if (phase === 'focus') {
    notify(
      locked ? 'Focus complete' : 'Focus complete',
      locked
        ? planned + ' minutes done. Take a break.'
        : planned + ' minutes done' + (focusTodo ? ' on “' + focusTodo.title + '”.' : '.') + ' Break time.',
    );
    say(randomPhrase('celebrate', s.companionName), 'celebrate');
    awardXp(15, 'Focus session');
  } else {
    notify('Break over', locked ? 'Ready when you are.' : 'Break finished — ready for the next round?');
    say(randomPhrase('calm', s.companionName), 'calm');
  }
}

function fireDueReminders(): void {
  const now = Date.now();
  const due = store.data.reminders.filter((r) => !r.done && !r.fired && new Date(r.at).getTime() <= now);
  if (due.length === 0) return;
  const ids = new Set(due.map((r) => r.id));
  store.update((dd) => {
    for (const r of dd.reminders) if (ids.has(r.id)) r.fired = true;
  });
  chime('reminder');
  for (const r of due) {
    if (store.locked) {
      notify('Reminder due', 'You have a reminder waiting (vault locked).');
    } else {
      notify('Reminder due', r.title);
      say('Reminder: ' + r.title, 'happy');
    }
  }
}

function checkNudges(now: number): void {
  const s = store.data.settings;
  if (store.locked) return;
  if (s.waterReminderMin > 0) {
    if (!nextWaterAt) nextWaterAt = now + s.waterReminderMin * 60000;
    else if (now >= nextWaterAt) {
      nextWaterAt = now + s.waterReminderMin * 60000;
      const line = WATER_NUDGES[Math.floor(Math.random() * WATER_NUDGES.length)];
      say(line, 'calm');
      toast(line);
    }
  }
  if (s.breakReminderMin > 0) {
    if (!nextBreakAt) nextBreakAt = now + s.breakReminderMin * 60000;
    else if (now >= nextBreakAt) {
      nextBreakAt = now + s.breakReminderMin * 60000;
      const line = BREAK_NUDGES[Math.floor(Math.random() * BREAK_NUDGES.length)];
      say(line, 'calm');
      toast(line);
    }
  }
  if (s.postureReminderMin > 0) {
    if (!nextPostureAt) nextPostureAt = now + s.postureReminderMin * 60000;
    else if (now >= nextPostureAt) {
      nextPostureAt = now + s.postureReminderMin * 60000;
      const line = POSTURE_NUDGES[Math.floor(Math.random() * POSTURE_NUDGES.length)];
      say(line, 'calm');
      toast(line);
    }
  }
}

function tick(): void {
  const now = Date.now();
  const nowDate = new Date();

  const mini = document.getElementById('clockMini');
  if (mini) mini.textContent = fmtClock(nowDate);

  const hero = document.getElementById('heroClock');
  if (hero) hero.textContent = nowDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const hEl = document.getElementById('analogH');
  const mEl = document.getElementById('analogM');
  const sEl = document.getElementById('analogS');
  if (hEl && mEl && sEl) {
    const sec = nowDate.getSeconds();
    const min = nowDate.getMinutes() + sec / 60;
    const hr = (nowDate.getHours() % 12) + min / 60;
    sEl.setAttribute('transform', 'rotate(' + sec * 6 + ' 50 50)');
    mEl.setAttribute('transform', 'rotate(' + min * 6 + ' 50 50)');
    hEl.setAttribute('transform', 'rotate(' + hr * 30 + ' 50 50)');
  }

  const p = store.data.pomodoro;
  if (p.running && p.endsAt) {
    const remain = p.endsAt - now;
    const tEl = document.getElementById('pomodoroTime');
    if (tEl) tEl.textContent = fmtDuration(Math.max(0, remain));
    const ring = document.getElementById('pomodoroRing');
    if (ring) {
      const total = Math.max(1000, p.plannedMin * 60000);
      const frac = Math.max(0, Math.min(1, remain / total));
      const C = 2 * Math.PI * 86;
      ring.style.strokeDashoffset = String(C * (1 - frac));
    }
    document.title = fmtDuration(Math.max(0, remain)) + ' · Companion';
    if (remain <= 0) {
      completePomodoroPhase();
    }
  } else {
    document.title = 'Companion — Offline Desktop Friend';
  }

  fireDueReminders();
  checkNudges(now);

  // Mood follow-through (idle → sleepy etc.) without full re-render.
  const eff = effectiveMood();
  if (eff !== lastRenderedMood) renderCompanion();
  if (moodOverride && now >= moodUntil) {
    moodOverride = null;
    if (eff !== lastRenderedMood) renderCompanion();
  }

  // Vault auto-lock.
  const s = store.data.settings;
  if (store.data.vault && !store.locked && s.autoLockMin > 0 && now - lastActivity > s.autoLockMin * 60000) {
    lockApp();
  }
}

function spawnHearts(): void {
  const box = $avatarBox();
  for (let i = 0; i < 6; i++) {
    const heart = document.createElement('span');
    heart.className = 'heart';
    heart.textContent = '♥';
    heart.style.left = (30 + Math.random() * 55) + '%';
    heart.style.animationDelay = (Math.random() * 0.25) + 's';
    box.appendChild(heart);
    setTimeout(() => heart.remove(), 1600);
  }
}

async function boot(): Promise<void> {
  store = await Store.load();
  appliedTransparent = store.data.settings.transparent;
  appliedAlwaysOnTop = store.data.settings.alwaysOnTop;
  sound.enabled = store.data.settings.soundEnabled;

  // Initialise nudge timers from settings.
  const now = Date.now();
  const s0 = store.data.settings;
  if (s0.waterReminderMin > 0) nextWaterAt = now + s0.waterReminderMin * 60000;
  if (s0.breakReminderMin > 0) nextBreakAt = now + s0.breakReminderMin * 60000;
  if (s0.postureReminderMin > 0) nextPostureAt = now + s0.postureReminderMin * 60000;

  document.querySelectorAll<HTMLButtonElement>('#tabs [data-tab]').forEach((b) => {
    b.addEventListener('click', () => setTab(b.dataset.tab as TabId));
  });

  $avatarBox().addEventListener('click', () => {
    lastInteract = Date.now();
    lastActivity = Date.now();
    if (!store.data.settings.reduceMotion) spawnHearts();
    store.updateSilent((dd) => {
      dd.petCount += 1;
    });
    chime('pet');
    const phrase = PET_PHRASES[Math.floor(Math.random() * PET_PHRASES.length)];
    say(phrase, 'love');
  });

  const winControls = document.getElementById('winControls');
  if (api && winControls) {
    // Visibility is handled in CSS: controls only show in frameless mode.
    document.getElementById('winMin')?.addEventListener('click', (e) => {
      e.stopPropagation();
      api.minimizeWindow();
    });
    document.getElementById('winClose')?.addEventListener('click', (e) => {
      e.stopPropagation();
      api.closeWindow();
    });
  }

  const paletteInputEl = document.getElementById('paletteInput') as HTMLInputElement | null;
  paletteInputEl?.addEventListener('input', () => {
    paletteItems = buildPaletteItems(paletteInputEl.value);
    paletteIndex = 0;
    renderPaletteResults();
  });
  paletteInputEl?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      paletteIndex = Math.min(paletteItems.length - 1, paletteIndex + 1);
      renderPaletteResults();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      paletteIndex = Math.max(0, paletteIndex - 1);
      renderPaletteResults();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choosePaletteItem(paletteIndex);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closePalette();
    }
  });
  document.getElementById('palette')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closePalette();
  });

  document.getElementById('lockForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('lockPass') as HTMLInputElement | null;
    const err = document.getElementById('lockError');
    const pass = input?.value ?? '';
    const ok = await store.unlock(pass);
    if (!ok) {
      if (err) err.textContent = 'Incorrect passphrase. Try again.';
      if (input) input.select();
      return;
    }
    if (input) input.value = '';
    if (err) err.textContent = '';
    lastActivity = Date.now();
    lastInteract = Date.now();
    say('Welcome back. Everything decrypted successfully, right here.', 'happy');
  });

  window.addEventListener('pointerdown', () => {
    lastInteract = Date.now();
    if (!store.locked) lastActivity = Date.now();
  });
  window.addEventListener('keydown', (e) => {
    lastInteract = Date.now();
    if (!store.locked) lastActivity = Date.now();

    if (e.altKey && /^([1-9]|0)$/.test(e.key)) {
      e.preventDefault();
      const idx = e.key === '0' ? 9 : parseInt(e.key, 10) - 1;
      const tab = TAB_ORDER[idx];
      if (tab) setTab(tab);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const pal = document.getElementById('palette');
      if (pal && !pal.classList.contains('hidden')) closePalette();
      else openPalette();
    }
  });

  if (api) {
    api.onAction((action) => {
      if (action === 'toggle-pomodoro') togglePomodoroFromTray();
      else if (action === 'lock') lockApp();
      else if (action.startsWith('tab:')) setTab(action.slice(4) as TabId);
      else if (action === 'pet') $avatarBox().click();
    });
  }

  store.subscribe(() => render());
  render();
  tick();
  setInterval(tick, 1000);

  setTimeout(() => {
    if (store.locked) return;
    if (!store.data.onboarded) {
      say('Hello! I am ' + store.data.settings.companionName + '. I live only on this device — no servers, no tracking.', 'love');
    } else {
      say(greetingLine(new Date().getHours()), 'happy');
    }
  }, 700);

  window.addEventListener('beforeunload', () => {
    void store.saveNow();
  });
}

void boot();