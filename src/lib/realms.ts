import { ROSTER_ID } from './types.ts';
import type { Entity } from './types.ts';

/**
 * Realms and the roster.
 *
 * A realm you run holds everything. A realm you visit is your own journal of
 * someone else's game: the people, places and loot you've written down. Your
 * own characters live in the roster, outside every realm, and appear in
 * realms as linked entries: a player character where you play, an NPC in a
 * realm you run. What happens to them, and any edit to them, carries back.
 */

/** A realm entry showing a roster character: the character's details, the entry's place in this realm. */
export function linkView(entry: Entity, character: Entity | undefined): Entity {
  if (!character) return entry;
  return {
    ...entry,
    title: character.title,
    summary: character.summary,
    body: character.body,
    fields: character.fields,
    abilities: character.abilities,
    stats: character.stats,
    portrait: character.portrait,
  };
}

export const rosterOf = (entities: Entity[]) => entities.filter((e) => e.campaignId === ROSTER_ID);

/** The realm entries that show a roster character. */
export const appearancesOf = (entities: Entity[], characterId: string) =>
  entities.filter((e) => e.characterId === characterId && e.campaignId !== ROSTER_ID);

/** How a roster character appears in a realm: as your PC where you play, as an NPC where you're the DM. */
export const appearanceType = (role: 'dm' | 'player' | undefined) => (role === 'player' ? 'pc' : 'npc');
