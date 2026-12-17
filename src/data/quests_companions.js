// Companion quests: one to recruit each companion, one loyalty quest that unlocks their permanent upgrade.
// Shape: src/data/quests.js. Steps of type 'flag' named hunt_* are named foes (RR.COMPANION_HUNTS in data/companions.js).
// A loyalty quest opens after RR.Companions.BOND_KILLS kills fought side by side.
(() => {
const done = (q) => ({ quest: q, is: 'done' });
const bonded = (id) => () => !!RR.Companions?.bonded(id);

const defs = {
  // ---- Kaela, the huntress
  comp_kaela: {
    title: 'Tracks Like a Man', giver: 'huntress', turnIn: 'huntress', region: 'frostfang', requires: done('kaela_white_hunt'),
    summary: 'Something in armour is hunting the hunters of Frostfang. Kaela wants it found.',
    journal: 'Kaela has been following a set of tracks above Wolfjaw Pass: a man in armour, but pressed far too deep in the snow. Whatever makes them is what silenced the wolves. She can track it. She says she cannot drop it alone, and it cost her something to say so.',
    journalDone: 'The Iron Hunter is dead in the snow. Kaela pulled her own arrow out of it, one she had loosed two winters ago. Then she asked if I could use a bow at my back.',
    steps: [
      { type: 'place', place: 'wolfjaw_pass', text: 'Find the deep tracks at Wolfjaw Pass', target: { region: 'frostfang', place: 'wolfjaw_pass' } },
      { type: 'flag', flag: 'hunt_iron_hunter', text: 'Slay the Iron Hunter above the pass', target: { region: 'frostfang', tx: 27, ty: 20 } },
    ],
    rewards: { gold: 160, items: { potion_health_greater: 2 } },
  },
  comp_kaela_loyal: {
    title: 'What the Snow Kept', giver: 'huntress', turnIn: 'huntress', region: 'frostfang', requires: [done('comp_kaela'), bonded('kaela')],
    summary: 'Kaela\'s hunting partner froze on the Glass Mere. He has been seen walking.',
    journal: 'The lodge was built for two. Joren went out on the Glass Mere after a wounded elk, the winter of the Sundering, and the ice kept him. Kaela has seen a light moving out there at night, at his pace, with his limp. She has had the shot three times. She has not taken it.',
    journalDone: 'Joren lies still at last. Kaela cut the string from his bow and wound it beside her own. "Two strings," she said. "He always said one was arrogance."',
    steps: [{ type: 'flag', flag: 'hunt_joren', text: 'Lay Joren to rest on the Glass Mere', target: { region: 'frostfang', place: 'glass_mere' } }],
    rewards: { gold: 250, items: { potion_soul: 1 }, flags: ['comp_kaela_upgraded'] },
  },

  // ---- Ser Halward, the barrow knight
  comp_knight: {
    title: 'The Unburied Oath', giver: 'barrow_knight', turnIn: 'barrow_knight', region: 'elder_downs',
    summary: 'A dead knight at Downs Crossing remembers his oath. His brothers do not.',
    journal: 'A knight keeps watch by the fire at Downs Crossing, and he has been dead four hundred years. He was polite about it. Ser Halward woke with his oath still in his mouth; the others woke with nothing. He asks me to put down the dead of the Downs, and then the one he cannot raise his own sword against: Ser Corwin, who stood beside him at the Nine Stones.',
    journalDone: 'Corwin went down among the Nine Stones, and for a moment he looked relieved. Halward says an oath needs somebody living on the other end of it. He has chosen me. I did not get a vote.',
    steps: [
      { type: 'kill', enemy: ['skeleton', 'barrow_wight'], region: 'elder_downs', count: 5, text: 'Put down the restless dead of the Downs', target: { region: 'elder_downs', place: 'kingsbarrow' } },
      { type: 'flag', flag: 'hunt_corwin', text: 'Defeat Ser Corwin the Hollow at the Nine Stones', target: { region: 'elder_downs', place: 'nine_stones' } },
    ],
    rewards: { gold: 90, items: { potion_health: 2 } },
  },
  comp_knight_loyal: {
    title: 'The Ninth Stone', giver: 'barrow_knight', turnIn: 'barrow_knight', region: 'bone_fields', requires: [done('comp_knight'), bonded('barrow_knight')],
    summary: 'The Marshal who opened the gate to the Crown still walks the Field of Spears.',
    journal: 'Nine knights swore at the Nine Stones, and eight kept faith. The ninth was their Marshal. He opened the gate, and the company died in the field behind it. Halward has known for some time that the Marshal still walks there. He wanted to be sure of me before he said so.',
    journalDone: 'The Faithless Marshal fell among the spears of the men he sold. Halward stood over him a long while. Then he knelt and swore the oath again, all of it, to me this time, with his shield held over both of us.',
    steps: [{ type: 'flag', flag: 'hunt_marshal', text: 'Bring the Faithless Marshal to account at the Field of Spears', target: { region: 'bone_fields', place: 'field_of_spears' } }],
    rewards: { gold: 250, items: { potion_health_greater: 2 }, flags: ['comp_barrow_knight_upgraded'] },
  },

  // ---- Veyra, the ashborn mage
  comp_mage: {
    title: 'Emberfall\'s Daughter', giver: 'ashborn_mage', turnIn: 'ashborn_mage', region: 'ashen_wood',
    summary: 'An ashborn mage will not leave burnt Emberfall until its people are at rest.',
    journal: 'There is a woman living in the ruins of Emberfall, if living is the word. Veyra burned with her village and then got up again. She has names for the wraiths in the trees. She asks me to free four of them, and to bring her embers that still remember the fire, so that she can finally put it out.',
    journalDone: 'Veyra closed her hand on the embers, and when she opened it there was nothing there, not even ash. "That is all of them," she said. She left the village without looking back. It took her two tries.',
    steps: [
      { type: 'kill', enemy: ['wraith', 'ash_wraith'], region: 'ashen_wood', count: 4, text: 'Free the wraiths of Ashen Wood', target: { region: 'ashen_wood', place: 'wraith_hollow' } },
      { type: 'collect', items: { ember_shard: 2 }, drop: { enemy: '*', region: 'ashen_wood', chance: 0.4 }, text: 'Gather embers from the dead of Ashen Wood', target: { region: 'ashen_wood', place: 'emberfall' } },
    ],
    rewards: { take: { ember_shard: 2 }, gold: 90, items: { potion_mana: 2 } },
  },
  comp_mage_loyal: {
    title: 'The Hand on the Torch', giver: 'ashborn_mage', turnIn: 'ashborn_mage', region: 'weeping_fen', requires: [done('comp_mage'), bonded('ashborn_mage')],
    summary: 'The cult priest who burned Emberfall is hiding in the Weeping Fen.',
    journal: 'Father Corvane preached in Emberfall for a year before he lit it. Veyra carried his candles. She thinks he went to the Weeping Fen afterwards because a man like that would want to be near water. She does not want to hear him explain. She wants to be there when he stops.',
    journalDone: 'Corvane tried to bless her at the end. Veyra let the fire take him and then did something I had not seen before: she called the heat back out of the ground, gently, until even the reeds stopped smoking.',
    steps: [{ type: 'flag', flag: 'hunt_corvane', text: 'Find Father Corvane near Black Reach in the Weeping Fen', target: { region: 'weeping_fen', tx: 30, ty: 10 } }],
    rewards: { gold: 200, items: { potion_mana_greater: 2 }, flags: ['comp_ashborn_mage_upgraded'] },
  },
};
Object.entries(defs).forEach(([id, d]) => { RR.QUEST_DEFS[id] = { id, ...d, objectives: d.steps }; });
})();
