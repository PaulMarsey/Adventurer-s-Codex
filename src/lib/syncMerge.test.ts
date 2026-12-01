import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  base64ToText,
  dataText,
  emptySyncData,
  hashText,
  mergeSyncData,
  parseSnapshot,
  snapshotText,
  stampChanges,
  textToBase64,
  type SyncData,
} from './syncMerge.ts';
import type { Session } from './types.ts';

const session = (id: string, title: string, createdAt: number, updatedAt?: number): Session => ({
  id,
  campaignId: 'c1',
  number: 1,
  title,
  date: '',
  status: 'played',
  characterNotes: {},
  strongStart: '',
  scenes: [],
  secretIds: [],
  locationIds: [],
  npcIds: [],
  monsterIds: [],
  encounterNotes: '',
  rewards: [],
  recap: '',
  createdAt,
  ...(updatedAt ? { updatedAt } : {}),
});

const data = (patch: Partial<SyncData>): SyncData => ({ ...emptySyncData(), ...patch });

test('an update stamps only the records it changed', () => {
  const a = session('a', 'One', 10);
  const b = session('b', 'Two', 10);
  const next = stampChanges({ sessions: [a, b] }, { sessions: [a, { ...b, title: 'Two, again' }] }, 500);
  assert.equal(next.sessions![0], a);
  assert.equal(next.sessions![1].updatedAt, 500);
  assert.equal(next.deleted, undefined);
});

test('a new record is stamped and a removed one leaves a tombstone', () => {
  const a = session('a', 'One', 10);
  const next = stampChanges({ sessions: [a], deleted: { old: 1 } }, { sessions: [session('n', 'New', 400)] }, 500);
  assert.equal(next.sessions![0].updatedAt, 500);
  assert.deepEqual(next.deleted, { old: 1, a: 500 });
});

test('a record the update stamped itself is left alone', () => {
  const a = session('a', 'One', 10, 20);
  const next = stampChanges({ sessions: [a] }, { sessions: [{ ...a, title: 'x', updatedAt: 450 }] }, 500);
  assert.equal(next.sessions![0].updatedAt, 450);
});

test('a stamp never goes backwards, even if a clock is behind', () => {
  const a = session('a', 'One', 10, 900);
  const next = stampChanges({ sessions: [a] }, { sessions: [{ ...a, title: 'later' }] }, 500);
  assert.equal(next.sessions![0].updatedAt, 901);
});

test('merging keeps whichever copy changed last, from either side', () => {
  const local = data({ sessions: [session('a', 'Local edit', 10, 300), session('b', 'Old', 10, 100)] });
  const remote = data({ sessions: [session('a', 'Remote edit', 10, 200), session('b', 'Newer', 10, 250), session('c', 'Only remote', 50)] });
  const { merged, fromRemote } = mergeSyncData(local, remote);
  const titles = Object.fromEntries(merged.sessions.map((s) => [s.id, s.title]));
  assert.deepEqual(titles, { a: 'Local edit', b: 'Newer', c: 'Only remote' });
  assert.deepEqual([...fromRemote].sort(), ['b', 'c']);
});

test('a deletion wins over older copies, but a later edit brings the record back', () => {
  const local = data({ sessions: [session('a', 'A', 10, 100), session('b', 'B', 10, 400)], deleted: {} });
  const remote = data({ sessions: [], deleted: { a: 200, b: 300 } });
  const { merged } = mergeSyncData(local, remote);
  assert.deepEqual(merged.sessions.map((s) => s.id), ['b']);
  assert.deepEqual(merged.deleted, { a: 200, b: 300 });
});

test('merging is the same whichever device syncs first', () => {
  const x = data({ sessions: [session('a', 'X', 10, 300), session('b', 'X', 10, 100)], deleted: { z: 50 } });
  const y = data({ sessions: [session('a', 'Y', 10, 200), session('b', 'Y', 10, 150), session('z', 'Z', 10, 40)] });
  assert.equal(dataText(mergeSyncData(x, y).merged), dataText(mergeSyncData(y, x).merged));
});

test('a snapshot round-trips, and its records compare without the save time', () => {
  const d = data({ sessions: [session('b', 'B', 1), session('a', 'A', 1)], deleted: { q: 3 } });
  const text = snapshotText(d, 'Phone', new Date('2026-12-01T10:00:00Z'));
  const back = parseSnapshot(text);
  assert.deepEqual(back.sessions.map((s) => s.id), ['a', 'b']);
  assert.equal(dataText(back), dataText(d));
  assert.throws(() => parseSnapshot('{"format":"something-else"}'));
});

test('base64 round-trips text with curly quotes and emoji', () => {
  const text = 'Mags’s “Long Vault” 🗝️ — d100\nline two';
  assert.equal(base64ToText(textToBase64(text)), text);
  assert.equal(textToBase64('Man'), 'TWFu');
  assert.equal(textToBase64('Ma'), 'TWE=');
  assert.equal(base64ToText('TWFu\nTWE='.replace('\n', '')), 'ManMa');
});

test('portrait hashes are stable and tell images apart', () => {
  assert.equal(hashText('data:image/png;base64,AAAA'), hashText('data:image/png;base64,AAAA'));
  assert.notEqual(hashText('data:image/png;base64,AAAA'), hashText('data:image/png;base64,AAAB'));
});
