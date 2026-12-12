import { Readable } from 'node:stream';
import { createInterface } from 'node:readline';
import { translate } from '../ui/i18n.js';

export const apiProviders = {
  deepseek: { name: 'DeepSeek', url: 'https://api.deepseek.com' },
  perplexity: { name: 'Perplexity', url: 'https://api.perplexity.ai/orchestrator/v1' },
  refuseless: { name: 'Refuseless', url: 'https://api.refuseless.com/v1' },
  gemini: { name: 'Google AI Studio', url: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  ollama: { name: 'Ollama', url: 'http://127.0.0.1:11434/v1', local: true },
  lmstudio: { name: 'LM Studio', url: 'http://127.0.0.1:1234/v1', local: true },
};

function geminiEfforts(model) {
  const standard = ['low', 'medium', 'high'];
  if (/^gemini-4-(?:hydrogen|neon)(?:-|$)/.test(model)) return [...standard, 'xhigh'];
  if (/^gemini-4(?:[.-]|$)/.test(model)) return standard;
  if (/^gemini-3(?:\.\d+)?-flash(?:-|$)/.test(model)) return ['minimal', ...standard];
  if (/^gemini-2\.5-flash(?:-|$)/.test(model)) return ['none', ...standard];
  if (/^gemini-2\.5-pro(?:-|$)/.test(model)) return standard;
  return [];
}

async function request(provider, route, key, options, endpoint) {
  const response = await fetch(`${endpoint || apiProviders[provider].url}/${route}`, {
    ...options, redirect: 'error', headers: { ...(key && { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw Object.assign(new Error([401, 403].includes(response.status) ? 'API anahtarı reddedildi veya erişim izni eksik.' : 'Model API isteği başarısız oldu ({status}).'), { status: response.status });
  }
  return response;
}

export async function apiCatalog(provider, key, endpoint) {
  if (!key && !apiProviders[provider].local) return { status: 'login', models: [], source: 'api' };
  try {
    const response = await request(provider, 'models', key, { signal: AbortSignal.timeout(12_000) }, endpoint);
    const data = await response.json();
    const entries = Array.isArray(data.data) ? data.data : [];
    const models = new Map();
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') continue;
      const gemini = provider === 'gemini';
      const { id: rawId, name, input_modalities: inputs } = entry;
      if (typeof rawId !== 'string') continue;
      const id = gemini ? rawId.replace(/^models\//, '') : rawId;
      if (!/^[a-zA-Z0-9_.:/-]{1,220}$/.test(id) || /embedding|rerank/i.test(id) || models.has(id)) continue;
      if (gemini && (!/^gemini-/i.test(id) || /(?:tts|image|robotics|native-audio|live|computer-use)/i.test(id))) continue;
      models.set(id, { id, name: typeof name === 'string' ? name : id, efforts: gemini ? geminiEfforts(id) : [],
        supportsVision: Array.isArray(inputs) ? inputs.includes('image') : gemini, isDefault: models.size === 0 });
    }
    return { status: models.size ? 'ready' : 'unknown', models: [...models.values()], source: 'api' };
  } catch (error) {
    return { status: [401, 403].includes(error.status) ? 'login' : 'unknown', models: [], source: 'api' };
  }
}

export async function runApiProvider({ provider, launch, prompt, conversation = [], model, effort, mode, signal, emit, image, photos, goal, locale }) {
  if (!launch?.apiKey && !apiProviders[provider].local) throw new Error('Ayarlar → API bağlantıları bölümünden anahtar ekle.');
  if (!model) throw new Error('Önce sağlayıcı menüsünden bir model seç.');
  const reasoning = provider === 'gemini' && effort;
  if (reasoning && !geminiEfforts(model).includes(effort)) throw new Error('Bu Gemini modeli seçilen düşünme seviyesini sunmuyor.');
  const text = goal ? translate(locale, 'Görev hedefi: {goal}\n\n{prompt}', { goal, prompt }) : prompt;
  const visuals = [...(image ? [{ mimeType: 'image/png', data: image }] : []), ...(photos ?? [])];
  const content = visuals.length ? [{ type: 'text', text }, ...visuals.map(({ mimeType, data }) => ({ type: 'image_url', image_url: { url: `data:${mimeType};base64,${data}` } }))] : text;
  const messages = [...(mode === 'plan' ? [{ role: 'system', content: 'Return a plan for the task. Describe the steps and decisions.' }] : []), ...conversation, { role: 'user', content }];
  const streamSignal = AbortSignal.any([signal, AbortSignal.timeout(300_000)]);
  emit('stage', { stage: 'waiting' });
  let response;
  try {
    response = await request(provider, 'chat/completions', launch.apiKey, { method: 'POST', signal: streamSignal,
      body: JSON.stringify({ model, messages, ...(reasoning ? { reasoning_effort: effort } : {}), stream: true,
        ...(!apiProviders[provider].local && { stream_options: { include_usage: true } }) }) }, launch?.endpoint);
  } catch (error) {
    if (signal.aborted) return 'cancelled';
    throw new Error(error.status ? translate(locale, error.message, { status: error.status }) : 'Model API bağlantısı kurulamadı.');
  }
  const emitText = (text) => emit('text', { text, ...(mode === 'plan' ? { channel: 'plan' } : {}) });
  const reportUsage = (usage) => {
    if (Number.isFinite(usage?.prompt_tokens)) emit('context', { used: usage.prompt_tokens, capacity: null });
    if (usage?.cost?.currency === 'USD' && Number.isFinite(usage.cost.amount) && usage.cost.amount >= 0) emit('cost', { amount: usage.cost.amount, currency: 'USD' });
  };
  if (response.headers.get('content-type')?.includes('application/json')) {
    const json = await response.json();
    if (typeof json.choices?.[0]?.message?.content !== 'string') throw new Error('Model API yanıtı eksik.');
    emitText(json.choices[0].message.content);
    reportUsage(json.usage);
    return 'completed';
  }
  const input = Readable.fromWeb(response.body);
  const lines = createInterface({ input, crlfDelay: Infinity });
  let finished = false;
  try {
    for await (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const chunk = line.slice(5).trim();
      if (chunk === '[DONE]') { finished = true; break; }
      let event;
      try { event = JSON.parse(chunk); } catch { continue; }
      if (event.error) throw new Error('Model API yanıtı eksik.');
      const choice = event.choices?.[0];
      if (typeof choice?.delta?.content === 'string') emitText(choice.delta.content);
      if (choice?.finish_reason) finished = true;
      reportUsage(event.usage);
    }
  } finally {
    lines.close();
    input.destroy();
  }
  if (signal.aborted) return 'cancelled';
  if (!finished) throw new Error('Model API yanıtı eksik.');
  return 'completed';
}
