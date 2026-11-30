import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBody, parseInline, stripSecrets, linkTargets, mentions } from './richtext.ts';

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
