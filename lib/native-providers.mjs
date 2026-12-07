import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { cli, collect } from './process.mjs';
import { getOpenCodeCatalog, runOpenCode } from './opencode.mjs';
import { translate } from '../ui/i18n.js';

export const nativeProviders = {
  grok: { name: 'Grok', cli: 'grok', login: 'grok login', args: ['agent', 'stdio'] },
  kimi: { name: 'Kimi', cli: 'kimi', login: 'kimi login', args: ['acp'] },
  muse: { name: 'Muse', cli: 'muse', login: 'muse login' },
};

export async function nativeCatalog(provider, cwd) {
  if (provider !== 'muse') {
    const catalog = await getOpenCodeCatalog(cwd, { adapter: nativeProviders[provider] });
    if (provider !== 'grok' || catalog.models.length) return catalog;
    const result = await collect(cli('grok', ['models'], cwd), { timeout: 10_000 });
    if (/not authenticated|no auth credentials/i.test(`${result.stdout}\n${result.stderr}`)) return catalog;
    const models = result.stdout.split(/\r?\n/).flatMap((line) => {
      const row = /^\s*([*-])\s+([\w./-]+)(\s+\(default\))?\s*$/.exec(line);
      return row ? [{ id: row[2], name: row[2], isDefault: row[1] === '*' || !!row[3], efforts: [] }] : [];
    });
    return models.length && result.code === 0 ? { status: 'ready', source: 'cli', models } : catalog;
  }
  const result = await collect(cli('muse', ['--version'], cwd), { timeout: 7000 });
  const efforts = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
  const models = [{ id: '', name: 'Varsayılan model', isDefault: true }, { id: 'muse-wonder-1.0', name: 'Muse Wonder 1.0' },
    { id: 'muse-spark-1.3', name: 'Muse Spark 1.3' }].map((model) => ({ ...model, efforts, supportsVision: false }));
  return { status: result.code === 0 ? 'installed' : 'unknown', models: result.code === 0 ? models : [], source: 'cli' };
}

export function runNativeProvider(context) {
  return context.provider === 'muse' ? runMuse(context) : runOpenCode({ ...context, launch: { adapter: nativeProviders[context.provider] } });
}

async function runMuse({ cwd, prompt, model, effort, mode, resume, settings, signal, emit, image, photos, goal, locale }) {
  if (signal.aborted) return 'cancelled';
  if (image || photos?.length) throw new Error('Bu model görsel kabul etmiyor.');
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'konsey-muse-'));
  const file = path.join(scratch, 'prompt.txt');
  const plan = mode === 'plan';
  try {
    const text = goal ? translate(locale, 'Görev hedefi: {goal}\n\n{prompt}', { goal, prompt }) : prompt;
    await writeFile(file, text, { mode: 0o600, flag: 'wx' });
    if (signal.aborted) return 'cancelled';
    const args = ['exec', '--json', '--prompt-file', file];
    if (plan) args.push('--disable-write', '--disable-shell');
    if (!plan && settings.permissions === 'full') args.push('--disable-approval');
    else args.push('--approval-mode', 'on-request', '--approval-judge', settings.permissions === 'auto' && !plan ? 'on' : 'off');
    if (model) args.push('--model', model);
    if (effort) args.push('--reasoning-effort', effort);
    if (resume) args.push('--session-id', resume);
    let sessionId, answer, inputTokens;
    emit('stage', { stage: resume ? 'resuming' : 'waiting' });
    const result = await collect(cli('muse', args, cwd), { signal, onLine(line) {
      let event;
      try { event = JSON.parse(line); } catch { return; }
      if (event.stream?.kind === 'session' && /^[\w.-]{1,200}$/.test(event.stream.id || '')) sessionId = event.stream.id;
      if (event.payload_type === 'run.terminal.completed') answer = event.payload?.text;
      if (event.payload_type === 'run.usage' && Array.isArray(event.payload?.models)) {
        inputTokens = event.payload.models.reduce((total, model) => total + (Number.isFinite(model.input_tokens) ? model.input_tokens : 0), 0);
      }
    } });
    if (signal.aborted) return 'cancelled';
    if (result.code !== 0) throw new Error(/authenticat|login|sign in|missing api key/i.test(result.stderr) ? 'Not logged in' : 'Muse CLI turu tamamlayamadı.');
    if (sessionId) emit('resume', { id: sessionId });
    if (Number.isFinite(inputTokens)) emit('context', { used: inputTokens, capacity: null });
    if (typeof answer !== 'string') throw new Error('Muse CLI yanıtı eksik.');
    emit('text', { text: answer, ...(plan ? { channel: 'plan' } : {}) });
    return 'completed';
  } finally {
    await unlink(file).catch(() => {});
    await rmdir(scratch).catch(() => {});
  }
}
