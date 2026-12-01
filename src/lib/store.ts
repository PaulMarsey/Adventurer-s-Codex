import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { mergeBackup, type Backup } from './backup';
import { appearanceType, linkView } from './realms';
import { stampChanges, type SyncData } from './syncMerge';
import { newId, today } from './id';
import { appStorage } from './storage';
import { defaultAbilities, typeInfo } from './templates';
import type {
  Campaign,
  CaseIdea,
  Combatant,
  DiceRoll,
  Encounter,
  Entity,
  EntityType,
  GameSystem,
  Mode,
  RandomTable,
  RealmRole,
  Secret,
  Session,
  TableEntry,
  TableShow,
} from './types';
import { ROSTER_ID } from './types';

const EMPTY_ENCOUNTER: Encounter = { combatants: [], round: 1, turn: 0 };

export interface NewCombatant {
  name: string;
  initiative: number;
  hp: number;
  maxHp: number;
  ac: number;
  entityId?: string;
  isPc: boolean;
  cr?: number;
}

type ImportData = Pick<State, 'campaigns' | 'entities' | 'sessions' | 'secrets'> &
  Partial<Pick<State, 'ideas' | 'tables'>>;

interface State {
  campaigns: Campaign[];
  activeCampaignId: string | null;
  entities: Entity[];
  sessions: Session[];
  secrets: Secret[];
  ideas: CaseIdea[];
  tables: RandomTable[];
  encounters: Record<string, Encounter>;
  rolls: DiceRoll[];
  mode: Mode;
  tableShow: TableShow | null;
  seeded: boolean;
  /** Ids deleted on this device and when, so syncing doesn't bring them back. */
  deleted: Record<string, number>;
  /** Bring in realms from a sync. Unlike other updates, this keeps each record's own change time. */
  applySync: (data: SyncData) => void;
  /** The portal animation between realms. Not saved. */
  portal: { name: string; role: 'dm' | 'player'; at: number } | null;

  setMode: (mode: Mode) => void;
  markSeeded: () => void;
  importData: (data: ImportData) => void;
  /** Add campaigns from a backup, replacing any with the same id. */
  restoreBackup: (backup: Backup) => void;

  /** A realm you run, or one you visit as a player (with the DM's name). */
  createCampaign: (name: string, system: GameSystem, tagline?: string, role?: RealmRole, runBy?: string) => string;
  updateCampaign: (id: string, patch: Partial<Campaign>) => void;
  deleteCampaign: (id: string) => void;
  setActiveCampaign: (id: string) => void;
  /** Switch realm with the portal animation. */
  travelTo: (id: string) => void;
  clearPortal: () => void;

  /** A new character in your roster, outside every realm. */
  createCharacter: (patch?: Partial<Entity>) => string;
  /** Show a roster character in a realm: a PC where you play, an NPC where you're the DM. */
  bringCharacter: (characterId: string, realmId: string) => string;

  createEntity: (type: EntityType, patch?: Partial<Entity>) => string;
  updateEntity: (id: string, patch: Partial<Entity>) => void;
  deleteEntity: (id: string) => void;
  adjustEntityHp: (id: string, delta: number) => void;
  toggleCurrent: (id: string) => void;
  setTokens: (id: string, tokens: number) => void;
  /** Start of a job: every PC goes back to the starting number of tokens. */
  resetTokens: () => void;

  createIdea: (patch?: Partial<CaseIdea>) => string;
  updateIdea: (id: string, patch: Partial<CaseIdea>) => void;
  deleteIdea: (id: string) => void;
  /** Turn a casebook idea into a new session prep. Returns the session id. */
  prepIdea: (id: string) => string;

  createTable: (title: string, die: number, entries: TableEntry[]) => string;
  updateTable: (id: string, patch: Partial<RandomTable>) => void;
  deleteTable: (id: string) => void;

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
  showTextOnTable: (title: string, text: string) => void;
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
    (rawSet, get) => {
      // Every update stamps the records it changed and remembers what it deleted, for syncing.
      const set: typeof rawSet = ((partial: Partial<State> | ((s: State) => Partial<State>)) =>
        rawSet((s) => stampChanges(s, typeof partial === 'function' ? partial(s) : partial, Date.now()))) as typeof rawSet;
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
        ideas: [],
        tables: [],
        encounters: {},
        rolls: [],
        mode: 'dm',
        tableShow: null,
        seeded: false,
        portal: null,
        deleted: {},

        applySync: (data) =>
          rawSet((s) => ({
            campaigns: data.campaigns,
            entities: data.entities,
            sessions: data.sessions,
            secrets: data.secrets,
            ideas: data.ideas,
            tables: data.tables,
            deleted: data.deleted,
            activeCampaignId:
              s.activeCampaignId && data.campaigns.some((c) => c.id === s.activeCampaignId)
                ? s.activeCampaignId
                : data.campaigns[0]?.id ?? null,
          })),

        setMode: (mode) => set({ mode }),
        markSeeded: () => set({ seeded: true }),
        importData: (data) =>
          set((s) => ({
            campaigns: [...s.campaigns, ...data.campaigns],
            entities: [...s.entities, ...data.entities],
            sessions: [...s.sessions, ...data.sessions],
            secrets: [...s.secrets, ...data.secrets],
            ideas: [...s.ideas, ...(data.ideas ?? [])],
            tables: [...s.tables, ...(data.tables ?? [])],
            activeCampaignId: s.activeCampaignId ?? data.campaigns[0]?.id ?? null,
          })),

        restoreBackup: (incoming) =>
          set((s) => {
            // A restore is a deliberate choice, so what it brings in counts as the newest copy on every device.
            const now = Date.now();
            const fresh = <T extends object>(list: T[] | undefined) => (list ?? []).map((r) => ({ ...r, updatedAt: now }));
            const backup: Backup = {
              ...incoming,
              campaigns: fresh(incoming.campaigns),
              entities: fresh(incoming.entities),
              sessions: fresh(incoming.sessions),
              secrets: fresh(incoming.secrets),
              ideas: fresh(incoming.ideas),
              tables: fresh(incoming.tables),
              ...(incoming.characters ? { characters: fresh(incoming.characters) } : {}),
            };
            const merged = mergeBackup(s, backup);
            const encounters = { ...s.encounters };
            for (const id of merged.replaced) delete encounters[id];
            return {
              campaigns: merged.campaigns,
              entities: merged.entities,
              sessions: merged.sessions,
              secrets: merged.secrets,
              ideas: merged.ideas,
              tables: merged.tables,
              encounters,
              activeCampaignId:
                s.activeCampaignId && merged.campaigns.some((c) => c.id === s.activeCampaignId)
                  ? s.activeCampaignId
                  : backup.campaigns[0]?.id ?? null,
              tableShow: null,
            };
          }),

        createCampaign: (name, system, tagline = '', role = 'dm', runBy = '') => {
          const id = newId();
          const realm: Campaign = { id, name, system, tagline, createdAt: Date.now() };
          if (role === 'player') {
            realm.role = 'player';
            realm.runBy = runBy;
          }
          set((s) => ({
            campaigns: [...s.campaigns, realm],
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
              ideas: s.ideas.filter((x) => x.campaignId !== id),
              tables: s.tables.filter((x) => x.campaignId !== id),
              encounters,
              activeCampaignId: s.activeCampaignId === id ? campaigns[0]?.id ?? null : s.activeCampaignId,
              tableShow: null,
            };
          }),
        setActiveCampaign: (id) => set({ activeCampaignId: id, tableShow: null }),
        travelTo: (id) => {
          const realm = get().campaigns.find((c) => c.id === id);
          if (!realm) return;
          set({
            activeCampaignId: id,
            tableShow: null,
            portal: { name: realm.name, role: realm.role ?? 'dm', at: Date.now() },
          });
        },
        clearPortal: () => set({ portal: null }),

        createCharacter: (patch = {}) => {
          const info = typeInfo('pc');
          const now = Date.now();
          const id = newId();
          const character: Entity = {
            id,
            campaignId: ROSTER_ID,
            type: 'pc',
            title: '',
            summary: '',
            body: '',
            fields: info.fields.map((key) => ({ key, value: '' })),
            abilities: defaultAbilities('dnd5e'),
            stats: { hp: 10, maxHp: 10, ac: 10, initBonus: 0 },
            tags: [],
            visibility: 'players',
            createdAt: now,
            updatedAt: now,
            ...patch,
          };
          set((s) => ({ entities: [...s.entities, character] }));
          return id;
        },
        bringCharacter: (characterId, realmId) => {
          const s = get();
          const character = s.entities.find((e) => e.id === characterId && e.campaignId === ROSTER_ID);
          const realm = s.campaigns.find((c) => c.id === realmId);
          if (!character || !realm) return '';
          const already = s.entities.find((e) => e.campaignId === realmId && e.characterId === characterId);
          if (already) return already.id;
          const visiting = realm.role === 'player';
          const type = appearanceType(realm.role);
          const now = Date.now();
          const id = newId();
          const entry: Entity = {
            id,
            campaignId: realmId,
            type,
            title: character.title,
            summary: '',
            body: '',
            fields: [],
            abilities: [],
            tags: [],
            visibility: visiting ? 'players' : 'dm',
            characterId,
            createdAt: now,
            updatedAt: now,
          };
          set((st) => ({ entities: [...st.entities, entry] }));
          return id;
        },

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
            // A roster character leaving keeps its realm appearances as plain copies.
            entities: s.entities
              .filter((e) => e.id !== id)
              .map((e) => {
                if (e.characterId !== id) return e;
                const { characterId: _gone, ...snapshot } = linkView(e, s.entities.find((x) => x.id === id));
                return snapshot;
              }),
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
            tableShow: s.tableShow?.kind === 'entity' && s.tableShow.id === id ? null : s.tableShow,
          })),
        adjustEntityHp: (id, delta) =>
          set((s) => {
            // Damage to a linked character lands on the roster character, so it carries between realms.
            const target = s.entities.find((e) => e.id === id)?.characterId ?? id;
            return {
            entities: s.entities.map((e) =>
              e.id === target && e.stats
                ? {
                    ...e,
                    stats: { ...e.stats, hp: Math.max(0, Math.min(e.stats.maxHp, e.stats.hp + delta)) },
                    updatedAt: Date.now(),
                  }
                : e,
            ),
            };
          }),

        toggleCurrent: (id) =>
          set((s) => ({ entities: s.entities.map((e) => (e.id === id ? { ...e, current: !e.current } : e)) })),
        setTokens: (id, tokens) => {
          const rule = get().campaigns.find((c) => c.id === active())?.tokens;
          const max = rule?.max ?? 99;
          set((s) => ({
            entities: s.entities.map((e) => (e.id === id ? { ...e, tokens: Math.max(0, Math.min(max, tokens)) } : e)),
          }));
        },
        resetTokens: () => {
          const cid = active();
          const rule = get().campaigns.find((c) => c.id === cid)?.tokens;
          if (!rule) return;
          set((s) => ({
            entities: s.entities.map((e) => (e.campaignId === cid && e.type === 'pc' ? { ...e, tokens: rule.start } : e)),
          }));
        },

        createIdea: (patch = {}) => {
          const id = newId();
          const idea: CaseIdea = {
            id,
            campaignId: active() ?? '',
            title: '',
            hook: '',
            truth: '',
            thread: '',
            status: 'open',
            createdAt: Date.now(),
            ...patch,
          };
          set((s) => ({ ideas: [...s.ideas, idea] }));
          return id;
        },
        updateIdea: (id, patch) => set((s) => ({ ideas: s.ideas.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
        deleteIdea: (id) => set((s) => ({ ideas: s.ideas.filter((x) => x.id !== id) })),
        prepIdea: (id) => {
          const idea = get().ideas.find((x) => x.id === id);
          const sessionId = get().createSession();
          if (idea) {
            const notes = [
              idea.hook ? `**Hook:** ${idea.hook}` : '',
              idea.truth ? `:::secret\n**Hidden truth:** ${idea.truth}\n:::` : '',
              idea.thread ? `**Campaign thread:** ${idea.thread}` : '',
            ]
              .filter(Boolean)
              .join('\n\n');
            get().updateSession(sessionId, { title: idea.title, gmNotes: notes, ideaId: id });
            get().updateIdea(id, { status: 'used', sessionId });
          }
          return sessionId;
        },

        createTable: (title, die, entries) => {
          const id = newId();
          set((s) => ({
            tables: [...s.tables, { id, campaignId: active() ?? '', title, die, entries, createdAt: Date.now() }],
          }));
          return id;
        },
        updateTable: (id, patch) => set((s) => ({ tables: s.tables.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
        deleteTable: (id) => set((s) => ({ tables: s.tables.filter((x) => x.id !== id) })),

        createSession: () => {
          const cid = active() ?? '';
          const existing = get().sessions.filter((x) => x.campaignId === cid);
          const number = existing.reduce((m, x) => Math.max(m, x.number), 0) + 1;
          // Carry unrevealed secrets forward, as the Lazy DM method suggests.
          const carried = get()
            .secrets.filter((x) => x.campaignId === cid && !x.revealed)
            .slice(0, 10)
            .map((x) => x.id);
          // Entries tagged "Current" drop straight into the new prep.
          const current = get().entities.filter((e) => e.campaignId === cid && e.current);
          const ofType = (...types: EntityType[]) => current.filter((e) => types.includes(e.type)).map((e) => e.id);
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
            locationIds: ofType('location'),
            npcIds: ofType('npc', 'villain', 'faction'),
            monsterIds: ofType('monster'),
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
            // A linked character's hit points live on the roster character.
            const entry = get().entities.find((e) => e.id === target.entityId);
            const entity = entry?.characterId ? get().entities.find((e) => e.id === entry.characterId) : entry;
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

        showOnTable: (entityId) => set({ tableShow: entityId ? { kind: 'entity', id: entityId } : null }),
        showTextOnTable: (title, text) => set({ tableShow: { kind: 'text', title, text } }),
      };
    },
    {
      name: 'adventurers-codex',
      version: 3,
      storage: createJSONStorage(() => appStorage),
      partialize: ({ portal: _portal, ...rest }) => rest,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Record<string, unknown>;
        if (version < 2) {
          const id = state.tableEntityId as string | null | undefined;
          state.tableShow = id ? { kind: 'entity', id } : null;
          delete state.tableEntityId;
          state.ideas = state.ideas ?? [];
          state.tables = state.tables ?? [];
        }
        if (version < 3) state.deleted = state.deleted ?? {};
        return state as unknown as State;
      },
    },
  ),
);

export function encounterFor(state: State): Encounter {
  return state.encounters[state.activeCampaignId ?? ''] ?? EMPTY_ENCOUNTER;
}
