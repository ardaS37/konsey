import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const [binary, ...platformFlags] = process.argv.slice(2);
const temporary = await mkdtemp(path.join(os.tmpdir(), 'konsey-installer-'));
const profile = path.join(temporary, 'profile');
const app = spawn(binary, [
  '--headless', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${profile}`, ...platformFlags,
], {
  env: { ...process.env, KONSEY_DATA_DIR: path.join(temporary, 'workspace') },
  stdio: ['ignore', 'ignore', 'pipe'],
  windowsHide: true,
});
const closed = new Promise((resolve) => app.once('close', resolve));
let log = '';
app.stderr.setEncoding('utf8').on('data', (chunk) => { log = (log + chunk).slice(-5000); });
let launchError;
app.on('error', (error) => { launchError = error; });

try {
  let workbench;
  for (let attempt = 0; attempt < 120 && !workbench; attempt++) {
    if (launchError || app.exitCode !== null || app.signalCode !== null) break;
    try {
      const [port] = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n');
      const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      workbench = pages.find(({ type, url }) => type === 'page' && url.startsWith('http://127.0.0.1:'));
    } catch {
      // The app has not finished opening its Electron window.
    }
    if (!workbench) await delay(250);
  }
  if (launchError) throw launchError;
  assert.ok(workbench, `The installed Konsey window did not open.\n${log}`);

  const url = new URL(workbench.url);
  const state = await fetch(new URL('/api/state', url), { headers: { 'X-Tezgah-Token': url.hash.slice(1) } });
  assert.equal(state.status, 200);
  assert.equal((await state.json()).platform, process.platform);
  const page = await fetch(url);
  assert.ok(/<title[^>]*>Konsey/.test(await page.text()), 'Konsey document title is missing');
  const mathStyles = await fetch(new URL('/vendor/katex/katex.min.css', url));
  assert.equal(mathStyles.status, 200);
  assert.match(await mathStyles.text(), /KaTeX_Main/);
  console.log(`Opened the installed Konsey desktop and verified its local workspace and math assets on ${process.platform}.`);
} finally {
  if (app.pid && app.exitCode === null && app.signalCode === null) app.kill();
  await closed;
}
