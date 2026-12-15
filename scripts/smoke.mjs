import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

// Offline/privacy smoke check:
//  1. no runtime dependencies
//  2. CSP present in the built page
//  3. no network APIs anywhere in the source (fetch/XHR/beacon/WebSocket)
//  4. build outputs exist (run `npm run build` first)
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}

const pkg = JSON.parse(readFileSync('package.json', 'utf-8'));
check('zero runtime dependencies', !pkg.dependencies || Object.keys(pkg.dependencies).length === 0);

const html = existsSync('dist/index.html') ? readFileSync('dist/index.html', 'utf-8') : '';
check('built index.html exists', html.length > 0, html ? '' : 'run: npm run build');
check(
  'CSP meta present and restrictive',
  html.includes("default-src 'self'") && html.includes('connect-src'),
  html ? '' : 'no dist/index.html',
);
check('no external script/style origins in CSP', !/https?:\/\/(?!localhost)/.test(html));

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (['.ts', '.js'].includes(extname(p))) out.push(p);
  }
  return out;
}

const netPatterns = [
  /\bfetch\s*\(/,
  /XMLHttpRequest/,
  /sendBeacon/,
  /new\s+WebSocket/,
  /axios/,
];
const offenders = [];
for (const dir of ['src', 'electron']) {
  if (!existsSync(dir)) continue;
  for (const file of walk(dir)) {
    const text = readFileSync(file, 'utf-8');
    for (const pat of netPatterns) {
      if (pat.test(text)) offenders.push(file + ' matches ' + pat);
    }
  }
}
check('no network APIs in src/ or electron/', offenders.length === 0, offenders.join('; '));

check('electron main built', existsSync('dist-electron/electron/main.js'));
check('electron preload built', existsSync('dist-electron/electron/preload.js'));
check('app icon present', existsSync('build/icon.png'));

const bundle = existsSync('dist/assets')
  ? readdirSync('dist/assets').filter((f) => f.endsWith('.js')).map((f) => readFileSync(join('dist/assets', f), 'utf-8')).join('\n')
  : '';
check('built-in recipes integrated (Cook panel)', bundle.includes('Tomato Basil Pasta') && bundle.includes('Fluffy Pancakes'));
check('global search palette in built page', html.includes('id="palette"') && html.includes('id="paletteInput"'));
check('new tabs present (cook/journal/money/vault)', ['cook', 'journal', 'money', 'vault'].every((t) => html.includes('data-tab="' + t + '"')));
check('vault-item secret encryption present', bundle.includes('secretEnc'));
check('goals/insights tabs present', html.includes('data-tab="goals"') && html.includes('data-tab="insights"'));
check('XP levels present', bundle.includes('Level up') && bundle.includes('xpLog'));
check('insights mood/focus correlation present', bundle.includes('Mood &amp; focus'));
check('palette commands present', bundle.includes('Start Pomodoro') || bundle.includes('Pause Pomodoro'));

console.log(failures === 0 ? '\nAll smoke checks passed.' : '\n' + failures + ' check(s) failed.');
process.exit(failures === 0 ? 0 : 1);