import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDescribeMessage, descriptionToNotes, parseDescription } from './describe.ts';

const input = {
  campaign: { name: 'Candlewick', tagline: 'Spooky, whimsical', pitch: 'The Sweepers work for M.A.G.I.K.' },
  place: {
    title: 'Wick & Wattle Chandlery',
    summary: 'An abandoned candle shop',
    details: [{ key: 'Aspects', value: 'wax-slick floor' }, { key: 'Region', value: '' }],
    notes: 'Dusty shelves.\n:::secret\nThe Wick Ledger is in the cellar.\n:::',
  },
  moment: 'tension' as const,
  length: 'short' as const,
  extra: 'It is raining',
};

test('the request includes the place, tone and moment, and marks secrets as DM only', () => {
  const msg = buildDescribeMessage(input);
  assert.match(msg, /Place: Wick & Wattle Chandlery/);
  assert.match(msg, /Campaign pitch:\nThe Sweepers/);
  assert.match(msg, /Aspects: wax-slick floor/);
  assert.doesNotMatch(msg, /Region:/);
  assert.match(msg, /\[DM only, secret:\]\nThe Wick Ledger is in the cellar\.\n\[end of secret\]/);
  assert.match(msg, /Moment: Danger/);
  assert.match(msg, /The GM adds: It is raining/);
  assert.match(msg, /about 60 to 90 words/);
});

test('reads a JSON reply, even with text around it', () => {
  const d = parseDescription('Here you go:\n{"readAloud": "You step in.", "aspects": ["a", "b", "c", 4], "dmNote": "Hidden"}');
  assert.deepEqual(d, { readAloud: 'You step in.', aspects: ['a', 'b', 'c'], dmNote: 'Hidden' });
});

test('falls back to plain text when the reply is not JSON', () => {
  assert.deepEqual(parseDescription('You step into the dark.'), { readAloud: 'You step into the dark.', aspects: [], dmNote: '' });
});

test('saved notes use a read-aloud box and a secret for the DM note', () => {
  const notes = descriptionToNotes({ readAloud: 'One.\n\nTwo.', aspects: [], dmNote: 'Hidden' }, 'First arrival');
  assert.equal(notes, '## Read-aloud: first arrival\n> One.\n>\n> Two.\n\n:::secret\nHidden\n:::');
});
