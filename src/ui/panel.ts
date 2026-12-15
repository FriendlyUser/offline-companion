import type { Store } from '../lib/storage';
import type { Mood } from '../lib/phrases';

export type TabId =
  | 'home' | 'focus' | 'tasks' | 'notes' | 'habits' | 'plan'
  | 'goals' | 'cook' | 'journal' | 'money' | 'insights' | 'calm' | 'vault' | 'settings';

export interface PanelCtx {
  store: Store;
  /** Show a speech bubble from the companion. */
  say: (text: string, mood?: Mood) => void;
  /** Set the companion mood for a while. */
  mood: (m: Mood, ms?: number) => void;
  /** In-app toast (always local). */
  toast: (text: string) => void;
  /** Toast + OS notification when permission was granted by the user. */
  notify: (title: string, body: string) => void;
  /** Lock the vault immediately (no-op when vault is off). */
  lockApp: () => void;
  /** Re-render the active panel. */
  rerender: () => void;
  goTab: (t: TabId) => void;
  awardXp: (amount: number, reason: string) => void;
  /** Play a local chime. */
  chime: (kind: 'complete' | 'start' | 'reminder' | 'pet') => void;
}

export type PanelRenderer = (container: HTMLElement, ctx: PanelCtx) => void;