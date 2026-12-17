// Faction dialogue (WAYS team), attached to existing NPCs: quest talk and choices, hub greetings by standing,
// and one epilogue line per faction. Node format: src/systems/dialogue.js. Numbers: src/data/factions.js.
(() => {
const D = RR.DIALOGUE;
if (!D) return;
const isA = (q, s) => ({ quest: q, is: s });
const rep = (f, tier) => () => !!RR.Rep?.atLeast(f, tier);
const give = (gains) => () => Object.entries(gains).forEach(([f, n]) => RR.Rep?.add(f, n));
const flag = (name) => () => { RR.Cond.flags()[name] = true; RR.Quests.evaluateAll(); };
const bye = (text) => ({ text, kind: 'leave' });

// Hub choices go above the farewell; root entries go before the "first meeting" and ordinary hub branches.
const addChoices = (hub, list) => { const c = D[hub]?.choices; if (!c) return; const i = c.findIndex((x) => x.kind === 'leave'); c.splice(i < 0 ? c.length : i, 0, ...list); };
const addRoot = (npc, entry) => {
  const b = D[npc]?.branch; if (!b) return;
  const i = b.findIndex((e) => !e.if || e.if.met === false || e.if.flag === 'dawn_returned');
  b.splice(i < 0 ? b.length : i, 0, entry);
};
// o: {npc, hub, ask, offer, accept, decline, yes, wait, turnin, ends: [{text, reply, flag?, rep?}]}
function quest(id, o) {
  D[`${id}.offer`] = { text: o.offer, choices: [{ text: o.accept, do: { start: id }, to: `${id}.yes`, kind: 'quest' }, bye(o.decline)] };
  D[`${id}.yes`] = { text: o.yes };
  D[`${id}.wait`] = { text: o.wait, next: o.hub };
  const can = () => RR.Quests.canComplete(id);
  D[`${id}.turnin`] = { text: o.turnin, choices: [
    ...o.ends.map((e, i) => ({ text: e.text, if: can, do: [{ complete: id }, ...(e.flag ? [{ flag: e.flag }] : []), ...(e.rep ? [give(e.rep)] : [])], to: `${id}.end${i}`, kind: 'turnin' })),
    { text: '(You no longer carry what was asked for.)', if: () => !can(), to: o.hub },
  ] };
  o.ends.forEach((e, i) => { D[`${id}.end${i}`] = { text: e.reply, next: o.hub }; });
  addChoices(o.hub, [
    { text: o.ask, if: isA(id, 'available'), to: `${id}.offer`, kind: 'quest' },
    { text: () => `About "${RR.QUEST_DEFS[id].title}"...`, if: isA(id, 'active'), to: `${id}.wait` },
  ]);
  addRoot(o.npc, { if: isA(id, 'ready'), to: `${id}.turnin` });
}

// =================================================================== HOLLOWMERE
quest('ways_grain', {
  npc: 'reeve', hub: 'reeve.hub', ask: 'Is something wrong with the count?',
  offer: 'Two sacks of grain a week, gone, and no broken lock. People will tell you things. Start with Hale. He is awake at that hour.',
  accept: 'I will ask quietly.', decline: 'Not now, Reeve.',
  yes: 'Quietly, yes. If it is hunger, I want to know whose. If it is greed, I want to know that too.',
  wait: ['Hale first. Then whoever Hale points at.', 'Two more sacks since we spoke. Somebody is eating well, or a great many are eating badly.'],
  turnin: 'You have a name. I can see you deciding whether to give it to me.',
  ends: [
    { text: 'Pell takes it to the cult\'s camp.', flag: 'ways_told_pell', rep: { hollowmere: 12, ashen_cult: -15 },
      reply: 'Pell. ...I will not hang a man for feeding people. But it stops. Thank you for making it me who says so.' },
    { text: 'Rats, Reeve. Only rats.', flag: 'ways_kept_pell', rep: { hollowmere: 4, ashen_cult: 12 },
      reply: 'Rats. That carry sacks. ...Very well. I will write down "rats". I hope they are grateful, your rats.' },
  ],
});
const grain = (stage) => () => { const f = RR.Cond.flags(); return RR.Quests.progressState('ways_grain') === 'active' && (stage === 'hale' ? !f.ways_grain_hale : !!f.ways_grain_hale && !f.ways_grain_pell); };
addChoices('grave.hub', [{ text: 'Who walks the town at night?', if: grain('hale'), to: 'ways.grain_hale', kind: 'quest' }]);
D['ways.grain_hale'] = { text: 'Me. The dead. And Pell Marrow, every seventh night, with a handcart. He goes out by the east gate full and comes back empty.', choices: [{ text: 'Thank you, Hale.', do: flag('ways_grain_hale'), to: 'grave.hub' }] };
addChoices('merch.hub', [{ text: 'Tell me about the handcart, Pell.', if: grain('pell'), to: 'ways.grain_pell', kind: 'quest' }]);
D['ways.grain_pell'] = {
  text: 'Ah. Well. There is a camp on the Bone Fields. The coughing ones we turned away. The cult cannot bake, so I take them grain.',
  choices: [
    { text: 'The town is hungry too.', do: flag('ways_grain_pell'), to: 'ways.grain_pell2' },
    { text: 'You could have asked Aldric.', do: flag('ways_grain_pell'), to: 'ways.grain_pell2' },
  ],
};
D['ways.grain_pell2'] = { text: 'I know. He would have had to say no, out loud. I thought I would spare him. Tell him what you like. I will not run.', next: 'merch.hub' };
addChoices('reeve.hub', [{ text: 'For the grain store. (100 gold)', if: [{ gold: 100 }, () => !RR.Rep?.atLeast('hollowmere', 'honoured')], do: [{ gold: -100 }, give({ hollowmere: 5 })], to: 'ways.gift_town' }]);
D['ways.gift_town'] = { text: ['That is three days for everyone. I will tell them who it came from.', 'You are certain? Then I will not argue. I cannot afford to.'], next: 'reeve.hub' };

quest('ways_lantern_road', {
  npc: 'barkeep', hub: 'maren.hub', ask: 'You keep looking out of that window.',
  offer: 'There used to be a fire at every day\'s walk. Take this taper. Light three: the Downs, the fen, the Bone Fields.',
  accept: 'I will light the road.', decline: 'Not tonight, Maren.',
  yes: 'Keep it dry. If it goes out, come back and I will cut another. That is rather the point of it.',
  wait: ['The Downs, the fen, the Bone Fields. Rest at each. The flame will know what to do.', 'I look out every night. I will see it when you do it.'],
  turnin: 'Come here. Come to the window. North. East. South. Do you see them?',
  ends: [{ text: 'I see them.', reply: 'Jory used to say the other half of a lantern is somebody looking for it. Take this one. It was his.' }],
});

// =================================================================== THE HUNTERS
quest('ways_old_grey', {
  npc: 'huntress', hub: 'kaela.hub', ask: 'Who taught the wolves to be quiet?',
  offer: 'An old grey she-wolf teaches the young ones. Thin her pack, seven, here or on the Downs. She will move the den and I will find it.',
  accept: 'Seven, and then the den.', decline: 'Leave her be.',
  yes: 'Do not chase her. Nobody has ever caught her by chasing.',
  wait: ['She is still where she was. Seven, I said.', 'If one sits and looks at you, that is her. Do not bother.'],
  turnin: 'I found the den under Wolfjaw. Five pups, eyes not open. I had an arrow on the string and came back instead. You have a say.',
  ends: [
    { text: 'Spare them. Wolves were here first.', flag: 'ways_spared_pups', rep: { hunters: 15 },
      reply: 'My mother would have said that. We leave the den, and meat by it. In a year there will be real wolves up here.' },
    { text: 'End it. They will grow up hunting people.', flag: 'ways_killed_pups', rep: { hunters: 8, hollowmere: 6 },
      reply: 'Yes. I will do it myself, and quickly. The road will be safer. Do not ask me to be glad.' },
  ],
});
quest('ways_lodge_table', {
  npc: 'huntress', hub: 'kaela.hub', ask: 'Why are there nine chairs?',
  offer: 'The rule for a chair: bring down something that was hunting you. The blight knights in Blackspire. Three of them.',
  accept: 'Keep a chair for me.', decline: 'I will stand.',
  yes: 'East, over the pass. Get behind the shield, or hit it hard enough that it does not matter.',
  wait: ['Three knights. The stew will keep. It has kept since autumn.', 'Let them come to you. They are heavy, and they are proud.'],
  turnin: 'You are limping, and you are smiling. Three?',
  ends: [{ text: 'Three.', reply: 'Then sit. Not that one, that was Orm\'s. That one. This mail was his too. Eat. We do not make speeches here.' }],
});
addChoices('kaela.hub', [
  { text: 'What have you got to trade?', if: rep('hunters', 'neutral'), do: { shop: 'hunters' }, kind: 'shop' },
  { text: 'What makes a good hunter?', if: { notFlag: 'ways_hunter_talk' }, to: 'ways.hunter' },
]);
D['ways.hunter'] = { text: 'You tell me. You have walked through my peaks and left tracks a child could read. What is a hunt for?', choices: [
  { text: 'To eat, and to keep others from being eaten.', do: [{ flag: 'ways_hunter_talk' }, give({ hunters: 6 })], to: 'ways.hunter_good' },
  { text: 'To prove that I can.', do: [{ flag: 'ways_hunter_talk' }, give({ hunters: -6 })], to: 'ways.hunter_bad' },
  { text: 'I am still finding out.', do: [{ flag: 'ways_hunter_talk' }, give({ hunters: 3 })], to: 'ways.hunter_fair' },
] };
D['ways.hunter_good'] = { text: 'Hm. Somebody raised you properly, even if you cannot remember who.', next: 'kaela.hub' };
D['ways.hunter_bad'] = { text: 'There are four graves behind the lodge with that answer in them.', next: 'kaela.hub' };
D['ways.hunter_fair'] = { text: 'Honest. Honest lives longer than good, up here.', next: 'kaela.hub' };

// =================================================================== THE ASHEN CULT (through Pell, and Widow Kess)
addChoices('merch.hub', [
  { text: 'What do you know of the Ashen Cult?', if: [{ notFlag: 'ways_cult_talk' }, isA('teeth_on_the_road', 'done')], to: 'ways.cult' },
  { text: 'Show me the other ledger.', if: rep('ashen_cult', 'friendly'), do: { shop: 'ashen_cult' }, kind: 'shop' },
  { text: 'Send the camp something from me. (100 gold)', if: [{ flag: 'ways_cult_talk' }, { gold: 100 }, () => !RR.Rep?.atLeast('ashen_cult', 'honoured')], do: [{ gold: -100 }, give({ ashen_cult: 10, hollowmere: -2 })], to: 'ways.gift_cult' },
]);
D['ways.cult'] = { text: 'Officially, nothing. They dig up saints and they will knife you. Unofficially... they lost people, same as us. And you?', choices: [
  { text: 'Grief can make anyone kneel.', do: [{ flag: 'ways_cult_talk' }, give({ ashen_cult: 10 })], to: 'ways.cult_soft' },
  { text: 'They serve the thing that broke the sky.', do: [{ flag: 'ways_cult_talk' }, give({ ashen_cult: -8, hollowmere: 3 })], to: 'ways.cult_hard' },
  { text: 'I would rather hear their side first.', do: [{ flag: 'ways_cult_talk' }, give({ ashen_cult: 5 })], to: 'ways.cult_soft' },
] };
D['ways.cult_soft'] = { text: 'Hm. Nobody has ever said that at this counter. Come back when it is quiet. I may have an errand.', next: 'merch.hub' };
D['ways.cult_hard'] = { text: 'They do. No argument. I only ever notice that they cough like we do. Forget I spoke.', next: 'merch.hub' };
D['ways.gift_cult'] = { text: ['I will see that it arrives. All of it. I can be honest for an afternoon.', 'They will ask who sent it. I will say a friend. They do not have many of those; they will wonder for weeks.'], next: 'merch.hub' };

quest('ways_crates', {
  npc: 'merchant', hub: 'merch.hub', ask: 'You mentioned an errand.',
  offer: 'One crate. Put it on the chalk crown near the fire at the Ashen Camp, Bone Fields, and walk away. It is not weapons.',
  accept: 'I will carry it.', decline: 'Find someone else.',
  yes: 'East gate, along the road, then up to the fire. And if the lid comes loose, well. Then you will know.',
  wait: ['The chalk crown, by the fire at the Ashen Camp. East.', 'It will not keep for ever. That is a hint, by the way.'],
  turnin: 'The lid came loose, I can see it. The ones we had no beds for. The cult keeps them warm and teaches them to pray. What now?',
  ends: [
    { text: 'Keep sending the crates. I will say nothing.', flag: 'ways_crates_kept', rep: { ashen_cult: 18 },
      reply: 'Good. I have been alone with this for two years. They will hear that it was you.' },
    { text: 'Ysolde should be feeding them, not the cult.', flag: 'ways_crates_told', rep: { hollowmere: 10, ashen_cult: 6 },
      reply: 'Ysolde. Huh. I never thought to ask her. She would go out there herself, in the snow, with a pot.' },
  ],
});
quest('ways_voices', {
  npc: 'patron_widow_kess', hub: 'kess.hub', ask: 'You are not writing tonight.',
  offer: 'The Ashen Camp says the crown keeps Davin\'s voice. Three drops of soul essence and I can hear it. Once. I am asking you.',
  accept: 'I will find the essence.', decline: 'Kess, no.',
  yes: 'Thank you for not telling me it is foolish. Everyone\'s face does it for them.',
  wait: ['Three drops. The dead carry it, they say. I try not to think about whose.', 'I have thought of what to ask him. It is only whether he was cold.'],
  turnin: 'You have it. I can see it through your pack. Please. Do what you think is right.',
  ends: [
    { text: '(Give her the essence.) Go and hear him.', flag: 'ways_kess_heard', rep: { ashen_cult: 15, hollowmere: -6 },
      reply: 'I went. It was his laugh. Then it asked me to come to Blackspire, and that was not him. I walked home.' },
    { text: '(Pour it out.) That is the crown, not Davin.', flag: 'ways_kess_refused', rep: { hollowmere: 10, ashen_cult: -10 },
      reply: '...You had no right. ...No. Do not go. If it had asked me for something, I would have given it. Stay a while.' },
  ],
});

// =================================================================== greetings by standing
// The first time a hub opens in a conversation: always after a tier change, otherwise about half the time.
Object.entries(RR.REP_GREETINGS || {}).forEach(([id, g]) => {
  const node = D[id];
  if (!node) return;
  const base = node.text;
  node.text = (ctx) => {
    if (RR.Rep && !ctx.waysGreeted) {
      ctx.waysGreeted = true;
      const tier = RR.Rep.tier(g.faction), seen = RR.Rep.S().greeted, fresh = (seen[id] || 'neutral') !== tier;
      seen[id] = tier;
      if (g[tier] && (fresh || Math.random() < 0.5)) return g[tier];
    }
    return typeof base === 'function' ? base(ctx) : base;
  };
});

// =================================================================== one epilogue line, from a faction that likes the player, between Aldric and Lysa
const byTier = (f, low, mid, high) => () => (RR.Rep?.atLeast(f, 'friendly') ? high : !RR.Rep || RR.Rep.atLeast(f, 'neutral') ? mid : low);
if (D['maren.epi4']?.next) {
  const after = D['maren.epi4'].next;
  D['maren.epi4'].next = 'ways.epi';
  const friend = (f) => () => !!RR.Rep?.atLeast(f, 'friendly');
  D['ways.epi'] = { branch: [{ if: friend('hollowmere'), to: 'ways.epi_town' }, { if: friend('hunters'), to: 'ways.epi_hunters' }, { if: friend('ashen_cult'), to: 'ways.epi_cult' }, { to: 'ways.epi_town' }] };
  D['ways.epi_town'] = { as: 'blacksmith', next: after, text: byTier('hollowmere',
    'We were hard on you, and some of it you earned. You did it anyway. Thank you will have to do.',
    'The whole town is staring up with their mouths open. Somebody ought to tell them who did it. So I will.',
    'They are ringing the pans and shouting your name. Two hundred and seven of us, and every one of them is yours.') };
  D['ways.epi_hunters'] = { as: 'patron_old_tom', next: after, text: byTier('hunters',
    'No sign of the huntress. She sent a carter: "Tell them it is light up here too." Not a word for you.',
    'There was a horn from the peaks this morning. One long note. It is how hunters say the night is over.',
    'Kaela came down. Walked all night. She brought nine bowls and something terrible, and you are to sit at the head.') };
  D['ways.epi_cult'] = { as: 'merchant', next: after, text: byTier('ashen_cult',
    'The cult has scattered. There are many robes lying out on the Bone Fields, and nobody to ask whose they were.',
    'The camp on the Bone Fields has put out its fire. They just stand there, looking at the sky.',
    'There are people at the east gate, from the camp. They folded their robes and asked for you. Maren has the soup on.') };
}
})();
