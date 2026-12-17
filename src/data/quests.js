// Quest definitions (engine and field reference: src/systems/quests.js).
// giver/turnIn are NPC ids from src/npcs/_npcs.js. turnIn: null = completes the moment its steps are done.
RR.QUEST_DEFS = {
  six_blades: {
    title: 'The Six Blades', main: true, giver: 'priest', turnIn: 'priest',
    summary: 'Reclaim the six legendary blades scattered by the Sundering.',
    steps: [{ type: 'blades', count: 6, text: 'Reclaim the legendary blades' }],
    rewards: { gold: 500, flags: ['six_blades_done'] },
  },
  blue_fire: {
    title: 'Blue Fire in the Ash', giver: 'priest', turnIn: null,
    requires: { quest: 'six_blades', is: ['active', 'ready', 'done'] },
    summary: 'A blade that burns blue sleeps on an altar in the Ashen Wood.',
    steps: [
      { type: 'reach', region: 'ashen_wood', text: 'Enter the Ashen Wood (west)' },
      { type: 'legendary', id: 'brisingr', text: 'Claim Brisingr from its altar' },
    ],
    rewards: { gold: 100, items: { potion_health: 2 } },
  },
  frozen_heart: {
    title: 'The Frozen Heart', giver: 'witch', turnIn: null,
    requires: { quest: 'six_blades', is: ['active', 'ready', 'done'] },
    summary: 'Old Nettle dreamed of a heart of rime beating beneath Frostfang snow.',
    steps: [
      { type: 'reach', region: 'frostfang', text: 'Climb into the Frostfang Peaks (north)' },
      { type: 'legendary', id: 'rimeheart', text: 'Claim Rimeheart from its altar' },
    ],
    rewards: { gold: 120, items: { potion_mana: 2 } },
  },
  oath_beneath: {
    title: 'Oath Beneath the Barrow', giver: 'gravekeeper', turnIn: null,
    requires: { quest: 'six_blades', is: ['active', 'ready', 'done'] },
    summary: 'The sexton speaks of a blade sworn to the dead, buried in the Bone Fields.',
    steps: [
      { type: 'reach', region: 'bone_fields', text: 'Cross into the Bone Fields (east)' },
      { type: 'legendary', id: 'grave_oath', text: 'Claim Grave Oath from the graveyard altar' },
    ],
    rewards: { gold: 120, items: { potion_soul: 1 } },
  },
  fen_swallowed: {
    title: 'What the Fen Swallowed', giver: 'witch', turnIn: null,
    requires: { quest: 'six_blades', is: ['active', 'ready', 'done'] },
    summary: 'A thirsting sword lies in the Drowned Crypt, watched by a colossus of bone.',
    steps: [
      { type: 'reach', region: 'weeping_fen', text: 'Wade into the Weeping Fen (south)' },
      { type: 'boss', boss: 'boss_bone_colossus', text: 'Destroy the Bone Colossus in the Drowned Crypt' },
      { type: 'legendary', id: 'soulthirst', text: 'Claim Soulthirst' },
    ],
    rewards: { gold: 200, items: { potion_soul: 2 } },
  },
  last_cathedral: {
    title: 'The Last Cathedral', giver: 'priest', turnIn: 'priest',
    requires: { all: [{ quest: 'six_blades', is: ['active', 'ready', 'done'] }, { blades: 2 }] },
    summary: 'The Ash Knight holds Duskhold Cathedral, and the sixth blade with it.',
    steps: [
      { type: 'boss', boss: 'boss_ash_knight', text: 'Slay the Ash Knight in Duskhold Cathedral' },
      { type: 'legendary', id: 'duskreaver', text: 'Claim Duskreaver' },
    ],
    rewards: { gold: 300, items: { potion_health: 3 }, flags: ['ash_knight_slain'] },
  },
  storms_edge: {
    title: "Storm's Edge", giver: 'blacksmith', turnIn: 'blacksmith',
    summary: 'Brann can reforge the shattered Stormbrand, given frost, fire and a rune to bind them.',
    steps: [{ type: 'collect', items: { frost_shard: 1, ember_shard: 1, rune_stone: 1 }, text: 'Find a frost shard, an ember shard and a rune stone' }],
    rewards: { take: { frost_shard: 1, ember_shard: 1, rune_stone: 1 }, items: { stormbrand: 1 }, flags: ['stormbrand_forged'] },
  },
  restless_dead: {
    title: 'The Restless Dead', giver: 'gravekeeper', turnIn: 'gravekeeper',
    summary: 'The dead will not stay buried. Put eight skeletons back in the ground.',
    steps: [{ type: 'kill', enemy: 'skeleton', count: 8, text: 'Destroy skeletons' }],
    rewards: { gold: 120, items: { potion_soul: 1 } },
  },
  bog_remedy: {
    title: 'Bog Remedy', giver: 'witch', turnIn: 'witch',
    summary: 'Old Nettle needs bone dust and soul essence for a draught against the ash-cough.',
    steps: [{ type: 'collect', items: { bone_dust: 5, soul_essence: 2 }, text: 'Gather bone dust and soul essence' }],
    rewards: { take: { bone_dust: 5, soul_essence: 2 }, gold: 80, items: { potion_health: 3, potion_mana: 2 } },
  },
  teeth_on_the_road: {
    title: 'Teeth on the Road', giver: 'merchant', turnIn: 'merchant',
    summary: 'Wolves have taken three of Pell\'s mules. Thin the pack.',
    steps: [{ type: 'kill', enemy: 'wolf', count: 6, text: 'Hunt wolves' }],
    rewards: { gold: 150, flags: ['merchant_friend'] },
  },
  sealed_letter: {
    title: 'A Sealed Letter', giver: 'merchant', turnIn: null,
    requires: { quest: 'teeth_on_the_road', is: ['active', 'ready', 'done'] },
    summary: 'Pell wants a letter carried to the sexton, and wants no questions asked.',
    steps: [{ type: 'talk', npc: 'gravekeeper', text: 'Bring the letter to Sexton Hale in the graveyard' }],
    rewards: { gold: 60, flags: ['letter_delivered'] },
  },
};
Object.entries(RR.QUEST_DEFS).forEach(([id, q]) => (q.id = id));
