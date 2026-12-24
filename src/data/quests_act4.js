// Act IV, "The Long Morning" (ACT4 team): the main story after Isildur's fall. Dialogue: dialogue_act4.js. Runtime: src/npcs/act4.js.
// Starts by itself once flags.dawn_returned is set and the player next walks through a door or into a region.
//   mq4_embers -> mq4_pale and mq4_sea -> once either is done, mq4_wyrm and mq4_drowned -> all four: mq4_crown (the choice)
// A chapter that has begun stays begun (saves from when all four opened at once). RR.ACT4_SECOND says when the second pair opens;
// the Wyrmspine's pass (RR.PASS_RULES) and the ferry (src/world/drowned_ferry.js) follow it.
// RR.Act4.sync() sets the flags below, also for anything the player did before the chapter began.
//   act4_<key>_met   spoke with the land's keeper     act4_sea_end   reached floor 5 of the Endless Crypt
//   act4_choice      the last shard's fate is decided; act4_ending = 'quench' | 'guard' | 'wear'; act4_done = the act is over
(() => {
if (!RR.QUEST_DEFS) return;
const done = (q) => ({ quest: q, is: 'done' });

// The four chapters. end: the boss that closes it, or {floor} of the Endless Crypt. Also read by src/npcs/act4.js.
RR.ACT4_CHAPTERS = {
  pale: { quest: 'mq4_pale', region: 'pale_wood', npc: 'pale_warden', dungeon: 'ice_palace', boss: 'pale_huntsman' },
  sea: { quest: 'mq4_sea', region: 'hollow_sea', npc: 'caravan_master', dungeon: 'endless_crypt', floor: 5 },
  wyrm: { quest: 'mq4_wyrm', region: 'wyrmspine', npc: 'wyrm_hermit', dungeon: 'lava_forge', boss: 'wyrm_blue_fire' },
  drowned: { quest: 'mq4_drowned', region: 'drowned_city', npc: 'harbour_elder', dungeon: 'drowned_cathedral', boss: 'drowned_queen' },
};
const C = RR.ACT4_CHAPTERS;
RR.ACT4_SECOND = { any: [done('mq4_pale'), done('mq4_sea')] };
const npcAt = (key) => (RR.npcTarget && RR.npcTarget(C[key].npc)) || { region: C[key].region };
// The way into a land: its own ground, except the Drowned City, which only the ferry at the lighthouse reaches.
const wayIn = (key) => {
  if (key !== 'drowned') return { region: C[key].region };
  const door = RR.regions.sunken_coast?.doors?.find((d) => d.interior === 'lighthouse');
  return { region: 'sunken_coast', ...(door ? { tx: door.tx, ty: door.ty } : {}) };
};
// The dungeon's door: a place named after it, else the region's 'D' tile, else just the region.
const doorOf = (key) => {
  const { region, dungeon } = C[key], reg = RR.regions[region];
  const p = reg?.places?.find((x) => x.id === dungeon);
  if (p) return { region, tx: p.tx, ty: p.ty };
  const rows = typeof reg?.map === 'string' ? reg.map.replace(/\r/g, '').split('\n').filter((l) => l.length) : [];
  const ty = rows.findIndex((r) => r.includes('D'));
  return ty >= 0 ? { region, tx: rows[ty].indexOf('D'), ty } : { region };
};
const chapter = (key, o) => ({
  main: true, act: 4, auto: true, giver: 'reeve', turnIn: null, region: C[key].region, requires: o.second ? { all: [done('mq4_embers'), RR.ACT4_SECOND] } : done('mq4_embers'), title: o.title,
  summary: o.summary, journal: o.journal, journalDone: o.journalDone, rewards: o.rewards,
  steps: [
    { type: 'reach', region: C[key].region, text: o.reach, get target() { return wayIn(key); } },
    { type: 'flag', flag: `act4_${key}_met`, text: o.meet, get target() { return npcAt(key); } },
    { ...(C[key].boss ? { type: 'boss', boss: C[key].boss } : { type: 'flag', flag: `act4_${key}_end` }), text: o.end, get target() { return doorOf(key); } },
  ],
});

Object.assign(RR.QUEST_DEFS, {
  mq4_embers: {
    title: 'A Crown in Pieces', main: true, act: 4, auto: true, giver: 'priest', turnIn: null, region: 'hollowmere',
    requires: { flag: 'dawn_returned' },
    summary: 'The sun is back, but the shard of the crown in your pack has grown warm again.',
    journal: 'I thought it was over. The sun came up, and the town stood in the street and wept at it. Then, on the third morning, the shard of the Ashen Crown burned a hole through the cloth I keep it in. It is warm. It pulls, a little, like a dog that has heard its name. Mother Ysolde should see this.',
    journalDone: 'The crown broke when Isildur fell, but it did not die. Four splinters flew out over the edges of the map, and four quiet lands have started to go dark. Ysolde says the shard I carry wants them back. Aldric says that is the first useful thing a crown has ever done.',
    steps: [
      { type: 'flag', flag: 'act4_ysolde', text: 'Show the warm crown shard to Mother Ysolde in the chapel', get target() { return RR.npcTarget?.('priest'); } },
      { type: 'flag', flag: 'act4_aldric', text: 'Hear the four reports in the Reeve\'s Hall', get target() { return RR.npcTarget?.('reeve'); } },
    ],
    rewards: { gold: 250, items: { potion_health_greater: 3 } },
  },

  mq4_pale: chapter('pale', {
    title: 'The Warden\'s Winter',
    summary: 'A splinter fell in the Pale Wood, north-west past Frostfang. Something there has begun to hunt.',
    reach: 'Enter the Pale Wood (west of the Frostfang Peaks)', meet: 'Find the warden of the Pale Wood', end: 'End the Pale Huntsman in the Ice Palace',
    journal: 'West of Frostfang the trees are white on every side, and no one who lives near them says their name after dark. Kaela heard horns there the night the crown broke. One horn, she says, and then a great many answers.',
    journalDone: 'The Huntsman kept a splinter of the crown under his tongue, so that he would never have to say whose hunt it was. It came to my hand like a hound coming to heel. The wood is only cold now.',
    rewards: { gold: 600, items: { potion_soul: 1, 'frost_shard|soul_essence': 4 } },
  }),
  mq4_sea: chapter('sea', {
    title: 'Five Floors Down',
    summary: 'A splinter sank into the Hollow Sea, and the dead there have started to dig.',
    reach: 'Enter the Hollow Sea (west of the Elder Downs)', meet: 'Find the master of the last caravan', end: 'Reach the fifth floor of the Endless Crypt',
    journal: 'The Hollow Sea was water once. Now it is sand, and under the sand there is a crypt. Traders used to say it had one floor. Then they said it had two. The splinter fell down its stair, and everything buried there woke up with the same idea: deeper.',
    journalDone: 'On the fifth floor the dead had laid down their picks in a ring around the splinter, with their backs to it. They were not guarding it. They were listening to something beneath them. I took it and climbed, and I did not look at how far down the stair still went.',
    rewards: { gold: 600, items: { potion_soul: 1, 'rune_stone|soul_essence': 3 } },
  }),
  mq4_wyrm: chapter('wyrm', {
    second: true,
    title: 'The Colour of the Fire',
    summary: 'A splinter lodged in the Wyrmspine, and the old fire under it has turned blue.',
    reach: 'Climb into the Wyrmspine (east of the Elder Downs)', meet: 'Find the hermit of the Wyrmspine', end: 'Slay the Wyrm of Blue Fire in the Lava Forge',
    journal: 'The smiths of Arnhollow lit their first forge from the Wyrmspine, and paid for it every year in iron. Nobody has paid in eleven years. Brann says the glow over the ridge has changed colour, and that he has only seen that blue once, on a sword.',
    journalDone: 'The wyrm had swallowed the splinter and could not bring it up again. It burned from the inside for weeks, and it blamed everything it could see. I do not think it was sorry to stop.',
    rewards: { gold: 800, items: { potion_soul: 2, 'ember_shard|soul_essence': 5 } },
  }),
  mq4_drowned: chapter('drowned', {
    second: true,
    title: 'The Queen Below',
    summary: 'A splinter sank off the Sunken Coast. At low tide you can hear bells.',
    reach: 'Take the ferry from the lighthouse to the Drowned City (Sunken Coast)', meet: 'Find the elder of the drowned harbour', end: 'Lay the Drowned Queen to rest in the Drowned Cathedral',
    journal: 'Old Wick sent a letter, and Old Wick does not send letters. A city has come up out of the water beyond his light, with its streets still full of sea and its bells still ringing the hours. There is a ferry at his landing now. He did not build it.',
    journalDone: 'She wore the splinter on a chain, where a wedding ring would go. She called me by his name, right up to the end. I let her. The bells stopped when she did, and the tide went out further than Wick has ever seen it go.',
    rewards: { gold: 800, items: { potion_soul: 2, potion_health_greater: 3 } },
  }),

  mq4_crown: {
    title: 'What the Crown Is Owed', main: true, act: 4, auto: true, giver: 'priest', turnIn: null, region: 'hollowmere',
    requires: { all: ['mq4_pale', 'mq4_sea', 'mq4_wyrm', 'mq4_drowned'].map(done) },
    summary: 'The four splinters have joined the shard. The last piece of the Ashen Crown must be given a fate.',
    journal: 'Four splinters, and each one closed over the shard in my pack like skin over a cut. It is one piece now, as long as my hand, and it hums. It is all the crown there is left in the world. Somebody has to decide what becomes of it, and everyone in Hollowmere is looking at me.',
    get journalDone() {
      return {
        quench: 'I put the last of the crown into the last of the old sun, and both of them went out. The chapel is an ordinary room now. Children play in it. Ysolde says it is the holiest it has ever been.',
        guard: 'The last of the crown lies somewhere cold, with a name carved over it and a lantern beside it. There is a rota. Aldric is very proud of the rota. Nobody is ever alone with it, and that was the only thing that ever made it dangerous.',
        wear: 'I kept it. It is quiet, most days. I have told everyone I do not hear anything, and Maren looked at me for a long time before she said "good".',
      }[RR.state.flags?.act4_ending] || 'The last shard of the Ashen Crown has met its fate.';
    },
    steps: [
      { type: 'flag', flag: 'act4_ysolde2', text: 'Bring the mended shard to Mother Ysolde in the chapel', get target() { return RR.npcTarget?.('priest'); } },
      { type: 'flag', flag: 'act4_choice', text: 'Decide the fate of the last shard with Maren at the Last Lantern', get target() { return RR.npcTarget?.('barkeep'); } },
    ],
    rewards: { gold: 1500, flags: ['act4_done'] },
  },
});
['mq4_embers', 'mq4_crown', ...Object.values(C).map((c) => c.quest)].forEach((id) => { const q = RR.QUEST_DEFS[id]; q.id = id; q.objectives = q.steps; });

if (RR.QUEST_ACTS) RR.QUEST_ACTS[4] = { title: 'Act IV: The Long Morning', blurb: 'The king is dead and the sun is up. But the crown broke into pieces, and the pieces landed somewhere.' };
// Standing: the chapters help everyone a little; the choice at the end moves the most (RR.Act4.choose in src/npcs/act4.js).
if (RR.REP_QUESTS) Object.assign(RR.REP_QUESTS, { mq4_embers: {}, mq4_pale: { hunters: 12, hollowmere: 4 }, mq4_sea: { hollowmere: 8 }, mq4_wyrm: { hollowmere: 8 }, mq4_drowned: { hollowmere: 8 }, mq4_crown: {} });

// ---- rewards. The rings come from the choice; the circlet from the secret final boss. None of them is a blade.
if (RR.ITEMS) {
  const R = (id, name, rarity, type, stats, lore) => ({ id, name, type, rarity, icon: `act4/${id}`, stack: 1, stats, price: 1200, lore, noSell: true });
  [
    R('ring_last_flame', 'Ring of the Last Flame', 'epic', 'ring', { maxHp: 25, manaRegen: 0.8, spellPower: 6 }, 'Cast from the bowl that held the chapel\'s flame. It has been out for a while now, and it is still warm.'),
    R('ring_wardens', 'Warden\'s Band', 'epic', 'ring', { armor: 6, maxStamina: 20, moveSpeed: 0.03 }, 'One of nine. The other eight are on the hands of people who have agreed not to sleep at the same time.'),
    R('ring_ashen_crown', 'Ring of the Ashen Crown', 'epic', 'ring', { damage: 4, crit: 0.06, lifesteal: 0.02, maxHp: -15 }, 'You had it made small, so that it would not look like a crown. It knows what it is.'),
    R('nameless_circlet', 'The Nameless Circlet', 'legendary', 'helm', { armor: 5, maxHp: 25, maxMana: 15, spellPower: 8, crit: 0.04 }, 'It was never his crown. It was only his. When its bearer is near death, the light it lost comes back for a moment.'),
  ].forEach((it) => { if (!RR.ITEMS[it.id]) RR.ITEMS[it.id] = it; });
}
})();
