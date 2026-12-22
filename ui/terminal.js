import { Terminal } from '/vendor/xterm.mjs';
import { FitAddon } from '/vendor/xterm-fit.mjs';
import { t } from './i18n.js';

export function bindTerminal({ request, query, el, button, icon, option, toast }) {
  const byId = (id) => document.getElementById(id);
  const panel = byId('terminal-panel');
  const toggle = byId('terminal-toggle');
  const content = byId('terminal-content');
  const tabs = byId('terminal-tabs');
  const profile = byId('terminal-profile');
  const add = byId('terminal-add');
  const message = byId('terminal-message');
  const sessions = new Map();
  const selected = new Map();
  let project;
  let profiles;
  let timer;
  let pollVersion = 0;
  let starting = false;
  let theme = {};
  let themeKey;

  const active = () => sessions.get(selected.get(project));
  const route = (id, target = project) => query(id ? `terminal/${id}` : 'terminal', { project: target });

  function send(session, body) {
    session.pending = session.pending.then(() => {
      if (sessions.has(session.id) && session.exitCode === null) {
        return request(route(session.id, session.project), { method: 'POST', body });
      }
    }).catch((error) => { if (sessions.has(session.id)) toast(error.message); });
  }

  function fit() {
    const session = active();
    if (!session || panel.hidden) return;
    const size = session.fitter.proposeDimensions();
    if (!size) return;
    const cols = Math.min(1000, size.cols);
    const rows = Math.min(300, size.rows);
    if (session.terminal.cols === cols && session.terminal.rows === rows) return;
    session.terminal.resize(cols, rows);
    send(session, { cols, rows });
  }

  function select(id, focus = true) {
    selected.set(project, id);
    render();
    if (focus) active()?.terminal.focus();
  }

  function render() {
    const current = [...sessions.values()].filter((session) => session.project === project);
    if (!current.some((session) => session.id === selected.get(project))) selected.set(project, current.at(-1)?.id);
    const session = active();
    for (const item of sessions.values()) item.host.hidden = panel.hidden || item !== session;
    tabs.replaceChildren(...current.map((item) => {
      const name = `${item.name} ${item.number}`;
      const open = button('', `${name} · ${item.cwd}`, name);
      open.setAttribute('aria-pressed', String(item === session));
      open.onclick = () => select(item.id);
      const close = button('icon-button small', t('Terminali kapat · {name}', { name }), icon('x'));
      close.onclick = async () => {
        close.disabled = true;
        try {
          await request(route(item.id, item.project), { method: 'DELETE' });
          forget(item);
          render();
          active()?.terminal.focus();
          refresh();
        } catch (error) { close.disabled = false; toast(error.message); }
      };
      return el('div', `terminal-tab${item === session ? ' active' : ''}${item.exitCode !== null ? ' exited' : ''}`, open, close);
    }));
    message.hidden = !!session;
    if (!session) message.textContent = t(starting ? 'Terminal başlatılıyor…' : profiles?.length === 0 ? 'Kullanılabilir terminal kabuğu yok.' : 'Bir kabuk seç ve + ile terminal aç.');
    profile.disabled = !profiles?.length;
    add.disabled = !profiles?.length || starting;
    if (session && !panel.hidden) {
      if (!session.terminal.element) session.terminal.open(session.host);
      fit();
    }
  }

  function forget(session) {
    sessions.delete(session.id);
    session.terminal.dispose();
    session.host.remove();
  }

  function addOutput(entry, target) {
    let session = sessions.get(entry.id);
    const changed = !session || session.exitCode !== entry.exitCode;
    if (!session) {
      const terminal = new Terminal({ theme, cursorBlink: true, fontFamily: 'Cascadia Mono, Consolas, monospace', fontSize: 13 });
      const fitter = new FitAddon();
      terminal.loadAddon(fitter);
      const host = el('div', 'terminal-instance');
      host.hidden = true;
      content.append(host);
      session = { ...entry, project: target, terminal, fitter, host, pending: Promise.resolve() };
      sessions.set(entry.id, session);
      terminal.onData((input) => {
        for (let index = 0; index < input.length; index += 65536) send(session, { input: input.slice(index, index + 65536) });
      });
    } else if (entry.reset) session.terminal.reset();
    session.offset = entry.offset;
    session.exitCode = entry.exitCode;
    if (entry.output) session.terminal.write(entry.output);
    if (entry.exitCode !== null && (changed || entry.reset)) {
      session.terminal.options.disableStdin = true;
      session.terminal.writeln(`\r\n${t('Terminal kapandı · {code}', { code: entry.exitCode })}`);
    }
    return changed;
  }

  async function poll(version) {
    const target = project;
    const current = [...sessions.values()].filter((session) => session.project === target);
    try {
      const entries = await request(route('read', target), {
        method: 'POST', body: Object.fromEntries(current.map(({ id, offset }) => [id, offset])),
      });
      if (version !== pollVersion) return;
      const ids = new Set(entries.map(({ id }) => id));
      let changed = false;
      for (const session of current) {
        if (!ids.has(session.id)) { forget(session); changed = true; }
      }
      for (const entry of entries) changed = addOutput(entry, target) || changed;
      if (changed) render();
      return entries;
    } finally {
      if (version === pollVersion && !panel.hidden) {
        const running = [...sessions.values()].some((session) => session.project === target && session.exitCode === null);
        timer = setTimeout(() => void poll(version).catch(() => {}), running ? 100 : 1000);
      }
    }
  }

  function refresh() {
    clearTimeout(timer);
    const version = ++pollVersion;
    if (!panel.hidden && project) return poll(version).catch((error) => { if (version === pollVersion) toast(error.message); });
  }

  async function show(visible, focusToggle = false) {
    panel.hidden = !visible;
    toggle.setAttribute('aria-expanded', String(visible));
    render();
    await refresh();
    if (!visible) { if (focusToggle) toggle.focus(); return; }
    if (panel.hidden) return;
    try {
      const previousProfile = profile.value;
      ({ profiles } = await request(route()));
      profile.replaceChildren(...profiles.map(({ id, name }) => option(id, name)));
      if (profiles.some(({ id }) => id === previousProfile)) profile.value = previousProfile;
      render();
    } catch (error) { toast(error.message); }
    if (!panel.hidden) (active()?.terminal ?? profile).focus();
  }

  add.onclick = async () => {
    if (starting || !profile.value) return;
    const target = project;
    starting = true;
    render();
    try {
      const { id } = await request(route(null, target), { method: 'POST', body: {
        profile: profile.value, cols: 80, rows: 24,
      } });
      selected.set(target, id);
      if (project === target) { await refresh(); if (!panel.hidden) active()?.terminal.focus(); }
    } catch (error) { toast(error.message); }
    finally { starting = false; render(); }
  };
  toggle.onclick = () => void show(panel.hidden, true);
  byId('terminal-hide').onclick = () => void show(false, true);
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.code === 'Backquote' && !event.repeat) {
      event.preventDefault();
      event.stopPropagation();
      void show(panel.hidden, true);
    }
  }, { capture: true });
  new ResizeObserver(fit).observe(content);

  return {
    setProject(target) {
      if (project === target) return;
      project = target;
      render();
      refresh();
    },
    refreshLanguage: render,
    refreshTheme() {
      const style = getComputedStyle(panel);
      const background = style.getPropertyValue('--theme-deep').trim();
      const foreground = style.getPropertyValue('--theme-text').trim();
      const cursor = style.getPropertyValue('--theme-accent').trim();
      const key = `${background}/${foreground}/${cursor}`;
      if (key === themeKey) return;
      themeKey = key;
      theme = { background, foreground, cursor, selectionBackground: `${cursor}55` };
      for (const session of sessions.values()) session.terminal.options.theme = theme;
    },
  };
}
