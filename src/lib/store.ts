import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { mergeBackup, type Backup } from './backup';
import { newId, today } from './id';
import { appStorage } from './storage';
import { defaultAbilities, typeInfo } from './templates';
import type {
  Campaign,
  Combatant,
  DiceRoll,
  Encounter,
  Entity,
  EntityType,
  GameSystem,
  Mode,
  Secret,
  Session,
} from './types';

const EMPTY_ENCOUNTER: Encounter = { combatants: [], round: 1, turn: 0 };

export interface NewCombatant {
  name: string;
  initiative: number;
  hp: number;
  maxHp: number;
  ac: number;
  entityId?: string;
  isPc: boolean;
}

interface State {
  campaigns: Campaign[];
  activeCampaignId: string | null;
  entities: Entity[];
  sessions: Session[];
  secrets: Secret[];
  encounters: Record<string, Encounter>;
  rolls: DiceRoll[];
  mode: Mode;
  tableEntityId: string | null;
  seeded: boolean;

  setMode: (mode: Mode) => void;
  markSeeded: () => void;
  importData: (data: Pick<State, 'campaigns' | 'entities' | 'sessions' | 'secrets'>) => void;
  /** Add campaigns from a backup, replacing any with the same id. */
  restoreBackup: (backup: Backup) => void;

  createCampaign: (name: string, system: GameSystem, tagline?: string) => string;
  updateCampaign: (id: string, patch: Partial<Campaign>) => void;
  deleteCampaign: (id: string) => void;
  setActiveCampaign: (id: string) => void;

  createEntity: (type: EntityType, patch?: Partial<Entity>) => string;
  updateEntity: (id: string, patch: Partial<Entity>) => void;
  deleteEntity: (id: string) => void;
  adjustEntityHp: (id: string, delta: number) => void;

  createSession: () => string;
  updateSession: (id: string, patch: Partial<Session>) => void;
  deleteSession: (id: string) => void;

  createSecret: (text: string, sessionId?: string) => string;
  updateSecret: (id: string, patch: Partial<Secret>) => void;
  deleteSecret: (id: string) => void;
  toggleSecretRevealed: (id: string, sessionId?: string) => void;

  addCombatants: (list: NewCombatant[]) => void;
  updateCombatant: (id: string, patch: Partial<Combatant>) => void;
  removeCombatant: (id: string) => void;
  applyDamage: (id: string, amount: number) => void;
  nextTurn: () => void;
  previousTurn: () => void;
  clearEncounter: () => void;

  addRoll: (roll: Omit<DiceRoll, 'id' | 'at'>) => void;
  clearRolls: () => void;

  showOnTable: (entityId: string | null) => void;
}

const byInitiative = (a: Combatant, b: Combatant) => b.initiative - a.initiative;

/** Re-sort combatants while keeping the same creature's turn. */
function resort(enc: Encounter, combatants: Combatant[]): Encounter {
  const currentId = enc.combatants[enc.turn]?.id;
  const sorted = [...combatants].sort(byInitiative);
  const idx = currentId ? sorted.findIndex((c) => c.id === currentId) : -1;
  return {
    ...enc,
    combatants: sorted,
    turn: idx >= 0 ? idx : Math.min(enc.turn, Math.max(sorted.length - 1, 0)),
  };
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const active = () => get().activeCampaignId;
      const encounter = () => get().encounters[active() ?? ''] ?? EMPTY_ENCOUNTER;
      const setEncounter = (enc: Encounter) => {
        const cid = active();
        if (!cid) return;
        set((s) => ({ encounters: { ...s.encounters, [cid]: enc } }));
      };

      return {
        campaigns: [],
        activeCampaignId: null,
        entities: [],
        sessions: [],
        secrets: [],
        encounters: {},
        rolls: [],
        mode: 'dm',
        tableEntityId: null,
        seeded: false,

        setMode: (mode) => set({ mode }),
        markSeeded: () => set({ seeded: true }),
        importData: (data) =>
          set((s) => ({
            campaigns: [...s.campaigns, ...data.campaigns],
            entities: [...s.entities, ...data.entities],
            sessions: [...s.sessions, ...data.sessions],
            secrets: [...s.secrets, ...data.secrets],
            activeCampaignId: s.activeCampaignId ?? data.campaigns[0]?.id ?? null,
          })),

        restoreBackup: (backup) =>
          set((s) => {
            const merged = mergeBackup(s, backup);
            const encounters = { ...s.encounters };
            for (const id of merged.replaced) delete encounters[id];
            return {
              campaigns: merged.campaigns,
              entities: merged.entities,
              sessions: merged.sessions,
              secrets: merged.secrets,
              encounters,
              activeCampaignId:
                s.activeCampaignId && merged.campaigns.some((c) => c.id === s.activeCampaignId)
                  ? s.activeCampaignId
                  : backup.campaigns[0]?.id ?? null,
              tableEntityId: null,
            };
          }),

        createCampaign: (name, system, tagline = '') => {
          const id = newId();
          set((s) => ({
            campaigns: [...s.campaigns, { id, name, system, tagline, createdAt: Date.now() }],
            activeCampaignId: id,
          }));
          return id;
        },
        updateCampaign: (id, patch) =>
          set((s) => ({ campaigns: s.campaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
        deleteCampaign: (id) =>
          set((s) => {
            const campaigns = s.campaigns.filter((c) => c.id !== id);
            const { [id]: _removed, ...encounters } = s.encounters;
            return {
              campaigns,
              entities: s.entities.filter((e) => e.campaignId !== id),
              sessions: s.sessions.filter((x) => x.campaignId !== id),
              secrets: s.secrets.filter((x) => x.campaignId !== id),
              encounters,
              activeCampaignId: s.activeCampaignId === id ? campaigns[0]?.id ?? null : s.activeCampaignId,
              tableEntityId: null,
            };
          }),
        setActiveCampaign: (id) => set({ activeCampaignId: id, tableEntityId: null }),

        createEntity: (type, patch = {}) => {
          const cid = active();
          const campaign = get().campaigns.find((c) => c.id === cid);
          const info = typeInfo(type);
          const now = Date.now();
          const id = newId();
          const entity: Entity = {
            id,
            campaignId: cid ?? '',
            type,
            title: '',
            summary: '',
            body: '',
            fields: info.fields.map((key) => ({ key, value: '' })),
            abilities: info.hasStats && campaign ? defaultAbilities(campaign.system) : [],
            stats: info.hasStats ? { hp: 10, maxHp: 10, ac: 10, initBonus: 0 } : undefined,
            tags: [],
            visibility: info.defaultVisibility,
            createdAt: now,
            updatedAt: now,
            ...patch,
          };
          set((s) => ({ entities: [...s.entities, entity] }));
          return id;
        },
        updateEntity: (id, patch) =>
          set((s) => ({
            entities: s.entities.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: Date.now() } : e)),
          })),
        deleteEntity: (id) =>
          set((s) => ({
            entities: s.entities.filter((e) => e.id !== id),
            sessions: s.sessions.map((x) => {
              const { [id]: _gone, ...characterNotes } = x.characterNotes;
              return {
                ...x,
                characterNotes,
                locationIds: x.locationIds.filter((i) => i !== id),
                npcIds: x.npcIds.filter((i) => i !== id),
                monsterIds: x.monsterIds.filter((i) => i !== id),
              };
            }),
            tableEntityId: s.tableEntityId === id ? null : s.tableEntityId,
          })),
        adjustEntityHp: (id, delta) =>
          set((s) => ({
            entities: s.entities.map((e) =>
              e.id === id && e.stats
                ? {
                    ...e,
                    stats: { ...e.stats, hp: Math.max(0, Math.min(e.stats.maxHp, e.stats.hp + delta)) },
                    updatedAt: Date.now(),
                  }
                : e,
            ),
          })),

        createSession: () => {
          const cid = active() ?? '';
          const existing = get().sessions.filter((x) => x.campaignId === cid);
          const number = existing.reduce((m, x) => Math.max(m, x.number), 0) + 1;
          // Carry unrevealed secrets forward, as the Lazy DM method suggests.
          const carried = get()
            .secrets.filter((x) => x.campaignId === cid && !x.revealed)
            .slice(0, 10)
            .map((x) => x.id);
          const id = newId();
          const session: Session = {
            id,
            campaignId: cid,
            number,
            title: '',
            date: today(),
            status: 'planned',
            characterNotes: {},
            strongStart: '',
            scenes: [],
            secretIds: carried,
            locationIds: [],
            npcIds: [],
            monsterIds: [],
            encounterNotes: '',
            rewards: [],
            recap: '',
            createdAt: Date.now(),
          };
          set((s) => ({ sessions: [...s.sessions, session] }));
          return id;
        },
        updateSession: (id, patch) =>
          set((s) => ({ sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
        deleteSession: (id) => set((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) })),

        createSecret: (text, sessionId) => {
          const id = newId();
          set((s) => ({
            secrets: [
              ...s.secrets,
              { id, campaignId: active() ?? '', text, revealed: false, createdAt: Date.now() },
            ],
            sessions: sessionId
              ? s.sessions.map((x) => (x.id === sessionId ? { ...x, secretIds: [...x.secretIds, id] } : x))
              : s.sessions,
          }));
          return id;
        },
        updateSecret: (id, patch) =>
          set((s) => ({ secrets: s.secrets.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
        deleteSecret: (id) =>
          set((s) => ({
            secrets: s.secrets.filter((x) => x.id !== id),
            sessions: s.sessions.map((x) => ({ ...x, secretIds: x.secretIds.filter((i) => i !== id) })),
          })),
        toggleSecretRevealed: (id, sessionId) =>
          set((s) => ({
            secrets: s.secrets.map((x) =>
              x.id === id
                ? x.revealed
                  ? { ...x, revealed: false, revealedInSessionId: undefined }
                  : { ...x, revealed: true, revealedInSessionId: sessionId }
                : x,
            ),
          })),

        addCombatants: (list) => {
          const enc = encounter();
          const added: Combatant[] = list.map((c) => ({ ...c, id: newId(), conditions: [] }));
          setEncounter(resort(enc, [...enc.combatants, ...added]));
        },
        updateCombatant: (id, patch) => {
          const enc = encounter();
          const combatants = enc.combatants.map((c) => (c.id === id ? { ...c, ...patch } : c));
          setEncounter(patch.initiative !== undefined ? resort(enc, combatants) : { ...enc, combatants });
        },
        removeCombatant: (id) => {
          const enc = encounter();
          const idx = enc.combatants.findIndex((c) => c.id === id);
          if (idx < 0) return;
          const combatants = enc.combatants.filter((c) => c.id !== id);
          let turn = enc.turn;
          if (idx < turn) turn -= 1;
          if (turn >= combatants.length) turn = 0;
          setEncounter({ ...enc, combatants, turn });
        },
        applyDamage: (id, amount) => {
          const enc = encounter();
          const target = enc.combatants.find((c) => c.id === id);
          if (!target) return;
          const hp = Math.max(0, Math.min(target.maxHp, target.hp - amount));
          setEncounter({
            ...enc,
            combatants: enc.combatants.map((c) => (c.id === id ? { ...c, hp } : c)),
          });
          // Keep the character sheet in step with the tracker.
          if (target.isPc && target.entityId) {
            const entity = get().entities.find((e) => e.id === target.entityId);
            if (entity?.stats) get().updateEntity(entity.id, { stats: { ...entity.stats, hp } });
          }
        },
        nextTurn: () => {
          const enc = encounter();
          if (!enc.combatants.length) return;
          const next = enc.turn + 1;
          setEncounter(
            next >= enc.combatants.length
              ? { ...enc, turn: 0, round: enc.round + 1 }
              : { ...enc, turn: next },
          );
        },
        previousTurn: () => {
          const enc = encounter();
          if (!enc.combatants.length) return;
          if (enc.turn === 0) {
            if (enc.round === 1) return;
            setEncounter({ ...enc, turn: enc.combatants.length - 1, round: enc.round - 1 });
          } else {
            setEncounter({ ...enc, turn: enc.turn - 1 });
          }
        },
        clearEncounter: () => setEncounter(EMPTY_ENCOUNTER),

        addRoll: (roll) =>
          set((s) => ({ rolls: [{ ...roll, id: newId(), at: Date.now() }, ...s.rolls].slice(0, 40) })),
        clearRolls: () => set({ rolls: [] }),

        showOnTable: (entityId) => set({ tableEntityId: entityId }),
      };
    },
    {
      name: 'adventurers-codex',
      version: 1,
      storage: createJSONStorage(() => appStorage),
    },
  ),
);

export function encounterFor(state: State): Encounter {
  return state.encounters[state.activeCampaignId ?? ''] ?? EMPTY_ENCOUNTER;
}
