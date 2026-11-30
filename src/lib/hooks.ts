import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { normalizeTitle } from './richtext';
import { useStore } from './store';
import { systemInfo } from './templates';
import type { Entity, EntityType } from './types';

export function useCampaign() {
  return useStore((s) => s.campaigns.find((c) => c.id === s.activeCampaignId));
}

export function useSystem() {
  const campaign = useCampaign();
  return systemInfo(campaign?.system ?? 'other');
}

export function useIsDm() {
  return useStore((s) => s.mode === 'dm');
}

/** Entities in the active campaign that the current mode is allowed to see. */
export function useVisibleEntities(type?: EntityType): Entity[] {
  return useStore(
    useShallow((s) =>
      s.entities.filter(
        (e) =>
          e.campaignId === s.activeCampaignId &&
          (type === undefined || e.type === type) &&
          (s.mode === 'dm' || e.visibility === 'players'),
      ),
    ),
  );
}

/** All entities in the active campaign, regardless of mode. */
export function useCampaignEntities(): Entity[] {
  return useStore(useShallow((s) => s.entities.filter((e) => e.campaignId === s.activeCampaignId)));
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

export function useEntity(id: string | undefined) {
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
