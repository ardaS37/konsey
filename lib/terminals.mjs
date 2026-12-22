import { randomUUID } from 'node:crypto';
import { accessSync, constants, statSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { failure } from './workspaces.mjs';

const windows = process.platform === 'win32';
const historyLimit = 256 * 1024;
const maxSessions = 12;

function executable(file) {
  if (!file || !path.isAbsolute(file)) return false;
  try { accessSync(file, constants.X_OK); return statSync(file).isFile(); }
  catch { return false; }
}

function shellProfiles(env) {
  const directories = (env.PATH || '').split(path.delimiter).map((directory) => directory.replace(/^"|"$/g, '')).filter((directory) => path.isAbsolute(directory));
  const search = (name) => directories.map((directory) => path.join(directory, name)).find(executable);
  const colabName = windows ? 'colab.exe' : 'colab';
  const home = windows ? env.USERPROFILE : env.HOME;
  const colab = search(colabName) || [env.UV_TOOL_BIN_DIR, env.PIPX_BIN_DIR, home && path.join(home, '.local', 'bin')]
    .filter((directory) => directory && path.isAbsolute(directory))
    .map((directory) => path.join(directory, colabName)).find(executable);
  if (windows) {
    const system = path.join(env.SystemRoot || 'C:\\Windows', 'System32');
    const installations = [env.ProgramFiles, env['ProgramFiles(x86)']].filter(Boolean);
    return [
      { id: 'pwsh', name: 'PowerShell 7', file: search('pwsh.exe') || installations.map((directory) => path.join(directory, 'PowerShell', '7', 'pwsh.exe')).find(executable), args: ['-NoLogo'] },
      { id: 'powershell', name: 'Windows PowerShell', file: path.join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), args: ['-NoLogo'] },
      { id: 'cmd', name: 'Command Prompt', file: executable(env.ComSpec) ? env.ComSpec : path.join(system, 'cmd.exe'), args: [] },
      { id: 'git-bash', name: 'Git Bash', file: installations.map((directory) => path.join(directory, 'Git', 'bin', 'bash.exe')).find(executable), args: ['--login', '-i'] },
      { id: 'colab', name: 'Google Colab', file: colab, args: ['console'] },
    ].filter(({ file }) => executable(file));
  }

  const profiles = ['bash', 'zsh', 'fish', 'sh', 'pwsh'].map((name) => ({
    id: name, name, file: search(name) || path.join('/bin', name), args: name === 'pwsh' ? ['-NoLogo'] : ['-i'],
  })).filter(({ file }) => executable(file));
  const preferred = env.SHELL;
  const shells = executable(preferred) && !profiles.some(({ id }) => id === path.basename(preferred))
    ? [{ id: 'default', name: path.basename(preferred), file: preferred, args: ['-i'] }, ...profiles]
    : profiles.sort((left, right) => Number(right.id === path.basename(preferred || '')) - Number(left.id === path.basename(preferred || '')));
  if (colab) shells.push({ id: 'colab', name: 'Google Colab', file: colab, args: ['console'] });
  return shells;
}

function validateSize(cols, rows) {
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 2 || cols > 1000 || rows < 1 || rows > 300) {
    throw failure('Geçersiz terminal boyutu.');
  }
}

export function createTerminals() {
  const sessions = new Map();
  let nextNumber = 0;
  let closed = false;

  function remove(session) {
    sessions.delete(session.id);
    if (session.exitCode === null) session.pty.kill();
  }

  return {
    list(project, offsets = {}) {
      return [...sessions.values()].filter((session) => session.project === project).map((session) => {
        const { id, number, name, cwd, exitCode, end, output } = session;
        const start = end - output.length;
        const offset = offsets[id];
        const reset = !Number.isSafeInteger(offset) || offset < start || offset > end;
        return { id, number, name, cwd, exitCode, offset: end, reset, output: reset ? output : output.slice(offset - start) };
      });
    },

    profiles: () => shellProfiles(process.env).map(({ id, name }) => ({ id, name })),

    async start(project, { profile, cols, rows }) {
      validateSize(cols, rows);
      const shell = shellProfiles(process.env).find(({ id }) => id === profile);
      if (!shell) throw failure('Bu terminal kabuğu bulunamadı.', 404);
      if (!(await stat(project.root)).isDirectory()) throw failure('Geçerli bir klasör seç.');
      const { default: pty } = await import('@lydell/node-pty');
      if (closed) throw failure('Konsey kapanıyor.', 409);
      if (sessions.size >= maxSessions) throw failure('En fazla 12 terminal açılabilir.', 409);
      const env = { ...process.env, TERM: 'xterm-256color' };
      if (shell.id === 'git-bash') env.CHERE_INVOKING = '1';
      const terminal = pty.spawn(shell.file, shell.args, { cwd: project.root, env, name: 'xterm-256color', cols, rows });
      const session = {
        id: randomUUID(), number: ++nextNumber, project: project.id, name: shell.name, cwd: project.root,
        pty: terminal, exitCode: null, output: '', end: 0,
      };
      sessions.set(session.id, session);
      terminal.onData((data) => {
        session.end += data.length;
        session.output = (session.output + data).slice(-historyLimit);
      });
      terminal.onExit(({ exitCode }) => { session.exitCode = exitCode; });
      return session.id;
    },

    update(project, id, { input, cols, rows }) {
      const session = sessions.get(id);
      if (!session || session.project !== project) throw failure('Terminal bulunamadı.', 404);
      if (session.exitCode !== null) return;
      if (input !== undefined && (typeof input !== 'string' || input.length > 65536)) throw failure('Geçersiz terminal girdisi.');
      if (cols !== undefined || rows !== undefined) {
        validateSize(cols, rows);
        session.pty.resize(cols, rows);
      }
      if (input) session.pty.write(input);
    },

    stop(project, id) {
      const session = sessions.get(id);
      if (session?.project === project) remove(session);
    },

    close() {
      closed = true;
      for (const session of sessions.values()) {
        try { remove(session); } catch { /* The shell exited before the close request. */ }
      }
    },
  };
}
