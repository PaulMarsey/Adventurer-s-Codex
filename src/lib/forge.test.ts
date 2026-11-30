import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encounterVerdict, FORGE, forgeFor, formatCR, lazyBenchmark, parseCR } from './forge.ts';
import { dieFor, entryFor, parseTable, rollOn, tableToText } from './tables.ts';

test('reads challenge ratings written different ways', () => {
  assert.equal(parseCR('1/2'), 0.5);
  assert.equal(parseCR('CR 1/4'), 0.25);
  assert.equal(parseCR('3'), 3);
  assert.equal(parseCR('2 (450 XP)'), 2);
  assert.equal(parseCR('0'), 0);
  assert.equal(parseCR(''), null);
  assert.equal(parseCR('none'), null);
});

test('Forge of Foes rows match the book', () => {
  assert.equal(FORGE.length, 34);
  assert.deepEqual(forgeFor(1), { cr: 1, label: '1', ac: 12, hp: 33, attackBonus: 5, attacks: 2, damage: 6 });
  assert.equal(forgeFor(0.5).hp, 22);
  assert.equal(forgeFor(30).hp, 666);
  assert.equal(formatCR(0.125), '1/8');
});

test('lazy encounter benchmark', () => {
  // Four level-4 characters: 4 x 4 / 4 = 4 (matches Case 007's prep notes).
  assert.equal(lazyBenchmark([4, 4, 4, 4]), 4);
  assert.equal(lazyBenchmark([4, 4, 4, 4, 4]), 5);
  // Level 5 and up halves instead.
  assert.equal(lazyBenchmark([6, 6, 6, 6]), 12);
  assert.equal(lazyBenchmark([]), 0);
  assert.equal(encounterVerdict(3, 4), 'ok');
  assert.equal(encounterVerdict(5, 4), 'deadly');
  assert.equal(encounterVerdict(0, 4), 'none');
});

test('parses d100 tables in several layouts', () => {
  const entries = parseTable(['01 The Sourdough', '02–05: The Pigeon', '6-10 | Umbrella', 'Untitled follow-on'].join('\n'));
  assert.deepEqual(entries, [
    { from: 1, to: 1, text: 'The Sourdough' },
    { from: 2, to: 5, text: 'The Pigeon' },
    { from: 6, to: 10, text: 'Umbrella' },
    { from: 11, to: 11, text: 'Untitled follow-on' },
  ]);
  assert.equal(dieFor(entries), 12);
  assert.equal(entryFor(entries, 4)?.text, 'The Pigeon');
  assert.equal(rollOn(entries, 12, () => 7).entry?.text, 'Umbrella');
  assert.equal(tableToText(entries.slice(0, 2), 100), '01 The Sourdough\n02–05 The Pigeon');
});

test('a numbered list of 100 needs a d100', () => {
  const text = Array.from({ length: 100 }, (_, i) => `${String(i + 1).padStart(2, '0')} Case ${i + 1}`).join('\n');
  const entries = parseTable(text);
  assert.equal(entries.length, 100);
  assert.equal(dieFor(entries), 100);
  assert.equal(entryFor(entries, 100)?.text, 'Case 100');
});
