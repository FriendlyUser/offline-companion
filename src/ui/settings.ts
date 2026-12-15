import { esc, qs, val } from './dom';
import type { PanelCtx } from './panel';
import { AVATARS, THEMES, type AvatarId, type ThemeId } from '../lib/types';
import { avatarSvg } from '../components/companion';
import { sound } from '../lib/audio';
import { newId } from '../lib/types';
import { fmtClockSeconds } from '../lib/time';

let wipeArmed = false;

function toggleRow(id: string, label: string, checked: boolean, hint = ''): string {
  return (
    '<label class="check-row"><input type="checkbox" id="' + id + '"' + (checked ? ' checked' : '') + '><span>' + esc(label) +
    (hint ? '<small>' + esc(hint) + '</small>' : '') + '</span></label>'
  );
}

export function renderSettings(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const d = store.data;
  const s = d.settings;
  const isElectron = Boolean((globalThis as unknown as { companion?: unknown }).companion);
  const notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  const avatarPicker = AVATARS.map(
    (a) =>
      '<button type="button" class="avatar-pick' + (s.avatar === a.id ? ' active' : '') + '" data-avatar="' + a.id + '" aria-label="Use ' + a.label + '">' +
      '<span class="avatar-pick-svg">' + avatarSvg(a.id, 'idle') + '</span><span>' + a.label + '</span></button>',
  ).join('');

  const themePicker = THEMES.map(
    (t) =>
      '<button type="button" class="chip-btn' + (s.theme === t.id ? ' active' : '') + '" data-theme-pick="' + t.id + '">' + t.label + '</button>',
  ).join('');

  const counts =
    '<li>Tasks: ' + d.todos.length + ' · Notes: ' + d.notes.length + ' · Habits: ' + d.habits.length +
    ' · Reminders: ' + d.reminders.length + ' · Focus sessions: ' + d.sessions.length + ' \u00b7 Projects: ' + d.projects.length + ' \u00b7 Goals: ' + d.goals.length + ' \u00b7 Recipes: ' + d.recipes.length + ' \u00b7 Journal: ' + d.journal.length + ' \u00b7 Transactions: ' + d.transactions.length + ' \u00b7 Vault items: ' + d.secrets.length + ' \u00b7 XP: ' + d.xp + '</li>' +
    '<li>Stored size: ~' + Math.max(1, Math.round(store.sizeBytes / 1024)) + ' KB on this device</li>' +
    '<li>Last saved: ' + (store.savedAt ? fmtClockSeconds(new Date(store.savedAt)) : '—') + '</li>' +
    '<li>Companion petted: ' + d.petCount + ' times (counted locally, obviously)</li>';

  container.innerHTML =
    '<section class="card"><h3>Privacy centre</h3>' +
    '<ul class="privacy-list">' +
    '<li><strong>Network requests made by this app: 0.</strong> There is no server, no analytics, no ads, no crash reporting.</li>' +
    '<li>No telemetry, no fingerprinting, no third-party fonts/scripts/images. All CSS/JS is bundled locally.</li>' +
    '<li>Data stays in ' + (isElectron ? 'this app’s private folder on this computer' : 'this browser’s local storage on this device') + '.</li>' +
    '<li>Electron build additionally blocks outbound network at the session level and denies web permissions except notifications you approve.</li>' +
    (d.vault ? '<li>Vault: <strong>ON</strong> — task titles, note bodies and vault secrets are AES-GCM encrypted at rest.</li>' : '<li>Vault: off — turn it on below to encrypt task titles, note bodies and vault secrets at rest.</li>') +
    '</ul>' +
    '<div class="row gap wrap">' +
    '<button type="button" class="btn btn-small" id="exportBtn">Export backup (JSON)</button>' +
    '<label class="btn btn-small file-btn">Import backup<input type="file" id="importFile" accept="application/json,.json" hidden></label>' +
    (d.vault && !store.locked ? '<button type="button" class="btn btn-small" id="lockNowBtn">Lock vault now</button>' : '') +
    '</div>' +
    '<p class="muted small">Export writes a plain JSON file to wherever you choose — keep it somewhere safe. Import replaces everything currently stored.</p></section>' +

    (d.vault
      ? '<section class="card"><h3>Vault</h3><p class="muted">Vault is enabled.</p>' +
        '<form id="disableVaultForm" class="add-form"><input id="disableVaultPass" type="password" placeholder="Current passphrase" autocomplete="current-password" aria-label="Current passphrase">' +
        '<button type="submit" class="btn danger">Disable vault</button></form>' +
        '<label>Auto-lock after inactivity <select id="autoLockSelect">' +
        [0, 1, 5, 15, 30].map((m) => '<option value="' + m + '"' + (s.autoLockMin === m ? ' selected' : '') + '>' + (m === 0 ? 'Off' : m + ' min') + '</option>').join('') +
        '</select></label></section>'
      : '<section class="card"><h3>Encrypt at rest (vault)</h3>' +
        '<p class="muted small">Set a passphrase: task titles, note bodies and vault-item secrets will be AES-GCM encrypted on disk (PBKDF2, 180k rounds) and the app locks until you re-enter it. The passphrase itself is never stored.</p>' +
        '<form id="enableVaultForm" class="vault-form">' +
        '<label>Passphrase <input id="vaultPass" type="password" autocomplete="new-password" placeholder="At least 8 characters"></label>' +
        '<label>Confirm <input id="vaultPass2" type="password" autocomplete="new-password" placeholder="Repeat passphrase"></label>' +
        '<button type="submit" class="btn btn-primary">Enable vault</button></form><p id="vaultError" class="error-text"></p></section>') +

    '<section class="card"><h3>Companion</h3>' +
    '<label>Name <input id="companionNameInput" type="text" value="' + esc(s.companionName) + '" maxlength="24"></label>' +
    '<div class="avatar-picker">' + avatarPicker + '</div>' +
    '<label>Size <input type="range" id="companionScale" min="80" max="130" value="' + Math.round(s.companionScale * 100) + '"></label>' +
    toggleRow('speechEnabled', 'Speech bubbles', s.speechEnabled) +
    toggleRow('showBubble', 'Show bubble area', s.showBubble) +
    toggleRow('reduceMotion', 'Reduce motion', s.reduceMotion, 'Calms animations and the breathing circle.') +
    '</section>' +

    '<section class="card"><h3>Appearance & window</h3>' +
    '<div class="row gap wrap">' + themePicker + '</div>' +
    '<label>Window opacity <span id="opacityVal">' + s.opacity + '%</span> <input type="range" id="opacityRange" min="55" max="100" value="' + s.opacity + '"></label>' +
    toggleRow('compactToggle', 'Compact layout', s.compact) +
    toggleRow('transparentToggle', 'Transparent frameless window', s.transparent, isElectron ? 'Desktop app only. Recreates the window; position is kept.' : 'Available in the desktop (Electron) build.') +
    toggleRow('alwaysOnTopToggle', 'Always on top', s.alwaysOnTop, isElectron ? 'Desktop app only.' : 'Available in the desktop (Electron) build.') +
    '</section>' +

    '<section class="card"><h3>Scenes</h3>' +
    '<p class="muted small">One-click bundles of theme, opacity, compact layout and ambient sound. Applying a scene updates those settings instantly.</p>' +
    '<div class="row gap wrap">' +
    d.scenes.map((sc) => '<button type="button" class="btn btn-small" data-scene-apply="' + sc.id + '">' + esc(sc.name) + (sc.preset ? ' \u00b7 built-in' : '') + '</button>' + (sc.preset ? '' : '<button type="button" class="btn btn-small ghost" data-scene-del="' + sc.id + '" aria-label="Delete scene">\u00d7</button>')).join('') +
    '</div>' +
    '<form id="sceneForm" class="add-form"><input id="sceneName" type="text" placeholder="Scene name from current settings" maxlength="40" aria-label="Scene name" class="grow-input"><button type="submit" class="btn btn-small">Save current as scene</button></form></section>' +

    '<section class="card"><h3>Sound & notifications</h3>' +
    toggleRow('soundEnabledSet', 'Sound effects', s.soundEnabled) +
    '<p class="muted small">Notification permission: <strong>' + esc(notifPerm) + '</strong>. ' +
    'Granting it lets reminders/pomodoro completions show system notifications. The app never sends anything anywhere.</p>' +
    (notifPerm === 'default' ? '<button type="button" class="btn btn-small" id="notifBtn">Enable notifications</button>' : '') +
    '</section>' +

    '<section class="card"><h3>What is stored on this device</h3><ul class="privacy-list">' + counts + '</ul></section>' +

    '<section class="card danger-zone"><h3>Danger zone</h3>' +
    '<p class="muted small">Erase everything: tasks, notes, habits, reminders, sessions and settings from this device. This cannot be undone (export a backup first if unsure).</p>' +
    '<button type="button" class="btn danger" id="wipeBtn">' + (wipeArmed ? 'Click again to erase everything' : 'Erase all local data') + '</button>' +
    (wipeArmed ? ' <button type="button" class="btn ghost" id="wipeCancel">Keep my data</button>' : '') +
    '</section>' +

    '<section class="card"><h3>About</h3><p class="muted small">Companion 1.2.0 · TypeScript · Zero runtime dependencies · MIT-licensed local-first build. ' +
    'Shortcuts: Alt+1…8 switch panels, Ctrl/Cmd+K opens global search (tasks, notes, recipes, journal, money, secrets by title), Ctrl/Cmd+Shift+Space toggles the desktop window (Electron).</p></section>';

  // Export / import
  qs<HTMLButtonElement>(container, '#exportBtn')?.addEventListener('click', () => {
    const blob = new Blob([store.exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'companion-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    ctx.toast(store.locked ? 'Backup exported — note bodies are still encrypted in it.' : 'Backup exported. Keep it somewhere safe.');
  });

  qs<HTMLInputElement>(container, '#importFile')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = await store.importJson(text);
    ctx.toast(ok ? 'Backup imported.' : 'That file did not look like a Companion backup.');
    if (ok) ctx.say('Backup restored from your file. Welcome back.', 'happy');
  });

  qs<HTMLButtonElement>(container, '#lockNowBtn')?.addEventListener('click', () => ctx.lockApp());

  // Vault enable/disable
  qs(container, '#enableVaultForm')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const p1 = val(container, '#vaultPass');
    const p2 = val(container, '#vaultPass2');
    const err = qs(container, '#vaultError');
    if (p1.length < 8) {
      if (err) err.textContent = 'Use at least 8 characters.';
      return;
    }
    if (p1 !== p2) {
      if (err) err.textContent = 'Passphrases do not match.';
      return;
    }
    await store.enableVault(p1);
    ctx.toast('Vault enabled. Tasks and notes are now encrypted at rest.');
    ctx.say('Vault on. Your words stay encrypted on this device.', 'calm');
  });

  qs(container, '#disableVaultForm')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const p = val(container, '#disableVaultPass');
    const ok = await store.disableVault(p);
    ctx.toast(ok ? 'Vault disabled.' : 'Incorrect passphrase — vault stays on.');
  });

  qs<HTMLSelectElement>(container, '#autoLockSelect')?.addEventListener('change', (e) => {
    const v = parseInt((e.target as HTMLSelectElement).value, 10);
    store.updateSilent((dd) => {
      dd.settings.autoLockMin = v;
    });
  });

  // Companion
  qs<HTMLInputElement>(container, '#companionNameInput')?.addEventListener('change', (e) => {
    const v = (e.target as HTMLInputElement).value.trim() || 'Companion';
    store.update((dd) => {
      dd.settings.companionName = v.slice(0, 24);
    });
    ctx.say('I like being called ' + v + '.', 'happy');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-avatar]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.avatar as AvatarId;
      store.update((dd) => {
        dd.settings.avatar = id;
      });
      ctx.say('New look, same loyal local companion.', 'happy');
    });
  });

  qs<HTMLInputElement>(container, '#companionScale')?.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10) / 100;
    document.documentElement.style.setProperty('--companion-scale', String(v));
    store.updateSilent((dd) => {
      dd.settings.companionScale = v;
    });
  });

  bindToggle(container, '#speechEnabled', (v) => store.updateSilent((dd) => { dd.settings.speechEnabled = v; }));
  bindToggle(container, '#showBubble', (v) => store.update((dd) => { dd.settings.showBubble = v; }));
  bindToggle(container, '#reduceMotion', (v) => store.update((dd) => { dd.settings.reduceMotion = v; }));
  bindToggle(container, '#compactToggle', (v) => store.update((dd) => { dd.settings.compact = v; }));
  bindToggle(container, '#soundEnabledSet', (v) => store.updateSilent((dd) => { dd.settings.soundEnabled = v; }));

  bindToggle(container, '#transparentToggle', (v) => {
    void store.saveNow().then(() => {
      store.update((dd) => {
        dd.settings.transparent = v;
      });
    });
  });
  bindToggle(container, '#alwaysOnTopToggle', (v) => store.update((dd) => { dd.settings.alwaysOnTop = v; }));

  container.querySelectorAll<HTMLButtonElement>('[data-scene-apply]').forEach((b) => {
    b.addEventListener('click', () => {
      const scene = store.data.scenes.find((x) => x.id === (b.dataset.sceneApply ?? ''));
      if (!scene) return;
      store.update((dd) => {
        dd.settings.theme = scene.theme;
        dd.settings.opacity = scene.opacity;
        dd.settings.compact = scene.compact;
        dd.settings.focusSound = scene.focusSound;
      });
      sound.refresh(scene.focusSound, store.data.settings.focusVolume, store.data.settings.soundEnabled);
      ctx.toast('Scene applied: ' + scene.name);
      ctx.say('Scene set to ' + scene.name + '.', 'calm');
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-scene-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.sceneDel ?? '';
      store.update((dd) => {
        dd.scenes = dd.scenes.filter((x) => x.id !== id);
      });
    });
  });
  qs(container, '#sceneForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = val(container, '#sceneName').trim();
    if (!name) {
      ctx.toast('Give the scene a name first.');
      return;
    }
    const cur = store.data.settings;
    store.update((dd) => {
      dd.scenes.push({ id: newId(), name, theme: cur.theme, opacity: cur.opacity, compact: cur.compact, focusSound: cur.focusSound });
    });
    ctx.toast('Scene saved: ' + name);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-theme-pick]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.themePick as ThemeId;
      store.update((dd) => {
        dd.settings.theme = id;
      });
    });
  });

  qs<HTMLInputElement>(container, '#opacityRange')?.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    const valEl = qs(container, '#opacityVal');
    if (valEl) valEl.textContent = v + '%';
    document.getElementById('app')?.style.setProperty('--window-opacity', String(v / 100));
    store.updateSilent((dd) => {
      dd.settings.opacity = v;
    });
  });

  qs<HTMLButtonElement>(container, '#notifBtn')?.addEventListener('click', async () => {
    if (typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      ctx.toast(perm === 'granted' ? 'Notifications enabled (local only).' : 'Notifications not granted — in-app toasts still work.');
      ctx.rerender();
    }
  });

  qs<HTMLButtonElement>(container, '#wipeBtn')?.addEventListener('click', async () => {
    if (!wipeArmed) {
      wipeArmed = true;
      ctx.rerender();
      return;
    }
    wipeArmed = false;
    await store.wipeAll();
    ctx.toast('Everything erased from this device.');
    ctx.say('A fresh start, made entirely locally.', 'calm');
  });
  qs<HTMLButtonElement>(container, '#wipeCancel')?.addEventListener('click', () => {
    wipeArmed = false;
    ctx.rerender();
  });
}

function bindToggle(container: HTMLElement, sel: string, fn: (v: boolean) => void): void {
  qs<HTMLInputElement>(container, sel)?.addEventListener('change', (e) => {
    fn((e.target as HTMLInputElement).checked);
  });
}