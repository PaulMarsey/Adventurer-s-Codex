import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useStore } from '@/lib/store';
import { isApplyingSync, requestSync, useSync } from '@/lib/sync';
import { SYNC_KEYS } from '@/lib/syncMerge';

const AFTER_EDIT_MS = 20_000;
const WHILE_OPEN_MS = 3 * 60_000;

/**
 * Keeps this device in step with the others: syncs when the app opens, when you come
 * back to it, a little after you stop editing, when you leave, and every few minutes
 * while it's open so changes from another device turn up.
 */
export function SyncAgent() {
  const on = useSync((s) => s.connected && !!s.token && !!s.repo);

  useEffect(() => {
    if (!on) return;
    let editTimer: ReturnType<typeof setTimeout> | undefined;

    const start = () => void requestSync();
    const unhydrated = useStore.persist.hasHydrated() ? (start(), undefined) : useStore.persist.onFinishHydration(start);

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' || state === 'background') void requestSync();
    });

    const unwatch = useStore.subscribe((s, prev) => {
      if (isApplyingSync()) return;
      if (SYNC_KEYS.some((k) => s[k] !== prev[k]) || s.deleted !== prev.deleted) {
        clearTimeout(editTimer);
        editTimer = setTimeout(() => void requestSync(), AFTER_EDIT_MS);
      }
    });

    const tick = setInterval(() => {
      if (AppState.currentState === 'active') void requestSync();
    }, WHILE_OPEN_MS);

    return () => {
      unhydrated?.();
      appState.remove();
      unwatch();
      clearTimeout(editTimer);
      clearInterval(tick);
    };
  }, [on]);

  return null;
}
