import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearanceType, appearancesOf, linkView, rosterOf } from './realms.ts';
import { ROSTER_ID, type Entity } from './types.ts';

const entity = (patch: Partial<Entity>): Entity => ({
  id: 'e',
  campaignId: 'c1',
  type: 'npc',
  title: '',
  summary: '',
  body: '',
  fields: [],
  abilities: [],
  tags: [],
  visibility: 'dm',
  createdAt: 1,
  updatedAt: 1,
  ...patch,
});

function realm() {
  return {
    campaigns: [
      {
        id: 'c1',
        name: 'Candlewick',
        system: 'dnd5e',
        tagline: 'Sweepers',
        createdAt: 1,
        zero: { pitch: 'Spooky.\n:::secret\nThe Indexer\n:::', truths: 'Six', houseRules: '', factions: '', safety: '', playerBrief: 'Level 3', dmNotes: 'Villains' },
        tokens: { name: 'Sweep Tokens', start: 1, max: 2 },
      },
    ],
    entities: [
      entity({ id: 'mags', title: 'Mags', visibility: 'players', body: 'Gnome wizard.\n:::secret\nSable’s chair\n:::\nCalls you duck.' }),
      entity({ id: 'sable', type: 'villain', title: 'Sable Rook', visibility: 'dm', body: 'The Keymaker' }),
      entity({ id: 'tom', type: 'pc', title: 'Tom', visibility: 'players', stats: { hp: 20, maxHp: 30, ac: 14, initBonus: 1 } }),
      entity({ id: 'wyrd', campaignId: ROSTER_ID, type: 'pc', title: 'Wyrd', visibility: 'players', body: 'Raven mask' }),
      entity({ id: 'cameo', type: 'npc', title: 'old name', visibility: 'players', characterId: 'wyrd', body: 'Captain of the Mere Coast raiders' }),
    ],
    sessions: [
      {
        id: 's1', campaignId: 'c1', number: 1, title: 'One More Hour', date: '', status: 'played', characterNotes: { tom: 'brief' },
        strongStart: 'Rain', scenes: [{ id: 'x', text: 'Bell', done: true }], secretIds: ['k1', 'k2'], locationIds: [], npcIds: ['mags', 'sable'],
        monsterIds: [], encounterNotes: 'wardens', rewards: [], recap: 'Saved Ephraim.\n:::secret\nS.R. knew\n:::', gmNotes: 'prep', createdAt: 1,
      },
      {
        id: 's2', campaignId: 'c1', number: 2, title: 'Next', date: '', status: 'planned', characterNotes: {}, strongStart: 'Spoiler',
        scenes: [], secretIds: [], locationIds: [], npcIds: [], monsterIds: [], encounterNotes: '', rewards: [], recap: '', createdAt: 2,
      },
    ],
    secrets: [
      { id: 'k1', campaignId: 'c1', text: 'The clock is kind', revealed: true, revealedInSessionId: 's1', createdAt: 1 },
      { id: 'k2', campaignId: 'c1', text: 'S.R. warned Ephraim', revealed: false, createdAt: 1 },
    ],
  };
}

test('a linked entry shows the roster character with its own place in the realm', () => {
  const data = realm();
  const cameo = data.entities.find((e) => e.id === 'cameo')!;
  const view = linkView(cameo, data.entities.find((e) => e.id === 'wyrd'));
  assert.equal(view.title, 'Wyrd');
  assert.equal(view.body, 'Raven mask');
  assert.equal(view.type, 'npc');
  assert.equal(view.campaignId, 'c1');
  assert.equal(linkView(cameo, undefined), cameo);
});

test('the roster sits outside every realm, and appearances find their way back to it', () => {
  const data = realm();
  assert.deepEqual(rosterOf(data.entities).map((e) => e.id), ['wyrd']);
  assert.deepEqual(appearancesOf(data.entities, 'wyrd').map((e) => e.id), ['cameo']);
  assert.deepEqual(appearancesOf(data.entities, 'tom'), []);
});

test('a roster character joins a visited realm as a PC and a realm you run as an NPC', () => {
  assert.equal(appearanceType('player'), 'pc');
  assert.equal(appearanceType('dm'), 'npc');
  assert.equal(appearanceType(undefined), 'npc');
});
