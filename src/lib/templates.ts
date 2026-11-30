import type { EntityType, GameSystem, KeyValue } from './types';

export interface EntityTypeInfo {
  type: EntityType;
  label: string;
  plural: string;
  icon: string;
  /** Detail fields a new entity of this type starts with. */
  fields: string[];
  hasStats: boolean;
  defaultVisibility: 'dm' | 'players';
}

export const ENTITY_TYPES: EntityTypeInfo[] = [
  {
    type: 'pc',
    label: 'Player character',
    plural: 'Party',
    icon: 'shield-account',
    fields: [
      'Player',
      'Ancestry',
      'Class',
      'Level',
      'Passive Perception',
      'Passive Investigation',
      'Passive Insight',
      'Trained skills',
      'Languages',
      'Background',
      'Character sheet',
    ],
    hasStats: true,
    defaultVisibility: 'players',
  },
  {
    type: 'npc',
    label: 'NPC',
    plural: 'NPCs',
    icon: 'account',
    fields: ['Role', 'Wants', 'Voice'],
    hasStats: false,
    defaultVisibility: 'dm',
  },
  {
    type: 'location',
    label: 'Location',
    plural: 'Locations',
    icon: 'castle',
    fields: ['Region', 'Aspects'],
    hasStats: false,
    defaultVisibility: 'dm',
  },
  {
    type: 'villain',
    label: 'Villain',
    plural: 'Villains',
    icon: 'chess-king',
    fields: ['Believes', 'Does', 'Campaign role', 'Major goal'],
    hasStats: false,
    defaultVisibility: 'dm',
  },
  {
    type: 'faction',
    label: 'Faction',
    plural: 'Factions',
    icon: 'flag-variant',
    fields: ['Leader', 'Goal'],
    hasStats: false,
    defaultVisibility: 'dm',
  },
  {
    type: 'item',
    label: 'Item',
    plural: 'Items',
    icon: 'treasure-chest',
    fields: ['Rule', 'Safe handling', 'Status', 'Custodian', 'Rarity'],
    hasStats: false,
    defaultVisibility: 'dm',
  },
  {
    type: 'monster',
    label: 'Monster',
    plural: 'Monsters',
    icon: 'skull',
    fields: ['Challenge', 'Tactics'],
    hasStats: true,
    defaultVisibility: 'dm',
  },
  {
    type: 'lore',
    label: 'Lore',
    plural: 'Lore',
    icon: 'script-text',
    fields: [],
    hasStats: false,
    defaultVisibility: 'dm',
  },
];

/** Vault catalogue statuses for curios. */
export const CURIO_STATUSES = ['Contained', 'On loan', 'At large', 'Destroyed'] as const;

export const field = (fields: { key: string; value: string }[], key: string): string =>
  fields.find((f) => f.key.toLowerCase() === key.toLowerCase())?.value.trim() ?? '';

export const typeInfo = (type: EntityType): EntityTypeInfo =>
  ENTITY_TYPES.find((t) => t.type === type) ?? ENTITY_TYPES[ENTITY_TYPES.length - 1];

export interface SystemInfo {
  id: GameSystem;
  label: string;
  abilities: string[];
  conditions: string[];
  quickRolls: { label: string; notation: string }[];
  /** Label for the armour number on stat blocks. */
  armourLabel: string;
}

export const SYSTEMS: SystemInfo[] = [
  {
    id: 'dnd5e',
    label: 'D&D 5e',
    abilities: ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'],
    conditions: [
      'Blinded',
      'Charmed',
      'Deafened',
      'Frightened',
      'Grappled',
      'Incapacitated',
      'Invisible',
      'Paralyzed',
      'Petrified',
      'Poisoned',
      'Prone',
      'Restrained',
      'Stunned',
      'Unconscious',
      'Concentrating',
    ],
    quickRolls: [
      { label: 'Advantage', notation: '2d20kh1' },
      { label: 'Disadvantage', notation: '2d20kl1' },
      { label: 'Ability scores', notation: '4d6kh3' },
    ],
    armourLabel: 'AC',
  },
  {
    id: 'shadowrun',
    label: 'Shadowrun',
    abilities: ['BOD', 'AGI', 'REA', 'STR', 'WIL', 'LOG', 'INT', 'CHA', 'EDG'],
    conditions: ['Stunned', 'Prone', 'Blinded', 'Deafened', 'Wounded', 'Edge spent'],
    quickRolls: [
      { label: '6-die pool', notation: '6d6>=5' },
      { label: '10-die pool', notation: '10d6>=5' },
      { label: '14-die pool', notation: '14d6>=5' },
    ],
    armourLabel: 'Armour',
  },
  {
    id: 'other',
    label: 'Other system',
    abilities: [],
    conditions: ['Hurt', 'Stunned', 'Prone', 'Hidden'],
    quickRolls: [{ label: '2d6', notation: '2d6' }],
    armourLabel: 'Def',
  },
];

export const systemInfo = (id: GameSystem): SystemInfo =>
  SYSTEMS.find((s) => s.id === id) ?? SYSTEMS[SYSTEMS.length - 1];

export function defaultAbilities(system: GameSystem): KeyValue[] {
  const base = system === 'dnd5e' ? '10' : system === 'shadowrun' ? '3' : '';
  return systemInfo(system).abilities.map((key) => ({ key, value: base }));
}

/** D&D-style modifier for an ability score, e.g. 14 → +2. */
export function abilityModifier(score: string): number | null {
  const n = Number(score);
  if (!Number.isFinite(n) || score.trim() === '') return null;
  return Math.floor((n - 10) / 2);
}
