import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roll, parse, addDie, bumpModifier, DiceError, type Rng } from './dice.ts';

/** Returns the given values in order, so rolls are predictable. */
const fixed = (...values: number[]): Rng => {
  let i = 0;
  return () => values[i++ % values.length];
};

test('sums dice and modifiers', () => {
  const r = roll('2d6+3', fixed(4, 5));
  assert.equal(r.total, 12);
  assert.equal(r.detail, '2d6 [4, 5] + 3');
});

test('handles a bare die, subtraction and several terms', () => {
  assert.equal(roll('d20', fixed(17)).total, 17);
  assert.equal(roll('1d8+1d6-1', fixed(3, 6)).total, 8);
  assert.equal(roll('d%', fixed(42)).total, 42);
});

test('keeps highest for advantage and lowest for disadvantage', () => {
  const adv = roll('2d20kh1+5', fixed(4, 15));
  assert.equal(adv.total, 20);
  assert.equal(adv.detail, '2d20kh1 [(4), 15] + 5');
  assert.equal(roll('2d20kl1', fixed(4, 15)).total, 4);
  assert.equal(roll('4d6kh3', fixed(1, 6, 3, 5)).total, 14);
});

test('counts Shadowrun hits and flags a glitch', () => {
  const r = roll('6d6>=5', fixed(5, 6, 1, 1, 1, 1));
  assert.equal(r.successes, 2);
  assert.equal(r.total, 2);
  assert.equal(r.ones, 4);
  assert.equal(r.glitch, true);

  const clean = roll('4d6>=5', fixed(6, 5, 2, 1));
  assert.equal(clean.glitch, false);
});

test('ignores spaces and case', () => {
  assert.equal(roll(' 2D6 + 1 ', fixed(1, 1)).total, 3);
});

test('rejects nonsense with a readable error', () => {
  assert.throws(() => parse(''), DiceError);
  assert.throws(() => parse('banana'), DiceError);
  assert.throws(() => parse('0d6'), DiceError);
  assert.throws(() => parse('1d1'), DiceError);
  assert.throws(() => parse('2d20kh3'), DiceError);
  assert.throws(() => parse('999d6'), DiceError);
  assert.throws(() => parse('2d6++3'), DiceError);
});

test('default rng stays inside the die', () => {
  for (let i = 0; i < 500; i++) {
    const t = roll('1d6').total;
    assert.ok(t >= 1 && t <= 6);
  }
});

test('builds rolls by tapping dice', () => {
  assert.equal(addDie('', 6), '1d6');
  assert.equal(addDie('1d6', 6), '2d6');
  assert.equal(addDie('2d6', 8), '2d6+1d8');
  assert.equal(addDie('1d20+5', 6), '1d20+1d6+5');
  assert.equal(addDie('1d10', 100), '1d10+1d100');
  assert.equal(addDie('1d100', 10), '1d100+1d10');
});

test('nudges the modifier', () => {
  assert.equal(bumpModifier('', 1), '1d20+1');
  assert.equal(bumpModifier('1d20', 1), '1d20+1');
  assert.equal(bumpModifier('1d20+1', 1), '1d20+2');
  assert.equal(bumpModifier('1d20+1', -1), '1d20');
  assert.equal(bumpModifier('1d20', -2), '1d20-2');
  assert.equal(bumpModifier('2d6', 1), '2d6+1');
  assert.equal(bumpModifier('8d6>=5', 1), '8d6>=5+1');
});
