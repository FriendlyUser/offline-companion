import { decryptText, encryptText, unlockVault, createVault } from './crypto';
import {
  SCHEMA_VERSION,
  defaultPomodoro,
  defaultSettings,
  defaultStore,
  type Routine,
  type Scene,
  type StoreData,
} from './types';
import { BUILTIN_RECIPES, loadCustomRecipes, saveCustomRecipes, type Recipe } from './recipes';

const LS_KEY = 'companion-store-v1';

interface Backend {
  read: () => Promise<string | null>;
  write: (data: string) => Promise<void>;
}

function localBackend(): Backend {
  return {
    read: async () => {
      try {
        return globalThis.localStorage.getItem(LS_KEY);
      } catch {
        return null;
      }
    },
    write: async (data: string) => {
      try {
        globalThis.localStorage.setItem(LS_KEY, data);
      } catch {
        /* storage unavailable (private mode) — app still runs in-memory */
      }
    },
  };
}

function cloneRecipes(): Recipe[] {
  return JSON.parse(JSON.stringify(BUILTIN_RECIPES)) as Recipe[];
}

function defaultRoutines(): Routine[] {
  return [
    { id: 'routine-morning', name: 'Morning routine', preset: true, items: ['Make the bed', 'Drink a glass of water', 'Review today\u2019s top 3 tasks', 'Quick stretch'] },
    { id: 'routine-evening', name: 'Evening wind-down', preset: true, items: ['Tidy the desk', 'Journal today\u2019s mood', 'Plan tomorrow\u2019s top task', 'Screens-off stretch'] },
    { id: 'routine-weekly', name: 'Weekly reset', preset: true, items: ['Clear completed tasks', 'Review money this week', 'Water the plants', 'Look ahead at the calendar'] },
  ];
}

function defaultScenes(): Scene[] {
  return [
    { id: 'scene-focus', name: 'Deep Focus', preset: true, theme: 'midnight', opacity: 100, compact: true, focusSound: 'brown' },
    { id: 'scene-cozy', name: 'Cozy Evening', preset: true, theme: 'sunset', opacity: 96, compact: false, focusSound: 'rain' },
    { id: 'scene-morning', name: 'Bright Morning', preset: true, theme: 'porcelain', opacity: 100, compact: false, focusSound: 'none' },
  ];
}

function mergeWithDefaults(raw: unknown): StoreData {
  const base = defaultStore();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<StoreData>;
  const merged: StoreData = {
    ...base,
    ...r,
    settings: { ...base.settings, ...(r.settings ?? {}) },
    pomodoro: { ...base.pomodoro, ...(r.pomodoro ?? {}) },
    todos: Array.isArray(r.todos)
      ? r.todos.map((t) => ({ ...t, projectId: t.projectId ?? null, estimateMin: t.estimateMin ?? 0, recur: t.recur ?? 'none' }))
      : [],
    notes: Array.isArray(r.notes) ? r.notes : [],
    habits: Array.isArray(r.habits) ? r.habits : [],
    reminders: Array.isArray(r.reminders) ? r.reminders : [],
    sessions: Array.isArray(r.sessions) ? r.sessions : [],
    water: r.water && typeof r.water === 'object' ? r.water : {},
    recipes: Array.isArray(r.recipes) ? r.recipes : cloneRecipes(),
    cookedLog: Array.isArray(r.cookedLog) ? r.cookedLog : [],
    shopping: Array.isArray(r.shopping) ? r.shopping : [],
    journal: Array.isArray(r.journal) ? r.journal : [],
    transactions: Array.isArray(r.transactions) ? r.transactions : [],
    events: Array.isArray(r.events) ? r.events : [],
    secrets: Array.isArray(r.secrets) ? r.secrets : [],
    projects: Array.isArray(r.projects) ? r.projects : [],
    goals: Array.isArray(r.goals) ? r.goals : [],
    routines: Array.isArray(r.routines) ? r.routines : defaultRoutines(),
    scenes: Array.isArray(r.scenes) ? r.scenes : defaultScenes(),
    xp: typeof r.xp === 'number' ? r.xp : 0,
    xpLog: Array.isArray(r.xpLog) ? r.xpLog : [],
    version: SCHEMA_VERSION,
  };
  // A timer that expired while the app was closed is handled by the UI tick.
  if (merged.pomodoro.running && merged.pomodoro.endsAt === null) {
    merged.pomodoro = defaultPomodoro();
    merged.pomodoro.focusTodoId = r.pomodoro?.focusTodoId ?? null;
  }
  return merged;
}

type Listener = () => void;

export class Store {
  data: StoreData;
  savedAt = 0;
  private backend: Backend;
  private key: CryptoKey | null = null;
  private listeners = new Set<Listener>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saveChain: Promise<void> = Promise.resolve();
  private lastJson: string | null = null;

  private constructor(backend: Backend, data: StoreData, raw: string | null) {
    this.backend = backend;
    this.data = data;
    this.lastJson = raw;
  }

  static async load(): Promise<Store> {
    const api = (globalThis as unknown as { companion?: { storeRead: () => Promise<string | null>; storeWrite: (d: string) => Promise<void> } }).companion;
    const backend: Backend = api
      ? { read: () => api.storeRead(), write: (d) => api.storeWrite(d) }
      : localBackend();
    const raw = await backend.read();
    let data = defaultStore();
    if (raw) {
      try {
        data = mergeWithDefaults(JSON.parse(raw) as unknown);
      } catch {
        data = defaultStore();
      }
    }
    if (!raw) {
      data.recipes = cloneRecipes();
      data.routines = defaultRoutines();
      data.scenes = defaultScenes();
    }
    // One-time migration: custom recipes saved by the standalone cooking
    // module under its own localStorage key join the main store, then the
    // legacy key is cleared so deleted recipes stay deleted.
    let migrated = false;
    try {
      const legacy = loadCustomRecipes().filter((r) => !data.recipes.some((x) => x.id === r.id));
      if (legacy.length > 0) {
        data.recipes = [...data.recipes, ...legacy];
        migrated = true;
        saveCustomRecipes([]);
      }
    } catch {
      /* legacy migration is best-effort */
    }
    const store = new Store(backend, data, raw);
    if (!raw || migrated) await store.saveNow();
    return store;
  }

  get locked(): boolean {
    return this.data.vault !== null && this.key === null;
  }

  get sizeBytes(): number {
    return this.lastJson ? this.lastJson.length : 0;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  /** Mutate + notify listeners + persist (debounced). */
  update(mut: (d: StoreData) => void): void {
    mut(this.data);
    this.emit();
    this.scheduleSave();
  }

  /** Mutate + persist without re-rendering (typing in editors). */
  updateSilent(mut: (d: StoreData) => void): void {
    mut(this.data);
    this.scheduleSave();
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.saveNow(), 250);
  }

  /** Serialize for disk: sensitive fields are encrypted when the vault is on. */
  private async serializeForDisk(): Promise<string> {
    const clone: StoreData = structuredClone(this.data);
    if (this.data.vault && this.key) {
      for (const t of clone.todos) {
        if (t.title) t.titleEnc = await encryptText(this.key, t.title);
        t.title = '';
      }
      for (const n of clone.notes) {
        if (n.body) n.bodyEnc = await encryptText(this.key, n.body);
        n.body = '';
      }
      for (const sec of clone.secrets) {
        if (sec.secret) sec.secretEnc = await encryptText(this.key, sec.secret);
        sec.secret = '';
      }
    }
    return JSON.stringify(clone);
  }

  async saveNow(): Promise<void> {
    this.saveChain = this.saveChain.then(async () => {
      const json = await this.serializeForDisk();
      this.lastJson = json;
      this.savedAt = Date.now();
      await this.backend.write(json);
    });
    await this.saveChain;
  }

  private async decryptSensitive(): Promise<void> {
    if (!this.key) return;
    for (const t of this.data.todos) {
      if (t.titleEnc) {
        try {
          t.title = await decryptText(this.key, t.titleEnc);
        } catch {
          t.title = '';
        }
        t.titleEnc = undefined;
      }
    }
    for (const n of this.data.notes) {
      if (n.bodyEnc) {
        try {
          n.body = await decryptText(this.key, n.bodyEnc);
        } catch {
          n.body = '';
        }
        n.bodyEnc = undefined;
      }
    }
    for (const sec of this.data.secrets) {
      if (sec.secretEnc) {
        try {
          sec.secret = await decryptText(this.key, sec.secretEnc);
        } catch {
          sec.secret = '';
        }
        sec.secretEnc = undefined;
      }
    }
  }

  async unlock(passphrase: string): Promise<boolean> {
    if (!this.data.vault) return true;
    const key = await unlockVault(passphrase, this.data.vault);
    if (!key) return false;
    this.key = key;
    await this.decryptSensitive();
    this.emit();
    return true;
  }

  /** Wipe the key and all decrypted sensitive fields from memory. */
  lock(): void {
    if (!this.data.vault) return;
    this.key = null;
    if (this.lastJson) {
      try {
        this.data = mergeWithDefaults(JSON.parse(this.lastJson) as unknown);
      } catch {
        /* keep current data; sensitive fields are re-encrypted on next save */
      }
    }
    this.emit();
  }

  async enableVault(passphrase: string): Promise<void> {
    const { meta, key } = await createVault(passphrase);
    this.key = key;
    this.data.vault = meta;
    await this.saveNow();
    this.emit();
  }

  async disableVault(passphrase: string): Promise<boolean> {
    if (!this.data.vault) return true;
    const key = this.key ?? (await unlockVault(passphrase, this.data.vault));
    if (!key) return false;
    if (!this.key) {
      this.key = key;
      await this.decryptSensitive();
    }
    this.key = null;
    this.data.vault = null;
    await this.saveNow();
    this.emit();
    return true;
  }

  /** Plaintext snapshot for explicit user-initiated export only. */
  exportJson(): string {
    const clone: StoreData = structuredClone(this.data);
    return JSON.stringify(clone, null, 2);
  }

  async importJson(text: string): Promise<boolean> {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (!parsed || typeof parsed !== 'object') return false;
      const candidate = parsed as Partial<StoreData>;
      if (!candidate.settings && !candidate.todos && !candidate.notes) return false;
      this.key = null;
      this.data = mergeWithDefaults(parsed);
      await this.saveNow();
      this.emit();
      return true;
    } catch {
      return false;
    }
  }

  async wipeAll(): Promise<void> {
    this.key = null;
    this.data = defaultStore();
    this.data.recipes = cloneRecipes();
    this.data.routines = defaultRoutines();
    this.data.scenes = defaultScenes();
    // Default the timer length to settings default.
    this.data.pomodoro.remainingMs = this.data.settings.workMin * 60 * 1000;
    this.data.pomodoro.plannedMin = this.data.settings.workMin;
    await this.saveNow();
    this.emit();
  }

  /** Keep the persisted pomodoro duration in sync with settings when idle. */
  syncIdlePomodoroDuration(): void {
    const p = this.data.pomodoro;
    if (p.phase === 'idle' && !p.running) {
      p.plannedMin = this.data.settings.workMin;
      p.remainingMs = this.data.settings.workMin * 60 * 1000;
    }
  }

  /** Convenience re-export so callers do not reach into defaults. */
  static freshPomodoro(): ReturnType<typeof defaultPomodoro> {
    return defaultPomodoro();
  }

  static defaultSettings = defaultSettings;
}