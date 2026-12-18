// Old Nettle's occult questline (v0.28), a hidden thread behind the apothecary counter:
//   occ_jar      A Voice in a Jar    the jar on her shelf whispers her drowned teacher's name: find Agathe at the Sorrowpool
//   occ_candles  Three Things        grave-salt from Sexton Hale, three black candles from the cult, and a breath from someone
//                                    who has died once already (you: die once with the vial, and it fogs as you wake)
//   occ_ritual   The Green Circle    stand in the pentagram in her back room at night; it opens on the Green Pit (src/world/occult.js),
//                                    where Ozrath, the Green-Eyed (src/entities/boss_occult.js) waits
// Named foes use RR.COMPANION_HUNTS (src/systems/companions.js spawns them while their step is open).
(() => {
const done = (q) => ({ quest: q, is: 'done' });
Object.assign(RR.COMPANION_HUNTS, {
  agathe: { quest: 'occ_jar', flag: 'hunt_agathe', name: 'Mother Agathe, Drowned', type: 'wraith', region: 'weeping_fen', tx: 9, ty: 9 },
  mourner: { quest: 'restless_dead', flag: 'hunt_mourner', name: 'The Mourner', type: 'ghoul', region: 'hollowmere', tx: 40, ty: 24 },
  old_scar: { quest: 'teeth_on_the_road', flag: 'hunt_old_scar', name: 'Old Scar', type: 'wolf', region: 'ashen_wood', tx: 17, ty: 23 },
});

const I = (id, name, icon, lore, extra) => ({ id, name, type: 'key', rarity: 'rare', icon, stack: 1, stats: {}, price: 0, noSell: true, special: true, lore, ...extra });
Object.assign(RR.ITEMS, {
  grave_salt: I('grave_salt', 'Grave-Salt', 'occult/grave_salt', 'Salt that has lain on a coffin lid for a year. Hale keeps it for the ones who will not stay down.'),
  black_candle: I('black_candle', 'Black Candle', 'occult/black_candle', 'Cult tallow. It burns green, and it burns cold, and it smells of nobody you would want to meet.', { stack: 9 }),
  breath_vial: I('breath_vial', 'Fogged Vial', 'occult/breath_vial', 'You breathed into it as you woke from death. The glass has not cleared since.'),
  horn_of_ozrath: { id: 'horn_of_ozrath', name: 'Horn of Ozrath', type: 'relic', rarity: 'epic', spell: 'shadow_grasp', icon: 'occult/horn_of_ozrath', stack: 1,
    stats: { spellPower: 10, damage: 4, crit: 0.05, maxHp: -10 }, price: 900, noSell: true,
    lore: 'Broken from a prince of the Green Pit. It is still warm, and some nights it hums a tune Nettle refuses to name.' },
});

Object.assign(RR.QUEST_DEFS, {
  occ_jar: {
    id: 'occ_jar', title: 'A Voice in a Jar', giver: 'witch', turnIn: 'witch', region: 'weeping_fen', requires: done('mq_last_lantern'),
    summary: 'A jar on Nettle\'s shelf whispers at night. It says the name of her teacher, forty years drowned.',
    journal: 'Nettle keeps a jar on the top shelf with nothing in it, and at night it whispers. It says "Agathe": her teacher, who walked into the Sorrowpool forty years ago. Nettle told the town it was an accident. She wants me to go and see what is still standing in the water.',
    journalDone: 'Agathe is at rest. Before she went she said one word, over and over, the way you say a name you are afraid of: Ozrath. Nettle went very pale and then very calm, which I am learning is worse.',
    steps: [
      { type: 'place', place: 'sorrowpool', text: 'Go to the Sorrowpool in the Weeping Fen', target: { region: 'weeping_fen', place: 'sorrowpool' } },
      { type: 'flag', flag: 'hunt_agathe', text: 'Lay Mother Agathe to rest at the Sorrowpool', target: { region: 'weeping_fen', place: 'sorrowpool' } },
    ],
    rewards: { gold: 140, items: { potion_soul: 1 } },
  },
  occ_candles: {
    id: 'occ_candles', title: 'Three Things for the Circle', giver: 'witch', turnIn: 'witch', region: 'hollowmere', requires: done('occ_jar'),
    summary: 'Nettle means to open Agathe\'s door again, and shut it properly. The circle wants three things.',
    journal: 'Agathe opened a door in a green circle, and something called Ozrath walked through her. Nettle has the same circle painted in her back room. She wants it opened again, with me standing in it, "so the door shuts on him and not on us". The circle wants grave-salt, three black candles, and the breath of someone who has died once already.',
    journalDone: 'Salt, candles, breath. Nettle laid them out on the boards and looked at the fogged vial for a long time. "Most people need a dead man for that one," she said. "You are very convenient."',
    steps: [
      { type: 'flag', flag: 'occ_salt', text: 'Ask Sexton Hale for grave-salt', target: { region: 'hollowmere', place: 'ashen_rest' } },
      { type: 'collect', items: { black_candle: 3 }, drop: { enemy: 'cultist', chance: 0.45 }, text: 'Take three black candles from the Ashen Cult', target: { region: 'bone_fields' } },
      { type: 'flag', flag: 'occ_breath', text: 'Die once with Nettle\'s empty vial, and breathe into it as you wake' },
    ],
    rewards: { take: { grave_salt: 1, black_candle: 3, breath_vial: 1 }, gold: 120 },
  },
  occ_ritual: {
    id: 'occ_ritual', title: 'The Green Circle', giver: 'witch', turnIn: 'witch', region: 'hollowmere', requires: done('occ_candles'),
    summary: 'Stand in the green circle at night while Nettle reads. Whatever answers, put it down.',
    journal: 'The circle only wakes at night. Nettle will read from Agathe\'s book; I am to stand in the middle and "not interrupt". Whatever comes through, she says, I am to kill it on its own side of the door, because she is not having it in her shop.',
    journalDone: 'Ozrath is dead, as far as such things die, and the circle in the back room is only paint now. Nettle scrubbed it out anyway, on her knees, for an hour. Then she gave me his horn and told me never to blow it.',
    steps: [
      { type: 'flag', flag: 'occ_opened', text: 'At night, stand in the green circle in Nettle\'s back room', target: { region: 'hollowmere', place: 'nettle_garden' } },
      { type: 'boss', boss: 'occ_ozrath', text: 'Slay Ozrath, the Green-Eyed, in the Green Pit' },
    ],
    rewards: { gold: 500, items: { horn_of_ozrath: 1 }, flags: ['occ_done'] },
  },
});

// The breath: an open step and a death. You wake with the vial already fogged.
RR.bus.on('player:respawned', () => {
  const a = RR.Quests.S().active.occ_candles, step = a && RR.QUEST_DEFS.occ_candles.steps[a.step];
  if (!step || step.flag !== 'occ_breath') return;
  RR.Cond.flags().occ_breath = true;
  RR.Quests.giveItem('breath_vial', 1);
  RR.bus.emit('toast', { text: 'You breathe into Nettle\'s vial as you wake. It fogs, and stays fogged.', kind: 'quest' });
  RR.Quests.evaluateAll();
});
})();
