import { newId, today } from './id';
import type { Campaign, Entity, Secret, Session } from './types';

/** A small sample campaign so the app has something to explore on first launch. */
export function sampleCampaign() {
  const now = Date.now();
  const campaign: Campaign = {
    id: newId(),
    name: 'The Lantern Road',
    system: 'dnd5e',
    tagline: 'Sample campaign. Delete it from Campaigns when you’re ready to start your own.',
    createdAt: now,
  };
  const cid = campaign.id;

  const base = (e: Partial<Entity> & Pick<Entity, 'type' | 'title'>): Entity => ({
    id: newId(),
    campaignId: cid,
    summary: '',
    body: '',
    fields: [],
    abilities: [],
    tags: [],
    visibility: 'dm',
    createdAt: now,
    updatedAt: now,
    ...e,
  });

  const tamsin = base({
    type: 'pc',
    title: 'Tamsin Reed',
    summary: 'Halfling rogue who maps every road she walks.',
    visibility: 'players',
    fields: [
      { key: 'Player', value: 'Player one' },
      { key: 'Ancestry', value: 'Halfling' },
      { key: 'Class', value: 'Rogue' },
      { key: 'Level', value: '3' },
    ],
    abilities: [
      { key: 'STR', value: '8' },
      { key: 'DEX', value: '17' },
      { key: 'CON', value: '13' },
      { key: 'INT', value: '14' },
      { key: 'WIS', value: '12' },
      { key: 'CHA', value: '10' },
    ],
    stats: { hp: 21, maxHp: 21, ac: 15, initBonus: 3 },
    body: 'Grew up on the edge of [[Gallow Fen]]. Owes [[Warden Hesk]] a favour she hasn’t told the party about.',
  });

  const odo = base({
    type: 'pc',
    title: 'Brother Odo',
    summary: 'Cleric of the dawn, terrified of deep water.',
    visibility: 'players',
    fields: [
      { key: 'Player', value: 'Player two' },
      { key: 'Ancestry', value: 'Human' },
      { key: 'Class', value: 'Cleric' },
      { key: 'Level', value: '3' },
    ],
    abilities: [
      { key: 'STR', value: '14' },
      { key: 'DEX', value: '10' },
      { key: 'CON', value: '14' },
      { key: 'INT', value: '10' },
      { key: 'WIS', value: '16' },
      { key: 'CHA', value: '12' },
    ],
    stats: { hp: 24, maxHp: 24, ac: 18, initBonus: 0 },
    body: 'Sent by his abbey to find out why the lanterns on the road keep going out.',
  });

  const hesk = base({
    type: 'npc',
    title: 'Warden Hesk',
    summary: 'Gruff head of the lamplighters at Lantern House.',
    visibility: 'players',
    fields: [
      { key: 'Role', value: 'Warden of [[The Lamplighters’ Guild]]' },
      { key: 'Wants', value: 'Keep the road lit, keep the guild’s debts quiet' },
      { key: 'Voice', value: 'Low, clipped, never finishes a sentence' },
    ],
    body: [
      'Runs [[Lantern House]] with a ledger in one hand and a pipe in the other.',
      '',
      ':::secret',
      'Hesk sold oil meant for the fen lanterns to cover the guild’s debts. The [[Bog Wight|wights]] rose where the lights failed.',
      ':::',
    ].join('\n'),
  });

  const ferryman = base({
    type: 'npc',
    title: 'The Pale Ferryman',
    summary: 'Poles a flat boat across the fen. Charges in stories, not coin.',
    fields: [
      { key: 'Role', value: 'Guide across [[Gallow Fen]]' },
      { key: 'Wants', value: 'To hear how the [[The Unlit Night|Unlit Night]] really ended' },
      { key: 'Voice', value: 'Soft, patient, asks questions back' },
    ],
    body: ':::secret\nHe drowned during the Unlit Night and doesn’t know it.\n:::',
  });

  const fen = base({
    type: 'location',
    title: 'Gallow Fen',
    summary: 'Black water, reed islands and a line of rusted lantern posts.',
    visibility: 'players',
    fields: [
      { key: 'Region', value: 'South of the Lantern Road' },
      { key: 'Aspects', value: 'Will-o’-wisps, sucking mud, a sunken chapel' },
    ],
    body: '# Getting across\nOnly [[The Pale Ferryman]] knows the safe channels.\n\n- Lantern posts every quarter mile, most of them dark\n- A sunken chapel bell rings at low tide',
  });

  const house = base({
    type: 'location',
    title: 'Lantern House',
    summary: 'Guild waystation and the last warm hearth before the fen.',
    visibility: 'players',
    fields: [
      { key: 'Region', value: 'Lantern Road, mile 40' },
      { key: 'Aspects', value: 'Smell of lamp oil, a locked cellar, a cat called Wick' },
    ],
    body: 'Headquarters of [[Warden Hesk]].\n\n:::secret\nThe cellar holds empty oil barrels, each stamped as full.\n:::',
  });

  const guild = base({
    type: 'faction',
    title: 'The Lamplighters’ Guild',
    summary: 'Keeps the Lantern Road lit, for a toll.',
    visibility: 'players',
    fields: [
      { key: 'Leader', value: '[[Warden Hesk]]' },
      { key: 'Goal', value: 'Stay solvent, stay respected' },
    ],
  });

  const wight = base({
    type: 'monster',
    title: 'Bog Wight',
    summary: 'A drowned traveller, lantern-hungry and cold.',
    fields: [
      { key: 'Challenge', value: '1' },
      { key: 'Tactics', value: 'Snuffs light sources first, then grapples into the water' },
    ],
    abilities: [
      { key: 'STR', value: '15' },
      { key: 'DEX', value: '12' },
      { key: 'CON', value: '14' },
      { key: 'INT', value: '6' },
      { key: 'WIS', value: '10' },
      { key: 'CHA', value: '5' },
    ],
    stats: { hp: 22, maxHp: 22, ac: 12, initBonus: 1 },
    body: '**Snuff.** As a bonus action, puts out a lantern or torch within 10 ft.\n\n**Drowning grip.** Grappled targets are pulled 5 ft toward water.',
  });

  const lantern = base({
    type: 'item',
    title: 'Everburning Lantern',
    summary: 'Never needs oil. Wights won’t come within its light.',
    fields: [
      { key: 'Rarity', value: 'Uncommon' },
      { key: 'Held by', value: 'Hidden in the sunken chapel, [[Gallow Fen]]' },
    ],
  });

  const unlit = base({
    type: 'lore',
    title: 'The Unlit Night',
    summary: 'Twenty years ago every lantern on the road went out at once.',
    visibility: 'players',
    body: 'Travellers still refuse to cross [[Gallow Fen]] on the anniversary.\n\n:::secret\nIt wasn’t an accident. Someone in [[The Lamplighters’ Guild]] wanted the road closed.\n:::',
  });

  const entities = [tamsin, odo, hesk, ferryman, fen, house, guild, wight, lantern, unlit];

  const secret = (text: string, revealed = false): Secret => ({
    id: newId(),
    campaignId: cid,
    text,
    revealed,
    createdAt: now,
  });
  const secrets = [
    secret('The fen lanterns are fed from barrels at [[Lantern House]].', true),
    secret('The cellar oil barrels at [[Lantern House]] are empty but stamped as full.'),
    secret('[[The Pale Ferryman]] has no reflection in the water.'),
    secret('The [[Everburning Lantern]] lies in the sunken chapel.'),
    secret('Wights only rise where a lantern has been dark for three nights.'),
  ];

  const session1: Session = {
    id: newId(),
    campaignId: cid,
    number: 1,
    title: 'The road goes dark',
    date: today(),
    status: 'played',
    characterNotes: {},
    strongStart: 'The party’s coach stops dead: every lantern ahead has just gone out.',
    scenes: [
      { id: newId(), text: 'Coach attacked in the dark', done: true },
      { id: newId(), text: 'Arrive at [[Lantern House]]', done: true },
    ],
    secretIds: [secrets[0].id],
    locationIds: [house.id],
    npcIds: [hesk.id],
    monsterIds: [wight.id],
    encounterNotes: '2 bog wights at the coach',
    rewards: [{ id: newId(), text: '30 gp from the coachman', done: true }],
    recap: 'Fought off wights on the road. [[Warden Hesk]] took us in at [[Lantern House]] and asked us to relight the fen posts.',
    createdAt: now,
  };
  secrets[0].revealedInSessionId = session1.id;

  const session2: Session = {
    id: newId(),
    campaignId: cid,
    number: 2,
    title: 'Across the fen',
    date: today(),
    status: 'planned',
    characterNotes: {
      [tamsin.id]: 'Hesk calls in her favour: keep quiet about the cellar.',
      [odo.id]: 'Deep water everywhere. Give him a moment of courage.',
    },
    strongStart: 'Wick the cat drops a dead wisp at Tamsin’s feet. It’s still glowing.',
    scenes: [
      { id: newId(), text: 'Hire [[The Pale Ferryman]]', done: false },
      { id: newId(), text: 'Wights at a dark lantern post', done: false },
      { id: newId(), text: 'Sunken chapel at low tide', done: false },
    ],
    secretIds: secrets.slice(1).map((s) => s.id),
    locationIds: [fen.id],
    npcIds: [ferryman.id, hesk.id],
    monsterIds: [wight.id],
    encounterNotes: '3 bog wights at the post; 1 more in the chapel',
    rewards: [
      { id: newId(), text: '[[Everburning Lantern]]', done: false },
      { id: newId(), text: 'Chapel silver, 80 gp', done: false },
    ],
    recap: '',
    createdAt: now,
  };

  return { campaigns: [campaign], entities, sessions: [session1, session2], secrets };
}
