// Dialogue of Saltrest and the ferry (DROWNED). Node format: src/systems/dialogue.js. Flags: quests_drowned.js.
// Old Wick (npc `keeper`, dialogue.js) gets the ferry quest added to his own nodes at the end of this file.
(() => {
const D = RR.DIALOGUE, F = () => RR.Cond.flags();
const isA = (q, s) => ({ quest: q, is: s });
const leave = (text) => ({ text, kind: 'leave' });
const queenDead = () => !!RR.state.world?.bossesKilled?.drowned_queen;

// o: {hub, ask, askWait, offer, more: [q, a], accept, yes, wait, turnin, ends: [{text, reply, flag}]}; returns the hub choices.
function quest(id, o) {
  const accept = { text: o.accept, do: { start: id }, to: `${id}.yes`, kind: 'quest' }, can = () => RR.Quests.canComplete(id);
  D[`${id}.offer`] = { text: o.offer, choices: [accept, { text: o.more[0], to: `${id}.more` }, leave('Not today.')] };
  D[`${id}.more`] = { text: o.more[1], choices: [accept, leave('Not today.')] };
  D[`${id}.yes`] = { text: o.yes };
  D[`${id}.wait`] = { text: o.wait, next: o.hub };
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

// =================================================================== OSRIC THANE, the harbour elder. He drowned with the rest
root('harbour_elder', ['dr_silent_bell', 'dr_queen']);
const bell = quest('dr_silent_bell', {
  hub: 'harbour_elder.hub', ask: 'Who rings the belfry at night?', askWait: 'About the belfry...',
  offer: 'You noticed. The whole town steers by that bell, and nobody is up there. I climbed it last spring. The rope was moving.',
  more: ['What do you think it is?', 'Somebody was told to ring until told to stop. I have not had the heart to go back, in case I know them.'],
  accept: 'I will look inside the bell.',
  yes: 'North over the roofs, then west across the planks. The door still opens. Mind the ones on the tiles.',
  wait: ['North, over the roofs, then west. Look inside the bell, not at it.', 'If the rope moves, be civil.'],
  turnin: 'Anneke Marsh. She was sixteen. The rope is nearly through. We can splice it and she rings on, or cut it and tell her all are in.',
  ends: [
    { text: 'Splice it. The town still needs her bell.', flag: 'dr_bell_kept', reply: 'Then I will splice it myself, and sit with her at the turn of the tide. She should not do it alone.' },
    { text: 'Cut it. Tell her they are all in.', flag: 'dr_bell_cut', reply: 'Yes. I think that is right. We shall carry lanterns, like other people. ...Listen. Nothing. Take this, {player}.' },
  ],
});
const queen = quest('dr_queen', {
  hub: 'harbour_elder.hub', ask: 'Tell me about the cathedral.', askWait: 'About the Queen...',
  offer: 'We were at a wedding, and the sea came in by the big window. The bride is still up there, calling the hours.',
  more: ['How do I reach her?', 'Her gate has three chains, each held by a brass Voice. The bells in there move the water. If you feel lost, ring again.'],
  accept: 'Then I will end the wedding.',
  yes: 'North-east, along the King\'s Causeway and up the stair. There are singers. Do not let them finish.',
  wait: ['Ring, and look at what got dry.', 'Three Voices. West at low water, north-west at middle water, east at high.'],
  turnin: 'I felt it. Like a hand coming off my shoulder. What goes in the register? That she was crowned, or only her own name?',
  ends: [
    { text: 'Write that she was Queen.', flag: 'dr_queen_crowned', reply: 'Queen of Arnmouth. One night, and then some. It looks very well. Take my mantle; I was married in it.' },
    { text: 'Leave her only her own name.', flag: 'dr_queen_freed', reply: 'I saw her name written once. ...There. I had forgotten how short it was. Take my mantle. I was married in it.' },
  ],
});
D['harbour_elder.first'] = { text: 'Good tide to you. Osric Thane, harbour elder. I should say it early: I drowned. It was some time ago. Please, sit.', next: 'harbour_elder.hub' };
D['harbour_elder.hub'] = {
  text: () => (queenDead() ? 'Do you hear it? No hours. I keep looking up for them. I had no idea how much of the day they took.'
    : ['The harbour is open. It is also rather widespread.', 'Mind the third plank on your way out. It belongs to a fish.', 'Good tide. If she calls the hour while you are out there, do not answer.'][Math.floor(Math.random() * 3)]),
  choices: [...queen, ...bell, { text: 'You drowned?', to: 'harbour_elder.drowned' }, { text: 'The three silent bells in the city...', if: () => !F().dr_bells_rung, to: 'harbour_elder.bells' }, leave('Good tide, Osric.')],
};
D['harbour_elder.drowned'] = { text: 'Thoroughly. Then something bright fell through the cathedral roof, and I was in my office with a cup of tea. Thirty of us woke.', next: 'harbour_elder.hub' };
D['harbour_elder.bells'] = { text: 'The belfry roof, the causeway, the reef. Ring all three and a ninth bell may answer. Something will wake, on purpose.', next: 'harbour_elder.hub' };

// =================================================================== TOBIAS REAVE, the chandler
root('dr_chandler', []);
D['dr_chandler.first'] = { text: 'Rope, oil, biscuit, lamp-glass. Reave\'s. If it floats I sell it. If it does not, I sell it cheaper.', next: 'dr_chandler.hub' };
D['dr_chandler.hub'] = {
  text: () => (F().dr_reave_exposed ? 'They still buy from me. They do not talk, but they buy. I think Hester told them to.'
    : F().dr_reave_spared ? 'Corran told me that you know. And that you burned it. I have nothing to say. Take what you want at the price it says.'
      : ['Everything on the shelf is honest. I am particular about that.', 'No lamps today. I do not sell lamps. Try the lighthouse.'][Math.floor(Math.random() * 2)]),
  choices: [
    { text: 'Show me your stock.', do: { shop: 'dr_chandler' }, kind: 'shop' },
    { text: 'Tell me about the Patience.', if: () => !!(F().dr_reave_exposed || F().dr_reave_spared), to: 'dr_chandler.patience' },
    { text: 'You feed half this town on credit.', if: () => !F().dr_reave_exposed && !F().dr_reave_spared, to: 'dr_chandler.credit' },
    leave('Keep dry, Reave.'),
  ],
};
D['dr_chandler.credit'] = { text: 'More than half. Somebody has to. It was a bad winter, once, and I... It was a bad winter. Are you buying?', next: 'dr_chandler.hub' };
D['dr_chandler.patience'] = { text: 'I had two children and an empty cellar. I hung a lamp where no lamp should be. Then I heard them call out. That is all of it.', next: 'dr_chandler.hub' };

// =================================================================== BETTANY LOW, the innkeeper
root('dr_innkeeper', []);
D['dr_innkeeper.first'] = { text: 'In, in, you are letting the sea out. Bettany Low. One fire, two beds, and one is taken. The hearth is free.', next: 'dr_innkeeper.hub' };
D['dr_innkeeper.hub'] = {
  text: () => (queenDead() ? 'I slept right through the turn of the tide. First time since I was a girl. Then I had two breakfasts.'
    : ['Soup is fish. Bread is fish. Do not ask about the pudding.', 'Sit by the fire. Osric cannot feel it, but he says he likes to watch somebody who can.'][Math.floor(Math.random() * 2)]),
  choices: [
    { text: 'Something warm, please. (6 gold)', if: () => (RR.Inventory?.gold || 0) >= 6, do: [{ gold: -6 }, { heal: 60 }], to: 'dr_innkeeper.soup' },
    { text: 'Who has the second bed?', to: 'dr_innkeeper.bed' }, { text: 'Who here is alive?', to: 'dr_innkeeper.alive' }, leave('Keep the fire in, Bettany.'),
  ],
};
D['dr_innkeeper.soup'] = { text: 'There. It is mostly hot. That is the important part.', next: 'dr_innkeeper.hub' };
D['dr_innkeeper.bed'] = { text: 'My husband walked out along the causeway four years ago. I saw him Tuesday, among the ringers. I keep his bed ready.', next: 'dr_innkeeper.hub' };
D['dr_innkeeper.alive'] = { text: 'Me. Corran. Tobias, if you can call it that. Hester, on her good days. We came out here when the roofs came up.', next: 'dr_innkeeper.hub' };

// =================================================================== HESTER, the net-mender
root('dr_widow', ['dr_names']);
const names = quest('dr_names', {
  hub: 'dr_widow.hub', ask: 'Who are the nets for?', askWait: 'About the name-tags...',
  offer: 'It keeps my hands busy. My husband\'s people are out there with the bells, their names in brass on their wrists. I want to know which.',
  more: ['What will you do with the names?', 'I have not decided. Some would read the names out loud in the square. My husband would have let them keep them.'],
  accept: 'I will bring you their names.',
  yes: 'Three would do. I could not listen to more than three. The bell thralls have them, on the left hand.',
  wait: ['On the left wrist. Brass, about so big.', 'They are not wicked. They are only still at work.'],
  turnin: 'Piet, the uncle. "Little Aldous", six foot four. And this worn one... I was married to that thumb. Say what we do, {player}.',
  ends: [
    { text: 'Read them aloud, in the square.', flag: 'dr_names_read', reply: 'PIET MARSH. ALDOUS MARSH. JOREN QUILL-MARSH. COME IN, YOUR SUPPER IS COLD! ...Did you see? He put the bell down.' },
    { text: 'Give them back to the water.', flag: 'dr_names_returned', reply: 'Yes. He would have liked that better. ...Go on home, Joren. I will be along when the nets are finished.' },
  ],
});
D['dr_widow.first'] = { text: 'Mind the twine. Hester. I mend nets. No, nobody fishes. Yes, I know.', next: 'dr_widow.hub' };
D['dr_widow.hub'] = {
  text: () => (F().dr_names_read ? 'Three of them have stopped ringing. I counted. Does your Maren still shout for people? Good. It works.'
    : F().dr_names_returned ? 'Quiet tonight. He is not on the roof any more. I looked. Then I finished a net.'
      : ['Over, under, through, and pull. You can do it for years.', 'The ringers are on the causeway tonight. You can hear them not talking.'][Math.floor(Math.random() * 2)]),
  choices: [...names, { text: 'What was the city like?', to: 'dr_widow.city' }, leave('I will leave you to it.')],
};
D['dr_widow.city'] = { text: 'I never saw it. But you find things in the nets. A child\'s shoe, a spoon, a key.', next: 'dr_widow.hub' };

// =================================================================== CORRAN DACE, the diver
root('dr_diver', ['dr_wreck']);
const wreck = quest('dr_wreck', {
  hub: 'dr_diver.hub', ask: 'What do you dive for?', askWait: 'About the Patience...',
  offer: 'Last month I found a ship I knew. The Patience, out of Hollowmere, thirty-one people. I say she was steering at something.',
  more: ['Steering at what?', 'A lamp. Somebody put it there. A strongbox is wedged in the chimneys above her, but a fellow with an anchor guards it.'],
  accept: 'I will open your strongbox.',
  yes: 'East out of the square, then south over the shingle. When he throws the anchor, move. When he pulls it back, move again.',
  wait: ['South-east, on the reef, up where the chimneys stick out.', 'Thirty-one. I keep counting them. I do not know why.'],
  turnin: 'T. Reave. Tobias. He taught me to splice. And people in Hollowmere still set a place for that ship. What do I do with this?',
  ends: [
    { text: 'Read it out in the elder\'s hall. They deserve to know.', flag: 'dr_reave_exposed', reply: 'He will not run. ...All right. Tonight, with everybody there, and I will stand beside him. Take the gloves.' },
    { text: 'Burn it. He has been paying for nine years.', flag: 'dr_reave_spared', reply: 'And he goes on paying, and only three of us know what for. ...There. It burns green, look. Take the gloves.' },
  ],
});
D['dr_diver.first'] = { text: 'Oh! You are breathing. Good. Corran Dace. If you drop anything off the edge, tell me where, and I keep a third.', next: 'dr_diver.hub' };
D['dr_diver.hub'] = {
  text: () => (F().dr_reave_exposed ? 'Hester spoke first. She said, "He still opens the shop at seven." And that was the trial.'
    : queenDead() ? 'The water is clearer. There is a whole street down there with its shutters open, as if it were a nice morning.'
      : ['The trick is to come up slowly. That goes for most things.', 'There is a tavern down there with the cups still on the bar. I always push my stool in.'][Math.floor(Math.random() * 2)]),
  choices: [...wreck, { text: 'Anything else hidden on these roofs?', to: 'dr_diver.secrets' }, leave('Mind how you go down, Corran.')],
};
D['dr_diver.secrets'] = { text: 'People wall up the best room when they leave. Look for a wall with no reason to be there. And try the raft off the west roofs.', next: 'dr_diver.hub' };

// =================================================================== OLD WICK and the ferry
const ferry = quest('dr_ferry', {
  hub: 'wick.hub', ask: 'Whose boat is that below the lighthouse?', askWait: 'About the boat...',
  offer: 'So you see it too. It was there one morning, dry, tied with my own knot. But the drowned walk the beach, and I am old.',
  more: ['Where does it go?', 'There is a lamp on the post beside it. Light it first. A ferry with a cold lamp goes one way only. Then come back up.'],
  accept: 'I will clear the beach and light the lamp.',
  yes: 'Three of them is usually enough. The boat lies straight down from my door. Do not get in yet.',
  wait: ['Clear the lads off the beach, and light the lamp by the boat.', 'Straight down from the door. You will not miss it. It is the only thing out there in good repair.'],
  turnin: 'Green, then gold. As it should be. ...There is a drowned city out there, {player}. Arnmouth. Now it has sent you a boat.',
  ends: [{ text: 'Then I had better not keep it waiting.', flag: 'dr_ferry_open', reply: 'Step in, sit down, and it does the rest. If you meet a man called Osric, tell him the lens broke. I did not forget.' }],
});
// Wick's own nodes are never replaced, only extended.
if (Array.isArray(D.keeper?.branch)) D.keeper.branch.unshift({ if: isA('dr_ferry', 'ready'), to: 'dr_ferry.turnin' });
if (Array.isArray(D['wick.hub']?.choices)) D['wick.hub'].choices.unshift(...ferry, { text: 'Osric Thane sends his regards.', if: () => (RR.NpcState?.visits('harbour_elder') || 0) > 0, to: 'dr_ferry.osric' });
D['dr_ferry.osric'] = { text: 'Does he, now. My grandfather always said: do not wave back. ...I waved back. Every time. I am glad that he saw.', next: 'wick.hub' };
})();
