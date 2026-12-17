// Dialogue of Saelith, last Warden of the Pale Wood (PALE). Node format: src/systems/dialogue.js.
// Every quest here ends on a choice: see the flags listed in quests_pale.js.
(() => {
const D = RR.DIALOGUE;
const isA = (q, s) => ({ quest: q, is: s });
const leave = (text) => ({ text, kind: 'leave' });
const ask = (text, to, cond) => ({ text, to, ...(cond ? { if: cond } : {}) });
const F = () => RR.Cond.flags();
const HUB = 'pale_warden.hub';

// o: {ask, askWait, offer, more, accept, yes, wait, turnin, ends: [{text, reply, flag, do}]}; returns the hub choices.
function quest(id, o) {
  const accept = { text: o.accept, do: { start: id }, to: `${id}.yes`, kind: 'quest' };
  D[`${id}.offer`] = { text: o.offer, choices: [accept, { text: o.more[0], to: `${id}.more` }, leave('Not today.')] };
  D[`${id}.more`] = { text: o.more[1], choices: [accept, leave('Not today.')] };
  D[`${id}.yes`] = { text: o.yes };
  D[`${id}.wait`] = { text: o.wait, next: HUB };
  const can = () => RR.Quests.canComplete(id);
  D[`${id}.turnin`] = { text: o.turnin, choices: [
    ...o.ends.map((e, i) => ({ text: e.text, if: can, do: [{ complete: id }, { flag: e.flag }, ...(e.do || [])], to: `${id}.end${i}`, kind: 'turnin' })),
    { text: '(You no longer carry what was asked for.)', if: () => !can(), to: HUB },
  ] };
  o.ends.forEach((e, i) => { D[`${id}.end${i}`] = { text: e.reply, next: HUB }; });
  return [
    { text: o.ask, if: isA(id, 'available'), to: `${id}.offer`, kind: 'quest' },
    { text: o.askWait, if: isA(id, 'active'), to: `${id}.wait` },
  ];
}
D.pale_warden = { branch: [
  ...['pale_names', 'pale_stags', 'pale_last_hunt'].map((q) => ({ if: isA(q, 'ready'), to: `${q}.turnin` })),
  { if: { met: false }, to: 'pale_warden.first' }, { to: HUB },
] };

const names = quest('pale_names', {
  ask: 'Who are the statues to the north?', askWait: 'About the Silent Court...',
  offer: 'My neighbours held a council there, and the cold came. Four hundred winters, and I never walked over to look. Would you?',
  more: ['Why not go yourself?', 'Because as long as I have not looked, one of them might be missing.'],
  accept: 'I will read you their names.',
  yes: 'North, where the paving starts. Six plinths. Read them out loud, please. And mind the ones with spears.',
  wait: ['Six plinths, north of the crossroads.', 'Out loud, remember. They were very particular about minutes being read.'],
  turnin: 'Ilvane. Maerith. Oth. Saerel, and the little one. Caldry. ...That is five. You have a look on your face. Tell me.',
  ends: [
    { text: 'The sixth is breathing. I will wake her.', flag: 'pale_sleeper_woken', do: [{ emit: 'pale:sleeper' }], reply: 'Breathing! Then I am not the last. Go. Say "good morning" to her. She will tell the glass ones that you are a guest.' },
    { text: 'The sixth is asleep. Let her sleep.', flag: 'pale_sleeper_left', do: [{ give: { rune_stone: 1 } }], reply: 'Asleep. Yes. Let her have the morning she is dreaming. Here, this was under her plinth; I put it there myself.' },
  ],
});
const stags = quest('pale_stags', {
  ask: 'The stags here are dead.', askWait: 'About the herd...',
  offer: 'I raised those stags. They died in one night and got up with lights in them. I need four antlers, to know what the lights are.',
  more: ['What do you think they are?', 'When it got very cold, people went looking for the last warm thing in the forest. I think they found it.'],
  accept: 'Four antlers. I will be quick about it.',
  yes: 'They charge in straight lines. Step to the side, and be kind if you can manage both.',
  wait: ['Four. Put one to your ear, when you have it. Then come back.', 'Button limps on the left. I only mention it.'],
  turnin: 'Oh. Listen. That is Harrow, who kept bees, and his family. The moonwell could take them. Or I could keep them in a lamp.',
  ends: [
    { text: 'Give them to the moonwell. They have walked enough.', flag: 'pale_stags_freed', do: [{ give: { soul_essence: 3 } }], reply: 'Then hold my arm. ...There. Did you see them go up? Like breath. The herd will not trouble you now.' },
    { text: 'Keep them in a lamp. Somebody should remember.', flag: 'pale_stags_kept', do: [{ give: { wardens_lantern: 1 } }], reply: 'I made two lamps. You take the small one. Hold it up in warm places. Harrow will want to know about the bees.' },
  ],
});
const hunt = quest('pale_last_hunt', {
  ask: 'Who is the Huntsman?', askWait: 'About the Huntsman...',
  offer: 'Aurel was our king, and my little brother. He blows that horn and nobody comes, so he hunts. Make him stop. Bring me the horn.',
  more: ['Is there no other way?', 'In four hundred years I could have walked down and told him it was over. I looked after a fire instead.'],
  accept: 'I will tell him that it is over.',
  yes: 'The door is north-east. Turn the mirrors and moonlight opens the way. When he draws the cold in, get behind something.',
  wait: ['North-east, up the steps. The mirrors open the way.', 'I have aired his coat. I do not know why I did that.'],
  turnin: 'So quiet. The last call was the one for supper. ...That crack was me, I dropped it. What shall become of the horn?',
  ends: [
    { text: 'Break it. Let nobody be called by it again.', flag: 'pale_horn_broken', reply: 'On the hearthstone, then. ...All over the wood, dogs are lying down. Take his coat. And go to the White Mother.' },
    { text: 'I will carry it. The hounds still need someone.', flag: 'pale_horn_kept', reply: 'The hounds will run with you in this wood. Take his coat as well. Then sound the horn for the White Mother.' },
  ],
});

D['pale_warden.first'] = {
  text: 'Do come to the fire. It is not a trick, I am only out of practice. Saelith, Warden of the Pale Wood.',
  choices: [{ text: '{player}. I came over the Frostfang.', to: 'pale_warden.first2' }],
};
D['pale_warden.first2'] = { text: 'Sit as long as you like. The fire will hold a place for you, if things go badly.', next: HUB };
D[HUB] = {
  text: [
    () => (F().pale_sleeper_woken ? 'She came to the fire last night! We did not talk. We just passed the cup. Best evening in four centuries.' : 'Caldry used to say that snow is only rain with manners. I miss Caldry.'),
    () => (F().pale_horn_kept ? 'Scratch them behind the left ear. He always did.' : F().pale_horn_broken ? 'It is so quiet. I had forgotten that quiet could be a good thing.' : 'If you hear a horn, stand still. If you hear two, do not.'),
    'The ice on the pond is sound. Your feet will disagree with each other about it.',
    'The White Mother is older than the word for tree. When I was small, I thought that she was holding up the moon.',
  ],
  choices: [...names, ...stags, ...hunt, ask('Tell me about this place.', 'pale_warden.place'), ask('What lives out there?', 'pale_warden.foes'), ask('Is anything hidden here?', 'pale_warden.hidden'), leave('Keep warm, Warden.')],
};
D['pale_warden.place'] = { text: 'It was the moon\'s own forest. Then a winter came that did not end. We were too proud to leave.', next: HUB };
D['pale_warden.foes'] = { text: 'Glass guards wake when you come close. Dancers vanish and appear behind you. Stags: step aside. Fire hurts nearly all of them.', next: HUB };
D['pale_warden.hidden'] = { text: 'The moonwell wants frost. A painted rock hides a hole, south-west. There is more behind the north wall and in the east trees.', next: HUB };
})();
