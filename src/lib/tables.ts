import type { TableEntry } from './types';

/**
 * Random tables written one entry per line:
 *
 *   01 The Sourdough with a Second Shadow — Nell's starter grows hand-shaped loaves.
 *   02–05: The Clockwork Pigeon
 *   6-10 | The Thing in the Umbrella Stand
 *
 * Lines without a number continue the numbering from the previous entry.
 */
export function parseTable(text: string): TableEntry[] {
  const entries: TableEntry[] = [];
  let next = 1;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?\s*[:|.)\-–—]?\s+(.*)$/.exec(line);
    if (m) {
      // On a d100 table "00" means 100.
      const num = (s: string) => (s.length >= 2 && /^0+$/.test(s) ? 100 : Number(s));
      const from = num(m[1]);
      const to = m[2] !== undefined ? num(m[2]) : from;
      entries.push({ from, to: Math.max(from, to), text: m[3].trim() });
      next = Math.max(from, to) + 1;
    } else {
      entries.push({ from: next, to: next, text: line });
      next += 1;
    }
  }
  return entries;
}

export function tableToText(entries: TableEntry[], die: number): string {
  const width = String(die).length >= 3 ? 2 : 1;
  const pad = (n: number) => String(n).padStart(width, '0');
  return entries.map((e) => `${e.from === e.to ? pad(e.from) : `${pad(e.from)}–${pad(e.to)}`} ${e.text}`).join('\n');
}

/** The die that covers a table: the highest number it lists, rounded up to a standard die. */
export function dieFor(entries: TableEntry[]): number {
  const top = entries.reduce((m, e) => Math.max(m, e.to), 0);
  return [4, 6, 8, 10, 12, 20, 100].find((d) => d >= top) ?? top;
}

export function entryFor(entries: TableEntry[], roll: number): TableEntry | undefined {
  return entries.find((e) => roll >= e.from && roll <= e.to);
}

export function rollOn(entries: TableEntry[], die: number, rng: (sides: number) => number = (s) => Math.floor(Math.random() * s) + 1) {
  const roll = rng(die);
  return { roll, entry: entryFor(entries, roll) };
}
