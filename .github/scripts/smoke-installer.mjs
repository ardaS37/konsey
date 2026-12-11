import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, realpath } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const [binary, ...platformFlags] = process.argv.slice(2);
const temporary = await mkdtemp(path.join(os.tmpdir(), 'konsey-installer-'));

async function checkTerminal() {
  const installed = path.dirname(await realpath(binary));
  const nativePackage = path.join(installed, 'resources', 'app.asar.unpacked', 'node_modules', '@lydell', `node-pty-${process.platform}-${process.arch}`);
  const { spawn: spawnTerminal } = createRequire(import.meta.url)(path.join(nativePackage, 'lib', 'index.js'));
  const windows = process.platform === 'win32';
  const shell = windows ? process.env.ComSpec : '/bin/sh';
  const terminal = spawnTerminal(shell, windows ? ['/d', '/q'] : ['-i'], {
    cwd: temporary, env: process.env, name: 'xterm-256color', cols: 80, rows: 24,
  });
  let output = '';
  let exited = false;
  let timeout;
  try {
    await new Promise((resolve, reject) => {
      timeout = setTimeout(() => reject(new Error('The installed terminal did not execute a shell command')), 10000);
      terminal.onData((chunk) => { output = (output + chunk).slice(-5000); });
      terminal.onExit(({ exitCode }) => {
        exited = true;
        if (exitCode === 0 && output.includes('KONSEY_RELEASE_TERMINAL_OK')) resolve();
        else reject(new Error(`The installed terminal check failed with exit code ${exitCode}`));
      });
      terminal.write(windows ? 'echo KONSEY_RELEASE_^TERMINAL_OK\r' : "printf 'KONSEY_RELEASE_%s\\n' TERMINAL_OK\r");
      terminal.write('exit\r');
    });
  } finally {
    clearTimeout(timeout);
    if (!exited) terminal.kill();
  }
}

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
  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.ok(/<title[^>]*>Konsey/.test(await page.text()), 'Konsey document title is missing');
  const workspaceScript = await fetch(new URL('/app.js', url));
  assert.equal(workspaceScript.status, 200);
  const mathStyles = await fetch(new URL('/vendor/katex/katex.min.css', url));
  assert.equal(mathStyles.status, 200);
  assert.match(await mathStyles.text(), /KaTeX_Main/);
  for (const asset of ['/terminal.js', '/vendor/xterm.mjs', '/vendor/xterm-fit.mjs', '/vendor/xterm.css']) {
    const response = await fetch(new URL(asset, url));
    assert.equal(response.status, 200, asset);
    await response.arrayBuffer();
  }
  await checkTerminal();
} finally {
  if (app.pid && app.exitCode === null && app.signalCode === null) app.kill();
  await closed;
}

const result = `Opened the installed Konsey desktop and verified its workspace, math assets and shell execution on ${process.platform}.\n`;
await new Promise((resolve) => process.stdout.write(result, resolve));
// ConPTY can hold a pipe open after the test shell has exited.
process.exit(0);
