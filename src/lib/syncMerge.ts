import type { Campaign, CaseIdea, Entity, RandomTable, Secret, Session, Tombstones } from './types.ts';

/**
 * Keeping the same realms on every device.
 *
 * Every record carries the time it last changed, and deletions leave a
 * tombstone. Merging two copies keeps, for each id, whichever copy changed
 * last, then drops anything deleted after its last change. Merging is
 * symmetric, so devices agree whatever order they sync in.
 */

export const SYNC_KEYS = ['campaigns', 'entities', 'sessions', 'secrets', 'ideas', 'tables'] as const;
export type SyncKey = (typeof SYNC_KEYS)[number];

export interface SyncData {
  campaigns: Campaign[];
  entities: Entity[];
  sessions: Session[];
  secrets: Secret[];
  ideas: CaseIdea[];
  tables: RandomTable[];
  deleted: Tombstones;
}

type Stamped = { id: string; createdAt?: number; updatedAt?: number };

export const stampOf = (r: Stamped) => r.updatedAt ?? r.createdAt ?? 0;

export const emptySyncData = (): SyncData => ({
  campaigns: [],
  entities: [],
  sessions: [],
  secrets: [],
  ideas: [],
  tables: [],
  deleted: {},
});

/**
 * Stamp the records an update changed, and leave tombstones for the ones it removed.
 * `prev` is the state before the update; `next` is the partial state the update returns.
 */
export function stampChanges<S extends Partial<SyncData>>(prev: Partial<SyncData>, next: S, now: number): S {
  let out: S = next;
  let deleted: Tombstones | null = null;
  for (const key of SYNC_KEYS) {
    const after = next[key] as Stamped[] | undefined;
    const before = prev[key] as Stamped[] | undefined;
    if (!after || after === before) continue;
    const old = new Map((before ?? []).map((r) => [r.id, r]));
    let changed = false;
    const stamped = after.map((r) => {
      const was = old.get(r.id);
      old.delete(r.id);
      // Untouched, or the update already stamped it itself.
      if (was === r || (was && was.updatedAt !== r.updatedAt)) return r;
      changed = true;
      return { ...r, updatedAt: Math.max(now, stampOf(r) + 1) };
    });
    if (changed) out = { ...out, [key]: stamped };
    if (old.size) {
      deleted = deleted ?? { ...(prev.deleted ?? {}) };
      for (const id of old.keys()) deleted[id] = now;
    }
  }
  return deleted ? { ...out, deleted } : out;
}

/** Merge two copies. `fromRemote` lists ids whose remote copy won, so they can be brought onto this device. */
export function mergeSyncData(local: SyncData, remote: SyncData): { merged: SyncData; fromRemote: Set<string> } {
  const deleted: Tombstones = { ...local.deleted };
  for (const [id, at] of Object.entries(remote.deleted ?? {})) deleted[id] = Math.max(deleted[id] ?? 0, at);
  const fromRemote = new Set<string>();
  const merged = { deleted } as SyncData;
  for (const key of SYNC_KEYS) {
    const byId = new Map<string, Stamped>();
    for (const r of local[key] as Stamped[]) byId.set(r.id, r);
    for (const r of (remote[key] ?? []) as Stamped[]) {
      const mine = byId.get(r.id);
      if (!mine || stampOf(r) > stampOf(mine)) {
        byId.set(r.id, r);
        fromRemote.add(r.id);
      }
    }
    const kept = [...byId.values()].filter((r) => !(deleted[r.id] !== undefined && deleted[r.id] >= stampOf(r)));
    (merged as unknown as Record<SyncKey, Stamped[]>)[key] = kept;
  }
  return { merged, fromRemote };
}

/** A stable form for comparing and uploading: records sorted by id. */
export function canonical(data: SyncData): SyncData {
  const out = { deleted: Object.fromEntries(Object.entries(data.deleted).sort(([a], [b]) => (a < b ? -1 : 1))) } as SyncData;
  for (const key of SYNC_KEYS) {
    (out as unknown as Record<SyncKey, Stamped[]>)[key] = [...(data[key] as Stamped[])].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  return out;
}

export const SYNC_FORMAT = 'adventurers-codex-sync';
export const SYNC_VERSION = 1;

export function snapshotText(data: SyncData, device: string, now: Date = new Date()): string {
  return JSON.stringify({ format: SYNC_FORMAT, version: SYNC_VERSION, savedAt: now.toISOString(), device, ...canonical(data) });
}

/** The records in a snapshot file, ignoring when and where it was saved. */
export function dataText(data: SyncData): string {
  return JSON.stringify(canonical(data));
}

export function parseSnapshot(text: string): SyncData {
  const raw = JSON.parse(text) as Partial<SyncData> & { format?: string; version?: number };
  if (raw.format !== SYNC_FORMAT) throw new Error('That file in the repo isn’t an Adventurer’s Codex sync file.');
  if ((raw.version ?? 0) > SYNC_VERSION) throw new Error('A newer version of the Codex saved this. Update the app on this device.');
  const data = emptySyncData();
  for (const key of SYNC_KEYS) {
    const list = raw[key];
    (data as unknown as Record<SyncKey, unknown[]>)[key] = Array.isArray(list) ? list : [];
  }
  data.deleted = raw.deleted && typeof raw.deleted === 'object' ? raw.deleted : {};
  return data;
}

/** A short content hash (two FNV-1a passes) naming portrait files, so each image uploads once. */
export function hashText(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x5bd1e995);
    h2 ^= h2 >>> 15;
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0') + text.length.toString(36);
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** UTF-8 text to base64, in plain JavaScript so it behaves the same on every platform. */
export function textToBase64(text: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let c = text.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length) {
      const d = text.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return out;
}

/** Base64 (as GitHub sends it, with line breaks) back to UTF-8 text. */
export function base64ToText(b64: string): string {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) | ((B64.indexOf(clean[i + 2] ?? 'A') & 63) << 6) | (B64.indexOf(clean[i + 3] ?? 'A') & 63);
    bytes.push((n >> 16) & 255);
    if (i + 2 < clean.length) bytes.push((n >> 8) & 255);
    if (i + 3 < clean.length) bytes.push(n & 255);
  }
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    let c: number;
    if (b < 0x80) {
      c = b;
      i += 1;
    } else if (b < 0xe0) {
      c = ((b & 31) << 6) | (bytes[i + 1] & 63);
      i += 2;
    } else if (b < 0xf0) {
      c = ((b & 15) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63);
      i += 3;
    } else {
      c = ((b & 7) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63);
      i += 4;
    }
    out += String.fromCodePoint(c);
  }
  return out;
}
