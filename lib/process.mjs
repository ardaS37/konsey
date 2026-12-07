import { spawn } from 'node:child_process';
import { constants, existsSync, readFileSync, readdirSync, accessSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { translate } from '../ui/i18n.js';

function executableFile(file) {
  try { accessSync(file, constants.X_OK); return statSync(file).isFile(); }
  catch { return false; }
}

function bundledOpenCode(root, binary) {
  const directory = path.join(root, 'ai.opencode.desktop', 'cli');
  try {
    const versions = readdirSync(directory, { withFileTypes: true }).filter((entry) => entry.isDirectory())
      .map((entry) => entry.name).sort((left, right) => right.localeCompare(left, undefined, { numeric: true }));
    return versions.map((version) => path.join(directory, version, binary)).find(executableFile);
  } catch { return undefined; }
}

function museExecutable(directory) {
  try {
    const version = readFileSync(path.join(directory, '.muse-version'), 'utf8').trim();
    if (!/^\d+\.\d+\.\d+-R\d+(?:\.\d+)?$/.test(version)) return;
    const file = path.join(directory, `muse-bin-${version}.exe`);
    if (executableFile(file)) return file;
  } catch { return undefined; }
}

function command(name, env) {
  if (process.platform === 'linux') {
    const home = os.homedir();
    const bins = [...(env?.PATH ?? process.env.PATH ?? '').split(path.delimiter), path.join(home, '.local', 'bin'),
      ...(name === 'opencode' ? [path.join(home, '.opencode', 'bin')] : []),
      ...(name === 'grok' ? [path.join(home, '.grok', 'bin')] : []),
      ...(['opencode', 'copilot'].includes(name) ? [path.join(home, '.bun', 'bin'), path.join(home, '.npm-global', 'bin')] : [])];
    const native = bins.filter((directory) => path.isAbsolute(directory)).map((directory) => path.join(directory, name)).find(executableFile);
    if (native) return [native];
    const xdg = env?.XDG_DATA_HOME ?? process.env.XDG_DATA_HOME;
    const bundled = name === 'opencode' && bundledOpenCode(xdg && path.isAbsolute(xdg) ? xdg : path.join(home, '.local', 'share'), 'opencode-cli');
    return [bundled || name];
  }
  if (process.platform !== 'win32') return [name];
  const directories = (process.env.PATH ?? '').split(path.delimiter).map((entry) => entry.replace(/^"|"$/g, '')).filter(Boolean);
  const { APPDATA, LOCALAPPDATA, USERPROFILE } = process.env;
  const locations = {
    claude: [APPDATA && path.join(APPDATA, 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin'), USERPROFILE && path.join(USERPROFILE, '.local', 'bin')],
    agy: [LOCALAPPDATA && path.join(LOCALAPPDATA, 'agy', 'bin')],
    codex: [LOCALAPPDATA && path.join(LOCALAPPDATA, 'Programs', 'OpenAI', 'Codex', 'bin')],
    grok: [USERPROFILE && path.join(USERPROFILE, '.grok', 'bin')],
    kimi: [USERPROFILE && path.join(USERPROFILE, '.local', 'bin')],
    muse: [LOCALAPPDATA && path.join(LOCALAPPDATA, 'Programs', 'muse')],
    copilot: [LOCALAPPDATA && path.join(LOCALAPPDATA, 'GitHubCopilotCLI'), LOCALAPPDATA && path.join(LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'),
      USERPROFILE && path.join(USERPROFILE, 'scoop', 'shims')],
    opencode: [USERPROFILE && path.join(USERPROFILE, '.opencode', 'bin'), USERPROFILE && path.join(USERPROFILE, '.bun', 'bin'),
      USERPROFILE && path.join(USERPROFILE, 'scoop', 'shims'), LOCALAPPDATA && path.join(LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'),
      LOCALAPPDATA && path.join(LOCALAPPDATA, 'Programs', 'OpenCode')],
  };
  for (const directory of [...directories, ...(locations[name] ?? []).filter(Boolean)]) {
    if (!path.isAbsolute(directory)) continue;
    const candidate = path.join(directory, `${name}.exe`);
    if (existsSync(candidate)) return [candidate];
    const muse = name === 'muse' && museExecutable(directory);
    if (muse) return [muse];
  }
  const npmEntry = {
    codex: ['@openai', 'codex', 'bin', 'codex.js'],
    claude: ['@anthropic-ai', 'claude-code', 'cli.js'],
    copilot: ['@github', 'copilot', 'npm-loader.js'],
    opencode: ['opencode-ai', 'bin', 'opencode'],
  }[name];
  if (npmEntry) {
    const npmDirectories = APPDATA ? [...directories, path.join(APPDATA, 'npm')] : directories;
    const node = process.versions.electron
      ? directories.map((directory) => path.join(directory, 'node.exe')).find((file) => path.isAbsolute(file) && existsSync(file))
      : process.execPath;
    for (const directory of npmDirectories) {
      const script = path.join(directory, 'node_modules', ...npmEntry);
      if (node && path.isAbsolute(script) && existsSync(script)) return [node, script];
    }
  }
  if (name === 'opencode' && APPDATA) {
    const bundled = bundledOpenCode(APPDATA, 'opencode-cli.exe');
    if (bundled) return [bundled];
  }
  return [`${name}.exe`];
}

export function cli(name, args, cwd, { executable, env } = {}) {
  const [file, ...prefix] = executable ? [executable] : command(name, env);
  return spawn(file, [...prefix, ...args], { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
}

export function collect(child, { input, onLine, timeout = 0, signal, keepInputOpen = false } = {}) {
  return new Promise((resolve, reject) => {
    let stdout = '', stderr = '';
    const stop = () => {
      child.kill();
      child.stdout.destroy();
      child.stderr.destroy();
    };
    const timer = timeout && setTimeout(stop, timeout);
    signal?.addEventListener('abort', stop, { once: true });
    if (signal?.aborted) stop();
    child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout = (stdout + chunk).slice(-500_000); });
    child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr = (stderr + chunk).slice(-24_000); });
    if (onLine) createInterface({ input: child.stdout }).on('line', onLine);
    child.stdin.on('error', () => {});
    if (keepInputOpen) {
      if (input !== undefined) child.stdin.write(input);
    } else child.stdin.end(input);
    child.once('error', reject);
    child.once('close', (code) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      resolve({ code, stdout, stderr });
    });
  });
}

export class Rpc {
  constructor(child, { versioned = false, onMessage, onRequest, locale } = {}) {
    this.child = child;
    this.versioned = versioned;
    this.locale = locale;
    this.pending = new Map();
    this.nextId = 0;
    this.closed = false;
    this.done = new Promise((resolve) => { this.finish = resolve; });
    const close = (error) => {
      if (this.closed) return;
      this.closed = true;
      for (const entry of this.pending.values()) entry.reject(error);
      this.pending.clear();
      this.finish(error);
    };
    child.on('error', close);
    child.on('exit', (code) => close(new Error(translate(locale, 'Ajan işlemi kapandı ({reason}).', { reason: code ?? translate(locale, 'durduruldu') }))));
    child.stdin.on('error', close);
    child.stderr.resume();
    createInterface({ input: child.stdout }).on('line', (line) => {
      let message;
      try { message = JSON.parse(line); } catch { return; }
      if (message.method && message.id != null) {
        Promise.resolve().then(() => onRequest?.(message)).then(
          (result) => this.send({ id: message.id, result: result ?? {} }),
          (error) => this.send({ id: message.id, error: { code: -32601, message: error.message } }),
        ).catch(() => {});
      } else if (message.method) {
        onMessage?.(message);
      } else if (this.pending.has(message.id)) {
        const entry = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) entry.reject(Object.assign(new Error(message.error.message || translate(locale, 'Ajan isteği başarısız oldu.')), { code: message.error.code }));
        else entry.resolve(message.result);
      }
    });
  }

  send(message) {
    if (!this.closed && this.child.stdin.writable) {
      this.child.stdin.write(`${JSON.stringify(this.versioned ? { jsonrpc: '2.0', ...message } : message)}\n`);
    }
  }

  request(method, params, timeout = 20_000) {
    if (this.closed) return Promise.reject(new Error(translate(this.locale, 'Ajan bağlantısı kapandı.')));
    const id = ++this.nextId;
    let timer;
    return new Promise((resolve, reject) => {
      if (timeout) timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(translate(this.locale, 'Ajan zamanında yanıt vermedi ({method}).', { method })));
      }, timeout);
      this.pending.set(id, { resolve, reject });
      this.send({ id, method, params });
    }).finally(() => clearTimeout(timer));
  }

  stop() {
    if (this.stopping) return;
    this.stopping = true;
    const child = this.child;
    child.stdin.end();
    const timer = setTimeout(() => {
      child.kill();
      child.stdout.destroy();
      child.stderr.destroy();
    }, 400);
    timer.unref();
    child.once('close', () => clearTimeout(timer));
  }
}
