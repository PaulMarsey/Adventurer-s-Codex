import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { portraitFromPortable, portraitToPortable } from './files';
import { appStorage } from './storage';
import { useStore } from './store';
import {
  base64ToText,
  dataText,
  emptySyncData,
  hashText,
  mergeSyncData,
  parseSnapshot,
  snapshotText,
  SYNC_KEYS,
  textToBase64,
  type SyncData,
} from './syncMerge';
import type { Entity } from './types';

/**
 * Sync between your devices through a private GitHub repo.
 *
 * Realms live in one file (codex/realms.json); portraits go in their own files,
 * named by a hash of the image, so each uploads once. The token stays on the
 * device that holds it and is never put in a backup.
 */

const DATA_PATH = 'codex/realms.json';
const PORTRAIT_DIR = 'codex/portraits';
const PORTRAIT_REF = 'sync:';

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error';

interface SyncSettings {
  token: string;
  repo: string;
  branch: string;
  device: string;
  connected: boolean;
  lastSync: number | null;
  status: SyncStatus;
  lastError: string;
  /** Native portraits are files: remember each file's hash so it isn't re-read every sync. */
  portraitHashes: Record<string, string>;
}

const defaultDevice = () =>
  Platform.OS === 'android' ? 'Android phone' : Platform.OS === 'ios' ? 'iPhone or iPad' : 'Web browser';

export const useSync = create<SyncSettings>()(
  persist(
    (): SyncSettings => ({
      token: '',
      repo: '',
      branch: 'main',
      device: defaultDevice(),
      connected: false,
      lastSync: null,
      status: 'off',
      lastError: '',
      portraitHashes: {},
    }),
    {
      name: 'adventurers-codex-sync',
      storage: createJSONStorage(() => appStorage),
      partialize: ({ status: _s, lastError: _e, ...rest }) => rest,
    },
  ),
);

export class SyncError extends Error {}
class Conflict extends Error {}

// ---------------------------------------------------------------- GitHub

async function gh(token: string, path: string, init: RequestInit = {}, accept = 'application/vnd.github+json') {
  let res: Response;
  try {
    res = await fetch(`https://api.github.com${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: accept,
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new SyncError('Couldn’t reach GitHub. You may be offline; it’ll try again when you’re back.');
  }
  if (res.status === 401) throw new SyncError('GitHub didn’t accept the token. It may have expired: make a new one and connect again.');
  if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') {
    throw new SyncError('GitHub is limiting requests for a while. It’ll try again shortly.');
  }
  return res;
}

const repoPath = (repo: string, file: string) =>
  `/repos/${repo}/contents/${file.split('/').map(encodeURIComponent).join('/')}`;

async function readFile(s: SyncSettings, file: string): Promise<{ sha: string; text: string } | null> {
  const q = `?ref=${encodeURIComponent(s.branch)}`;
  const res = await gh(s.token, repoPath(s.repo, file) + q);
  if (res.status === 404) return null;
  if (!res.ok) throw new SyncError(`GitHub couldn’t read ${file} (error ${res.status}). Check the token can read the repo.`);
  const json = (await res.json()) as { sha: string; content?: string; encoding?: string };
  if (json.encoding === 'base64' && json.content) return { sha: json.sha, text: base64ToText(json.content) };
  // Files over 1 MB come back without content; fetch them raw instead.
  const raw = await gh(s.token, repoPath(s.repo, file) + q, {}, 'application/vnd.github.raw+json');
  if (!raw.ok) throw new SyncError(`GitHub couldn’t read ${file} (error ${raw.status}).`);
  return { sha: json.sha, text: await raw.text() };
}

async function writeFile(s: SyncSettings, file: string, text: string, sha: string | undefined, message: string) {
  const res = await gh(s.token, repoPath(s.repo, file), {
    method: 'PUT',
    body: JSON.stringify({ message, content: textToBase64(text), branch: s.branch, ...(sha ? { sha } : {}) }),
  });
  // A stale sha, or a file that appeared since we looked: read again and merge.
  if (res.status === 409 || res.status === 422) throw new Conflict();
  if (res.status === 403 || res.status === 404) {
    throw new SyncError('The token can read the repo but not save to it. Give it Contents: Read and write.');
  }
  if (!res.ok) throw new SyncError(`GitHub couldn’t save ${file} (error ${res.status}).`);
}

async function listPortraits(s: SyncSettings): Promise<Set<string>> {
  const res = await gh(s.token, repoPath(s.repo, PORTRAIT_DIR) + `?ref=${encodeURIComponent(s.branch)}`);
  if (res.status === 404) return new Set();
  if (!res.ok) throw new SyncError(`GitHub couldn’t list portraits (error ${res.status}).`);
  const list = (await res.json()) as { name: string }[];
  return new Set(Array.isArray(list) ? list.map((f) => f.name.replace(/\.txt$/, '')) : []);
}

/** Check the token reaches the repo and the repo is private. Returns its default branch. */
export async function checkRepo(token: string, repo: string): Promise<string> {
  const name = repo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(name)) throw new SyncError('Write the repo as owner/name, for example your-name/codex-data.');
  const res = await gh(token.trim(), `/repos/${name}`);
  if (res.status === 404) throw new SyncError('Couldn’t find that repo. Check the name, and that the token was given access to it.');
  if (!res.ok) throw new SyncError(`GitHub said no (error ${res.status}). Check the token has access to that repo.`);
  const json = (await res.json()) as { private?: boolean; default_branch?: string };
  if (!json.private) {
    throw new SyncError('That repo is public, so anyone could read your realms and secrets. Make it private, or use another repo.');
  }
  return json.default_branch || 'main';
}

/** Whether the repo already holds synced realms. */
export async function repoHasRealms(token: string, repo: string, branch: string): Promise<boolean> {
  const s = { ...useSync.getState(), token, repo, branch };
  return (await readFile(s, DATA_PATH)) !== null;
}

// ---------------------------------------------------------------- syncing

const pick = (state: SyncData): SyncData => ({
  campaigns: state.campaigns,
  entities: state.entities,
  sessions: state.sessions,
  secrets: state.secrets,
  ideas: state.ideas,
  tables: state.tables,
  deleted: state.deleted ?? {},
});

let applying = false;
/** True while a sync is writing into the store, so change watchers can ignore it. */
export const isApplyingSync = () => applying;

async function portraitHash(uri: string, cache: Record<string, string>): Promise<{ hash: string; portable?: string } | null> {
  if (uri.startsWith('data:')) return { hash: hashText(uri), portable: uri };
  if (cache[uri]) return { hash: cache[uri] };
  const portable = await portraitToPortable(uri);
  if (!portable) return null;
  const hash = hashText(portable);
  cache[uri] = hash;
  return { hash, portable };
}

async function syncOnce(replaceLocal: boolean) {
  const settings = useSync.getState();
  const cache = { ...settings.portraitHashes };
  for (let attempt = 0; attempt < 3; attempt++) {
    const file = await readFile(settings, DATA_PATH);
    const remote = file ? parseSnapshot(file.text) : emptySyncData();
    const before = pick(useStore.getState());
    const local = replaceLocal ? emptySyncData() : before;
    const { merged, fromRemote } = mergeSyncData(local, remote);

    // Bring portraits that came from other devices onto this one.
    const byHash = new Map(Object.entries(cache).map(([uri, hash]) => [hash, uri]));
    const entities: Entity[] = [];
    for (const e of merged.entities) {
      if (!fromRemote.has(e.id) || !e.portrait?.startsWith(PORTRAIT_REF)) {
        entities.push(e);
        continue;
      }
      const hash = e.portrait.slice(PORTRAIT_REF.length);
      let uri = byHash.get(hash);
      if (!uri) {
        const pf = await readFile(settings, `${PORTRAIT_DIR}/${hash}.txt`);
        uri = pf ? await portraitFromPortable(pf.text) : undefined;
        if (uri && !uri.startsWith('data:')) {
          cache[uri] = hash;
          byHash.set(hash, uri);
        }
      }
      entities.push({ ...e, portrait: uri });
    }
    let incoming: SyncData = { ...merged, entities };

    // Anything edited on this device while that was happening stays.
    const now = pick(useStore.getState());
    if (SYNC_KEYS.some((k) => now[k] !== before[k]) || now.deleted !== before.deleted) {
      incoming = mergeSyncData(now, incoming).merged;
    }
    if (replaceLocal || dataText(incoming) !== dataText(now)) {
      applying = true;
      try {
        useStore.getState().applySync(incoming);
      } finally {
        applying = false;
      }
    }

    // What the repo should hold: the same records, with portraits as references.
    let uploaded: Set<string> | null = null;
    const outEntities: Entity[] = [];
    for (const e of incoming.entities) {
      if (!e.portrait || e.portrait.startsWith(PORTRAIT_REF)) {
        outEntities.push(e);
        continue;
      }
      const found = await portraitHash(e.portrait, cache);
      if (!found) {
        outEntities.push({ ...e, portrait: undefined });
        continue;
      }
      const remoteHad = remote.entities.find((r) => r.id === e.id)?.portrait === PORTRAIT_REF + found.hash;
      if (!remoteHad) {
        uploaded = uploaded ?? (await listPortraits(settings));
        if (!uploaded.has(found.hash)) {
          const portable = found.portable ?? (await portraitToPortable(e.portrait));
          try {
            await writeFile(settings, `${PORTRAIT_DIR}/${found.hash}.txt`, portable, undefined, `Portrait for ${e.title || 'an entry'}`);
          } catch (err) {
            if (!(err instanceof Conflict)) throw err; // Another device uploaded it first.
          }
          uploaded.add(found.hash);
        }
      }
      outEntities.push({ ...e, portrait: PORTRAIT_REF + found.hash });
    }
    const out: SyncData = { ...incoming, entities: outEntities };
    useSync.setState({ portraitHashes: cache });

    if (file && dataText(out) === dataText(remote)) return;
    try {
      await writeFile(settings, DATA_PATH, snapshotText(out, settings.device), file?.sha, `Sync from ${settings.device}`);
      return;
    } catch (err) {
      if (!(err instanceof Conflict)) throw err;
      // Another device saved in between: read theirs and merge again.
    }
  }
  throw new SyncError('Another device kept saving at the same moment. It’ll try again shortly.');
}

let running: Promise<void> | null = null;
let again = false;
// Set on connecting with "use the synced realms only", so whichever sync runs first honours it.
let pendingReplace = false;

/** Sync now, or straight after the sync that's already running. Never throws; the result lands in useSync. */
export function requestSync(options: { replaceLocal?: boolean } = {}): Promise<void> {
  const s = useSync.getState();
  if (!s.connected || !s.token || !s.repo) return Promise.resolve();
  if (running) {
    if (options.replaceLocal) pendingReplace = true;
    again = true;
    return running;
  }
  if (options.replaceLocal) pendingReplace = true;
  running = (async () => {
    try {
      do {
        again = false;
        const replaceLocal = pendingReplace;
        pendingReplace = false;
        useSync.setState({ status: 'syncing' });
        await syncOnce(replaceLocal);
        useSync.setState({ status: 'idle', lastError: '', lastSync: Date.now() });
      } while (again);
    } catch (err) {
      useSync.setState({ status: 'error', lastError: err instanceof Error ? err.message : 'Sync failed. It’ll try again shortly.' });
      if (options.replaceLocal) pendingReplace = true;
    } finally {
      running = null;
    }
  })();
  return running;
}

export function connectSync(token: string, repo: string, branch: string, device: string, replaceLocal = false) {
  // Before connecting, so the background sync that connecting sets off takes the synced realms only.
  pendingReplace = replaceLocal;
  useSync.setState({
    token: token.trim(),
    repo: repo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, ''),
    branch,
    device: device.trim() || defaultDevice(),
    connected: true,
    status: 'idle',
    lastError: '',
  });
}

/** Stop syncing on this device. Its realms stay; the token is forgotten. */
export function disconnectSync() {
  useSync.setState({ token: '', connected: false, status: 'off', lastError: '', lastSync: null, portraitHashes: {} });
}

export function syncedAgo(at: number | null, now = Date.now()): string {
  if (!at) return 'Not synced yet';
  const mins = Math.round((now - at) / 60000);
  if (mins < 1) return 'Synced just now';
  if (mins < 60) return `Synced ${mins} minute${mins === 1 ? '' : 's'} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Synced ${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `Synced ${new Date(at).toLocaleDateString()}`;
}
