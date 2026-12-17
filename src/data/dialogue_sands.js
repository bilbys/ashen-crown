// Dialogue of the caravan camp in the Hollow Sea (SANDS). Node format: src/systems/dialogue.js.
// Every quest here ends on a choice: see the flags listed in quests_sands.js.
(() => {
const D = RR.DIALOGUE;
const isA = (q, s) => ({ quest: q, is: s });
const leave = (text) => ({ text, kind: 'leave' });
const ask = (text, to, cond) => ({ text, to, ...(cond ? { if: cond } : {}) });

// o: {hub, ask, offer, more, accept, yes, wait, turnin, ends: [{text, reply, flag}]}; returns the hub choices.
function quest(id, o) {
  const accept = { text: o.accept, do: { start: id }, to: `${id}.yes`, kind: 'quest' };
  D[`${id}.offer`] = { text: o.offer, choices: [accept, { text: o.more[0], to: `${id}.more` }, leave('Not today.')] };
  D[`${id}.more`] = { text: o.more[1], choices: [accept, leave('Not today.')] };
  D[`${id}.yes`] = { text: o.yes };
  D[`${id}.wait`] = { text: o.wait, next: o.hub };
  const can = () => RR.Quests.canComplete(id);
  D[`${id}.turnin`] = { text: o.turnin, choices: [
    ...o.ends.map((e, i) => ({ text: e.text, if: can, do: [{ complete: id }, { flag: e.flag }], to: `${id}.end${i}`, kind: 'turnin' })),
    { text: '(You no longer carry what was asked for.)', if: () => !can(), to: o.hub },
  ] };
  o.ends.forEach((e, i) => { D[`${id}.end${i}`] = { text: e.reply, next: o.hub }; });
  return [
    { text: o.ask, if: isA(id, 'available'), to: `${id}.offer`, kind: 'quest' },
    { text: o.askWait, if: isA(id, 'active'), to: `${id}.wait` },
  ];
}
const root = (npc, quests) => { D[npc] = { branch: [...quests.map((q) => ({ if: isA(q, 'ready'), to: `${q}.turnin` })), { if: { met: false }, to: `${npc}.first` }, { to: `${npc}.hub` }] }; };

// =================================================================== ISHRA VANE, the caravan master
root('caravan_master', ['sands_ledger']);
const ledger = quest('sands_ledger', {
  hub: 'caravan_master.hub', ask: 'You came in short a wagon.', askWait: 'About the tenth wagon...',
  offer: 'Ten wagons in, nine out. That is good arithmetic for the Hollow Sea. The tenth is at the Ribs. I can lose the salt. I want the ledger that is under the seat.',
  more: ['What is in the ledger?', 'Salt, oil, cloth. And the last page. If you are the kind who reads last pages, read it and bring it to me, and not to anybody else in this camp.'],
  accept: 'I will bring your ledger.',
  yes: 'South-west, past the rocks. You will see bones the size of doorways. My guards are still there. They will not know you, and they have stopped asking.',
  wait: ['The Ribs. South-west. Under the seat.', 'If the sand moves toward you, do not be where it is going.'],
  turnin: 'You have it. And you have read it; people carry a thing differently when they have read it. Six names. I told them to hold until we were clear. I told Tamar they died quickly. So. What do you do with a page like that?',
  ends: [
    { text: 'Keep it, Ishra. You brought nine wagons home.', flag: 'sands_truth_kept', reply: 'Forty people sleep in those nine wagons. I do the sum every night, and every night it comes out right, and I do not sleep. Take this. It is not for silence. ...It is for silence.' },
    { text: 'Tamar\'s brother is on this list. She should hear it.', flag: 'sands_truth_told', reply: 'Yes. She should have heard it from me, at the Ribs, before we moved. Go on, then. No. Wait. I will tell her. You will stand there, so that I do not stop halfway.' },
  ],
});
D['caravan_master.first'] = { text: 'You walked here. On purpose. I am Ishra Vane, and this is the last caravan that still crosses the Hollow Sea, because the others were cleverer. Rest, trade, drink. Do not go out when the bells stop.', next: 'caravan_master.hub' };
D['caravan_master.hub'] = {
  text: [
    () => (RR.Cond.flags().dawn_returned ? 'The sun came up yesterday. The oxen were furious.' : 'Wind is up. Wind is always up. What do you need?'),
    'Nothing attacks this camp. We are poor, armed, and we smell of ox.',
    () => (RR.Cond.flags().sands_bell_hung ? 'That bell of yours. The dead stop a long way out and listen. I have not decided if I like it.' : 'Tie your water to your body, not to your bag.'),
  ],
  choices: [
    ...ledger,
    ask('What is this place?', 'caravan_master.sea'), ask('What is under the Buried Court?', 'caravan_master.crypt'),
    ask('How is Tamar?', 'caravan_master.tamar', { any: [{ flag: 'sands_truth_told' }, { flag: 'sands_truth_kept' }] }),
    leave('Safe crossing.'),
  ],
};
D['caravan_master.sea'] = { text: 'A lake, once, with a kingdom round it. Then forty days of ash. Walk softly: you are on the roofs. When a storm comes, use it. You cannot see in it, and neither can they.', do: { lore: 'sands_sea' }, next: 'caravan_master.hub' };
D['caravan_master.crypt'] = { text: 'A stair. I sent two men down with a rope. They came up in different clothes. Fenn says it is never the same crypt twice. I say that is an excellent reason not to go twice.', next: 'caravan_master.hub' };
D['caravan_master.tamar'] = { text: () => (RR.Cond.flags().sands_truth_told ? 'She hit me. Then she went back on watch. She has not missed a watch. I would feel better if she had.' : 'She thanked me for the kind words about her brother. Do not ask me again.'), next: 'caravan_master.hub' };

// =================================================================== ODD BELLAM, the trader
root('sands_trader', []);
D['sands_trader.first'] = { text: 'A customer! With feet and everything! Odd Bellam, purveyor of goods that were definitely abandoned. Everything here has been in the desert once and come back. Can you say the same? You can! We are practically cousins.', next: 'sands_trader.hub' };
D['sands_trader.hub'] = {
  text: ['Browse, browse. The wind pushes the prices up, not me.', 'I had a cousin who sold sand out here. Terrible position. Wonderful man.', 'No refunds across a sandstorm.'],
  choices: [
    { text: 'Show me what came back.', do: { shop: 'sands_trader' }, kind: 'shop' },
    ask('What sells best?', 'sands_trader.best'), ask('Do you buy from the crypt?', 'sands_trader.crypt'), leave('Another time, cousin.'),
  ],
};
D['sands_trader.best'] = { text: 'Water. Then courage, which is also water, with cinnamon. Then, oddly, executioner\'s blades. I do not ask. I put one out, somebody sighs, it is gone by morning.', next: 'sands_trader.hub' };
D['sands_trader.crypt'] = { text: 'I buy from anybody who climbs out. Urns, rings, boots with or without. What I do not buy is grave seals. Those want to go back, and they are not fussy about who takes them.', next: 'sands_trader.hub' };

// =================================================================== TAMAR, the gate guard
root('sands_guard', ['sands_bell']);
const bell = quest('sands_bell', {
  hub: 'sands_guard.hub', ask: 'Your brother was at the Ribs.', askWait: 'About the bell...',
  offer: 'Yusuf. He was dead when we left, whatever she says about it. Then that bell rang, down under the court, and he stood up and went back to his post. So did the others. I want the bell. There is a thing that carries it, every fifth floor.',
  more: ['And the grave seals?', 'The marked ones down there carry them. A seal on a grave and the bell cannot lift it. I have two graves to fill. Him, and Little Hask, who had nobody else.'],
  accept: 'I will bring it up.',
  yes: 'Five floors. The seal-bearers have a green light on them; you will need two seals for me, and I hear the boxes down there want some too. When the Warden raises its arm, be behind it.',
  wait: ['The fifth floor. I will be here. I am always here.', 'Two seals. One bell. Do not ring it.'],
  turnin: 'That is it? It is so small. He got up for that. ...You carried it. You say what happens to it.',
  ends: [
    { text: 'Hang it over the camp. Let the dead hear it from the right side.', flag: 'sands_bell_hung', reply: 'A fence made of noise. Yes. They will come to the edge of the sound and stop. He would have liked being useful. Here. These were his boots. They are good boots.' },
    { text: 'Break it. Nobody else gets up for it.', flag: 'sands_bell_broken', reply: 'Hold it still. ...There. Did you hear that? No. Neither did I. The ones still down there will be slower to stand from now on. Take his boots. Walk somewhere worth it.' },
  ],
});
D['sands_guard.first'] = { text: 'Stop there. Breathe out. Good, it fogged. You would be surprised how many people I have to check. Tamar. I keep the gate. There is no gate, so I keep the idea of one.', next: 'sands_guard.hub' };
D['sands_guard.hub'] = {
  text: [
    () => (RR.Cond.flags().sands_truth_told ? 'She told me. You stood there while she did it. I have not decided what you are yet. Not an enemy.' : 'Quiet. I like quiet. I do not trust it.'),
    'Husks swing wide and low. Step in, not back.', 'If the sand humps up and runs at you, wait for the ring on the ground. Then leave the ring.',
  ],
  choices: [...bell, ask('What is out there?', 'sands_guard.foes'), ask('Why does nothing cross the line?', 'sands_guard.line'), leave('Keep the gate.')],
};
D['sands_guard.foes'] = { text: 'Husks: our own dead, dried. They throw ash in your eyes and then they stop being slow. Burrowers: strike when they come up, the plates are closed below. And the masks that walk in wind. Break the mask, the wind goes home.', next: 'sands_guard.hub' };
D['sands_guard.line'] = { text: 'Salt, oil, and ox. We lay it fresh each night. I do not know why it works. I have asked the ox.', next: 'sands_guard.hub' };

// =================================================================== FENN QUILL, the scholar
root('sands_scholar', ['sands_names']);
const names = quest('sands_names', {
  hub: 'sands_scholar.hub', ask: 'Eleven maps of one crypt?', askWait: 'About the third floor...',
  offer: 'Eleven maps, eleven crypts! Every descent it is rebuilt. But on the third floor, always, on whatever wall it finds: a list of names. The same names. I would go myself, but my knees have filed an objection.',
  more: ['Why do the names matter?', 'Because last spring there were four hundred and twelve. My porter counted four hundred and fifteen. I sent three porters. You see why I would like it checked by somebody who comes back.'],
  accept: 'I will read them for you.',
  yes: 'North-west, the Buried Court. Any stair down there also has a stair out; use it, there is no prize for dying. Well. There is a place on the list.',
  wait: ['The third floor. Any third floor.', 'Do not write your own name on anything. I should not have to say that.'],
  turnin: 'Four hundred and fifteen. And my porters at the bottom, in a nice clear hand. So the crypt writes down everybody it keeps. I can carve this list in the court, where the sun will find it. Or I can burn my copy, and let them be forgotten the way the dead are meant to be. I am a bad judge. I like lists.',
  ends: [
    { text: 'Carve them. Somebody should know who they were.', flag: 'sands_names_carved', reply: 'Four hundred and fifteen, with a blunt chisel and bad knees. I will be finished in about a year. Do you know, I have not had a plan that long since I was young. Thank you.' },
    { text: 'Burn them. A list is how the crypt keeps them.', flag: 'sands_names_burned', reply: 'Hm. ...Hm. Look at that, the smoke went straight down. I have never seen smoke do that. I think it noticed. I think some of them did, too.' },
  ],
});
D['sands_scholar.first'] = { text: 'Careful, you are standing on a library. Was. Fenn Quill, formerly of three universities, all of them underneath us. Do you read? Do you climb stairs? Do you do both, ideally in that order?', next: 'sands_scholar.hub' };
D['sands_scholar.hub'] = {
  text: [
    () => { const n = RR.SandsCrypt?.deepest?.() || 0; return n ? `Floor ${n}, is it? I have written that down. I have written everything down.` : 'Have you seen the stair yet? Do not say yes to be polite.'; },
    'Every fifth floor has a Warden. The masons were paid by the five.', 'The fifth grave? Ha. Find the other four first. One in the bones, one behind bad masonry, one in a rock that is not, one where a king kept his wine.',
  ],
  choices: [...names, ask('How does the crypt work?', 'sands_scholar.crypt'), ask('What are grave seals for?', 'sands_scholar.seals'), leave('Mind your knees.')],
};
D['sands_scholar.crypt'] = { text: 'It is rebuilt each time somebody enters. Go as deep as you dare: it gets worse, and it gets richer, at about the same rate. Leave by any stair with your pockets full. If you die there it simply puts you out, like a cat. You keep your pockets. I have no theory for the pockets.', next: 'sands_scholar.hub' };
D['sands_scholar.seals'] = { text: 'On each ordinary floor one of the dead carries a seal, and a green light. The great reliquaries want them: three on the fifth floor, five on the tenth. What is inside was made for people who hunt by lying still.', next: 'sands_scholar.hub' };

// =================================================================== OLD NAHL, the water-seller
root('sands_water', ['sands_well']);
const well = quest('sands_well', {
  hub: 'sands_water.hub', ask: 'You are not drinking your own water.', askWait: 'About the well...',
  offer: 'No. Last week it had a leg in it. Not a person\'s. Burrowers have got under the Well of Names, and they drink from below. Thirty years I have sold that water. I would like to be able to look at it again.',
  more: ['Why is it called that?', 'You say your name into it before you drink. It is manners. Sometimes it says one back. Not always yours.'],
  accept: 'I will clear your well.',
  yes: 'Three of them ought to do it. West of the road, between the standing stones. They feel you walk. So let them feel you walk, and then stop.',
  wait: ['Three. Then taste it. You first.', 'West of the road. The stones lean. So will you, by the end.'],
  turnin: 'It is clear. I can see the bottom, and I am not sorry. Now listen. There are people out there who are not us. Deserters, ash-mad, worse. If I put a lid and a lock on that well, forty of us live well. If I leave it open, everybody lives a bit. You bled for it. You say.',
  ends: [
    { text: 'Leave it open. It is four days to the next one.', flag: 'sands_well_open', reply: 'I hoped you would say the other thing, so I could argue. Good. Open it is. Somebody left a jar of honey there once, you know. Never found out who.' },
    { text: 'Lock it. Forty people is who you have.', flag: 'sands_well_sealed', reply: 'Aye. I will cut a key for the camp, and one for you. And I will stop walking out that way in the evenings, I think. Here. This batch is the good batch.' },
  ],
});
D['sands_water.first'] = { text: 'Sit, sit. The floor is soft and the fire is real. Nahl. I sell water, and people think that is a small thing until about the second day. Rest at the hearth. It costs nothing, it is just warm.', next: 'sands_water.hub' };
D['sands_water.hub'] = {
  text: [
    () => (RR.Cond.flags().sands_well_open ? 'Two strangers came to the well today. They said their names. One was lying.' : RR.Cond.flags().sands_well_sealed ? 'The lock works. I checked it. I heard somebody try it first.' : 'Small sips. The desert watches for gulpers.'),
    'Sleep here. Nothing digs up through a carpet. It is a very heavy carpet.',
  ],
  choices: [
    ...well, ask('Any advice for the crossing?', 'sands_water.advice'),
    { text: 'A drink, if you can spare it.', if: () => { const p = RR.Inventory.scene?.()?.player; return !!p && p.hp < p.maxHp; }, do: { heal: true }, to: 'sands_water.drink' },
    leave('Keep the fire lit.'),
  ],
};
D['sands_water.advice'] = { text: 'In a storm, walk. Everything that hunts here hunts by looking or by listening, and a storm ruins both. And if you find a rock with no shadow, lean on it.', next: 'sands_water.hub' };
D['sands_water.drink'] = { text: 'There. Say your name first. ...It likes you. Or it is being polite.', next: 'sands_water.hub' };
})();
