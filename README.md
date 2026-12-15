# Companion — Offline Desktop Friend

A feature-complete desktop companion app in **TypeScript**, built to be
**entirely offline and privacy-first**. No accounts, no server, no analytics,
no telemetry, no ads, no crash reporting — and **zero runtime dependencies**.
Everything (data, sounds, avatars, fonts) is generated or bundled locally.

Works as a real desktop app (Electron, with tray, global shortcut,
frameless transparent overlay mode) and equally well as a plain local web
page (`npm run dev`) — the same code, the same local storage model.

## Features

**Your companion**
- 5 hand-drawn SVG companions (Blob, Cat, Robot, Fox, Panda) that react:
  happy on completed tasks, focused during Pomodoro, sleepy when idle,
  celebrate on streaks/session-complete, love when petted (hearts included)
- Speech bubbles (fully local phrase sets), renameable, resizable
- Click the companion to pet it — pet count is stored locally only

**Home**
- Analog + digital clock, greeting, daily quote (deterministic, local list)
- Today’s stats, 7-day focus chart, “up next” reminders & tasks
- One-tap water logging and habit check-ins

**Focus**
- Pomodoro timer (persisted across restarts; completes correctly even if
  the app was closed) with cycles, long breaks, auto-start options,
  linked-task support and per-day minute logging
- Stopwatch with laps, standalone countdown timer
- Ambient sound generated live with WebAudio (rain / waves / brown noise)

**Tasks** — priorities, due dates, tags, notes, search, filters
(all / open / done / overdue), inline edit, progress bar, clear-completed

**Notes** — multiple notes, pinning, autosave-as-you-type, word count

**Habits** — daily check-ins, current/best streaks, week dots, 28-day grid

**Plan** — month calendar with reminder markers, per-day reminders,
upcoming list; reminders fire in-app and via OS notifications only if
you grant permission

**Calm** — guided breathing (box 4·4·4·4, 4·7·8, calm 5·5), water tracker
with goal, stretch suggestions, gentle water/break/posture nudges

**Cook** — recipe library (5 built-in recipes + your own) with servings scaling, step-by-step cook mode with pace timers, a shopping list generated from recipes, and cooking history. Custom recipes use a compact line format in the built-in editor; recipes previously saved by the standalone cooking module (`codekitchen-custom-v1`) migrate into the main store on first launch.

**Journal** — daily mood (1–5) + energy check-ins with rotating prompts, month heatmap, streaks and 30-day averages

**Money** — income/expense tracking with categories, monthly budget with overrun warning, category breakdown bars, month filter, CSV export (amounts stored as integer cents)

**Vault items** — passwords, cards and recovery codes stored AES-GCM encrypted under your vault passphrase; titles stay findable, secrets are never indexed by search

**Plan+** — calendar events (all-day markers, optional time) alongside the existing reminder alarms

**Global search** — `Ctrl/Cmd+K` palette over tasks, notes, recipes, journal, money, habits, events and vault titles — entirely on-device

**Home+** — 12-week focus heatmap and an auto-generated week-in-review (focus trend, tasks done, journal mood, recipes cooked, habit check-ins, money net)

**Projects, Goals & Routines (Goals tab)** — organise tasks into coloured projects (filterable chips in Tasks, linkable to goals, archivable), track goals with numeric progress, milestones and deadlines, and apply routines (built-in Morning / Evening / Weekly presets plus your own) that generate today's tasks without duplicates

**Recurring tasks & time tracking** — tasks can repeat daily/weekly/monthly (completing one schedules the next occurrence) and carry minute estimates; Pomodoro sessions and the stopwatch log against the linked task, so Tasks shows actual-vs-estimate focus per item

**Companion XP & levels** — completing tasks, focus sessions, habit check-ins, journal entries, cooking and water goals awards XP; your companion levels up (visible in the header counter and on Insights), backed by a full local XP/activity ledger

**Insights** — focus by weekday, mood-vs-focus correlation over your own paired days, task completion by priority, 6-month money trend, project progress and 14-day XP activity — every chart computed on-device

**Scenes** — one-click bundles of theme, opacity, compact layout and ambient sound (three built-ins plus snapshots of your own settings) in Settings → Appearance

**Command palette+** — `Ctrl/Cmd+K` also lists commands (start/pause Pomodoro, pet, jump to panels, lock vault, export backup) before you even type

**Settings & Privacy centre**
- 5 themes, window opacity, compact mode, reduce-motion, speech/sound toggles
- Desktop: transparent frameless mode, always-on-top
- **Vault**: optional passphrase — task titles and note bodies are
  AES-GCM encrypted at rest (PBKDF2, 180k rounds, key never persisted),
  with auto-lock and a lock screen. Forget the passphrase and the vault
  contents are unrecoverable by design (there is no recovery server)
- Export/import a JSON backup (explicit action, to a file you choose)
- Storage inventory (“what is stored, how big, when last saved”)
- One-click wipe of all local data (two-step confirm)

**Desktop (Electron) extras**
- System tray with timer/pet/navigation/lock/quit actions
- Global shortcut `Ctrl/Cmd+Shift+Space` to show/hide the window
- Single-instance lock, remembered window position, native notifications

**Keyboard**: `Alt+1…9, 0` switch panels, `Ctrl/Cmd+K` opens search + commands (start Pomodoro, pet, lock vault, export…).

## Run it

Requires Node.js 20+.

```bash
npm install

# Desktop app in dev mode (Vite + Electron with hot reload)
npm run dev:electron

# Or just the web UI locally (http://127.0.0.1:5173)
npm run dev

# Production build, then run the packaged-style Electron app
npm run build
npm start

# Create installers (Windows NSIS / macOS DMG / Linux AppImage)
npm run package
```

## Verify the privacy claims

```bash
npm run typecheck   # strict TS for renderer + Electron main/preload
npm run smoke       # checks: zero runtime deps, CSP, no network APIs in source
npm run smoke:electron  # builds and launches Electron headless; it must load and exit cleanly
```

Guarantees, enforced in code rather than promised in prose:

- No `fetch`, `XMLHttpRequest`, `sendBeacon`, or `WebSocket` anywhere in
  `src/` or `electron/` (`npm run smoke` greps for this)
- A strict Content-Security-Policy (`default-src 'self'`, no external
  origins) in `index.html`
- Electron’s session **cancels every http/https request** (dev-server
  origin excepted during development), denies popups/navigation away
  from the app, and denies web permissions except notifications
- `contextIsolation` on, `nodeIntegration` off, sandbox on; the renderer
  only talks to the main process through a tiny typed preload bridge
- All audio (chimes, rain, waves, brown noise) is synthesised with
  WebAudio — there are no media files to fetch

## Where your data lives

- **Desktop build**: `<userData>/companion-store.json` in Electron’s
  per-app data folder (Windows: `%APPDATA%\Companion`, macOS:
  `~/Library/Application Support/Companion`, Linux:
  `~/.config/Companion`), written atomically (temp file + rename)
- **Browser dev mode**: `localStorage` key `companion-store-v1`
- Nowhere else. Export is a download to a folder you pick; import reads
  a file you pick.

## Architecture

```
index.html                  shell + CSP
src/
  main.ts                   app shell, tick loop, pomodoro/reminder engines,
                            nudges, vault auto-lock, tray actions
  lib/types.ts              schema + defaults
  lib/storage.ts            store, persistence backends, vault (de)serialisation
  lib/crypto.ts             AES-GCM + PBKDF2 via WebCrypto
  lib/audio.ts              WebAudio chimes + generated ambient noise
  lib/phrases.ts            companion speech, quotes, nudge lines
  lib/recipes.ts            cooking data: built-in recipes, custom-recipe
                            line-format parser, servings scaler
  lib/insights.ts           pure analytics: weekday focus, mood/focus
                            correlation, money trends, XP levels, recurrence
  lib/time.ts               dates, streaks, formatting
  components/companion.ts   SVG avatars with mood variants
  ui/*.ts                   one renderer per panel (home, focus, tasks,
                            notes, habits, plan, goals, cook, journal,
                            money, insights, calm, vault, settings)
  styles.css                5 themes, compact mode, animations
electron/
  main.ts                   window/tray/shortcut, network block, IPC store
  preload.ts                typed contextBridge (window.companion)
scripts/
  dev-electron.mjs          vite + electron dev launcher
  smoke.mjs                 offline/privacy/build checks
  make-icon.mjs             generates build/icon.png (zero deps)
```

State is a single local store with schema versioning (v1/v2 backups migrate to v3: new sections start empty, built-in recipes/routines/scenes are seeded, older tasks gain default repeat/estimate fields) and defensive
merging; panels re-render on change, while editor typing saves silently
so your cursor never jumps. The Pomodoro state persists its end
timestamp, so a session finishing while the app was closed still logs
correctly on next launch.

## Notes & troubleshooting

- **Transparent mode** recreates the window (Electron limitation) —
  position/size are preserved, and the app saves first so nothing is lost.
- **Notifications** need your explicit grant (Settings → Privacy centre).
  Without it you still get in-app toasts.
- **Vault + backup**: with the vault on *and locked*, an exported backup
  contains ciphertext for task titles, note bodies and vault secrets. Unlock first if you
  want a readable backup.
- **.`npm run package`** uses electron-builder (configured in
  `package.json`); first run downloads builder tooling from npm — that’s
  the *build machine* fetching tools, the resulting app itself never
  touches the network.

No telemetry was harmed in the making of this app, because none exists.

## License

MIT — see [LICENSE](LICENSE). Use it, modify it, ship it; attribution is the only requirement.
The app itself makes no network requests, but running `npm install` does fetch
dev tooling from the npm registry, as noted above.