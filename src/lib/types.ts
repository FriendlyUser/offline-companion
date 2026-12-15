import type { Recipe } from './recipes';

export type AvatarId = 'blob' | 'cat' | 'robot' | 'fox' | 'panda';
export type ThemeId = 'midnight' | 'forest' | 'sunset' | 'cocoa' | 'porcelain';
export type Priority = 0 | 1 | 2 | 3;
export type FocusSound = 'none' | 'rain' | 'waves' | 'brown';
export type PomodoroPhase = 'idle' | 'focus' | 'break' | 'longBreak';

export interface EncPayload {
  iv: string;
  data: string;
}

export interface Settings {
  companionName: string;
  avatar: AvatarId;
  companionScale: number; // 0.8 – 1.3
  theme: ThemeId;
  opacity: number; // 55 – 100 (window/panel opacity percent)
  compact: boolean;
  transparent: boolean; // Electron frameless transparent window
  alwaysOnTop: boolean; // Electron only
  reduceMotion: boolean;
  showBubble: boolean;
  speechEnabled: boolean;
  soundEnabled: boolean;
  focusSound: FocusSound;
  focusVolume: number; // 0 – 1
  waterGoalMl: number;
  waterReminderMin: number; // 0 = off
  breakReminderMin: number; // 0 = off
  postureReminderMin: number; // 0 = off
  workMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  cyclesBeforeLong: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  autoLockMin: number; // 0 = off
  monthlyBudget: number; // 0 = off (Money panel)
  currencySymbol: string;
}

export type RecurKind = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Todo {
  id: string;
  title: string; // plaintext only while unlocked / vault off
  titleEnc?: EncPayload;
  notes: string;
  done: boolean;
  priority: Priority;
  due: string | null; // yyyy-mm-dd
  tag: string;
  projectId: string | null;
  estimateMin: number; // 0 = no estimate
  recur: RecurKind;
  createdAt: number;
  completedAt: number | null;
}

export interface Note {
  id: string;
  title: string;
  body: string; // plaintext only while unlocked / vault off
  bodyEnc?: EncPayload;
  pinned: boolean;
  updatedAt: number;
}

export interface Habit {
  id: string;
  name: string;
  mark: string; // short monogram shown in the badge
  createdAt: number;
  completions: string[]; // yyyy-mm-dd, sorted, de-duplicated
}

export interface Reminder {
  id: string;
  title: string;
  at: string; // ISO local datetime
  done: boolean;
  fired: boolean;
}

export interface FocusSession {
  id: string;
  date: string; // yyyy-mm-dd
  minutes: number;
  endedAt: number;
  todoId?: string | null;
  todoTitle?: string;
}

export interface PomodoroState {
  phase: PomodoroPhase;
  running: boolean;
  endsAt: number | null;
  remainingMs: number;
  plannedMin: number;
  cycle: number; // completed focus sessions in current run
  focusTodoId: string | null;
}

export interface VaultMeta {
  salt: string;
  checker: EncPayload;
  enabledAt: number;
}

export interface ShoppingItem {
  id: string;
  name: string;
  amount: string;
  checked: boolean;
  fromRecipe: string | null;
  createdAt: number;
}

export interface CookedLog {
  id: string;
  recipeId: string;
  title: string;
  date: string;
  servings: number;
  endedAt: number;
}

export interface JournalEntry {
  id: string;
  date: string;
  mood: number; // 1..5
  energy: number; // 1..5
  note: string;
  updatedAt: number;
}

export interface Transaction {
  id: string;
  kind: 'in' | 'out';
  amountCents: number;
  category: string;
  note: string;
  date: string; // yyyy-mm-dd
  createdAt: number;
}

export interface CalEvent {
  id: string;
  title: string;
  date: string; // yyyy-mm-dd
  time: string | null; // HH:MM
  note: string;
  createdAt: number;
}

export interface SecretItem {
  id: string;
  title: string;
  category: string;
  username: string;
  secret: string; // plaintext only while unlocked / vault off
  secretEnc?: EncPayload;
  url: string;
  notes: string;
  updatedAt: number;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  archived: boolean;
  goalId: string | null;
  createdAt: number;
}

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  unit: string;
  current: number;
  target: number;
  deadline: string | null; // yyyy-mm-dd
  createdAt: number;
  milestones: Milestone[];
}

export interface Routine {
  id: string;
  name: string;
  items: string[]; // task titles created when applied
  preset?: boolean;
}

export interface Scene {
  id: string;
  name: string;
  theme: ThemeId;
  opacity: number;
  compact: boolean;
  focusSound: FocusSound;
  preset?: boolean;
}

export interface XpLogEntry {
  id: string;
  at: number;
  amount: number;
  reason: string;
}

export interface StoreData {
  version: number;
  settings: Settings;
  todos: Todo[];
  notes: Note[];
  habits: Habit[];
  reminders: Reminder[];
  sessions: FocusSession[];
  water: Record<string, number>; // yyyy-mm-dd -> ml
  pomodoro: PomodoroState;
  recipes: Recipe[];
  cookedLog: CookedLog[];
  shopping: ShoppingItem[];
  journal: JournalEntry[];
  transactions: Transaction[];
  events: CalEvent[];
  secrets: SecretItem[];
  projects: Project[];
  goals: Goal[];
  routines: Routine[];
  scenes: Scene[];
  xp: number;
  xpLog: XpLogEntry[];
  vault: VaultMeta | null;
  onboarded: boolean;
  petCount: number;
}

export const SCHEMA_VERSION = 3;

export function newId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36);
}

export function defaultSettings(): Settings {
  return {
    companionName: 'Mochi',
    avatar: 'blob',
    companionScale: 1,
    theme: 'midnight',
    opacity: 100,
    compact: false,
    transparent: false,
    alwaysOnTop: true,
    reduceMotion: false,
    showBubble: true,
    speechEnabled: true,
    soundEnabled: true,
    focusSound: 'none',
    focusVolume: 0.5,
    waterGoalMl: 2000,
    waterReminderMin: 60,
    breakReminderMin: 45,
    postureReminderMin: 40,
    workMin: 25,
    shortBreakMin: 5,
    longBreakMin: 15,
    cyclesBeforeLong: 4,
    autoStartBreaks: true,
    autoStartFocus: false,
    autoLockMin: 0,
    monthlyBudget: 0,
    currencySymbol: '$',
  };
}

export function defaultPomodoro(): PomodoroState {
  return {
    phase: 'idle',
    running: false,
    endsAt: null,
    remainingMs: 25 * 60 * 1000,
    plannedMin: 25,
    cycle: 0,
    focusTodoId: null,
  };
}

export function defaultStore(): StoreData {
  return {
    version: SCHEMA_VERSION,
    settings: defaultSettings(),
    todos: [],
    notes: [],
    habits: [],
    reminders: [],
    sessions: [],
    water: {},
    recipes: [],
    cookedLog: [],
    shopping: [],
    journal: [],
    transactions: [],
    events: [],
    secrets: [],
    projects: [],
    goals: [],
    routines: [],
    scenes: [],
    xp: 0,
    xpLog: [],
    pomodoro: defaultPomodoro(),
    vault: null,
    onboarded: false,
    petCount: 0,
  };
}

export const AVATARS: Array<{ id: AvatarId; label: string }> = [
  { id: 'blob', label: 'Blob' },
  { id: 'cat', label: 'Cat' },
  { id: 'robot', label: 'Robot' },
  { id: 'fox', label: 'Fox' },
  { id: 'panda', label: 'Panda' },
];

export const THEMES: Array<{ id: ThemeId; label: string }> = [
  { id: 'midnight', label: 'Midnight' },
  { id: 'forest', label: 'Forest' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'cocoa', label: 'Cocoa' },
  { id: 'porcelain', label: 'Porcelain' },
];