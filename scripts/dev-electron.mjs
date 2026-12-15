import { spawn } from 'node:child_process';

// Dev launcher: start Vite, wait until it answers, then start Electron
// pointing at it. No extra dev dependencies required.
const DEV_URL = 'http://127.0.0.1:5173';
const isWin = process.platform === 'win32';

const vite = spawn(isWin ? 'npx.cmd' : 'npx', ['vite', '--host', '127.0.0.1', '--port', '5173', '--strictPort'], {
  stdio: 'inherit',
  shell: false,
});

let electron = null;

async function waitForVite() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(DEV_URL + '/');
      if (res.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function shutdown(code = 0) {
  try {
    vite.kill();
  } catch {
    /* ignore */
  }
  try {
    electron?.kill();
  } catch {
    /* ignore */
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

vite.on('exit', (code) => {
  if (code !== null && code !== 0 && !electron) shutdown(code);
});

const ready = await waitForVite();
if (!ready) {
  console.error('Vite did not start in time.');
  shutdown(1);
}

let electronPath;
try {
  electronPath = (await import('electron')).default;
} catch {
  console.error('Electron is not installed. Run: npm install');
  shutdown(1);
}

electron = spawn(electronPath, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: DEV_URL },
});

electron.on('exit', (code) => shutdown(code ?? 0));