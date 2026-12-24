import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const linux = process.platform === 'linux';
const localDataRoot = linux ? os.homedir() : process.env.LOCALAPPDATA || os.homedir();
const xdgDataRoot = process.env.XDG_DATA_HOME;
const dataPath = linux ? path.join(xdgDataRoot && path.isAbsolute(xdgDataRoot) ? xdgDataRoot : path.join(localDataRoot, '.local', 'share'), 'konsey') : path.join(localDataRoot, 'Konsey');
const legacyDataPaths = (linux ? ['Konsey', 'Tezgah', 'Eksen'] : ['Tezgah', 'Eksen']).map((name) => path.join(localDataRoot, name));
export const defaultDataDir = process.env.KONSEY_DATA_DIR || process.env.TEZGAH_DATA_DIR || process.env.EKSEN_DATA_DIR ||
  [dataPath, ...legacyDataPaths].find((candidate) => existsSync(candidate)) || dataPath;
export const mcpConnectionFile = (dataDir = defaultDataDir) => path.join(dataDir, 'council-mcp.json');
