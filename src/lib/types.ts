export type GameSystem = 'dnd5e' | 'shadowrun' | 'other';

export type EntityType = 'pc' | 'npc' | 'location' | 'villain' | 'faction' | 'item' | 'monster' | 'lore';

/** Who can see an entity. "dm" entities never appear in player mode. */
export type Visibility = 'dm' | 'players';

export type Mode = 'dm' | 'player';

/** What the table screen is showing: an article or a single read-aloud passage. */
export type TableShow = { kind: 'entity'; id: string } | { kind: 'text'; title: string; text: string };

/** Lazy DM Session Zero notes. Every section is shared with players except dmNotes. */
export interface SessionZero {
  pitch: string;
  truths: string;
  houseRules: string;
  factions: string;
  safety: string;
  playerBrief: string;
  dmNotes: string;
}

/** House-rule tokens such as Sweep Tokens or Inspiration. */
export interface TokenRule {
  name: string;
  start: number;
  max: number;
}

/** A realm you run as DM, or one you visit: your own journal of someone else's game. */
export type RealmRole = 'dm' | 'player';

export interface Campaign {
  id: string;
  name: string;
  system: GameSystem;
  tagline: string;
  createdAt: number;
  /** When it last changed, for syncing between devices. */
  updatedAt?: number;
  zero?: SessionZero;
  tokens?: TokenRule | null;
  /** Missing means 'dm' (every realm made before realms existed). */
  role?: RealmRole;
  /** Realms you visit: who runs the game. */
  runBy?: string;
}

/** Roster characters are entities kept outside every realm under this campaign id. */
export const ROSTER_ID = '__roster__';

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
  /** Tagged "Current": linked automatically into new session prep. */
  current?: boolean;
  /** Villains: sub-goals on the way to their major goal. */
  steps?: CheckItem[];
  /** PCs: house-rule tokens held right now. */
  tokens?: number;
  /** A realm entry that shows one of your roster characters. Its own body holds notes for this realm only. */
  characterId?: string;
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
  /** Free-form GM notes: scene guidance, rulings, handouts. */
  gmNotes?: string;
  /** PCs expected at the table (for the encounter benchmark). Missing means everyone. */
  attendance?: string[];
  /** How many of each linked monster are in the planned encounter. */
  monsterCounts?: Record<string, number>;
  /** The casebook idea this session was prepped from. */
  ideaId?: string;
  createdAt: number;
  /** When it last changed, for syncing between devices. */
  updatedAt?: number;
}

/** A potential case or adventure idea in the casebook. */
export interface CaseIdea {
  id: string;
  campaignId: string;
  title: string;
  hook: string;
  truth: string;
  thread: string;
  status: 'open' | 'used';
  sessionId?: string;
  createdAt: number;
  /** When it last changed, for syncing between devices. */
  updatedAt?: number;
}

export interface TableEntry {
  from: number;
  to: number;
  text: string;
}

/** A random table to roll on, e.g. d100 next cases. */
export interface RandomTable {
  id: string;
  campaignId: string;
  title: string;
  die: number;
  entries: TableEntry[];
  createdAt: number;
  /** When it last changed, for syncing between devices. */
  updatedAt?: number;
}

/** Secrets and clues live in one pool and get pulled into sessions until revealed. */
export interface Secret {
  id: string;
  campaignId: string;
  text: string;
  revealed: boolean;
  revealedInSessionId?: string;
  createdAt: number;
  /** When it last changed, for syncing between devices. */
  updatedAt?: number;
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
  /** Challenge rating, for comparing the fight with the encounter benchmark. */
  cr?: number;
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

/** Deleted ids and when they were deleted, so a sync doesn't bring them back. */
export type Tombstones = Record<string, number>;
