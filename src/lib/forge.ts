/**
 * Quick monster numbers from Sly Flourish's Forge of Foes, and the lazy
 * encounter benchmark from Return of the Lazy Dungeon Master.
 */

export interface ForgeStats {
  cr: number;
  label: string;
  ac: number;
  hp: number;
  attackBonus: number;
  attacks: number;
  damage: number;
}

// [label, AC, HP, proficient bonus, attacks, damage per attack]
const ROWS: [string, number, number, number, number, number][] = [
  ['0', 10, 3, 2, 1, 2],
  ['1/8', 11, 9, 3, 1, 4],
  ['1/4', 11, 13, 3, 1, 5],
  ['1/2', 12, 22, 4, 2, 4],
  ['1', 12, 33, 5, 2, 6],
  ['2', 13, 45, 5, 2, 9],
  ['3', 13, 65, 5, 2, 12],
  ['4', 14, 84, 6, 2, 14],
  ['5', 15, 95, 7, 3, 12],
  ['6', 15, 112, 7, 3, 14],
  ['7', 15, 130, 7, 3, 16],
  ['8', 15, 136, 7, 3, 18],
  ['9', 16, 145, 8, 3, 22],
  ['10', 17, 155, 9, 4, 16],
  ['11', 17, 165, 9, 4, 18],
  ['12', 17, 175, 9, 4, 19],
  ['13', 18, 184, 10, 4, 21],
  ['14', 19, 196, 11, 4, 22],
  ['15', 19, 210, 11, 5, 19],
  ['16', 19, 229, 11, 5, 22],
  ['17', 20, 246, 12, 5, 21],
  ['18', 21, 266, 13, 5, 23],
  ['19', 21, 285, 13, 5, 24],
  ['20', 21, 300, 13, 5, 26],
  ['21', 22, 325, 14, 5, 30],
  ['22', 23, 350, 15, 5, 34],
  ['23', 23, 375, 15, 5, 37],
  ['24', 23, 400, 15, 5, 41],
  ['25', 24, 430, 16, 5, 44],
  ['26', 25, 460, 17, 5, 48],
  ['27', 25, 490, 17, 5, 52],
  ['28', 25, 540, 17, 5, 55],
  ['29', 26, 600, 18, 5, 59],
  ['30', 27, 666, 19, 5, 62],
];

export const FORGE: ForgeStats[] = ROWS.map(([label, ac, hp, attackBonus, attacks, damage]) => ({
  cr: parseCR(label)!,
  label,
  ac,
  hp,
  attackBonus,
  attacks,
  damage,
}));

/** Read a challenge rating like "1/2", "CR 3", "0.25" or "2 (450 XP)". */
export function parseCR(text: string | undefined | null): number | null {
  if (!text) return null;
  const m = /(\d+)\s*\/\s*(\d+)|(\d+(?:\.\d+)?)/.exec(text.replace(/^\s*cr\s*/i, ''));
  if (!m) return null;
  if (m[1] !== undefined) {
    const d = Number(m[2]);
    return d ? Number(m[1]) / d : null;
  }
  const n = Number(m[3]);
  return Number.isFinite(n) ? n : null;
}

export function formatCR(cr: number): string {
  const row = FORGE.find((r) => Math.abs(r.cr - cr) < 1e-9);
  if (row) return row.label;
  return Number.isInteger(cr) ? String(cr) : cr.toFixed(2).replace(/0+$/, '');
}

export function forgeFor(cr: number): ForgeStats {
  return FORGE.reduce((best, r) => (Math.abs(r.cr - cr) < Math.abs(best.cr - cr) ? r : best), FORGE[0]);
}

/**
 * Lazy encounter benchmark: add each character's level, quartered for levels
 * 1 to 4 and halved for level 5 and up. A fight whose total monster CR is
 * above this may be deadly.
 */
export function lazyBenchmark(levels: number[]): number {
  return levels.filter((l) => l > 0).reduce((sum, l) => sum + (l >= 5 ? l / 2 : l / 4), 0);
}

export type EncounterVerdict = 'none' | 'ok' | 'deadly';

export function encounterVerdict(totalCR: number, benchmark: number): EncounterVerdict {
  if (totalCR <= 0 || benchmark <= 0) return 'none';
  return totalCR > benchmark ? 'deadly' : 'ok';
}

export function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}
