import { createStore, del, get, set } from 'idb-keyval';
import type { StateStorage } from 'zustand/middleware';

/**
 * Web storage. IndexedDB holds far more than localStorage's ~5 MB, which
 * matters once campaigns have portraits. A BroadcastChannel tells other
 * windows (the table screen on a TV) when the data changes.
 */

const db = typeof indexedDB === 'undefined' ? null : createStore('adventurers-codex', 'state');
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('adventurers-codex');

// The last value this window read or wrote. Skipping identical writes stops
// two windows from endlessly re-saving each other's changes.
let last: string | null = null;
let askedToPersist = false;

function local(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Ask the browser not to clear our data under storage pressure (installed app only). */
function persistIfInstalled() {
  if (askedToPersist) return;
  askedToPersist = true;
  try {
    if (globalThis.matchMedia?.('(display-mode: standalone)').matches) {
      void navigator.storage?.persist?.();
    }
  } catch {
    // Not supported: data is still saved, just without the extra protection.
  }
}

export const appStorage: StateStorage = {
  async getItem(name) {
    if (!db) return (last = local()?.getItem(name) ?? null);
    let value = (await get<string>(name, db)) ?? null;
    if (value === null) {
      // Earlier versions saved to localStorage. Move that data across once.
      const legacy = local()?.getItem(name) ?? null;
      if (legacy !== null) {
        await set(name, legacy, db);
        local()?.removeItem(name);
        value = legacy;
      }
    }
    last = value;
    return value;
  },

  async setItem(name, value) {
    if (value === last) return;
    last = value;
    if (db) await set(name, value, db);
    else local()?.setItem(name, value);
    persistIfInstalled();
    channel?.postMessage(name);
  },

  async removeItem(name) {
    last = null;
    if (db) await del(name, db);
    local()?.removeItem(name);
    channel?.postMessage(name);
  },
};

export function onExternalChange(listener: () => void): () => void {
  if (!channel) return () => {};
  const handler = () => listener();
  channel.addEventListener('message', handler);
  return () => channel.removeEventListener('message', handler);
}
