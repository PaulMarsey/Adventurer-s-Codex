import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { linkView } from './realms';
import { normalizeTitle } from './richtext';
import { useStore } from './store';
import { systemInfo } from './templates';
import { ROSTER_ID } from './types';
import type { Entity, EntityType, RealmRole } from './types';

export function useCampaign() {
  return useStore((s) => s.campaigns.find((c) => c.id === s.activeCampaignId));
}

export function useSystem() {
  const campaign = useCampaign();
  return systemInfo(campaign?.system ?? 'other');
}

/** The active realm's role: 'dm' where you run it, 'player' where you visit someone else's game. */
export function useRealmRole(): RealmRole {
  return useStore((s) => s.campaigns.find((c) => c.id === s.activeCampaignId)?.role ?? 'dm');
}

/**
 * True when everything here is yours to see and write: a realm you run (unless you're
 * previewing the player view), or a realm you visit, which is your own journal.
 */
export function useIsDm() {
  return useStore((s) => s.mode === 'dm' || s.campaigns.find((c) => c.id === s.activeCampaignId)?.role === 'player');
}

/** True only where you run the realm and aren't previewing: secrets, prep, visibility and the table screen. */
export function useDmTools() {
  return useStore((s) => s.mode === 'dm' && (s.campaigns.find((c) => c.id === s.activeCampaignId)?.role ?? 'dm') === 'dm');
}

/** Your own characters, kept outside every realm. */
export function useRoster(): Entity[] {
  return useStore(useShallow((s) => s.entities.filter((e) => e.campaignId === ROSTER_ID)));
}

/** Realm entries that show a roster character take its current details. */
function useLinked(list: Entity[]): Entity[] {
  const roster = useRoster();
  return useMemo(() => {
    if (!list.some((e) => e.characterId)) return list;
    const byId = new Map(roster.map((c) => [c.id, c]));
    return list.map((e) => (e.characterId ? linkView(e, byId.get(e.characterId)) : e));
  }, [list, roster]);
}

/** Entities in the active campaign that the current mode is allowed to see. */
export function useVisibleEntities(type?: EntityType): Entity[] {
  const isDm = useIsDm();
  const list = useStore(
    useShallow((s) =>
      s.entities.filter(
        (e) =>
          e.campaignId === s.activeCampaignId &&
          (type === undefined || e.type === type) &&
          (isDm || e.visibility === 'players'),
      ),
    ),
  );
  return useLinked(list);
}

/** All entities in the active campaign, regardless of mode. */
export function useCampaignEntities(): Entity[] {
  return useLinked(useStore(useShallow((s) => s.entities.filter((e) => e.campaignId === s.activeCampaignId))));
}

/** Look up entities by normalised title, for resolving [[links]]. */
export function useTitleIndex(): Map<string, Entity> {
  const entities = useVisibleEntities();
  return useMemo(() => {
    const map = new Map<string, Entity>();
    for (const e of entities) if (e.title) map.set(normalizeTitle(e.title), e);
    return map;
  }, [entities]);
}

/** One entity; a linked realm entry comes back showing its roster character. */
export function useEntity(id: string | undefined) {
  const raw = useStore((s) => (id ? s.entities.find((e) => e.id === id) : undefined));
  const character = useStore((s) => (raw?.characterId ? s.entities.find((e) => e.id === raw.characterId) : undefined));
  return useMemo(() => (raw && character ? linkView(raw, character) : raw), [raw, character]);
}

/** The stored entity itself, without a linked character's details: for realm-only notes. */
export function useRawEntity(id: string | undefined) {
  return useStore((s) => (id ? s.entities.find((e) => e.id === id) : undefined));
}

export function useSessions() {
  return useStore(
    useShallow((s) =>
      s.sessions.filter((x) => x.campaignId === s.activeCampaignId).sort((a, b) => b.number - a.number),
    ),
  );
}

export function useSecrets() {
  return useStore(useShallow((s) => s.secrets.filter((x) => x.campaignId === s.activeCampaignId)));
}

export function useIdeas() {
  return useStore(useShallow((s) => s.ideas.filter((x) => x.campaignId === s.activeCampaignId)));
}

export function useTables() {
  return useStore(useShallow((s) => s.tables.filter((x) => x.campaignId === s.activeCampaignId)));
}
