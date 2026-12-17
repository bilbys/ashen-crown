// Companion dialogue: Kaela's extra choices (added to her base graph at load) and the full graphs of Ser Halward and Veyra.
// Node format: src/systems/dialogue.js. Every companion gets `<id>.road`: the talk while travelling together.
(() => {
const D = RR.DIALOGUE, C = () => RR.Companions;
const isA = (q, s) => ({ quest: q, is: s });
const travelling = (id) => () => C()?.active === id;
const resting = (id) => () => !!C()?.recruited(id) && C().active !== id;
const leave = (text = 'Farewell.') => ({ text, kind: 'leave' });

// Offer, acceptance, reminder and hand-in nodes of one quest. `after` = choices on the thank-you node.
function quest(id, hub, o) {
  const accept = { text: o.accept, do: { start: id }, to: `${id}.yes`, kind: 'quest' };
  D[`${id}.offer`] = { text: o.offer, choices: [accept, ...(o.more ? [{ text: o.more[0], to: `${id}.more` }] : []), leave('Not now.')] };
  if (o.more) D[`${id}.more`] = { text: o.more[1], choices: [accept, leave('Not now.')] };
  D[`${id}.yes`] = { text: o.yes };
  D[`${id}.wait`] = { text: o.wait, next: hub };
  D[`${id}.turnin`] = {
    text: o.turnin,
    choices: [
      { text: o.hand, if: () => RR.Quests.canComplete(id), do: { complete: id }, to: `${id}.done`, kind: 'turnin' },
      { text: '(You no longer carry what was asked for.)', if: () => !RR.Quests.canComplete(id), to: hub },
    ],
  };
  D[`${id}.done`] = { text: o.thanks, ...(o.after ? { choices: o.after } : { next: hub }) };
  return [
    { text: o.ask, if: isA(id, 'available'), to: `${id}.offer`, kind: 'quest' },
    { text: o.askWait, if: isA(id, 'active'), to: `${id}.wait` },
  ];
}
const joinChoices = (id, yes) => [
  { text: yes, do: () => C()?.recruit(id), kind: 'leave' },
  leave('Not yet. I will come back for you.'),
];
const joinHub = (id, text) => ({ text, if: resting(id), do: () => C()?.recruit(id), kind: 'leave' });
const road = (id, text, asks, extra = []) => {
  D[`${id}.road`] = {
    text,
    choices: [
      ...asks,
      { text: () => (C()?.order === 'hold' ? 'Come with me.' : 'Hold this ground.'), do: () => C()?.toggleOrder(), kind: 'leave' },
      ...extra,
      { text: 'We part ways here.', do: () => C()?.dismiss(), kind: 'leave' },
      leave('Let us move on.'),
    ],
  };
};

// =================================================================== KAELA
const kaelaRecruit = quest('comp_kaela', 'kaela.hub', {
  ask: 'What silenced the wolves?', askWait: 'About the tracks...',
  offer: 'Tracks, above Wolfjaw Pass. A man in armour, but no man is that heavy. I can follow it. I cannot drop it alone.',
  more: ['You have tried before?', 'Two winters ago I put an arrow in it at forty paces. It looked at me. I have barred the door since.'],
  accept: 'I will drop it.',
  yes: 'Start at the pass. Its prints hold water. After that, listen for metal.',
  wait: ['Wolfjaw Pass, then up and east. Deep prints.', 'If the snow stops creaking, turn around.'],
  turnin: 'You are limping less than I expected.', hand: 'The Iron Hunter is dead.',
  thanks: 'My arrow. Two winters, and the fletching held. ...I hunt better with somebody in front. Do you want a bow at your back?',
  after: joinChoices('kaela', 'Walk with me, Kaela.'),
});
const kaelaLoyal = quest('comp_kaela_loyal', 'kaela.hub', {
  ask: 'You had something to ask me.', askWait: 'About Joren...',
  offer: 'Joren went out on the Glass Mere after an elk. The ice kept him. Now something walks there with his limp. I could not shoot.',
  more: ['Why did you not take it?', 'Because it looked up. All three times. As if it knew who would be there.'],
  accept: 'We will lay him to rest together.',
  yes: 'The south shore of the mere. He always stood downwind. He taught me that.',
  wait: ['The Glass Mere. I will not miss this time.', 'He limps on the left. Do not use it unless you must.'],
  turnin: 'It is quiet out there. Properly quiet.', hand: 'He is at rest, Kaela.',
  thanks: 'I took the string from his bow. Two strings on one stave. Watch. ...Yes. Thank you. I will not say it twice.',
});
const huntress = D.huntress?.branch, hub = D['kaela.hub']?.choices;
if (huntress && hub) {
  huntress.unshift(...['comp_kaela', 'comp_kaela_loyal'].map((q) => ({ if: isA(q, 'ready'), to: `${q}.turnin` })));
  const first = huntress.findIndex((b) => b.to === 'kaela.first');
  huntress.splice(first < 0 ? huntress.length - 1 : first, 0, { if: travelling('kaela'), to: 'kaela.road' });
  hub.splice(Math.max(0, hub.length - 1), 0, ...kaelaRecruit, ...kaelaLoyal, joinHub('kaela', 'Take your bow. Walk with me.'));
  road('kaela', ['Speak quietly. Sound carries.', 'What is it?', 'If this is about supper, I already ate.'], kaelaLoyal, [{ text: 'About something else...', to: 'kaela.hub' }]);
}

// =================================================================== SER HALWARD
const knightRecruit = quest('comp_knight', 'halward.hub', {
  ask: 'What oath?', askWait: 'About your brothers...',
  offer: 'My oath was to keep the dark lying down. Put the others to rest, I beg you. And Corwin, at the Nine Stones. I could not.',
  more: ['You are dead. Why should I trust you?', 'You should not. But I have stood an arm\'s length from you for some time, and I have been holding a sword.'],
  accept: 'I will give them rest.',
  yes: 'Strike cleanly. They feel it. I know, because I do.',
  wait: ['They walk between the barrows. Corwin keeps to the Nine Stones.', 'I hear them still. Five voices, and one I knew.'],
  turnin: 'The hill is quiet. I had forgotten that it could be.', hand: 'Corwin is at rest.',
  thanks: 'Then I am the last, and an oath needs someone living at the other end. I have a shield. Will you have it?',
  after: joinChoices('barrow_knight', 'Stand with me, Ser Halward.'),
});
const knightLoyal = quest('comp_knight_loyal', 'halward.hub', {
  ask: 'Whose grave were you speaking of?', askWait: 'About the Marshal...',
  offer: 'Nine swore. Our Marshal opened the gate to the Crown, and we died for it on the Field of Spears. He walks there yet. I lied to you.',
  accept: 'Then we bring him to account.',
  yes: 'East, beyond the cathedral road, where the spears still stand. Let me speak his name first.',
  wait: ['The Field of Spears. He will be standing. He never knelt well.', 'I am not afraid. I am merely walking slowly.'],
  turnin: 'It is finished. Eight may sleep.', hand: 'The Marshal has answered for it.',
  thanks: 'Hear me, then: I swear it to you. Where my shield stands, you stand behind it. That is the whole oath.',
});
Object.assign(D, {
  barrow_knight: { branch: [
    { if: isA('comp_knight', 'ready'), to: 'comp_knight.turnin' },
    { if: isA('comp_knight_loyal', 'ready'), to: 'comp_knight_loyal.turnin' },
    { if: travelling('barrow_knight'), to: 'barrow_knight.road' },
    { if: { met: false }, to: 'halward.first' },
    { to: 'halward.hub' },
  ] },
  'halward.first': { text: 'Hold, traveller. I mean no harm. Ser Halward, of the Nine, lately dead. I have a promise that needs keeping.', next: 'halward.hub' },
  'halward.hub': {
    text: ['The stones are patient. So am I.', 'You cast a shadow. I miss mine.', 'Speak, friend. I have nothing but time.'],
    choices: [
      ...knightRecruit, ...knightLoyal,
      joinHub('barrow_knight', 'Take up your shield. Walk with me.'),
      { text: 'Who are the Nine?', to: 'halward.nine' },
      { text: 'What is it like, being dead?', to: 'halward.dead' },
      leave(),
    ],
  },
  'halward.nine': { text: 'Nine knights, nine stones, one oath. We guarded the road when Arnhollow was young. Songs rhymed me with "coward".', next: 'halward.hub' },
  'halward.dead': { text: 'Like waiting in a doorway. You can hear the next room, and no one tells you to come in.', next: 'halward.hub' },
});
road('barrow_knight', ['I am listening.', 'Command me.', 'You look tired. The living so often do.'], knightLoyal, [{ text: 'Who are the Nine?', to: 'halward.nine' }]);

// =================================================================== VEYRA
const mageRecruit = quest('comp_mage', 'veyra.hub', {
  ask: 'Why do you stay in these ruins?', askWait: 'About Emberfall...',
  offer: 'The wraiths in the trees are my neighbours. Free four of them, and bring me two ember shards. I should like to put a candle out.',
  more: ['What are you?', 'Ashborn. I burned with everyone else. I was simply ruder about staying down. It is all right to stare.'],
  accept: 'I will free them.',
  yes: 'South-east, where the trees lean in. And the embers are in anything here that still walks.',
  wait: ['The miller is the loud one. Be kind.', 'Wraith Hollow, south-east. And two embers, please.'],
  turnin: 'I felt them go. Like a window opening.', hand: 'Here are your embers.',
  thanks: 'There. Out. I had no plan for after this. I can burn things, and I can mend people. May I come with you?',
  after: joinChoices('ashborn_mage', 'Come and see it, Veyra.'),
});
const mageLoyal = quest('comp_mage_loyal', 'veyra.hub', {
  ask: 'Who lit the fire at Emberfall?', askWait: 'About Father Corvane...',
  offer: 'Father Corvane preached to us for a year first. On the last night I handed him the candle. He is in the Weeping Fen.',
  accept: 'We will find him.',
  yes: 'By Black Reach, off the north road through the fen. If he begins to explain, interrupt him.',
  wait: ['The Weeping Fen, near Black Reach. Follow the red robes.', 'I am not angry. I am hot. They are different. Mostly.'],
  turnin: 'It is very quiet inside my head.', hand: 'He will not light another.',
  thanks: 'I called the heat out of the ground, and it came. All this time I was pushing. Hold out your hand. It does not hurt.',
});
Object.assign(D, {
  ashborn_mage: { branch: [
    { if: isA('comp_mage', 'ready'), to: 'comp_mage.turnin' },
    { if: isA('comp_mage_loyal', 'ready'), to: 'comp_mage_loyal.turnin' },
    { if: travelling('ashborn_mage'), to: 'ashborn_mage.road' },
    { if: { met: false }, to: 'veyra.first' },
    { to: 'veyra.hub' },
  ] },
  'veyra.first': { text: 'Oh! A person. A whole one. Forgive the soot. I am Veyra. This is Emberfall. It was nicer, before.', next: 'veyra.hub' },
  'veyra.hub': {
    text: ['Sit, if you like. The ground is always warm.', 'You smell of rain. It is lovely. Stay back a little.', 'I was just talking to the bakery.'],
    choices: [
      ...mageRecruit, ...mageLoyal,
      joinHub('ashborn_mage', 'There is more to see. Walk with me.'),
      { text: 'Does it hurt?', to: 'veyra.hurt' },
      { text: 'What do you know of the cult?', to: 'veyra.cult' },
      leave(),
    ],
  },
  'veyra.hurt': { text: 'Only when I am cold. So do be careful where you take me. I am told there are mountains.', next: 'veyra.hub' },
  'veyra.cult': { text: 'They think the Ashen Crown is a god that is still waking. They burn villages to keep it warm. They also sing badly.', next: 'veyra.hub' },
});
road('ashborn_mage', ['Yes? I am not touching anything.', 'Ask quickly, I am warming up.', 'Is this about the curtains?'], mageLoyal, [{ text: 'Does it hurt?', to: 'veyra.hurt' }]);
})();
