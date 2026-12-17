// Side quests of the Wyrmspine (WYRM team). Shape: src/data/quests.js. Each one ends in, or begins with, a real choice:
//   wyrm_bones    burn the old bones (wyrm_bones_burned: the wyrm is calmer) or let Hesk carve them (wyrm_bones_carved: gold, and it knows)
//   wyrm_smith    how Wyrmglass is tempered: for fury, or for mercy (wyrmglass_mercy)
//   wyrm_sleeper  blow the horn (wyrm_horn: a harder fight, more gold) or go in silence (wyrm_quiet: the first blows are free)
{
const R = 'wyrmspine', G = 'wyrm_hermit', at = (place) => ({ region: R, place }), done = (q) => ({ quest: q, is: 'done' });
const defs = {
  wyrm_bones: {
    title: 'What the Ribs Remember', giver: G, turnIn: G, region: R,
    summary: 'Whelps are gnawing on the bones of an older dragon. Hesk wants them gone, and then he wants an opinion.',
    journal: 'South of the hermit\'s shelf lies a dragon that died before there was a kingdom. Whelps have moved into its ribs, and Hesk cannot sleep for the sound of chewing. He says that the thing under the mountain cannot sleep for it either.',
    journalDone: 'The Ribs are quiet. What became of the bones was my choice, and the mountain heard it.',
    steps: [
      { type: 'place', place: 'the_ribs', text: 'Find the Ribs', target: at('the_ribs') },
      { type: 'kill', enemy: ['cinder_whelp'], region: R, count: 4, text: 'Drive the cinder whelps out', target: at('the_ribs') },
    ],
    rewards: { gold: 220, items: { potion_health_greater: 2 } },
  },
  wyrm_smith: {
    title: 'The Sword Nobody Ordered', giver: G, turnIn: G, region: R,
    summary: 'The smith who made Brisingr made one more blade, for herself. Its pieces are still on the mountain.',
    journal: 'Rhunon, the smith, gave Brisingr to a king and got a bag of silver for it. Then she made a second sword, out of wyrm\'s breath cooled to glass, and told nobody. It broke on the day she died. Her hilt lies under her cairn, in the Glass Field. Hesk says that the blade only needs a heart, and he did not mean it kindly.',
    journalDone: 'Wyrmglass is whole. It sings a little when it leaves the sheath. Hesk says that Rhunon did, too.',
    steps: [
      { type: 'secret', id: 'wyrm_cairn', region: R, count: 1, text: 'Search the smith\'s cairn in the Glass Field', target: { region: R, tx: 43, ty: 13 } },
      { type: 'boss', boss: 'wyrm_blue_fire', text: 'Take the heart of the wyrm in the Lava Forge', target: at('lava_forge') },
      { type: 'flag', flag: 'wyrmglass_forged', text: 'Reforge Wyrmglass at the anvil behind the wyrm\'s bed', target: at('lava_forge') },
    ],
    rewards: { gold: 300, items: { rune_stone: 2 } },
  },
  wyrm_sleeper: {
    title: 'How to Wake a Mountain', giver: G, turnIn: G, region: R, requires: done('wyrm_bones'),
    summary: 'The wyrm in the Lava Forge has to die. Hesk leaves it to you how it hears about that.',
    journal: 'Two bellows cool the channels in the old forge, one in the west and one in the east. Behind them it lies, and it burns. Hesk has kept the smiths\' horn for forty years and never had the breath, or the nerve, to blow it.',
    journalDone: 'It is over. Hesk had been sewing while I was gone. He said that he needed to have something in his hands.',
    steps: [
      { type: 'dungeon', dungeon: 'lava_forge', text: 'Enter the Lava Forge', target: at('lava_forge') },
      { type: 'boss', boss: 'wyrm_blue_fire', text: 'Slay the Wyrm of the Blue Fire', target: at('lava_forge') },
    ],
    rewards: { gold: 500, items: { wyrmscale_helm: 1, potion_soul: 1 } },
  },
};
Object.entries(defs).forEach(([id, d]) => { RR.QUEST_DEFS[id] = { id, objectives: d.steps, ...d }; });
}
