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
  offer: 'Tracks. Above Wolfjaw Pass. A man in armour, except no man is that heavy. The wolves went quiet when it came. I can follow it. I cannot drop it alone. There. I have said it out loud.',
  more: ['You have tried before?', 'Two winters ago. I put an arrow in it at forty paces. It looked at the arrow. Then it looked at me. I have not slept with the door unbarred since.'],
  accept: 'I will drop it.',
  yes: 'Start at the pass. Its prints hold water. After that, listen for metal.',
  wait: ['Wolfjaw Pass, then up and east. Deep prints.', 'If the snow stops creaking, turn around.'],
  turnin: 'You are limping less than I expected.', hand: 'The Iron Hunter is dead.',
  thanks: 'This is my arrow. Two winters in that thing, and the fletching held. ...I have hunted alone for a long time. I am good at it. I am better with somebody in front. Do you want a bow at your back?',
  after: joinChoices('kaela', 'Walk with me, Kaela.'),
});
const kaelaLoyal = quest('comp_kaela_loyal', 'kaela.hub', {
  ask: 'You had something to ask me.', askWait: 'About Joren...',
  offer: 'The lodge has two hooks by the door. You never asked. Joren went out on the Glass Mere after an elk, the winter the sky went dark. The ice kept him. Now something walks out there at night with his limp. I have had the shot three times.',
  more: ['Why did you not take it?', 'Because it looked up. All three times. As if it knew who would be there.'],
  accept: 'We will lay him to rest together.',
  yes: 'The south shore of the mere. He always stood downwind. He taught me that.',
  wait: ['The Glass Mere. I will not miss this time.', 'He limps on the left. Do not use it unless you must.'],
  turnin: 'It is quiet out there. Properly quiet.', hand: 'He is at rest, Kaela.',
  thanks: 'I took the string from his bow. Two strings on one stave; he always said one was arrogance. Watch. ...Yes. That will do. Thank you. I will not say it twice.',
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
  offer: 'To stand between the dark and the living. Four hundred years I have kept it lying down. The others rose with no oath in them, only the sword. Put them to rest, I beg you. And at the Nine Stones, Corwin. He was my shield-brother. I raised my sword to him, and it would not fall.',
  more: ['You are dead. Why should I trust you?', 'You should not. But I have stood an arm\'s length from you for some time, and I have been holding a sword.'],
  accept: 'I will give them rest.',
  yes: 'Strike cleanly. They feel it. I know, because I do.',
  wait: ['They walk between the barrows. Corwin keeps to the Nine Stones.', 'I hear them still. Five voices, and one I knew.'],
  turnin: 'The hill is quiet. I had forgotten that it could be.', hand: 'Corwin is at rest.',
  thanks: 'Then I am the last, and an oath needs someone living at the other end of it. I have no lord, no bread and very little skin. I have a shield. Will you have it?',
  after: joinChoices('barrow_knight', 'Stand with me, Ser Halward.'),
});
const knightLoyal = quest('comp_knight_loyal', 'halward.hub', {
  ask: 'Whose grave were you speaking of?', askWait: 'About the Marshal...',
  offer: 'You have counted the Nine Stones. Nine swore. Our Marshal opened the gate to the Crown, and we died behind it on the Field of Spears. He walks there yet. I told you that I did not know this. That was a lie, and I am sorry for it.',
  accept: 'Then we bring him to account.',
  yes: 'East, beyond the cathedral road, where the spears still stand. Let me speak his name first.',
  wait: ['The Field of Spears. He will be standing. He never knelt well.', 'I am not afraid. I am merely walking slowly.'],
  turnin: 'It is finished. Eight may sleep.', hand: 'The Marshal has answered for it.',
  thanks: 'I swore to a king, and he became a horror. I swore to a Marshal, and he sold us. Hear me, then: I swear it to you. Where my shield stands, you stand behind it. That is the whole oath. It always was.',
});
Object.assign(D, {
  barrow_knight: { branch: [
    { if: isA('comp_knight', 'ready'), to: 'comp_knight.turnin' },
    { if: isA('comp_knight_loyal', 'ready'), to: 'comp_knight_loyal.turnin' },
    { if: travelling('barrow_knight'), to: 'barrow_knight.road' },
    { if: { met: false }, to: 'halward.first' },
    { to: 'halward.hub' },
  ] },
  'halward.first': { text: 'Hold, traveller. I mean no harm. I am aware of how I look. Ser Halward, of the Nine, sworn to these hills and lately dead in them. You have the bearing of one who keeps promises. I have one that needs keeping.', next: 'halward.hub' },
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
  'halward.nine': { text: 'Nine knights, nine stones, one oath. We guarded the road when Arnhollow was young. Songs were made. They rhymed "Halward" with "coward". I have had four hundred years to be angry about that.', next: 'halward.hub' },
  'halward.dead': { text: 'Like waiting in a doorway. You can hear the next room, and no one tells you to come in.', next: 'halward.hub' },
});
road('barrow_knight', ['I am listening.', 'Command me.', 'You look tired. The living so often do.'], knightLoyal, [{ text: 'Who are the Nine?', to: 'halward.nine' }]);

// =================================================================== VEYRA
const mageRecruit = quest('comp_mage', 'veyra.hub', {
  ask: 'Why do you stay in these ruins?', askWait: 'About Emberfall...',
  offer: 'Because they do. The wraiths in the trees. That one is the miller. That one taught me my letters. Free four of them, and bring me two embers that remember the fire. I lit candles in this village all my life. I should like to put one out.',
  more: ['What are you?', 'Ashborn. I burned with everyone else. I was simply ruder about staying down. It is all right to stare. I steam a little in the rain, too.'],
  accept: 'I will free them.',
  yes: 'South-east, where the trees lean in. And the embers are in anything here that still walks.',
  wait: ['The miller is the loud one. Be kind.', 'Wraith Hollow, south-east. And two embers, please.'],
  turnin: 'I felt them go. Like a window opening.', hand: 'Here are your embers.',
  thanks: 'There. Out. Do you know, I had no plan for after this? I can burn things. I can mend people, if they do not mind the smell. And I would rather like to see a place that is not on fire. May I come?',
  after: joinChoices('ashborn_mage', 'Come and see it, Veyra.'),
});
const mageLoyal = quest('comp_mage_loyal', 'veyra.hub', {
  ask: 'Who lit the fire at Emberfall?', askWait: 'About Father Corvane...',
  offer: 'Father Corvane. He preached to us for a year first. He had a lovely voice. I carried his candles, and on the last night he asked me for one, and I handed it to him. He is in the Weeping Fen. I think he likes being near water now.',
  accept: 'We will find him.',
  yes: 'By Black Reach, off the north road through the fen. If he begins to explain, interrupt him.',
  wait: ['The Weeping Fen, near Black Reach. Follow the red robes.', 'I am not angry. I am hot. They are different. Mostly.'],
  turnin: 'It is very quiet inside my head.', hand: 'He will not light another.',
  thanks: 'I thought I would want to burn everything. Instead I reached down and called the heat out of the ground, and it came. All this time I was pushing. Hold out your hand. See? It does not hurt at all.',
});
Object.assign(D, {
  ashborn_mage: { branch: [
    { if: isA('comp_mage', 'ready'), to: 'comp_mage.turnin' },
    { if: isA('comp_mage_loyal', 'ready'), to: 'comp_mage_loyal.turnin' },
    { if: travelling('ashborn_mage'), to: 'ashborn_mage.road' },
    { if: { met: false }, to: 'veyra.first' },
    { to: 'veyra.hub' },
  ] },
  'veyra.first': { text: 'Oh! A person. A whole one. Forgive the soot, it is structural. I am Veyra. This is Emberfall. It was nicer, before. Mind the step; there is no step any more.', next: 'veyra.hub' },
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
  'veyra.cult': { text: 'They think the Ashen Crown is a god that has not finished waking. They burn villages to keep it warm. I find it helps to remember that they are also very bad singers.', next: 'veyra.hub' },
});
road('ashborn_mage', ['Yes? I am not touching anything.', 'Ask quickly, I am warming up.', 'Is this about the curtains?'], mageLoyal, [{ text: 'Does it hurt?', to: 'veyra.hurt' }]);
})();
