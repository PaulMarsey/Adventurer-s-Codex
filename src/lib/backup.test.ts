import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BackupError, backupFileName, makeBackup, mergeBackup, parseBackup, type CampaignData } from './backup.ts';

const campaign = (id: string, name = id) => ({ id, name, system: 'dnd5e' as const, tagline: '', createdAt: 0 });
const entity = (id: string, campaignId: string, title = id) =>
  ({
    id,
    campaignId,
    type: 'npc',
    title,
    summary: '',
    body: '',
    fields: [],
    abilities: [],
    tags: [],
    visibility: 'dm',
    createdAt: 0,
    updatedAt: 0,
  }) as CampaignData['entities'][number];
const secret = (id: string, campaignId: string) => ({ id, campaignId, text: id, revealed: false, createdAt: 0 });

const here: CampaignData = {
  campaigns: [campaign('a', 'Lantern Road'), campaign('b', 'Candlewick')],
  entities: [entity('e1', 'a', 'Old Hesk'), entity('e2', 'b')],
  sessions: [],
  secrets: [secret('s1', 'a'), secret('s2', 'b')],
};

test('round-trips through JSON', () => {
  const backup = makeBackup(here, new Date('2026-11-30T10:00:00Z'));
  const parsed = parseBackup(JSON.stringify(backup));
  assert.equal(parsed.campaigns.length, 2);
  assert.equal(parsed.entities.length, 2);
  assert.equal(parsed.exportedAt, '2026-11-30T10:00:00.000Z');
});

test('only includes data for the campaigns being backed up', () => {
  const backup = makeBackup({ ...here, campaigns: [here.campaigns[0]] });
  assert.deepEqual(backup.entities.map((e) => e.id), ['e1']);
  assert.deepEqual(backup.secrets.map((s) => s.id), ['s1']);
});

test('replaces a campaign that already exists and adds new ones', () => {
  const backup = makeBackup({
    campaigns: [campaign('a', 'Lantern Road'), campaign('c', 'Narvald')],
    entities: [entity('e1', 'a', 'Warden Hesk'), entity('e9', 'c')],
    sessions: [],
    secrets: [],
  });
  const merged = mergeBackup(here, backup);
  assert.deepEqual(merged.replaced, ['a']);
  assert.deepEqual(merged.added, ['c']);
  assert.deepEqual(merged.campaigns.map((c) => c.id), ['b', 'a', 'c']);
  // Campaign a now matches the backup: renamed NPC, and its old secret is gone.
  assert.equal(merged.entities.find((e) => e.id === 'e1')?.title, 'Warden Hesk');
  assert.deepEqual(merged.secrets.map((s) => s.id), ['s2']);
  // Campaign b is untouched.
  assert.ok(merged.entities.some((e) => e.id === 'e2'));
});

test('explains what is wrong with a bad file', () => {
  assert.throws(() => parseBackup('not json'), BackupError);
  assert.throws(() => parseBackup('{"hello":1}'), /isn’t an Adventurer’s Codex backup/);
  assert.throws(
    () => parseBackup(JSON.stringify({ ...makeBackup(here), version: 99 })),
    /newer version/,
  );
  assert.throws(() => parseBackup(JSON.stringify({ ...makeBackup(here), campaigns: [] })), /no realms or characters/);
  assert.throws(() => parseBackup(JSON.stringify({ ...makeBackup(here), secrets: 'x' })), /damaged/);
});

test('drops records that point at campaigns not in the file', () => {
  const backup = makeBackup(here);
  backup.entities.push(entity('stray', 'zzz'));
  assert.equal(parseBackup(JSON.stringify(backup)).entities.length, 2);
});

test('names files by date', () => {
  assert.equal(backupFileName(new Date(2026, 10, 3)), 'adventurers-codex-2026-11-03.json');
});

test('version 1 backups still restore, with an empty casebook', () => {
  const v1 = { ...makeBackup(here), version: 1 } as Record<string, unknown>;
  delete v1.ideas;
  delete v1.tables;
  const parsed = parseBackup(JSON.stringify(v1));
  assert.deepEqual(parsed.ideas, []);
  assert.deepEqual(parsed.tables, []);
});

test('casebook ideas and tables travel with their campaign', () => {
  const idea = { id: 'i1', campaignId: 'a', title: 'The Chalk Door', hook: '', truth: '', thread: '', status: 'open' as const, createdAt: 0 };
  const table = { id: 't1', campaignId: 'b', title: 'Next case', die: 100, entries: [], createdAt: 0 };
  const backup = makeBackup({ ...here, campaigns: [here.campaigns[0]], ideas: [idea], tables: [table] });
  assert.deepEqual(backup.ideas.map((i) => i.id), ['i1']);
  assert.deepEqual(backup.tables, []);
  const merged = mergeBackup({ ...here, ideas: [], tables: [table] }, parseBackup(JSON.stringify(backup)));
  assert.deepEqual(merged.ideas.map((i) => i.id), ['i1']);
  assert.deepEqual(merged.tables.map((t) => t.id), ['t1']);
});

test('backups carry your roster of characters and restore it without duplicates', () => {
  const roster = {
    id: 'wyrd', campaignId: '__roster__', type: 'pc' as const, title: 'Wyrd', summary: '', body: '', fields: [], abilities: [],
    tags: [], visibility: 'players' as const, createdAt: 1, updatedAt: 1,
  };
  const data = { campaigns: [], entities: [roster], sessions: [], secrets: [] };
  const backup = parseBackup(JSON.stringify(makeBackup(data)));
  assert.equal(backup.version, 3);
  assert.deepEqual(backup.characters.map((c) => c.title), ['Wyrd']);
  const merged = mergeBackup({ ...data, entities: [{ ...roster, title: 'Old Wyrd' }] }, backup);
  assert.deepEqual(merged.entities.map((e) => e.title), ['Wyrd']);
});
