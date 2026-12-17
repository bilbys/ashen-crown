// Quest definitions (engine: src/systems/quests.js), act titles, and quest-only key items.
// Main story: act 1 "Embers" -> act 2 "Six Blades" -> act 3 "The Hollow King" (docs/WORLD_BIBLE.md). Lore: src/data/lore.js.
//
// QUEST SHAPE (RR.QUEST_DEFS[id]; `id` and `objectives` are filled in below):
//   title: string            giver: npc id            turnIn: npc id | null (null = completes itself when objectives are met)
//   main: bool               act: 1|2|3 (main story)  auto: bool (starts itself as soon as `requires` holds)
//   region: region id (where the quest takes you, for the book)
//   summary: one line (HUD / fallback)     journal: narrative text (book)     journalDone: narrative text once finished
//   requires: condition (RR.Cond in src/systems/quests.js)      onStart: dialogue action(s), e.g. {give: {kess_letter: 1}}
//   steps === objectives: [{ type, text, target?: {region, tx?, ty?, place?}, ...type fields }] (run in order)
//     kill {enemy: type|[types]|'*', count, region?}   collect {items: {id: qty}, drop?: {enemy, region, chance}}
//     reach {region}  legendary {id}  boss {boss}  talk {npc, take?}  blades {count}  secret {id?, region?, count?}
//     place {place}  interior {interior}  dungeon {dungeon}  rest  flag {flag}
//   rewards: { gold, items: {'id|fallbackId': qty}, take: {id: qty}, flags: [] }
// Runtime view for UIs: RR.Quests.get(id) / list() -> {id, title, main, act, actTitle, state, objective, progress, target,
//   journal, objectives: [{text, done, current, progress, target}], rewards: [{id, qty, icon, rarity, text} | {gold, text}], ...}
(() => {
const done = (q) => ({ quest: q, is: 'done' });
const begun = (q) => ({ quest: q, is: ['active', 'ready', 'done'] });
// Blade quests follow the trials in src/world/trials.js: flags 'trial_<blade>_parts' and 'trial_<blade>_done'.
// Their brazier and candle steps use getters, so the text shows the count and the atlas points at the next one.

RR.QUEST_DEFS = {
  // ================================================================ ACT I: EMBERS
  mq_last_lantern: {
    title: 'The Last Lantern', main: true, act: 1, auto: true, giver: 'barkeep', turnIn: 'barkeep', region: 'hollowmere',
    summary: 'You woke on the floor of the Last Lantern with ash in your mouth. Maren has an errand.',
    journal: 'I woke on the boards of a tavern with ash in my lungs and no name I trust. The woman behind the bar, Maren, poured me something hot and did not ask where I came from. She says the road north is full of the walking dead, and that a stranger who can hold a sword owes the town one clean road.',
    journalDone: 'The north road is quiet for now. Maren keeps her word and her lantern both. She says the chapel keeper has been waiting for someone like me.',
    steps: [
      { type: 'talk', npc: 'barkeep', text: 'Speak with Maren behind the bar' },
      { type: 'rest', text: 'Rest by the hearth of the Last Lantern' },
      { type: 'flag', flag: 'armed', text: 'Arm yourself: take the blade Maren offers, or buy steel from Brann' },
      { type: 'kill', enemy: ['skeleton', 'ghoul'], count: 3, text: 'Clear the restless dead from the north road', target: { region: 'elder_downs', place: 'downs_crossing', tx: 26, ty: 16 } },
    ],
    rewards: { gold: 40, items: { potion_health: 2 } },
  },
  mq_keeper: {
    title: 'Keeper of the Flame', main: true, act: 1, auto: true, giver: 'barkeep', turnIn: null, region: 'hollowmere',
    requires: done('mq_last_lantern'),
    summary: 'Maren sent you to Mother Ysolde, who tends the last flame in the chapel.',
    journal: 'The town keeps one flame that never went out: the old sun\'s last ember, in the Chapel of the Last Flame. Mother Ysolde tends it. Maren says the priest has been asking every stranger the same question, and that I should go and hear it.',
    journalDone: 'Mother Ysolde told me of the Sundering, of King Isildur and the crown that ate the light, and of six blades flung across the waste.',
    steps: [{ type: 'talk', npc: 'priest', text: 'Seek Mother Ysolde in the Chapel of the Last Flame' }],
    rewards: { gold: 10 },
  },
  blue_fire: {
    title: 'Blue Fire in the Ash', main: true, act: 1, giver: 'priest', turnIn: 'priest', region: 'ashen_wood',
    requires: { any: [done('mq_keeper'), begun('six_blades')] },
    summary: 'A blade that burns blue sleeps on an altar in the Ashen Wood.',
    journal: 'West of Hollowmere the forest burned and never stopped smouldering. Somewhere in the Ashen Wood an altar still burns blue, and Brisingr lies upon it. The dead keep away from its light. Ysolde says it is the first of the six, and the one that will recognise me. She also says it is chained: three braziers once burned around it, at Emberfall, by the Cinder Pool and in Wraith Hollow, and until they burn blue again the altar will not open. Lighting them will wake whatever was left to guard it.',
    journalDone: 'Brisingr woke in my hand with a sound like a held breath let go. One blade of six. Ysolde wept when she saw the blue light.',
    steps: [
      { type: 'reach', region: 'ashen_wood', text: 'Enter the Ashen Wood (west of Hollowmere)' },
      { type: 'flag', flag: 'trial_brisingr_parts', get text() { const c = RR.Trials.count('brisingr'); return `Light the blue braziers of the Ashen Wood (${c.have}/${c.need})`; }, get target() { return RR.Trials.next('brisingr'); } },
      { type: 'flag', flag: 'trial_brisingr_done', text: 'Wake and defeat the Cinder Warden at the altar', target: { region: 'ashen_wood', place: 'brisingr_clearing', tx: 6, ty: 13 } },
      { type: 'legendary', id: 'brisingr', text: 'Claim Brisingr from its altar', target: { region: 'ashen_wood', place: 'brisingr_clearing', tx: 6, ty: 13 } },
    ],
    rewards: { gold: 100, items: { potion_health: 2 } },
  },

  // ================================================================ ACT II: SIX BLADES
  six_blades: {
    title: 'The Six Blades', main: true, act: 2, auto: true, giver: 'priest', turnIn: 'priest',
    requires: done('blue_fire'),
    summary: 'Reclaim the six legendary blades scattered by the Sundering.',
    journal: 'Six champions held the old realm of Arnhollow, and six blades outlived them: Brisingr, Rimeheart, Grave Oath, Soulthirst, Stormbrand and Duskreaver. The Sundering flung them to every corner of the ash. Ysolde believes that when all six come home, the flame will stand tall enough to face the king who broke the sky.',
    journalDone: 'All six blades rest in Hollowmere. The flame in the chapel burns white now. Ysolde says it is not enough. It is only enough to begin.',
    steps: [{ type: 'blades', count: 6, text: 'Reclaim the legendary blades' }],
    rewards: { gold: 500, items: { potion_health_greater: 2 }, flags: ['six_blades_done'] },
  },
  war_council: {
    title: 'The War Council', main: true, act: 2, giver: 'reeve', turnIn: 'reeve', region: 'hollowmere',
    requires: done('blue_fire'),
    summary: 'Reeve Aldric needs eyes in every corner of the realm before he can plan a war.',
    journal: 'Reeve Aldric keeps a map of the realm pinned to his table with knives, one for every place he has lost contact with. He wants someone to walk the old roads and come back alive to tell him what is still there: the Downs, the peaks, the fen, the battlefield and the drowned coast.',
    journalDone: 'Aldric pulled the knives out of his map one by one as I spoke. "So there is still a realm," he said. "Then it is worth defending."',
    steps: [
      { type: 'reach', region: 'elder_downs', text: 'Scout the Elder Downs (north)' },
      { type: 'reach', region: 'frostfang', text: 'Scout the Frostfang Peaks (far north)' },
      { type: 'reach', region: 'weeping_fen', text: 'Scout the Weeping Fen (south)' },
      { type: 'reach', region: 'bone_fields', text: 'Scout the Bone Fields (east)' },
      { type: 'reach', region: 'sunken_coast', text: 'Scout the Sunken Coast (south-west)' },
    ],
    rewards: { gold: 150, items: { scroll_return: 2, ring_sapphire: 1 } },
  },
  frozen_heart: {
    title: 'The Frozen Heart', main: true, act: 2, giver: 'witch', turnIn: null, region: 'frostfang',
    requires: begun('six_blades'),
    summary: 'Old Nettle dreamed of a heart of rime beating beneath Frostfang snow.',
    journal: 'Old Nettle dreamed it three nights running: a heart of rime, still beating, under the Frostfang snow. A blade wearing the shape of a heart. Kaela the huntress keeps a lodge on the peaks; if anyone knows the paths, she does. Three sigils of old ice hold the altar shut. Break one and the cold starts mending it, so all three must fall in one run: the Glass Mere, the western drifts, the road to the lodge. Then the altar will send something out to meet me.',
    journalDone: 'Rimeheart is so cold it burns. The snow on the altar did not melt when I lifted it. Nothing about it will ever melt.',
    steps: [
      { type: 'reach', region: 'frostfang', text: 'Climb into the Frostfang Peaks (north)' },
      { type: 'flag', flag: 'trial_rimeheart_parts', text: 'Break the three frost sigils within 45 seconds', get target() { return RR.Trials.next('rimeheart'); } },
      { type: 'flag', flag: 'trial_rimeheart_done', text: 'Wake and defeat the Rime Sentinel at the summit altar', target: { region: 'frostfang', place: 'rimeheart_summit', tx: 24, ty: 3 } },
      { type: 'legendary', id: 'rimeheart', text: 'Claim Rimeheart from its altar', target: { region: 'frostfang', place: 'rimeheart_summit', tx: 24, ty: 3 } },
    ],
    rewards: { gold: 120, items: { potion_mana: 2 } },
  },
  oath_beneath: {
    title: 'Oath Beneath the Barrow', main: true, act: 2, giver: 'gravekeeper', turnIn: null, region: 'bone_fields',
    requires: begun('six_blades'),
    summary: 'The sexton speaks of a blade sworn to the dead, buried in the Bone Fields.',
    journal: 'East lie the Bone Fields, where Arnhollow buried its armies and the armies did not stay buried. Sexton Hale says a blade called Grave Oath rests on an altar among the graves, and that the dead obey whoever holds it. They do not give it up for the asking. Speak the oath at the altar and the buried companies will rise to hear it, rank after rank, and their champion last.',
    journalDone: 'When I took Grave Oath the whole field went still, as if a thousand soldiers had come to attention.',
    steps: [
      { type: 'reach', region: 'bone_fields', text: 'Cross into the Bone Fields (east)' },
      { type: 'flag', flag: 'trial_grave_oath_done', text: 'Speak the oath at the cemetery altar, hold against the dead and defeat their champion', target: { region: 'bone_fields', place: 'oath_cemetery', tx: 12, ty: 22 } },
      { type: 'legendary', id: 'grave_oath', text: 'Claim Grave Oath from the graveyard altar', target: { region: 'bone_fields', place: 'oath_cemetery', tx: 12, ty: 22 } },
    ],
    rewards: { gold: 120, items: { potion_soul: 1 } },
  },
  fen_swallowed: {
    title: 'What the Fen Swallowed', main: true, act: 2, giver: 'witch', turnIn: null, region: 'weeping_fen',
    requires: begun('six_blades'),
    summary: 'A thirsting sword lies in the Drowned Crypt, watched by a colossus of bone.',
    journal: 'The fen swallowed a crypt, and the crypt swallowed a sword that drinks souls. A colossus of bone guards it, stitched together from everyone the fen ever drowned. Nettle says the crypt key can be bought, if Pell is in a generous mood. He never is. The sword was a healer\'s once, and its altar still wants the healer\'s cup: a chalice left in the crypt\'s north-west chamber. Pour it out and the drowned will come to drink.',
    journalDone: 'The Bone Colossus came apart like a collapsing house. Soulthirst was underneath, humming, hungry.',
    steps: [
      { type: 'reach', region: 'weeping_fen', text: 'Wade into the Weeping Fen (south)' },
      { type: 'boss', boss: 'boss_bone_colossus', text: 'Destroy the Bone Colossus in the Drowned Crypt', target: { region: 'weeping_fen', place: 'drowned_crypt_gate', tx: 36, ty: 23 } },
      { type: 'flag', flag: 'trial_soulthirst_parts', text: 'Find the Healer\'s Chalice in the north-west chamber of the crypt' },
      { type: 'flag', flag: 'trial_soulthirst_done', text: 'Pour out the chalice at the altar and outlast the drowned' },
      { type: 'legendary', id: 'soulthirst', text: 'Claim Soulthirst' },
    ],
    rewards: { gold: 200, items: { potion_soul: 2 } },
  },
  storms_edge: {
    title: "Storm's Edge", main: true, act: 2, giver: 'blacksmith', turnIn: 'blacksmith', region: 'hollowmere',
    summary: 'Brann can reforge the shattered Stormbrand, given frost, fire, a rune, and the heart of a living storm.',
    journal: 'Stormbrand hangs broken on Brann\'s wall in three pieces. He can bind it again with frost to temper it, fire to wake it and a rune to hold it: two frost shards from the peaks, two ember shards from the burning wood, and a rune stone. The dead hoard runes. So does Old Nettle. But a storm blade needs a storm. At the Field of Spears in the Bone Fields one spear has never stopped humming, and something in the clouds there answers when it is touched. Brann wants its heart.',
    journalDone: 'Brann struck the anvil once and the whole smithy flashed white. Stormbrand remembers what it is.',
    steps: [
      { type: 'collect', items: { storm_heart: 1 }, text: 'Call down the Tempest Warden at the Field of Spears and take its Storm Heart', get target() { return RR.Trials.next('stormbrand'); } },
      { type: 'collect', items: { storm_heart: 1, frost_shard: 2, ember_shard: 2, rune_stone: 1 }, text: 'Gather the Storm Heart, 2 frost shards, 2 ember shards and a rune stone' },
    ],
    rewards: { take: { storm_heart: 1, frost_shard: 2, ember_shard: 2, rune_stone: 1 }, items: { stormbrand: 1 }, flags: ['stormbrand_forged'] },
  },
  last_cathedral: {
    title: 'The Last Cathedral', main: true, act: 2, giver: 'priest', turnIn: 'priest', region: 'bone_fields',
    requires: { all: [begun('six_blades'), { blades: 2 }] },
    summary: 'The Ash Knight holds Duskhold Cathedral, and the sixth blade with it.',
    journal: 'Duskhold Cathedral was Ysolde\'s order\'s house until the Ash Knight took it. He was Isildur\'s sworn shield once. Now he keeps Duskreaver on his own altar and something else besides: the Sigil of the Crown, the king\'s seal, the only key to Blackspire Keep. Ysolde says the blade will not leave its altar until evening is kept: two vesper candles, one in the west chapel and one in the east hall, and someone to stand the last hour.',
    journalDone: 'The Ash Knight knelt before he fell, as if someone had finally given him leave. Duskreaver was on the altar, and in his gauntlet, the Sigil of the Crown.',
    steps: [
      { type: 'boss', boss: 'boss_ash_knight', text: 'Slay the Ash Knight in Duskhold Cathedral', target: { region: 'bone_fields', place: 'duskhold_gate', tx: 38, ty: 8 } },
      { type: 'flag', flag: 'trial_duskreaver_parts', get text() { const c = RR.Trials.count('duskreaver'); return `Light the vesper candles in the west chapel and the east hall (${c.have}/${c.need})`; } },
      { type: 'flag', flag: 'trial_duskreaver_done', text: 'Keep the last hour at the altar of Duskreaver' },
      { type: 'legendary', id: 'duskreaver', text: 'Claim Duskreaver' },
    ],
    rewards: { gold: 300, items: { potion_health: 3 }, flags: ['ash_knight_slain'] },
  },

  // ================================================================ ACT III: THE HOLLOW KING
  mq_sigil: {
    title: 'The Sigil of the Crown', main: true, act: 3, auto: true, giver: 'priest', turnIn: null, region: 'bone_fields',
    requires: { any: [{ quest: 'six_blades', is: ['ready', 'done'] }, done('last_cathedral'), { has: 'sigil_crown' }] },
    summary: 'Blackspire Keep opens only to the king\'s seal, carried by the Ash Knight.',
    journal: 'Blackspire Keep sealed itself the night the sky broke. Only the king\'s own seal can open it: the Sigil of the Crown, carried by his last and most loyal knight. If I want to reach Isildur, I must take it from the Ash Knight\'s hand.',
    journalDone: 'The Sigil of the Crown is warm, like something that has just been held. It points north-east, toward the black spire, whichever way I turn it.',
    steps: [
      { type: 'boss', boss: 'boss_ash_knight', text: 'Slay the Ash Knight in Duskhold Cathedral', target: { region: 'bone_fields', place: 'duskhold_gate', tx: 38, ty: 8 } },
      { type: 'collect', items: { sigil_crown: 1 }, text: 'Take the Sigil of the Crown from the Ash Knight' },
    ],
    rewards: { gold: 200, items: { potion_soul: 1 } },
  },
  mq_hollow_king: {
    title: 'The Hollow King', main: true, act: 3, auto: true, giver: 'priest', turnIn: 'barkeep', region: 'blackspire',
    requires: done('mq_sigil'),
    summary: 'Carry the Sigil to Blackspire Keep and end Corrupted Isildur\'s reign.',
    journal: 'Isildur took up the Ashen Crown to save Arnhollow, and the crown hollowed him out and wore him like armour. He waits on the Ashen Throne at the top of Blackspire Keep. Everyone in Hollowmere has the same advice for me: do not listen to him. Then they look away, because none of them can say what he will offer.',
    journalDone: 'Isildur is dead. Andúril, Flame of the West, burned clean in my hand when I took it from the ash of the throne. I brought it home to the Last Lantern, and the sky over Hollowmere turned the colour of a coal that remembers it was fire.',
    steps: [
      { type: 'reach', region: 'blackspire', text: 'Cross into Blackspire (north-east, beyond Frostfang)' },
      { type: 'dungeon', dungeon: 'blackspire_keep', text: 'Unseal the gate of Blackspire Keep with the Sigil', target: { region: 'blackspire', place: 'blackspire_keep' } },
      { type: 'boss', boss: 'boss_isildur', text: 'Defeat Corrupted Isildur on the Ashen Throne' },
      { type: 'legendary', id: 'anduril', text: 'Take up Andúril, Flame of the West' },
    ],
    rewards: { gold: 1000, flags: ['isildur_slain'] },
  },

  // ================================================================ SIDE QUESTS
  // ---- Hollowmere
  restless_dead: {
    title: 'The Restless Dead', giver: 'gravekeeper', turnIn: 'gravekeeper', region: 'hollowmere',
    summary: 'The dead will not stay buried. Put eight skeletons back in the ground.',
    journal: 'Since the Sundering the dead get up, and Sexton Hale buries the same folk twice. Skeletons, mostly: the bones remember walking. He will pay what the church pays him for every eight I put down for good.',
    steps: [{ type: 'kill', enemy: 'skeleton', count: 8, text: 'Destroy skeletons' }],
    rewards: { gold: 120, items: { potion_soul: 1 } },
  },
  teeth_on_the_road: {
    title: 'Teeth on the Road', giver: 'merchant', turnIn: 'merchant', region: 'ashen_wood',
    summary: 'Wolves have taken three of Pell\'s mules. Thin the pack.',
    journal: 'Wolves took three of Pell Marrow\'s mules and a cart of good glass. He wants six of the brutes dead and swears he will pay in honest coin. Well. Coin.',
    steps: [{ type: 'kill', enemy: 'wolf', count: 6, text: 'Hunt wolves' }],
    rewards: { gold: 150, flags: ['merchant_friend'] },
  },
  sealed_letter: {
    title: 'A Sealed Letter', giver: 'merchant', turnIn: null, region: 'hollowmere',
    requires: begun('teeth_on_the_road'),
    summary: 'Pell wants a letter carried to the sexton, and wants no questions asked.',
    journal: 'A letter for Sexton Hale in the graveyard, sealed with Pell\'s thumbprint in cheap wax. "Sealed things stay sealed," he said, twice.',
    steps: [{ type: 'talk', npc: 'gravekeeper', text: 'Bring the letter to Sexton Hale in the graveyard' }],
    rewards: { gold: 60, flags: ['letter_delivered'] },
  },
  tom_ring: {
    title: 'A Ring in the Ash', giver: 'patron_old_tom', turnIn: 'patron_old_tom', region: 'ashen_wood',
    summary: 'Old Tom lost his wedding ring in the Ashen Wood, on the arm of the man who robbed him.',
    journal: 'Old Tom was robbed on the west road years ago. The thief took his wedding ring and then the ash took the thief, and now the thief walks the Ashen Wood with the ring still on his finger. Tom wants it back. "Not for the gold. For Elsa. She\'d have my hide for losing it."',
    journalDone: 'Tom held the ring up to the hearth for a long time and said nothing at all. Then he bought me a drink with money he did not have.',
    steps: [{ type: 'collect', items: { tom_ring: 1 }, drop: { enemy: ['skeleton', 'ghoul', 'wraith'], region: 'ashen_wood', chance: 0.3 }, text: 'Search the dead of the Ashen Wood for Tom\'s ring', target: { region: 'ashen_wood', place: 'wraith_hollow', tx: 24, ty: 16 } }],
    rewards: { take: { tom_ring: 1 }, gold: 90, items: { ring_jade: 1 } },
  },
  kess_letters: {
    title: 'Letters to the Sea', giver: 'patron_widow_kess', turnIn: 'patron_widow_kess', region: 'sunken_coast',
    onStart: { give: { kess_letter: 1 } },
    summary: 'Widow Kess writes to a husband the sea took. Carry her letter to the lighthouse keeper.',
    journal: 'Kess\'s husband Davin sailed from the Sunken Coast the week before the Sundering and never came back. She still writes to him every month and has no one to carry the letters. Old Wick keeps the lighthouse there; he knew Davin. She asked me to bring Wick her letter, "so it is at least near the water."',
    journalDone: 'Wick gave me Davin\'s last log entry to bring back. Kess read it twice and folded it into her letters. "He was coming home," she said. "That is all I wanted to know."',
    steps: [{ type: 'talk', npc: 'keeper', take: { kess_letter: 1 }, text: 'Carry Kess\'s letter to Old Wick at the lighthouse', target: { region: 'sunken_coast', place: 'drowned_light' } }],
    rewards: { gold: 80, items: { potion_soul: 1 } },
  },
  lysa_verses: {
    title: 'The Lost Verses', giver: 'bard', turnIn: 'bard', region: 'hollowmere',
    summary: 'Lysa\'s ballad of the old realm has holes in it. The missing verses are hidden places.',
    journal: 'Lysa is writing the Ballad of Arnhollow, and three of its verses are missing. Every one, she says, is a place the old masons hid: a wall that is not a wall, a crack that opens under a heavy blow, a path behind the leaves. Find three such secrets and she will have her song.',
    journalDone: 'Lysa sang the finished ballad for the whole tavern. Old Tom cried into his ale and denied it.',
    steps: [{ type: 'secret', count: 3, text: 'Uncover hidden places anywhere in the realm' }],
    rewards: { gold: 150, items: { ring_sapphire: 1 } },
  },
  brann_embers: {
    title: 'Fuel for the Forge', giver: 'blacksmith', turnIn: 'blacksmith', region: 'ashen_wood',
    requires: done('mq_last_lantern'),
    summary: 'Coal is gone. Brann wants ember shards from the Ashen Wood to keep his forge alive.',
    journal: 'Hollowmere ran out of coal a year ago. Brann has been burning furniture. The Ashen Wood still smoulders, and its dead carry ember shards that burn for a month. Three would keep the forge hot through the winter. Brann says he will make it worth my while in steel.',
    journalDone: 'Brann fed the shards to his forge and it roared like it was angry about the wait. He gave me a coat of Ashguard mail from the back of the smithy.',
    steps: [{ type: 'collect', items: { ember_shard: 3 }, text: 'Bring Brann three ember shards (Ashen Wood)', target: { region: 'ashen_wood' } }],
    rewards: { take: { ember_shard: 3 }, gold: 60, items: { 'ashguard_chest|chainmail': 1 } },
  },

  // ---- Elder Downs
  downs_watchtower: {
    title: 'The Watchtower\'s Secret', giver: 'reeve', turnIn: 'reeve', region: 'elder_downs',
    requires: done('mq_last_lantern'),
    summary: 'The ruined watchtower on the Elder Downs hid the realm\'s signal fires. Aldric wants to know what is left.',
    journal: 'The Warden\'s Tower on the Elder Downs was the first of Arnhollow\'s signal fires. Aldric says the old garrison kept a cache there that was never recorded on any map, because the men who built it did not want it found. He wants to know whether it is still there.',
    journalDone: 'The watchtower kept its secret well. Aldric made me tell him every detail, then wrote none of it down.',
    steps: [
      { type: 'reach', region: 'elder_downs', text: 'Travel to the Elder Downs (north of Hollowmere)' },
      { type: 'secret', id: 'wardens_cellar', text: 'Find the hidden cache under the Warden\'s Tower', target: { region: 'elder_downs', place: 'wardens_tower' } },
    ],
    rewards: { gold: 120, items: { potion_health_greater: 2 } },
  },
  downs_barrow: {
    title: 'Barrow Lights', giver: 'gravekeeper', turnIn: 'gravekeeper', region: 'elder_downs',
    requires: done('restless_dead'),
    summary: 'Lights move between the standing stones at night. Hale knows what that means.',
    journal: 'Shepherds who still cross the Elder Downs see lights between the standing stones at night. Sexton Hale says those are barrow-lights: the old kings\' dead, awake and looking for something to follow. He wants them put down before they find the road to Hollowmere.',
    journalDone: 'The Downs are dark again at night, the ordinary kind of dark. Hale says that is the best kind.',
    steps: [{ type: 'kill', enemy: '*', region: 'elder_downs', count: 10, text: 'Put down the barrow-dead of the Elder Downs', target: { region: 'elder_downs', place: 'kingsbarrow' } }],
    rewards: { gold: 140, items: { 'wanderer_boots|worn_boots': 1 } },
  },

  // ---- Frostfang
  kaela_white_hunt: {
    title: 'The White Hunt', giver: 'huntress', turnIn: 'huntress', region: 'frostfang',
    summary: 'The Frostfang wolves have learned to hunt people. Kaela wants the pack broken.',
    journal: 'Kaela says the Frostfang wolves were ordinary once. Since the Sundering they have learned to hunt people, and they have learned to be patient about it. She wants the pack broken before the thaw, while their tracks still show in the snow.',
    journalDone: 'Kaela counted the pelts twice. "That\'s the pack," she said. "The next one will be smarter." She gave me Frostborne boots anyway.',
    steps: [{ type: 'kill', enemy: 'wolf', region: 'frostfang', count: 8, text: 'Hunt the wolves of Frostfang', target: { region: 'frostfang', place: 'wolfjaw_pass' } }],
    rewards: { gold: 200, items: { 'frostborne_boots|iron_greaves': 1 } },
  },
  kaela_arrows: {
    title: 'Frost-Tipped', giver: 'huntress', turnIn: 'huntress', region: 'frostfang',
    requires: begun('kaela_white_hunt'),
    summary: 'Kaela tips her arrows with frost shards. She is out.',
    journal: 'Kaela tips her arrows with frost shards, so that what she hits stays where it is. She has three arrows left and nothing to tip them with. The dead on the peaks carry shards in their ribs.',
    journalDone: 'Kaela made me a pair of Frostborne mittens while she fletched. She did not look up once.',
    steps: [{ type: 'collect', items: { frost_shard: 3 }, text: 'Bring Kaela three frost shards', target: { region: 'frostfang', place: 'hunters_lodge' } }],
    rewards: { take: { frost_shard: 3 }, gold: 60, items: { 'frostborne_gloves|leather_gloves': 1, potion_mana: 2 } },
  },
  pell_caravan: {
    title: 'The Last Caravan', giver: 'merchant', turnIn: 'merchant', region: 'frostfang',
    requires: done('teeth_on_the_road'),
    onStart: { give: { pell_manifest: 1 } },
    summary: 'Pell\'s last caravan to Frostfang never arrived. Kaela may know what happened.',
    journal: 'Pell\'s last caravan went north to the Frostfang peaks and never came back. He wants the manifest taken to Kaela at the Hunter\'s Lodge: if anyone found the wagons, she did. He is very clear that this is about the cargo. He is not very convincing.',
    journalDone: 'The caravan never reached the peaks. Kaela found the drivers\' camp abandoned and their tracks heading home. Pell took the news quietly, and gave me more than he owed.',
    steps: [{ type: 'talk', npc: 'huntress', take: { pell_manifest: 1 }, text: 'Bring the caravan manifest to Kaela at the Hunter\'s Lodge' }],
    rewards: { gold: 150, items: { potion_health: 3 } },
  },

  // ---- Weeping Fen
  bog_remedy: {
    title: 'Bog Remedy', giver: 'witch', turnIn: 'witch', region: 'weeping_fen',
    summary: 'Old Nettle needs bone dust and soul essence for a draught against the ash-cough.',
    journal: 'Half of Hollowmere has the ash-cough. Old Nettle can brew against it with five pinches of bone dust and two drops of soul essence. The dead carry both and have no further use for them.',
    journalDone: 'The town coughs a little less. Nettle pretends not to care.',
    steps: [{ type: 'collect', items: { bone_dust: 5, soul_essence: 2 }, text: 'Gather bone dust and soul essence' }],
    rewards: { take: { bone_dust: 5, soul_essence: 2 }, gold: 80, items: { potion_health: 3, potion_mana: 2 } },
  },
  nettle_fen_heart: {
    title: 'Heart of the Fen', giver: 'witch', turnIn: 'witch', region: 'weeping_fen',
    requires: done('mq_last_lantern'),
    summary: 'The bog slimes are eating Nettle\'s herb beds. She wants them boiled down.',
    journal: 'Something in the Weeping Fen is feeding the bog slimes, and the bog slimes are eating Nettle\'s herb beds. She wants six of them boiled down. "The jelly in the middle," she said, "is the heart of the fen. Bring me the fen\'s heart, and I will stop it from beating so loud."',
    journalDone: 'Nettle\'s herbs are safe. Her cauldron now smells of the fen. She seems pleased about that.',
    steps: [{ type: 'kill', enemy: 'bog_slime', region: 'weeping_fen', count: 6, text: 'Destroy the bog slimes of the Weeping Fen', target: { region: 'weeping_fen', place: 'sorrowpool' } }],
    rewards: { gold: 120, items: { potion_poison: 2, potion_mana: 1 } },
  },
  hale_colossus: {
    title: 'What the Colossus Kept', giver: 'gravekeeper', turnIn: 'gravekeeper', region: 'weeping_fen',
    requires: done('restless_dead'),
    summary: 'The Bone Colossus is made of Hollowmere\'s drowned. Hale wants them free.',
    journal: 'Sexton Hale has a list of names: everyone the Weeping Fen drowned since the Sundering. He believes the Bone Colossus is stitched from all of them. He cannot bury them while it stands.',
    journalDone: 'Hale read every name on his list aloud at the graveside. It took an hour. I stayed for all of it.',
    steps: [{ type: 'boss', boss: 'boss_bone_colossus', text: 'Destroy the Bone Colossus in the Drowned Crypt', target: { region: 'weeping_fen', place: 'drowned_crypt_gate', tx: 36, ty: 23 } }],
    rewards: { gold: 200, items: { ring_onyx: 1 } },
  },

  // ---- Bone Fields
  ysolde_saints: {
    title: 'Bones of the Saints', giver: 'priest', turnIn: 'priest', region: 'bone_fields',
    requires: begun('six_blades'),
    summary: 'Cultists are digging up the saints of Duskhold. Ysolde wants them stopped.',
    journal: 'The cult of the Hollow Crown is digging up the saints buried around Duskhold Cathedral and carrying their bones away. Ysolde does not know what they want with them, and does not want to find out.',
    journalDone: 'The diggers are gone. Ysolde lit a candle for every saint they took and one more for the cultists. "They were somebody\'s too," she said.',
    steps: [{ type: 'kill', enemy: 'cultist', region: 'bone_fields', count: 6, text: 'Drive off the grave-robbing cultists in the Bone Fields', target: { region: 'bone_fields', place: 'oath_cemetery' } }],
    rewards: { gold: 120, items: { 'bonewright_helm|knight_helm': 1, potion_soul: 1 } },
  },

  // ---- Sunken Coast
  wick_light: {
    title: 'The Drowned Light', giver: 'keeper', turnIn: 'keeper', region: 'sunken_coast',
    summary: 'The lighthouse has been dark since the Sundering. Old Wick wants it lit again.',
    journal: 'Old Wick has kept a dark lighthouse for years. The great lamp needs a flame that will not drown, and Wick says the old keepers stored something for exactly this in a cellar he has never been able to find. Two ember shards would do for the spark.',
    journalDone: 'The Drowned Light burns again. Wick says the ships will see it. There are no ships. He knows. He lit it anyway.',
    steps: [
      { type: 'secret', region: ['sunken_coast', 'lighthouse'], text: 'Find the old keepers\' hiding place on the coast', target: { region: 'sunken_coast', place: 'grey_gull' } },
      { type: 'collect', items: { ember_shard: 2 }, text: 'Bring Wick two ember shards for the great lamp' },
    ],
    rewards: { take: { ember_shard: 2 }, gold: 150, items: { 'saltworn_chest|chainmail': 1 } },
  },
  wick_wreckers: {
    title: 'Wreckers\' Shore', giver: 'keeper', turnIn: 'keeper', region: 'sunken_coast',
    summary: 'The drowned crews walk up out of the surf at night. Wick wants his beach back.',
    journal: 'Every night the drowned crews of the Sunken Coast walk up out of the surf and stand on the beach, facing the lighthouse. Wick says they are waiting for a signal. He would rather they waited somewhere else.',
    journalDone: 'The beach is empty. Wick still watches it every night. "Habit," he says.',
    steps: [{ type: 'kill', enemy: '*', region: 'sunken_coast', count: 10, text: 'Clear the drowned dead from the Sunken Coast', target: { region: 'sunken_coast', place: 'gravewater_strand' } }],
    rewards: { gold: 120, items: { 'saltworn_helm|iron_helm': 1 } },
  },

  // ---- Blackspire
  aldric_scouts: {
    title: 'Lost Scouts of Blackspire', giver: 'reeve', turnIn: 'reeve', region: 'blackspire',
    requires: { any: [begun('mq_sigil'), { blades: 4 }] },
    summary: 'Aldric sent four scouts toward Blackspire. None came back.',
    journal: 'Aldric sent four scouts toward Blackspire before the war council had even met. None came back. He is not asking me to find them. He is asking me to make the road safe enough that the next ones do.',
    journalDone: 'Aldric listened to my report with his eyes shut. Then he unpinned four names from his map and put them in his breast pocket.',
    steps: [
      { type: 'reach', region: 'blackspire', text: 'Reach the blighted highland of Blackspire' },
      { type: 'kill', enemy: '*', region: 'blackspire', count: 12, text: 'Break the hold of the Hollow King\'s servants on Blackspire', target: { region: 'blackspire', place: 'kingsroad' } },
    ],
    rewards: { gold: 400, items: { potion_health_greater: 3, ring_ember: 1 } },
  },
  lysa_last_song: {
    title: 'The King\'s Last Song', giver: 'bard', turnIn: 'bard', region: 'blackspire',
    requires: { all: [done('lysa_verses'), { blades: 3 }] },
    summary: 'Lysa believes Isildur hid one last song in Blackspire before the crown took him.',
    journal: 'There is a rumour among bards that King Isildur wrote one last song before the crown took him, and hid it somewhere in the highland around his keep. Lysa wants it, badly. "Every song about him is a song about the monster. I want one about the man."',
    journalDone: 'The song was a lullaby. Lysa sang it once, very quietly, and then put it away and said she would not sing it again until the king was dead.',
    steps: [{ type: 'secret', region: ['blackspire', 'blackspire_keep'], text: 'Find the hiding place of Isildur\'s last song in Blackspire', target: { region: 'blackspire', place: 'chapel_of_ash' } }],
    rewards: { gold: 300, items: { ring_ruby: 1 } },
  },
};
Object.entries(RR.QUEST_DEFS).forEach(([id, q]) => { q.id = id; q.objectives = q.steps; });

RR.QUEST_ACTS = {
  1: { title: 'Act I: Embers', blurb: 'A stranger wakes in the last lit tavern in Arnhollow, with ash in their lungs and no name worth trusting.' },
  2: { title: 'Act II: Six Blades', blurb: 'Six champions\' blades lie scattered across the waste. Each one brought home makes the last flame burn higher.' },
  3: { title: 'Act III: The Hollow King', blurb: 'The Sigil of the Crown opens Blackspire Keep, where Isildur waits on the Ashen Throne.' },
};

// Quest-only key items (kept here so they live with their quests). Existing ids are never overwritten.
if (RR.ITEMS) {
  const K = (id, name, icon, lore) => ({ id, name, type: 'key', rarity: 'uncommon', icon, stack: 1, stats: {}, price: 0, lore, noSell: true, quest: true });
  [
    K('tom_ring', 'Tom\'s Wedding Ring', 'items/rings/ring_bone', 'A plain brass band, worn thin on one side. Inside: "T. & E., always."'),
    K('kess_letter', 'Letter to Davin', 'items/scroll', 'Addressed in a careful hand to a man the sea took. The seal has been opened and closed many times.'),
    K('pell_manifest', 'Caravan Manifest', 'items/scroll', 'Twelve crates of glass, four of salt, one of "personal effects". Someone has underlined the last line twice.'),
    { ...K('storm_heart', 'Storm Heart', 'guardians/storm_heart', 'It beats once for every strike, a little before the thunder. Hold it and the hair on your arms remembers the Field of Spears.'), rarity: 'epic' },
  ].forEach((it) => { if (!RR.ITEMS[it.id]) RR.ITEMS[it.id] = it; });
}

})();
