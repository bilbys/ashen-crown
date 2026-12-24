// Factions and what standing with them changes (WAYS team). Engine: src/systems/reputation.js (RR.Rep).
// Standing runs from -100 to 100. Tune numbers here; nothing else needs editing.
RR.REP_TIERS = [ // lowest first: a tier holds from `min` up to the next one. price = shop price multiplier (never past 15%).
  { id: 'hated', name: 'Hated', min: -100, price: 1.15, color: 0xc84030 },
  { id: 'distrusted', name: 'Distrusted', min: -49, price: 1.08, color: 0xc88040 },
  { id: 'neutral', name: 'Neutral', min: -14, price: 1, color: 0xb8ab90 },
  { id: 'friendly', name: 'Friendly', min: 25, price: 0.93, color: 0x7ab04a },
  { id: 'honoured', name: 'Honoured', min: 60, price: 0.85, color: 0xf0d080 },
];

RR.FACTIONS = {
  hollowmere: { name: 'Hollowmere', crest: 'ways/crest_hollowmere', about: 'The last lit town. Help its people and its shops remember it.' },
  hunters: { name: 'The Hunters', crest: 'ways/crest_hunters', about: 'Kaela and the lodge in the Frostfang Peaks. They respect a clean kill.' },
  ashen_cult: { name: 'The Ashen Cult', crest: 'ways/crest_ashen_cult', about: 'They kneel to the Hollow Crown. Not all of them are sure why. Pell knows some of them.' },
};

// Standing from finished quests: by quest id, else by who gave it (other teams' quests count automatically).
RR.REP_QUESTS = {
  teeth_on_the_road: { hollowmere: 6, hunters: 8 },
  pell_caravan: { hollowmere: 6, hunters: 5 },
  ysolde_saints: { hollowmere: 6, ashen_cult: -10 },
  last_cathedral: { hollowmere: 8, ashen_cult: -8 },
  mq_hollow_king: { hollowmere: 25, hunters: 10, ashen_cult: -10 },
  // these pay through the choice made when handing them in (src/data/dialogue_ways.js)
  ways_grain: {}, ways_old_grey: {}, ways_crates: {}, ways_voices: {},
  ways_lantern_road: { hollowmere: 15 },
  ways_lodge_table: { hunters: 15 },
};
RR.REP_GIVERS = {
  huntress: { hunters: 15 }, keeper: { hollowmere: 3 },
  ...Object.fromEntries(['barkeep', 'priest', 'merchant', 'witch', 'gravekeeper', 'reeve', 'bard', 'blacksmith', 'patron_old_tom', 'patron_widow_kess'].map((id) => [id, { hollowmere: 6 }])),
};
// Standing per kill. Kills alone never raise a faction past `gainCap` or lower it past `lossCap`.
RR.REP_KILLS = {
  gainCap: 40, lossCap: -60,
  types: {
    cultist: { hollowmere: 1, ashen_cult: -1 }, censer_bearer: { hollowmere: 1, ashen_cult: -1 }, cult_hunter: { ashen_cult: -3 }, wolf: { hunters: 1 }, pack_mother: { hunters: 2 },
    boss_bone_colossus: { hollowmere: 5 }, boss_ash_knight: { hollowmere: 5 },
  },
};

// Which faction runs a shop, and what it keeps under the counter for friends.
RR.REP_SHOPS = { blacksmith: 'hollowmere', merchant: 'hollowmere', witch: 'hollowmere', hunters: 'hunters', ashen_cult: 'ashen_cult' };
RR.REP_STOCK = {
  blacksmith: [{ id: 'duelist_gloves', price: 310, tier: 'friendly' }, { id: 'knight_helm', price: 320, tier: 'friendly' }, { id: 'sorrowsteel', price: 820, tier: 'honoured' }],
  merchant: [{ id: 'potion_soul', price: 140, tier: 'friendly' }, { id: 'wanderer_boots', price: 310, tier: 'friendly' }, { id: 'shadowstep_boots', price: 800, tier: 'honoured' }],
  witch: [{ id: 'soul_essence', price: 60, tier: 'friendly' }, { id: 'ember_shard', price: 35, tier: 'friendly' }, { id: 'frost_crown', price: 820, tier: 'honoured' }],
  hunters: [{ id: 'frost_mace', price: 350, tier: 'friendly' }, { id: 'potion_health_greater', price: 80, tier: 'friendly' }, { id: 'frost_mail', price: 840, tier: 'honoured' }],
  ashen_cult: [{ id: 'ring_onyx', price: 320, tier: 'honoured' }, { id: 'ember_heart', price: 800, tier: 'honoured' }],
};
// Shops of their own (reputation.js adds them to RR.SHOPS: shops.js loads after this file and replaces that table).
RR.REP_NEW_SHOPS = {
  hunters: { name: "Kaela's Trade Blanket", npc: 'huntress',
    stock: [{ id: 'frost_shard', price: 35 }, { id: 'potion_health', price: 28 }, { id: 'ration', price: 8 }, { id: 'leather_hood', price: 25 }, { id: 'leather_jerkin', price: 30 }, { id: 'potion_poison', price: 55 }] },
  ashen_cult: { name: "Pell's Other Ledger", npc: 'merchant',
    stock: [{ id: 'cultist_dagger', price: 125 }, { id: 'cultist_robe', price: 135 }, { id: 'plague_mask', price: 120 }, { id: 'soul_essence', price: 55 }, { id: 'bone_dust', price: 10 }] },
};

// Hub greetings by tier: dialogue node -> lines. Neutral keeps the character's ordinary lines.
RR.REP_GREETINGS = {
  'maren.hub': { faction: 'hollowmere',
    hated: 'You can drink here. I do not turn people out into the ash. Do not mistake it for a welcome.',
    distrusted: 'The room goes quiet when you come in. I would think about why, if I were you.',
    friendly: 'There you are! I kept you a bowl. Tom has been eyeing it.',
    honoured: 'Up, all of you, make room by the fire. That is our {player} come in.' },
  'reeve.hub': { faction: 'hollowmere',
    hated: 'Say it quickly. I have told the watch I do not need them in here. Yet.',
    distrusted: 'I count you among the two hundred and seven. Some have asked me to count again.',
    friendly: 'Good, it is you. I can stop pretending these numbers add up.',
    honoured: 'If I do not see out the winter, the council has agreed on a name. It is yours. Sit down.' },
  'smith.hub': { faction: 'hollowmere',
    hated: 'Coin first. Then steel. In that order, for you.',
    distrusted: 'Prices went up. Ask the town why.',
    friendly: 'You. Good. I put something aside, if you have the coin.',
    honoured: 'I said I charge everyone the same. I lied. Not you.' },
  'merch.hub': { faction: 'hollowmere',
    hated: 'Ah. You. My prices have developed a sudden fear of you.',
    distrusted: 'Friend! Or, well. Customer. Let us say customer.',
    friendly: 'My favourite customer! I say it to everyone, but with you I hardly wince.',
    honoured: 'For you, the good shelf. And a discount. Do not tell anyone; I have a reputation to ruin.' },
  'priest.hub': { faction: 'hollowmere',
    hated: 'The flame still warms you. It is kinder than the rest of us.',
    distrusted: 'People bring me their fears. Lately some of them have your face.',
    friendly: 'They speak of you at evening prayer now. Kindly. You should come and be embarrassed.',
    honoured: 'A child asked me if you were one of the saints. I said not yet.' },
  'witch.hub': { faction: 'hollowmere',
    hated: 'They want you gone. They wanted me gone once. I outlasted them. What is it?',
    distrusted: 'The town mutters about you. It used to mutter about me. I should thank you.',
    friendly: 'Ah, the useful one. Mind the cauldron.',
    honoured: 'They like you. Dangerous, being liked. Ask any witch.' },
  'grave.hub': { faction: 'hollowmere',
    hated: 'I dig for everyone. Even the ones nobody comes to see off.',
    distrusted: 'Folk cross the yard when you walk by it. The dead do not mind you, if that helps.',
    friendly: 'Good to see you upright. I mean that professionally.',
    honoured: 'I have kept you a place under the yew. Best plot in the yard. No hurry.' },
  'kaela.hub': { faction: 'hunters',
    hated: 'I heard you coming a mile off. I let you. Once.',
    distrusted: 'Stay where I can see your hands.',
    friendly: 'You walk quieter than you did. Sit. There is stew.',
    honoured: 'Lodge-kin. Hang your blade by mine.' },
};
