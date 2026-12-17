// Hesk, the hermit of the Wyrmspine (WYRM team). Node format: src/systems/dialogue.js. Act IV puts its own words in front of these.
{
const D = RR.DIALOGUE, H = 'wyrm_hermit.hub', isA = (q, s) => ({ quest: q, is: s }), leave = (text = 'Farewell.') => ({ text, kind: 'leave' });
const dead = () => !!RR.state.world?.bossesKilled?.wyrm_blue_fire;
const flag = (k) => !!RR.Cond.flags()[k];
// The nodes of one quest. accept: [{text, flag?, yes}], hand: [{text, flag?, gold?, give?, thanks}]. More than one entry makes it a choice.
const quest = (id, o) => {
  const yes = o.accept.map((a, i) => {
    D[`${id}.yes${i}`] = { text: a.yes };
    return { text: a.text, do: [{ start: id }, ...(a.flag ? [{ flag: a.flag }] : [])], to: `${id}.yes${i}`, kind: 'quest' };
  });
  D[`${id}.offer`] = { text: o.offer, choices: [...yes, { text: o.more[0], to: `${id}.more` }, leave('Not now.')] };
  D[`${id}.more`] = { text: o.more[1], choices: [...yes, leave('Not now.')] };
  D[`${id}.wait`] = { text: o.wait, next: H };
  D[`${id}.turnin`] = {
    text: o.turnin,
    choices: o.hand.map((h, i) => {
      D[`${id}.done${i}`] = { text: h.thanks, next: H };
      return { text: h.text, if: () => RR.Quests.canComplete(id), do: [{ complete: id }, ...(h.flag ? [{ flag: h.flag }] : []), ...(h.give ? [{ give: h.give }] : []), ...(h.gold ? [{ gold: h.gold }] : [])], to: `${id}.done${i}`, kind: 'turnin' };
    }).concat({ text: 'Let me think about it.', to: H }),
  };
  return [
    { text: o.ask, if: isA(id, 'available'), to: `${id}.offer`, kind: 'quest' },
    { text: o.askWait, if: isA(id, 'active'), to: `${id}.wait` },
    { text: o.ready, if: isA(id, 'ready'), to: `${id}.turnin`, kind: 'turnin' },
  ];
};

const bones = quest('wyrm_bones', {
  ask: 'What is that chewing sound?', askWait: 'About the Ribs...', ready: 'The Ribs are quiet now.',
  offer: 'So you hear it too. South of my shelf lies a dead dragon. Whelps have moved into it. They chew all night long.',
  more: ['Why does it trouble you?', 'It does not trouble me. It troubles the one underneath. Would you like rats in your mother?'],
  accept: [{ text: 'I will clear them out.', yes: 'They pounce where you were, not where you are. So be somewhere else.' }],
  wait: 'South, down the slope. Follow the sound of bad manners.',
  turnin: 'Quiet, at last. Now, the bones. I can build a pyre to send the old thing up. Or carve them and sell them. You choose.',
  hand: [
    { text: 'Burn them. Let it rest.', flag: 'wyrm_bones_burned', thanks: 'Right. Yes. I hoped you would say that, and I am poorer for it. ...There. Did you feel the ground let go a little?' },
    { text: 'Carve them. The dead do not need them.', flag: 'wyrm_bones_carved', gold: 380, give: { rune_stone: 1 }, thanks: 'Practical. Here is your share. But at the first cut something under us turned over. It knows.' },
  ],
});
const smith = quest('wyrm_smith', {
  ask: 'Who forged here?', askWait: 'About the smith\'s sword...', ready: 'The sword is whole again.',
  offer: 'Rhunon made Brisingr for a king. Then she made another, for nobody, from the wyrm\'s cold breath. Her hilt is under her cairn.',
  more: ['What would it take to mend it?', 'The hilt, the anvil at the heart of the forge, and a wyrm\'s heart. And you must choose: fury or mercy. It cannot be changed.'],
  accept: [
    { text: 'For fury. I have work for it.', flag: 'wyrmglass_fury', yes: 'Honest, at least. Then strike hard, strike often. Look under the cairn first. Say good morning to her.' },
    { text: 'For mercy. Let it give something back.', flag: 'wyrmglass_mercy', yes: 'Huh. She would have liked you. It hits softer, but every splinter brings a little life home. Look under the cairn first.' },
  ],
  wait: 'The cairn is in the Glass Field, east, with a hammer standing in it. Then a heart, then the anvil.',
  turnin: 'Let me see. Hold it up to the light. ...Forty years I have wondered what colour it was.',
  hand: [{ text: 'It is blue.', thanks: 'It is, isn\'t it. The best thing that ever came out of that hole. Take this. Call it an apology from the mountain.' }],
});
const sleeper = quest('wyrm_sleeper', {
  ask: 'The wyrm has to die, Hesk.', askWait: 'About the thing under the mountain...', ready: 'It is done.',
  offer: 'I know. Work the two bellows, west and east, and the channels go cold. Then: will you wake it with the smiths\' horn, or not?',
  more: ['What happens if I blow it?', 'With the horn it wakes and fights you fairly, and there is silver in it. Without, you walk in softly while it sleeps.'],
  accept: [
    { text: 'Give me the horn. It should be awake.', flag: 'wyrm_horn', yes: 'Here. It is mostly dents. One long breath, at the door. ...Thank you. I could not have done it.' },
    { text: 'I will go in quietly.', flag: 'wyrm_quiet', yes: 'Then take your boots off at the last door. No, I am serious. It sleeps on stone, and it hears through it.' },
  ],
  wait: 'West bellows, east bellows, then up. Stand on the crust when it is dark, and never when it glows.',
  turnin: 'It stopped. Then I heard nothing, and then I heard your boots. I do not think I will sleep tonight.',
  hand: [{ text: 'It is at rest.', thanks: 'I made you something. It is its own scale, shed years ago. Wear it, so something of it still sees the weather.' }],
});

D.wyrm_hermit = { branch: [
  ...['wyrm_sleeper', 'wyrm_bones', 'wyrm_smith'].map((q) => ({ if: isA(q, 'ready'), to: `${q}.turnin` })),
  { if: () => !flag('wyrm_hermit_met'), to: 'wyrm_hermit.first' },
  { to: H },
] };
D['wyrm_hermit.first'] = { text: 'Mind the edge. ...No, the other edge. You walked up here? On purpose? Then sit. I am Hesk.', do: { flag: 'wyrm_hermit_met' }, next: H };
D[H] = {
  text: () => (dead() ? 'It is quiet up here. I keep stopping to listen for it, like an old fool.' : Phaser.Utils.Array.GetRandom(['Sit, if you like. The stone is warm. It is always warm.', 'Still alive. Good. It is a small town up here, and I count every day.', 'Do not stand on anything that glows. That is the whole of my wisdom.'])),
  choices: [
    ...sleeper, ...bones, ...smith,
    { text: 'You live up here alone?', to: 'wyrm_hermit.alone' },
    { text: 'Tell me about Brisingr.', to: 'wyrm_hermit.sword' },
    { text: 'What do you know of the old forge?', to: 'wyrm_hermit.forge' },
    { text: 'Does the mountain hide anything?', to: 'wyrm_hermit.secrets' },
    leave(),
  ],
};
D['wyrm_hermit.alone'] = { text: 'I came up to count ash falls for the king\'s almanac. One winter, they said. I went on counting. Four thousand and twelve.', next: H };
D['wyrm_hermit.sword'] = { text: () => (RR.Stats?.get?.().legendary === 'brisingr' || RR.Inventory?.has?.('brisingr') ? 'You have that blue sword with you. The wyrm will know its own fire. It may stop and look, once. That is a lot in a fight.' : 'They did not find that blue, they took it. The sword lies in the Ashen Wood. If you bring it here, bring it carefully.'), next: H };
D['wyrm_hermit.forge'] = { text: 'The gate is north-east, two stone wyrms. Black crust, you may walk on it. Glowing crust, get off. There is a chain lift too.', next: H };
D['wyrm_hermit.secrets'] = { text: 'At low tide you can walk to the island in the caldera. And the rock wall east of my hut sounds thin.', next: H };
}
