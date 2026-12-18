// Act V, "The Underworld": part two of the story. Starts by itself when Act IV is over and the portal opens in Hollowmere.
//   mq5_portal -> mq5_chains (Ossery Tallow in Emberwick, on the Cinder Shelf) -> mq5_gaoler (the Bone Orchard) -> mq5_sun (the Black Sun)
// The secret thread (v0.38), started by Pim behind a false wall in Emberwick and never shown until then:
//   uw_name   three embers of her name: a cold vent behind a cracked wall on the Shelf, a humming grave in the Orchard, the Gaoler's ring
//   uw_wren   speak her name at the Black Sun: Vael is weaker for it, and Pim (Wren) is free
// The flags are set by src/world/under.js: under_portal, under_seen_<biome>, under_chain_<west|east|north>, under_chains,
// uw_ember_vent, uw_ember_grave, uw_ember_key, uw_pim_met.
(() => {
if (!RR.QUEST_DEFS) return;
const done = (q) => ({ quest: q, is: 'done' });
const portal = { region: 'hollowmere', tx: 24, ty: 20 }; // the same tile as RR.Under.PORTAL
const quest = (o) => ({ main: true, act: 5, auto: true, giver: 'priest', turnIn: null, region: 'hollowmere', ...o });

Object.assign(RR.QUEST_DEFS, {
  mq5_portal: quest({
    title: 'The Door in the Square', requires: { flag: 'act4_done' },
    summary: 'The ground in Lantern Square has opened, and something is burning at the bottom of it.', turnIn: null,
    journal: 'The crown is gone. The thing that lit it is not. This morning Lantern Square split from the well to the south road, and there is a door standing in the crack. It is warm. Ysolde will not go near it. Aldric asked me, very politely, whether I was busy.',
    journalDone: 'I went through. There is a sky down there, and it is on fire.',
    steps: [
      { type: 'flag', flag: 'under_portal', text: 'See what has opened in Lantern Square', target: portal },
      { type: 'flag', flag: 'under_seen_uw_shelf', text: 'Go down through the portal', target: portal },
      { type: 'flag', flag: 'uw_met_warden', text: 'Find the lit town on the Cinder Shelf', target: portal },
    ],
    rewards: { gold: 500, items: { potion_health_greater: 3, potion_soul: 1 } },
  }),
  mq5_chains: quest({
    title: 'Three Chains', requires: { quest: 'mq5_portal', is: ['active', 'ready', 'done'] }, auto: false, giver: 'uw_warden', turnIn: null,
    summary: 'Three soul chains hold the gate of the Cinder Shelf shut.',
    journal: 'The Shelf hangs over a sea of fire. The longer I stand in the open, the more the place notices me. The blue fires calm it. At the far end is a gate, and three chains run to it out of the rock: west, east and north. Each one has keepers.',
    journalDone: 'Three chains, and in every link a face. They did not thank me. They just went.',
    steps: [
      { type: 'flag', flag: 'under_chains', text: 'Break the soul chains in the west, north and east of the Cinder Shelf', target: portal },
      { type: 'flag', flag: 'under_seen_uw_orchard', text: 'Go through the Chained Gate, east of the Shelf', target: portal },
    ],
    rewards: { gold: 900, items: { potion_health_greater: 3, soul_essence: 4 } },
  }),
  mq5_gaoler: quest({
    title: 'The Gaoler', requires: done('mq5_chains'),
    summary: 'Maur, the Gaoler, keeps the key of the Bone Orchard.',
    journal: 'They plant the dead here in rows. Maur walks between them with a lantern and a hook and counts. The last gate opens for nobody else.',
    journalDone: 'He had every key but one on his ring. I looked through all of them. The one he was missing was his own.',
    steps: [
      { type: 'boss', boss: 'uw_gaoler', text: 'Defeat Maur, the Gaoler, in the yard of the Bone Orchard', target: portal },
      { type: 'flag', flag: 'under_seen_uw_sun', text: 'Take the gate east of his yard', target: portal },
    ],
    rewards: { gold: 1500, items: { potion_soul: 2, rune_stone: 2 } },
  }),
  mq5_sun: quest({
    title: 'The Black Sun', requires: done('mq5_gaoler'),
    summary: 'At the bottom of everything sits the light that made the first crown.',
    journal: 'The first king asked the dark for a light that would never go out, and something down here said yes. Its name is Vael. It has been lending out its fire ever since, and it always wants it back.',
    journalDone: 'It is dark at the bottom of the world now. An ordinary dark. I sat in it for a while, and then I climbed up to breakfast.',
    steps: [{ type: 'boss', boss: 'uw_vael', text: 'Put out Vael, the Black Sun', target: portal }],
    rewards: { gold: 5000, items: { potion_soul: 3 } },
  }),
  // ---- the secret thread: Pim. No marker, no hint, until you find her.
  uw_name: {
    title: 'The Name Under the Ash', act: 5, giver: 'uw_pim', turnIn: 'uw_pim', region: 'hollowmere', secret: true, requires: { flag: 'uw_pim_met' },
    summary: 'A child behind a false wall in Emberwick has lost her name. Vael ate the light it was spoken in.',
    journal: 'Behind a wall that was not a wall, in the west of Emberwick, a child sits with an unlit lantern. She calls herself Pim because it is short and she cannot remember the long one. She says names leave embers when they burn, and that hers fell in three places.',
    journalDone: 'Three embers in a child\'s hands, and they spelled a word: Wren. The first king\'s daughter. The light he traded to the dark was her.',
    steps: [
      { type: 'flag', flag: 'uw_ember_vent', text: 'A vent on the Shelf has gone cold. Find it behind a cracked wall', target: portal },
      { type: 'flag', flag: 'uw_ember_grave', text: 'A grave in the Bone Orchard hums. Lay its mourners to rest', target: portal },
      { type: 'flag', flag: 'uw_ember_key', text: 'The Gaoler keeps one ember on his ring', target: portal },
    ],
    rewards: { gold: 600, items: { wrens_name: 1 } },
  },
  uw_wren: {
    title: 'Wren', act: 5, giver: 'uw_pim', turnIn: 'uw_pim', region: 'hollowmere', secret: true, requires: done('uw_name'),
    summary: 'Carry her name to the Black Sun. Say it to Vael.',
    journal: 'Vael was made out of a promise: a light that would never go out. The light was a girl called Wren. If I carry her name into the fire, Vael will have to hear it.',
    journalDone: 'Vael heard her name and flinched. Then it went out. Pim (Wren) lit her lantern from the last of it and gave it to me, because she said she was done being afraid of the dark.',
    steps: [{ type: 'boss', boss: 'uw_vael', text: 'Carry Wren\'s name to the Black Sun and put Vael out', target: portal }],
    rewards: { gold: 1000, items: { wrens_lantern: 1 }, flags: ['uw_wren_free'] },
  },
});
Object.entries(RR.QUEST_DEFS).forEach(([id, d]) => { d.id = id; });
if (RR.QUEST_ACTS) RR.QUEST_ACTS[5] = { title: 'Act V: The Underworld', blurb: 'The crown is gone, but not the fire that lit it. A door has opened under Hollowmere, and it goes down.' };
// the secret thread's things
const KEY = (id, name, icon, lore) => ({ id, name, type: 'key', rarity: 'rare', icon, stack: 1, stats: {}, price: 0, noSell: true, special: true, lore });
Object.assign(RR.ITEMS, {
  ember_name: { ...KEY('ember_name', 'Ember of a Name', 'under/ember_name', 'Cold, and it does not go out. If you hold it to your ear it says one letter, over and over.'), stack: 3 },
  wrens_name: KEY('wrens_name', 'Wren\'s Name', 'under/wrens_name', 'A name, folded small. Vael will know it. Carry it into the fire.'),
  wrens_lantern: { id: 'wrens_lantern', name: 'Wren\'s Lantern', type: 'offhand', offhand: 'lantern', rarity: 'legendary', icon: 'items/offhand/wrens_lantern', stack: 1, light: 3, undead: 0.2,
    stats: { spellPower: 12, maxMana: 20, manaRegen: 1.5, maxHp: 20 }, price: 4000, noSell: true,
    lore: 'A child\'s lantern, lit from the last of the Black Sun. It burns blue, and it is not afraid of anything.' },
});
if (RR.REP_QUESTS) Object.assign(RR.REP_QUESTS, { mq5_portal: { hollowmere: 4 }, mq5_chains: { hollowmere: 6, hunters: 6 }, mq5_gaoler: { hollowmere: 8, hunters: 8 }, mq5_sun: { hollowmere: 20, hunters: 15 } });

// Vael's crown: the last reward.
if (RR.ITEMS && !RR.ITEMS.crown_of_the_black_sun) RR.ITEMS.crown_of_the_black_sun = {
  id: 'crown_of_the_black_sun', name: 'Crown of the Black Sun', type: 'helm', rarity: 'legendary', icon: 'under/crown_of_the_black_sun', stack: 1,
  stats: { armor: 14, damage: 10, maxHp: 45, crit: 0.08, spellPower: 14 }, price: 5000, noSell: true,
  lore: 'It is not burning any more. It is only waiting to be asked.',
};
})();
