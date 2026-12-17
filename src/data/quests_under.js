// Act V, "The Underworld": part two of the story. Starts by itself when Act IV is over and the portal opens in Hollowmere.
//   mq5_portal -> mq5_chains (the Cinder Shelf) -> mq5_gaoler (the Bone Orchard) -> mq5_sun (the Black Sun, last boss of the game)
// The flags are set by src/world/under.js: under_portal, under_seen_<land>, under_chain_<west|east|north>, under_chains.
(() => {
if (!RR.QUEST_DEFS) return;
const done = (q) => ({ quest: q, is: 'done' });
const portal = { region: 'hollowmere', tx: 24, ty: 20 }; // the same tile as RR.Under.PORTAL
const quest = (o) => ({ main: true, act: 5, auto: true, giver: 'priest', turnIn: null, region: 'hollowmere', ...o });

Object.assign(RR.QUEST_DEFS, {
  mq5_portal: quest({
    title: 'The Door in the Square', requires: { flag: 'act4_done' },
    summary: 'The ground in Lantern Square has opened, and something is burning at the bottom of it.',
    journal: 'The crown is gone. The thing that lit it is not. This morning Lantern Square split from the well to the south road, and there is a door standing in the crack. It is warm. Ysolde will not go near it. Aldric asked me, very politely, whether I was busy.',
    journalDone: 'I went through. There is a sky down there, and it is on fire.',
    steps: [
      { type: 'flag', flag: 'under_portal', text: 'See what has opened in Lantern Square', target: portal },
      { type: 'flag', flag: 'under_seen_uw_shelf', text: 'Go down through the portal', target: portal },
    ],
    rewards: { gold: 500, items: { potion_health_greater: 3, potion_soul: 1 } },
  }),
  mq5_chains: quest({
    title: 'Three Chains', requires: done('mq5_portal'),
    summary: 'Three soul chains hold the gate of the Cinder Shelf shut.',
    journal: 'The Shelf hangs over a sea of fire. The longer I stand in the open, the more the place notices me. The blue fires calm it. At the far end is a gate, and three chains run to it out of the rock: west, east and north. Each one has keepers.',
    journalDone: 'Three chains, and in every link a face. They did not thank me. They just went.',
    steps: [
      { type: 'flag', flag: 'under_chains', text: 'Break the soul chains in the west, east and north of the Cinder Shelf', target: portal },
      { type: 'flag', flag: 'under_seen_uw_orchard', text: 'Go through the gate in the north', target: portal },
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
      { type: 'flag', flag: 'under_seen_uw_sun', text: 'Take the gate behind his yard', target: portal },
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
});
Object.entries(RR.QUEST_DEFS).forEach(([id, d]) => { d.id = id; });
if (RR.QUEST_ACTS) RR.QUEST_ACTS[5] = { title: 'Act V: The Underworld', blurb: 'The crown is gone, but not the fire that lit it. A door has opened under Hollowmere, and it goes down.' };
if (RR.REP_QUESTS) Object.assign(RR.REP_QUESTS, { mq5_portal: { hollowmere: 4 }, mq5_chains: { hollowmere: 6, hunters: 6 }, mq5_gaoler: { hollowmere: 8, hunters: 8 }, mq5_sun: { hollowmere: 20, hunters: 15 } });

// Vael's crown: the last reward.
if (RR.ITEMS && !RR.ITEMS.crown_of_the_black_sun) RR.ITEMS.crown_of_the_black_sun = {
  id: 'crown_of_the_black_sun', name: 'Crown of the Black Sun', type: 'helm', rarity: 'legendary', icon: 'under/crown_of_the_black_sun', stack: 1,
  stats: { armor: 14, damage: 10, maxHp: 45, crit: 0.08, spellPower: 14 }, price: 5000, noSell: true,
  lore: 'It is not burning any more. It is only waiting to be asked.',
};
})();
