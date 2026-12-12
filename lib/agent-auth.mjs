import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeAtomic } from './workspaces.mjs';

export const agentAuthKinds = {
  codex: { apiKey: 'OpenAI API anahtarı', accessToken: 'Codex erişim tokenı' },
  claude: { apiKey: 'Anthropic API anahtarı', oauthToken: 'Claude setup-token' },
  antigravity: { apiKey: 'Gemini API anahtarı' },
};

export function agentAuth(dataDir, credentials) {
  let antigravityProfile;

  async function prepareAntigravityProfile() {
    const home = path.resolve(dataDir, 'antigravity-api');
    const profile = path.join(home, '.gemini', 'antigravity-cli');
    const filename = path.join(profile, 'settings.json');
    await mkdir(profile, { recursive: true });
    const saved = await readFile(filename, 'utf8').catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return '{}';
    });
    const settings = JSON.parse(saved);
    if (settings.modelProvider !== 'gemini') await writeAtomic(filename, JSON.stringify({ ...settings, modelProvider: 'gemini' }));
    return home;
  }

  return async function launch(provider) {
    if (!Object.hasOwn(agentAuthKinds, provider)) return;
    const credential = await credentials.credential(provider);
    if (!credential?.enabled) return;
    const { kind, key } = credential;
    const env = { ...process.env };
    const unset = (...names) => {
      for (const name of Object.keys(env)) if (names.includes(process.platform === 'win32' ? name.toUpperCase() : name)) delete env[name];
    };
    if (provider === 'codex') {
      unset('CODEX_API_KEY', 'CODEX_ACCESS_TOKEN', 'OPENAI_API_KEY');
      if (kind === 'accessToken') env.CODEX_ACCESS_TOKEN = key;
    } else if (provider === 'claude') {
      unset('ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDE_CODE_OAUTH_TOKEN',
        'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY');
      env[kind === 'oauthToken' ? 'CLAUDE_CODE_OAUTH_TOKEN' : 'ANTHROPIC_API_KEY'] = key;
    } else {
      antigravityProfile ??= prepareAntigravityProfile().catch((error) => { antigravityProfile = undefined; throw error; });
      const home = await antigravityProfile;
      unset('HOME', 'USERPROFILE', 'GOOGLE_GEMINI_BASE_URL', 'GEMINI_API_KEY');
      env.HOME = home;
      env.USERPROFILE = home;
      env.GEMINI_API_KEY = key;
    }
    return { env, credential };
  };
}
