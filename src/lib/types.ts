export type GameSystem = 'dnd5e' | 'shadowrun' | 'other';

export type EntityType = 'pc' | 'npc' | 'location' | 'faction' | 'item' | 'monster' | 'lore';

/** Who can see an entity. "dm" entities never appear in player mode. */
export type Visibility = 'dm' | 'players';

export type Mode = 'dm' | 'player';

export interface Campaign {
  id: string;
  name: string;
  system: GameSystem;
  tagline: string;
  createdAt: number;
}

export interface KeyValue {
  key: string;
  value: string;
}

/** Numbers the combat tracker reads. Used by PCs and monsters. */
export interface CombatStats {
  hp: number;
  maxHp: number;
  ac: number;
  initBonus: number;
}

/**
 * One wiki article. Characters, NPCs, places, factions, items, monsters and
 * lore all share this shape, so [[links]], backlinks and visibility work the
 * same way for everything.
 */
export interface Entity {
  id: string;
  campaignId: string;
  type: EntityType;
  title: string;
  /** One line shown in lists and on the table screen. */
  summary: string;
  /** Article text. Supports [[links]], :::secret blocks, # headings, - bullets, **bold**. */
  body: string;
  /** Free-form details, e.g. "Player: Bethany", "Class: Ranger". */
  fields: KeyValue[];
  /** Character-sheet abilities, e.g. STR 14. PCs and monsters. */
  abilities: KeyValue[];
  stats?: CombatStats;
  tags: string[];
  visibility: Visibility;
  portrait?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CheckItem {
  id: string;
  text: string;
  done: boolean;
}

/** A session prepared with Sly Flourish's eight Lazy DM steps. */
export interface Session {
  id: string;
  campaignId: string;
  number: number;
  title: string;
  /** yyyy-mm-dd */
  date: string;
  status: 'planned' | 'played';
  /** Step 1: what each PC wants, keyed by PC entity id. */
  characterNotes: Record<string, string>;
  /** Step 2 */
  strongStart: string;
  /** Step 3 */
  scenes: CheckItem[];
  /** Step 4: ids from the campaign's secret pool. */
  secretIds: string[];
  /** Step 5 */
  locationIds: string[];
  /** Step 6 */
  npcIds: string[];
  /** Step 7 */
  monsterIds: string[];
  encounterNotes: string;
  /** Step 8 */
  rewards: CheckItem[];
  recap: string;
  createdAt: number;
}

/** Secrets and clues live in one pool and get pulled into sessions until revealed. */
export interface Secret {
  id: string;
  campaignId: string;
  text: string;
  revealed: boolean;
  revealedInSessionId?: string;
  createdAt: number;
}

export interface Combatant {
  id: string;
  name: string;
  initiative: number;
  hp: number;
  maxHp: number;
  ac: number;
  conditions: string[];
  entityId?: string;
  isPc: boolean;
}

export interface Encounter {
  combatants: Combatant[];
  round: number;
  /** Index into combatants sorted by initiative. */
  turn: number;
}

export interface DiceRoll {
  id: string;
  notation: string;
  total: number;
  detail: string;
  successes?: number;
  ones?: number;
  at: number;
}
