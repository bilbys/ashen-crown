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
  offer: 'So you hear it as well. Good. I had begun to think it was my own teeth. South of my shelf there is a dragon, a dead one, older than the word. Whelps have moved into it. They chew all night long.',
  more: ['Why does it trouble you?', 'It does not trouble me. It troubles the other one, the one underneath. Wouldn\'t it trouble you, if you lay in your bed and listened to rats in your mother?'],
  accept: [{ text: 'I will clear them out.', yes: 'They pounce where you were, not where you are. So be somewhere else. It is the only advice I have, and it has kept me alive for forty years.' }],
  wait: 'South, down the slope. Follow the sound of bad manners.',
  turnin: 'Quiet. Do you hear that? No, you do not, that is the point. Now, the bones. I can build a pyre that would send the old thing up properly. Or I can carve them; there is not a smith alive who would not pay for dragon bone. But I will not do it without someone else to blame.',
  hand: [
    { text: 'Burn them. Let it rest.', flag: 'wyrm_bones_burned', thanks: 'Right. Yes. I hoped you would say that, and I am poorer for it. Stay until the smoke is up. ...There. Did you feel the ground let go a little?' },
    { text: 'Carve them. The dead do not need them.', flag: 'wyrm_bones_carved', gold: 380, give: { rune_stone: 1 }, thanks: 'Practical. Here is your share, in advance. But I will tell you what I heard when I made the first cut: something under us turned over. It knows, and it will not be polite about it.' },
  ],
});
const smith = quest('wyrm_smith', {
  ask: 'Who forged here?', askWait: 'About the smith\'s sword...', ready: 'The sword is whole again.',
  offer: 'A woman called Rhunon. She drew the blue out of the wyrm\'s fire and put it into a sword for a king. Brisingr, you will have heard of it. And when the king had paid her and gone, she sat down and made another, for nobody. Out of the wyrm\'s own breath, gone cold. Glass. Her cairn is in the Glass Field, and her hilt is under it.',
  more: ['What would it take to mend it?', 'The hilt. The anvil at the heart of the forge. And a heart to put in it, which is presently in use. ...And you would have to say what it is for. She was strict about that. A blade is tempered for fury or for mercy, and it cannot be changed afterwards.'],
  accept: [
    { text: 'For fury. I have work for it.', flag: 'wyrmglass_fury', yes: 'Honest, at least. Then strike hard, strike often, and let it bite on the way out. Look under the cairn first. Say good morning to her.' },
    { text: 'For mercy. Let it give something back.', flag: 'wyrmglass_mercy', yes: 'Huh. She would have liked you. It will not hit as hard. But every splinter that comes home will bring you a little of what it took. Look under the cairn first.' },
  ],
  wait: 'The cairn is in the Glass Field, east, with a hammer standing in it. After that you need a heart, and after that the anvil.',
  turnin: 'Let me see. No, do not give it to me, hold it up to the light. ...Forty years I have walked past that cairn and wondered what colour it was.',
  hand: [{ text: 'It is blue.', thanks: 'It is, isn\'t it. Well. Nobody ordered it, and nobody paid, and it is the best thing that ever came out of that hole. Take this. It is not payment. It is an apology from the mountain.' }],
});
const sleeper = quest('wyrm_sleeper', {
  ask: 'The wyrm has to die, Hesk.', askWait: 'About the thing under the mountain...', ready: 'It is done.',
  offer: 'I know. I have known it for a while, and I was rather hoping that somebody else would say it. Two bellows in there, west and east. Work them both, and the channels go cold. Then there is only the question of manners. I have the smiths\' horn. They blew it before they opened the furnace, so that it would not be taken by surprise.',
  more: ['What happens if I blow it?', 'It wakes, it is angry, and it fights you as it ought to. The smiths left silver for whoever had the nerve. Without the horn you can walk in softly while it sleeps, and begin. Either way it ends. I would not think less of you. It might.'],
  accept: [
    { text: 'Give me the horn. It should be awake.', flag: 'wyrm_horn', yes: 'Here. It is mostly dents. One long breath, at the door. ...Thank you. I could not have done it, and I could not have said so.' },
    { text: 'I will go in quietly.', flag: 'wyrm_quiet', yes: 'Then take your boots off at the last door. No, I am serious. It sleeps on stone, and it hears through it.' },
  ],
  wait: 'West bellows, east bellows, then up. Stand on the crust when it is dark, and never when it glows.',
  turnin: 'It stopped. I heard it stop, and then I heard nothing, and then I heard your boots. I have slept on that sound for forty years, and I do not think that I will sleep tonight.',
  hand: [{ text: 'It is at rest.', thanks: 'I made you something while I waited. It is its own scale, shed years ago, I never took it from the living. Wear it. Then there is something of it that still goes about and sees the weather.' }],
});

D.wyrm_hermit = { branch: [
  ...['wyrm_sleeper', 'wyrm_bones', 'wyrm_smith'].map((q) => ({ if: isA(q, 'ready'), to: `${q}.turnin` })),
  { if: () => !flag('wyrm_hermit_met'), to: 'wyrm_hermit.first' },
  { to: H },
] };
D['wyrm_hermit.first'] = { text: 'Mind the edge. ...No, the other edge. You walked up here? On purpose? Then sit. I am Hesk. I have one chair, and you may have the half of it that is not on fire.', do: { flag: 'wyrm_hermit_met' }, next: H };
D[H] = {
  text: () => (dead() ? 'It is quiet up here. I keep stopping to listen for it, like an old fool on a stair that has one step fewer than it had.' : Phaser.Utils.Array.GetRandom(['Sit, if you like. The stone is warm. It is always warm.', 'Still alive. Good. It is a small town up here, and I count every day.', 'Do not stand on anything that glows. That is the whole of my wisdom.'])),
  choices: [
    ...sleeper, ...bones, ...smith,
    { text: 'You live up here alone?', to: 'wyrm_hermit.alone' },
    { text: 'Tell me about Brisingr.', to: 'wyrm_hermit.sword' },
    { text: 'What do you know of the old forge?', to: 'wyrm_hermit.forge' },
    { text: 'Does the mountain hide anything?', to: 'wyrm_hermit.secrets' },
    leave(),
  ],
};
D['wyrm_hermit.alone'] = { text: 'I came up to count the ash falls for the king\'s almanac. One winter, they said. Then there was no almanac, and after that there was no king to speak of. I went on counting. It is four thousand and twelve.', next: H };
D['wyrm_hermit.sword'] = { text: () => (RR.Stats?.get?.().legendary === 'brisingr' || RR.Inventory?.has?.('brisingr') ? 'You have it with you. I felt it at the bottom of the path, like somebody carrying a lamp. If you go down there with that in your hand, it will know. The fire knows its own. I do not say it will be kinder. But it may stop and look, once, and once is a great deal in a fight.' : 'They did not find that blue, they took it. Nobody asked the wyrm. The sword lies out in the Ashen Wood, people say. If you should ever bring it here, bring it carefully. It would be coming home.'), next: H };
D['wyrm_hermit.forge'] = { text: 'The gate is in the north-east, two stone wyrms, you cannot miss it. Inside there is fire in the floor, and it goes up and down like breathing. When the crust is black, you may walk on it. When it glows, you have about as long as it takes to say "oh". There is a chain lift as well, if you can get to the top of it.', next: H };
D['wyrm_hermit.secrets'] = { text: 'There is an island in the middle of the caldera. At low tide you can walk to it. Somebody did once, and he came back with fewer eyebrows and would not say why he was smiling. And I have always thought that the rock wall east of my hut sounds thin.', next: H };
}
