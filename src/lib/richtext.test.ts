import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBody, parseInline, plainText, stripSecrets, linkTargets, mentions } from './richtext.ts';

test('parses links with and without labels', () => {
  assert.deepEqual(parseInline('Ask [[Mags Grindle]] or [[The Long Vault|the vault]].'), [
    { kind: 'text', text: 'Ask ' },
    { kind: 'link', target: 'Mags Grindle', label: 'Mags Grindle' },
    { kind: 'text', text: ' or ' },
    { kind: 'link', target: 'The Long Vault', label: 'the vault' },
    { kind: 'text', text: '.' },
  ]);
});

test('parses bold and italic', () => {
  assert.deepEqual(parseInline('**Danger** is *close*'), [
    { kind: 'bold', text: 'Danger' },
    { kind: 'text', text: ' is ' },
    { kind: 'italic', text: 'close' },
  ]);
});

test('splits headings, bullets, paragraphs and secrets', () => {
  const blocks = parseBody(
    ['# History', 'Line one', 'line two', '', '- a bullet', ':::secret', 'She is the Indexer.', ':::', 'After'].join('\n'),
  );
  assert.deepEqual(
    blocks.map((b) => b.kind),
    ['heading', 'para', 'bullet', 'secret', 'para'],
  );
  const secret = blocks[3];
  assert.equal(secret.kind, 'secret');
  if (secret.kind === 'secret') assert.equal(secret.blocks.length, 1);
});

test('strips secrets for player view', () => {
  const body = 'Public.\n:::secret\nHidden [[Thing]].\n:::\nAlso public.';
  const out = stripSecrets(body);
  assert.ok(!out.includes('Hidden'));
  assert.ok(out.includes('Public.'));
  assert.ok(out.includes('Also public.'));
});

test('finds link targets regardless of case and label', () => {
  assert.deepEqual(linkTargets('[[Mags  Grindle]] and [[mags grindle|her]]'), ['mags grindle']);
  assert.equal(mentions('Visit [[The Long Vault|the vault]]', 'the long vault'), true);
  assert.equal(mentions('No links here', 'the long vault'), false);
});

test('read-aloud quotes keep their paragraphs', () => {
  const blocks = parseBody(['Intro', '> “I have had nineteen complaints.”', '>', '> Second paragraph.', 'After'].join('\n'));
  assert.deepEqual(blocks.map((b) => b.kind), ['para', 'quote', 'para']);
  const q = blocks[1];
  if (q.kind === 'quote') {
    assert.equal(q.paragraphs.length, 2);
    assert.equal(q.text, '“I have had nineteen complaints.”\n\nSecond paragraph.');
  }
});

test('tables with and without a separator line', () => {
  const blocks = parseBody(['| PCs | Echoes |', '| --- | --- |', '| 3 | 2 |', '| 4 | 3 |'].join('\n'));
  assert.equal(blocks.length, 1);
  const t = blocks[0];
  assert.equal(t.kind, 'table');
  if (t.kind === 'table') {
    assert.equal(t.header.length, 2);
    assert.equal(t.rows.length, 2);
    assert.deepEqual(t.rows[1][1], [{ kind: 'text', text: '3' }]);
  }
});

test('numbered items, minor headings and links', () => {
  const blocks = parseBody(['### Calming and release', '1. Reconstruct the instruction', '2. Ask the residents'].join('\n'));
  assert.deepEqual(blocks.map((b) => b.kind), ['heading', 'numbered', 'numbered']);
  assert.deepEqual(parseInline('See [Basic Rules](https://www.dndbeyond.com/x) or https://slyflourish.com/lazy.'), [
    { kind: 'text', text: 'See ' },
    { kind: 'url', url: 'https://www.dndbeyond.com/x', label: 'Basic Rules' },
    { kind: 'text', text: ' or ' },
    { kind: 'url', url: 'https://slyflourish.com/lazy', label: 'slyflourish.com/lazy' },
    { kind: 'text', text: '.' },
  ]);
});

test('curly apostrophes match straight ones in links', () => {
  assert.equal(mentions('Visit [[Magdalene ‘Mags’ Grindle]]', "Magdalene 'Mags' Grindle"), true);
  assert.equal(plainText('**Bess** runs [[The Old Hearth Inn|the Hearth]]'), 'Bess runs the Hearth');
});
