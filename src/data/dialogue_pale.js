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
  offer: 'My neighbours. They held a council there, and the cold came before anybody could think of a way to close it. I have kept this fire for four hundred winters and I have not once walked over to look. You could. You do not know them.',
  more: ['Why not go yourself?', 'Because as long as I have not looked, one of them might be missing.'],
  accept: 'I will read you their names.',
  yes: 'North, where the paving starts. Six plinths. Read them out loud, please. It does not need to be loud. And mind the ones with spears; those were never people.',
  wait: ['Six plinths, north of the crossroads.', 'Out loud, remember. They were very particular about minutes being read.'],
  turnin: 'Ilvane. Maerith. Oth. Saerel, and the little one. Caldry, who was right. ...That is five. There were six plinths. You have a look on your face. Tell me.',
  ends: [
    { text: 'The sixth is breathing. I will wake her.', flag: 'pale_sleeper_woken', do: [{ emit: 'pale:sleeper' }], reply: 'Breathing. ...Breathing! Then I am not the last. Four hundred years I have been saying "the last". Go. Say "good morning" to her, that is all it takes, that is all it ever took. She will tell the glass ones that you are a guest.' },
    { text: 'The sixth is asleep. Let her sleep.', flag: 'pale_sleeper_left', do: [{ give: { rune_stone: 1 } }], reply: 'Asleep. Yes. ...Yes. If we woke her, I should have to tell her. Let her have the morning she is dreaming. Here, this was under her plinth; I put it there myself. I suppose that I always knew.' },
  ],
});
const stags = quest('pale_stags', {
  ask: 'The stags here are dead.', askWait: 'About the herd...',
  offer: 'I know. I raised them. That one with the torn ear was called Button. They died in one night, and then they got up with lights in them. I need four of their antlers. I need to know what the lights are.',
  more: ['What do you think they are?', 'I think that when it got very cold, a great many people went looking for the last warm thing in the forest. And I think that they found it.'],
  accept: 'Four antlers. I will be quick about it.',
  yes: 'They charge in straight lines. They always did, the great fools. Step to the side, and be kind if you can manage both.',
  wait: ['Four. Put one to your ear, when you have it. Then come back.', 'Button limps on the left. I only mention it.'],
  turnin: 'Give them here. ...Oh. Listen. That is Harrow, who kept bees. That is his whole family. They are all in there, and they are warm, and they are so tired. The moonwell could take them. Or I could keep them by me, in a lamp, where somebody remembers their names.',
  ends: [
    { text: 'Give them to the moonwell. They have walked enough.', flag: 'pale_stags_freed', do: [{ give: { soul_essence: 3 } }], reply: 'Then hold my arm. ...There. Did you see them go up? Like breath. The herd will not trouble you now. There is nothing left in them that is afraid.' },
    { text: 'Keep them in a lamp. Somebody should remember.', flag: 'pale_stags_kept', do: [{ give: { wardens_lantern: 1 } }], reply: 'I made two lamps. You take the small one. When you come to a warm place, hold it up, so that they can see. Harrow will want to know about the bees.' },
  ],
});
const hunt = quest('pale_last_hunt', {
  ask: 'Who is the Huntsman?', askWait: 'About the Huntsman...',
  offer: 'His name is Aurel. He was our king, and he was my little brother, and he was always late. He is under the palace. He blows that horn for us to come, and nobody comes, so he goes out to look. Please make him stop. And bring me the horn.',
  more: ['Is there no other way?', 'I had four hundred years to walk down there and tell him that it was over. I sat here and looked after a fire instead. No. There was another way. It was me.'],
  accept: 'I will tell him that it is over.',
  yes: 'The door is north-east. The palace runs on moonlight: turn the mirrors, and the doors will open. When he draws the cold in, get behind something. He never could hit anything that was behind something.',
  wait: ['North-east, up the steps. The mirrors open the way.', 'I have aired his coat. I do not know why I did that.'],
  turnin: 'It is so quiet. I heard the last one, you know. It was not the call to hunt. It was the one for supper. ...May I see it? It has a crack. It always had that crack, I dropped it. Well. What shall become of the thing?',
  ends: [
    { text: 'Break it. Let nobody be called by it again.', flag: 'pale_horn_broken', reply: 'On the hearthstone, then. ...There. All over the wood, dogs are lying down. Take his coat. I finished it a long time ago. And go to the White Mother. She heard that, too.' },
    { text: 'I will carry it. The hounds still need someone.', flag: 'pale_horn_kept', reply: 'They do. They never understood any of it; they only wanted to run beside somebody. They will run with you, while you are in this wood. Take his coat as well. Then sound the horn for the White Mother. She has been keeping something dry for him.' },
  ],
});

D['pale_warden.first'] = {
  text: 'Do come to the fire. It is not a trick. I am only out of practice. Saelith, Warden of the Pale Wood. There used to be a great deal more wood, and several more wardens.',
  choices: [{ text: '{player}. I came over the Frostfang.', to: 'pale_warden.first2' }, { text: 'Are you a ghost?', to: 'pale_warden.ghost' }],
};
D['pale_warden.ghost'] = { text: 'I do not think so. I get hungry. Ghosts do not, I asked one.', next: 'pale_warden.first2' };
D['pale_warden.first2'] = { text: 'Sit as long as you like. The fire will hold a place for you, if things go badly. Things do go badly here, but they do it very beautifully.', next: HUB };
D[HUB] = {
  text: [
    () => (F().pale_sleeper_woken ? 'She came to the fire last night! We did not talk. We just passed the cup. It was the best evening in four centuries.' : 'Caldry used to say that snow is only rain with manners. I miss Caldry.'),
    () => (F().pale_horn_kept ? 'Scratch them behind the left ear. He always did.' : F().pale_horn_broken ? 'It is so quiet. I had forgotten that quiet could be a good thing.' : 'If you hear a horn, stand still. If you hear two, do not.'),
    'The ice on the pond is sound. Your feet will disagree with each other about it.',
    'The White Mother is older than the word for tree. When I was small, I thought that she was holding up the moon.',
  ],
  choices: [...names, ...stags, ...hunt, ask('Tell me about this place.', 'pale_warden.place'), ask('What lives out there?', 'pale_warden.foes'), ask('Is anything hidden here?', 'pale_warden.hidden'), leave('Keep warm, Warden.')],
};
D['pale_warden.place'] = { text: 'It was the moon\'s own forest. We tended the light, the way other people tend sheep. Then the winter came that did not end. We were too proud to leave, so we sent one man to find out where we should go, and we stood here and waited. You have met the result.', next: HUB };
D['pale_warden.foes'] = { text: 'Glass guards: they are statues until you are rude enough to come close. Dancers: when one vanishes, she is behind you. Stags: step aside. Fire is a great argument with nearly all of them.', next: HUB };
D['pale_warden.hidden'] = { text: 'The moonwell misses a piece of its ice; frost will do. A poacher dug a hole in the south-west and hung a picture of a rock over it. The court kept its secrets behind the north wall. And there is a path in the east trees that nobody ever drew on a map, because I asked them not to.', next: HUB };
})();
