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
  offer: 'Ten wagons in, nine out. The tenth is at the Ribs. I can lose the salt. I want the ledger under the seat.',
  more: ['What is in the ledger?', 'Salt, oil, cloth. And the last page. If you read it, bring it to me and nobody else.'],
  accept: 'I will bring your ledger.',
  yes: 'South-west, past the rocks. Bones the size of doorways. My guards are still there. They will not know you.',
  wait: ['The Ribs. South-west. Under the seat.', 'If the sand moves toward you, do not be where it is going.'],
  turnin: 'You have read it. Six names. I told them to hold until we were clear. I told Tamar they died quickly. What now?',
  ends: [
    { text: 'Keep it, Ishra. You brought nine wagons home.', flag: 'sands_truth_kept', reply: 'Forty people sleep in those nine wagons, and I do not. Take this. It is not for silence. ...It is for silence.' },
    { text: 'Tamar\'s brother is on this list. She should hear it.', flag: 'sands_truth_told', reply: 'Yes. She should have heard it from me. I will tell her. You stand there, so that I do not stop halfway.' },
  ],
});
D['caravan_master.first'] = { text: 'You walked here. On purpose. I am Ishra Vane, and this is the last caravan. Rest, trade, drink. Stay in when the bells stop.', next: 'caravan_master.hub' };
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
D['caravan_master.sea'] = { text: 'A lake, once, with a kingdom round it. Then forty days of ash. When a storm comes, use it. They cannot see in it either.', do: { lore: 'sands_sea' }, next: 'caravan_master.hub' };
D['caravan_master.crypt'] = { text: 'A stair. I sent two men down. They came up in different clothes. Fenn says it is never the same crypt twice.', next: 'caravan_master.hub' };
D['caravan_master.tamar'] = { text: () => (RR.Cond.flags().sands_truth_told ? 'She hit me. Then she went back on watch. She has not missed a watch. I would feel better if she had.' : 'She thanked me for the kind words about her brother. Do not ask me again.'), next: 'caravan_master.hub' };

// =================================================================== ODD BELLAM, the trader
root('sands_trader', []);
D['sands_trader.first'] = { text: 'A customer! With feet and everything! Odd Bellam, purveyor of goods that were definitely abandoned.', next: 'sands_trader.hub' };
D['sands_trader.hub'] = {
  text: ['Browse, browse. The wind pushes the prices up, not me.', 'I had a cousin who sold sand out here. Terrible position. Wonderful man.', 'No refunds across a sandstorm.'],
  choices: [
    { text: 'Show me what came back.', do: { shop: 'sands_trader' }, kind: 'shop' },
    ask('What sells best?', 'sands_trader.best'), ask('Do you buy from the crypt?', 'sands_trader.crypt'), leave('Another time, cousin.'),
  ],
};
D['sands_trader.best'] = { text: 'Water. Then courage, which is water with cinnamon. Then, oddly, executioner\'s blades. I do not ask.', next: 'sands_trader.hub' };
D['sands_trader.crypt'] = { text: 'I buy from anybody who climbs out. But no grave seals. Those want to go back, and they are not fussy about who takes them.', next: 'sands_trader.hub' };

// =================================================================== TAMAR, the gate guard
root('sands_guard', ['sands_bell']);
const bell = quest('sands_bell', {
  hub: 'sands_guard.hub', ask: 'Your brother was at the Ribs.', askWait: 'About the bell...',
  offer: 'Yusuf was dead when we left. Then that bell rang, and he stood up. I want the bell. Something carries it, every fifth floor.',
  more: ['And the grave seals?', 'The marked ones down there carry seals. A sealed grave the bell cannot lift. I need two. For him, and for Little Hask.'],
  accept: 'I will bring it up.',
  yes: 'Five floors. The seal-bearers glow green; bring me two seals. When the Warden raises its arm, be behind it.',
  wait: ['The fifth floor. I will be here. I am always here.', 'Two seals. One bell. Do not ring it.'],
  turnin: 'That is it? It is so small. He got up for that. ...You carried it. You say what happens to it.',
  ends: [
    { text: 'Hang it over the camp. Let the dead hear it from the right side.', flag: 'sands_bell_hung', reply: 'A fence made of noise. They will stop at the edge of it. He would have liked being useful. Here, his boots.' },
    { text: 'Break it. Nobody else gets up for it.', flag: 'sands_bell_broken', reply: 'Hold it still. ...There. Did you hear that? Neither did I. The dead will be slower to stand now. Take his boots.' },
  ],
});
D['sands_guard.first'] = { text: 'Stop there. Breathe out. Good, it fogged. Tamar. I keep the gate. There is no gate, so I keep the idea of one.', next: 'sands_guard.hub' };
D['sands_guard.hub'] = {
  text: [
    () => (RR.Cond.flags().sands_truth_told ? 'She told me. You stood there while she did it. I have not decided what you are yet. Not an enemy.' : 'Quiet. I like quiet. I do not trust it.'),
    'Husks swing wide and low. Step in, not back.', 'If the sand humps up and runs at you, wait for the ring on the ground. Then leave the ring.',
  ],
  choices: [...bell, ask('What is out there?', 'sands_guard.foes'), ask('Why does nothing cross the line?', 'sands_guard.line'), leave('Keep the gate.')],
};
D['sands_guard.foes'] = { text: 'Husks throw ash in your eyes. Hit burrowers when they come up. And the masks that walk in wind: break the mask.', next: 'sands_guard.hub' };
D['sands_guard.line'] = { text: 'Salt, oil, and ox. We lay it fresh each night. I do not know why it works. I have asked the ox.', next: 'sands_guard.hub' };

// =================================================================== FENN QUILL, the scholar
root('sands_scholar', ['sands_names']);
const names = quest('sands_names', {
  hub: 'sands_scholar.hub', ask: 'Eleven maps of one crypt?', askWait: 'About the third floor...',
  offer: 'Eleven maps, eleven crypts! It is rebuilt every time. But the third floor always has the same list of names. Go and look?',
  more: ['Why do the names matter?', 'Last spring there were 412 names. My porter counted 415. I had sent three porters. Please check it, and come back.'],
  accept: 'I will read them for you.',
  yes: 'North-west, the Buried Court. Any stair down there also has a stair out. Use it.',
  wait: ['The third floor. Any third floor.', 'Do not write your own name on anything. I should not have to say that.'],
  turnin: 'Four hundred and fifteen, my porters at the bottom. I can carve the list in the sun. Or burn it, and let them be forgotten.',
  ends: [
    { text: 'Carve them. Somebody should know who they were.', flag: 'sands_names_carved', reply: '415 names, a blunt chisel and bad knees. I will be finished in about a year. Thank you.' },
    { text: 'Burn them. A list is how the crypt keeps them.', flag: 'sands_names_burned', reply: 'Hm. Look at that, the smoke went straight down. I think it noticed. I think some of them did, too.' },
  ],
});
D['sands_scholar.first'] = { text: 'Careful, you are standing on a library. Fenn Quill, scholar. Do you read? Do you climb stairs? Ideally in that order?', next: 'sands_scholar.hub' };
D['sands_scholar.hub'] = {
  text: [
    () => { const n = RR.SandsCrypt?.deepest?.() || 0; return n ? `Floor ${n}, is it? I have written that down. I have written everything down.` : 'Have you seen the stair yet? Do not say yes to be polite.'; },
    'Every fifth floor has a Warden. The masons were paid by the five.', 'The fifth grave? Find the other four first. In the bones, behind bad masonry, in a false rock, in a king\'s wine cellar.',
  ],
  choices: [...names, ask('How does the crypt work?', 'sands_scholar.crypt'), ask('What are grave seals for?', 'sands_scholar.seals'), leave('Mind your knees.')],
};
D['sands_scholar.crypt'] = { text: 'It is rebuilt each time. The deeper, the worse and the richer. If you die it puts you out, like a cat, pockets still full.', next: 'sands_scholar.hub' };
D['sands_scholar.seals'] = { text: 'On each ordinary floor one of the dead glows green and has a seal. Great reliquaries take three on floor five, five on floor ten.', next: 'sands_scholar.hub' };

// =================================================================== OLD NAHL, the water-seller
root('sands_water', ['sands_well']);
const well = quest('sands_well', {
  hub: 'sands_water.hub', ask: 'You are not drinking your own water.', askWait: 'About the well...',
  offer: 'Last week my water had a leg in it. Burrowers have got under the Well of Names. I would like to look at it again.',
  more: ['Why is it called that?', 'You say your name into it before you drink. It is manners. Sometimes it says one back. Not always yours.'],
  accept: 'I will clear your well.',
  yes: 'Three of them ought to do it. West of the road, between the standing stones. Let them feel you walk, then stop.',
  wait: ['Three. Then taste it. You first.', 'West of the road. The stones lean. So will you, by the end.'],
  turnin: 'It is clear. Now, if I lock that well, forty of us live well. If I leave it open, everybody lives a bit. You bled for it. You say.',
  ends: [
    { text: 'Leave it open. It is four days to the next one.', flag: 'sands_well_open', reply: 'I hoped you would say the other thing, so I could argue. Good. Open it is.' },
    { text: 'Lock it. Forty people is who you have.', flag: 'sands_well_sealed', reply: 'Aye. One key for the camp, and one for you. And I will stop walking out that way. Here. The good batch.' },
  ],
});
D['sands_water.first'] = { text: 'Sit, sit. Nahl. I sell water. It sounds like a small thing until the second day. The hearth is free.', next: 'sands_water.hub' };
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
D['sands_water.advice'] = { text: 'In a storm, walk. Everything here hunts by eye or ear, and a storm ruins both. And lean on rocks with no shadow.', next: 'sands_water.hub' };
D['sands_water.drink'] = { text: 'There. Say your name first. ...It likes you. Or it is being polite.', next: 'sands_water.hub' };
})();
