/**
 * Dice notation parser and roller.
 *
 * Supports:
 *   d20, 2d6+3, 1d8+1d6-1, d%          sums
 *   2d20kh1 / 2d20kl1, 4d6kh3          keep highest / lowest
 *   12d6>=5                             count successes (Shadowrun hits)
 */

export type Rng = (sides: number) => number;

export const defaultRng: Rng = (sides) => Math.floor(Math.random() * sides) + 1;

const MAX_DICE = 200;
const MAX_SIDES = 1000;

interface DiceTerm {
  kind: 'dice';
  sign: 1 | -1;
  count: number;
  sides: number;
  keep?: { mode: 'h' | 'l'; n: number };
  successAt?: number;
}

interface ConstTerm {
  kind: 'const';
  sign: 1 | -1;
  value: number;
}

type Term = DiceTerm | ConstTerm;

export interface RollResult {
  notation: string;
  total: number;
  detail: string;
  /** Set when the roll counts successes (e.g. 12d6>=5). */
  successes?: number;
  /** How many dice showed 1 in a success roll (Shadowrun glitch check). */
  ones?: number;
  /** True when more than half the pool rolled 1s. */
  glitch?: boolean;
}

export class DiceError extends Error {}

const TERM_RE = /^(\d*)d(\d+|%)(?:(kh|kl)(\d+))?(?:>=(\d+))?$/;

export function parse(notation: string): Term[] {
  const cleaned = notation.toLowerCase().replace(/\s+/g, '');
  if (!cleaned) throw new DiceError('Type a roll, like 1d20+5.');
  const parts = cleaned.match(/[+-]?[^+-]+/g);
  if (!parts || parts.join('') !== cleaned) throw new DiceError(`Can't read "${notation}".`);

  return parts.map((raw) => {
    const sign: 1 | -1 = raw.startsWith('-') ? -1 : 1;
    const body = raw.replace(/^[+-]/, '');

    if (/^\d+$/.test(body)) {
      return { kind: 'const', sign, value: Number(body) };
    }

    const m = TERM_RE.exec(body);
    if (!m) throw new DiceError(`Can't read "${body}". Try something like 2d6+3.`);

    const count = m[1] === '' ? 1 : Number(m[1]);
    const sides = m[2] === '%' ? 100 : Number(m[2]);
    if (count < 1 || count > MAX_DICE) throw new DiceError(`Roll between 1 and ${MAX_DICE} dice.`);
    if (sides < 2 || sides > MAX_SIDES) throw new DiceError(`Dice need between 2 and ${MAX_SIDES} sides.`);

    const term: DiceTerm = { kind: 'dice', sign, count, sides };
    if (m[3]) {
      const n = Number(m[4]);
      if (n < 1 || n > count) throw new DiceError(`Can only keep 1 to ${count} of ${count}d${sides}.`);
      term.keep = { mode: m[3] === 'kh' ? 'h' : 'l', n };
    }
    if (m[5]) {
      const t = Number(m[5]);
      if (t < 1 || t > sides) throw new DiceError(`Success target must be 1 to ${sides}.`);
      term.successAt = t;
    }
    return term;
  });
}

export function roll(notation: string, rng: Rng = defaultRng): RollResult {
  const terms = parse(notation);
  let total = 0;
  let successes: number | undefined;
  let ones: number | undefined;
  let pool = 0;
  const pieces: string[] = [];

  terms.forEach((term, i) => {
    const prefix = i === 0 ? (term.sign < 0 ? '−' : '') : term.sign < 0 ? ' − ' : ' + ';

    if (term.kind === 'const') {
      total += term.sign * term.value;
      pieces.push(`${prefix}${term.value}`);
      return;
    }

    const rolls = Array.from({ length: term.count }, () => rng(term.sides));
    const label = `${term.count}d${term.sides}`;

    if (term.successAt !== undefined) {
      const hits = rolls.filter((r) => r >= term.successAt!).length;
      const rolledOnes = rolls.filter((r) => r === 1).length;
      successes = (successes ?? 0) + term.sign * hits;
      ones = (ones ?? 0) + rolledOnes;
      pool += term.count;
      total += term.sign * hits;
      pieces.push(`${prefix}${label}≥${term.successAt} [${rolls.join(', ')}]`);
      return;
    }

    let kept = rolls.map((value, index) => ({ value, index, kept: true }));
    if (term.keep) {
      const order = [...kept].sort((a, b) =>
        term.keep!.mode === 'h' ? b.value - a.value : a.value - b.value,
      );
      const keepIdx = new Set(order.slice(0, term.keep.n).map((d) => d.index));
      kept = kept.map((d) => ({ ...d, kept: keepIdx.has(d.index) }));
    }
    const sum = kept.filter((d) => d.kept).reduce((s, d) => s + d.value, 0);
    total += term.sign * sum;
    const shown = kept.map((d) => (d.kept ? `${d.value}` : `(${d.value})`)).join(', ');
    const keepLabel = term.keep ? `k${term.keep.mode}${term.keep.n}` : '';
    pieces.push(`${prefix}${label}${keepLabel} [${shown}]`);
  });

  const result: RollResult = {
    notation: notation.trim(),
    total,
    detail: pieces.join(''),
  };
  if (successes !== undefined) {
    result.successes = successes;
    result.ones = ones;
    result.glitch = (ones ?? 0) > pool / 2;
  }
  return result;
}

/** Roll 1d20 + bonus for initiative. */
export function rollInitiative(bonus: number, rng: Rng = defaultRng): number {
  return rng(20) + bonus;
}

export function signed(n: number): string {
  return n >= 0 ? `+${n}` : `−${Math.abs(n)}`;
}

/** Add one die to a roll being built, merging with a matching term (1d6 → 2d6). */
export function addDie(expr: string, sides: number): string {
  const e = expr.replace(/\s+/g, '');
  const re = new RegExp(`(^|[+-])(\\d*)d${sides}(?![\\d%])`);
  const m = re.exec(e);
  if (m) {
    const count = (m[2] === '' ? 1 : Number(m[2])) + 1;
    return e.slice(0, m.index) + `${m[1]}${count}d${sides}` + e.slice(m.index + m[0].length);
  }
  // Keep a trailing modifier at the end: 1d20+5 → 1d20+1d6+5.
  const mod = /([+-]\d+)$/.exec(e);
  const head = mod ? e.slice(0, mod.index) : e;
  const tail = mod ? mod[1] : '';
  return head ? `${head}+1d${sides}${tail}` : `1d${sides}${tail}`;
}

/** Nudge the flat modifier of a roll being built: 1d20 → 1d20+1 → 1d20+2. */
export function bumpModifier(expr: string, delta: number): string {
  const e = expr.replace(/\s+/g, '');
  const fmt = (n: number) => (n === 0 ? '' : n > 0 ? `+${n}` : `-${-n}`);
  if (!e) return `1d20${fmt(delta)}`;
  const m = /([+-])(\d+)$/.exec(e);
  if (m) {
    const value = (m[1] === '-' ? -1 : 1) * Number(m[2]) + delta;
    return `${e.slice(0, m.index)}${fmt(value)}`;
  }
  return `${e}${fmt(delta)}`;
}
