import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import path from 'node:path';
import { Transform, Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const repo = 'ardaS37/konsey';
const github = `https://github.com/${repo}/releases`;
const versionPattern = /^v?(\d+)\.(\d+)\.(\d+)$/;

export async function findUpdate(fetch, current, packageType) {
  const installed = versionPattern.exec(current);
  if (!installed) return null;
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    signal: AbortSignal.timeout(10_000), redirect: 'error',
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!response.ok) throw new Error('Güncelleme denetimi başarısız oldu.');
  const release = await response.json();
  const latest = versionPattern.exec(release.tag_name);
  if (!latest || release.draft || release.prerelease) return null;
  const difference = latest.slice(1).map((part, index) => Number(part) - Number(installed[index + 1])).find(Boolean);
  if (!(difference > 0)) return null;
  const version = latest.slice(1).join('.');
  const tag = `v${version}`;
  const names = { exe: `Konsey-Setup-${version}-x64.exe`, deb: `Konsey-${version}-amd64.deb`, rpm: `Konsey-${version}-x86_64.rpm` };
  const name = names[packageType];
  const installer = name && release.assets?.some((asset) => asset.name === name) &&
    release.assets?.some((asset) => asset.name === 'SHA256SUMS.txt') ? name : '';
  return { version, url: `${github}/tag/${tag}`, downloads: `${github}/download/${tag}`, installer };
}

export async function downloadInstaller(fetch, update, tempDir) {
  const checksums = await fetch(`${update.downloads}/SHA256SUMS.txt`, { signal: AbortSignal.timeout(20_000) });
  if (!checksums.ok) throw new Error('Güncelleme indirilemedi veya doğrulanamadı.');
  const hashes = (await checksums.text()).split(/\r?\n/);
  const checksum = hashes.map((line) => /^([a-f0-9]{64}) [ *](.+)$/i.exec(line)).find((entry) => entry?.[2] === update.installer)?.[1];
  if (!checksum) throw new Error('Güncelleme indirilemedi veya doğrulanamadı.');
  const folder = await mkdtemp(path.join(tempDir, 'konsey-update-'));
  const filename = path.join(folder, update.installer);
  const hash = createHash('sha256');
  try {
    const response = await fetch(`${update.downloads}/${update.installer}`, { signal: AbortSignal.timeout(300_000) });
    if (!response.ok || !response.body) throw new Error('Güncelleme indirilemedi veya doğrulanamadı.');
    await pipeline(Readable.fromWeb(response.body), new Transform({
      transform(chunk, _encoding, callback) { hash.update(chunk); callback(null, chunk); },
    }), createWriteStream(filename, { flags: 'wx' }));
    if (hash.digest('hex') !== checksum.toLowerCase()) throw new Error('Güncelleme indirilemedi veya doğrulanamadı.');
    return filename;
  } catch (error) {
    await rm(filename, { force: true }).catch(() => {});
    await rmdir(folder).catch(() => {});
    throw error;
  }
}
