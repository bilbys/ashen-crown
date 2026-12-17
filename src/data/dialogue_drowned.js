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
  offer: 'Ah. You noticed. The whole town steers home by it, and the whole town is too polite to mention that there is nobody up there. I climbed it last spring. The rope was moving.',
  more: ['What do you think it is?', 'I think it is somebody who was told to ring until told to stop. I have not had the heart to go back. If it turned out to be a person I knew, I would have to say something, and I have had three hundred years and I still do not know what.'],
  accept: 'I will look inside the bell.',
  yes: 'North over the roofs, and west across the planks. The door still opens. Mind the ones on the tiles; they have been listening to that bell for longer than is good for anyone.',
  wait: ['North, over the roofs, then west. Look inside the bell, not at it.', 'If the rope moves, be civil.'],
  turnin: 'Anneke Marsh. She was sixteen. I sold her father his boat. I was on the customs-house roof that night, because I heard a bell, and I never once asked who... So. The rope is nearly through. We can splice it, and she will ring us home for another three hundred years. Or somebody can cut it, and tell her that everyone is in.',
  ends: [
    { text: 'Splice it. The town still needs her bell.', flag: 'dr_bell_kept', reply: 'Then I will go up and do it myself, and I will take a chair, and sit with her at the turn of the tide. It is not right that she should do it alone. The bell will carry further with a good rope.' },
    { text: 'Cut it. Tell her they are all in.', flag: 'dr_bell_cut', reply: 'Yes. Yes, I think that is right. We shall have to learn to carry lanterns, like other people. ...Listen. No. There is nothing. That is the first quiet night in Arnmouth since I died. Take this, {player}. She would have liked you.' },
  ],
});
const queen = quest('dr_queen', {
  hub: 'harbour_elder.hub', ask: 'Tell me about the cathedral.', askWait: 'About the Queen...',
  offer: 'We were at a wedding. That is what people forget. Four thousand people, and the bride at the altar, and the sea came in by the big window as if it had been invited. She is still up there. She calls the hours, and whatever she calls, we hear.',
  more: ['How do I reach her?', 'Her gate has three chains, and each chain is held by a Voice: brass things, like mouths. The bells in there move the water. Low, middle, high. Ring, and look at what got dry. If you feel lost, ring again. Nothing in that place is shut for ever, only wet.'],
  accept: 'Then I will end the wedding.',
  yes: 'North-east, along the King\'s Causeway and up the stair. There are singers. Good voices, all of them. Do not let them finish.',
  wait: ['Ring, and look at what got dry.', 'Three Voices. West at low water, north-west at middle water, east at high.'],
  turnin: 'I felt it. Like a hand coming off my shoulder. ...You were there. You were the last guest. There ought to be something in the register. I can write that she was crowned, and reigned, for the space of one night; she was owed that. Or I can leave the line as it is, with only her own name on it, and not his, and not ours.',
  ends: [
    { text: 'Write that she was Queen.', flag: 'dr_queen_crowned', reply: 'Queen of Arnmouth. One night, and then some. There. It looks very well. Take my mantle; I was married in it, and I was happy, so one of us at least got some use out of it.' },
    { text: 'Leave her only her own name.', flag: 'dr_queen_freed', reply: 'You asked her for it? No. Of course not. But I was there, I saw it written once. ...There. I had forgotten how short it was. Take my mantle. I was married in it. I do not think I will be needing to look like anybody now.' },
  ],
});
D['harbour_elder.first'] = { text: 'Good tide to you. Osric Thane, harbour elder. I should say it before it becomes awkward: I drowned. It was some time ago. Please, sit; the chairs are perfectly dry.', next: 'harbour_elder.hub' };
D['harbour_elder.hub'] = {
  text: () => (queenDead() ? 'Do you hear it? No hours. I keep looking up for them. I had no idea how much of the day they took.'
    : ['The harbour is open. It is also rather widespread.', 'Mind the third plank on your way out. It belongs to a fish.', 'Good tide. If she calls the hour while you are out there, do not answer.'][Math.floor(Math.random() * 3)]),
  choices: [...queen, ...bell, { text: 'You drowned?', to: 'harbour_elder.drowned' }, { text: 'The three silent bells in the city...', if: () => !F().dr_bells_rung, to: 'harbour_elder.bells' }, leave('Good tide, Osric.')],
};
D['harbour_elder.drowned'] = { text: 'Thoroughly. Then something bright went down through the cathedral roof, and I found that I was standing in my own office, holding a cup of tea. There are about thirty of us who got up with our manners intact. The others got up with whatever they had in their hands.', next: 'harbour_elder.hub' };
D['harbour_elder.bells'] = { text: 'Ah, those. The belfry roof, the causeway, the reef. They should be ringing, and they are not. The founder used to say there was a ninth bell that would only speak when the others did. He was a strange man. Whatever you wake when you ring them, I am fairly sure he put it there on purpose.', next: 'harbour_elder.hub' };

// =================================================================== TOBIAS REAVE, the chandler
root('dr_chandler', []);
D['dr_chandler.first'] = { text: 'Rope, oil, biscuit, lamp-glass. Reave\'s. If it floats I sell it, and if it does not float I sell it cheaper. You are dry. We will fix that soon enough.', next: 'dr_chandler.hub' };
D['dr_chandler.hub'] = {
  text: () => (F().dr_reave_exposed ? 'They still buy from me. They do not talk, but they buy. I think Hester told them to. I would sooner she had thrown something.'
    : F().dr_reave_spared ? 'Corran told me that you know. And that you burned it. I have nothing to say that is worth the breath. Take what you want at the price it says.'
      : ['Everything on the shelf is honest. I am particular about that.', 'No lamps today. I do not sell lamps. Try the lighthouse.'][Math.floor(Math.random() * 2)]),
  choices: [
    { text: 'Show me your stock.', do: { shop: 'dr_chandler' }, kind: 'shop' },
    { text: 'Tell me about the Patience.', if: () => !!(F().dr_reave_exposed || F().dr_reave_spared), to: 'dr_chandler.patience' },
    { text: 'You feed half this town on credit.', if: () => !F().dr_reave_exposed && !F().dr_reave_spared, to: 'dr_chandler.credit' },
    leave('Keep dry, Reave.'),
  ],
};
D['dr_chandler.credit'] = { text: 'More than half. Somebody has to. It was a bad winter, once, and I did not... It was a bad winter. Are you buying?', next: 'dr_chandler.hub' };
D['dr_chandler.patience'] = { text: 'She was low in the water. I thought: grain. I had two children and a cellar with nothing in it, and I hung a lamp where a lamp should not be. I was down there with a hook and a sack when I heard the first one call out. I have never lit a lamp since. That is all of it.', next: 'dr_chandler.hub' };

// =================================================================== BETTANY LOW, the innkeeper
root('dr_innkeeper', []);
D['dr_innkeeper.first'] = { text: 'In, in, you are letting the sea out. Bettany Low. This is the Low Tide: one fire, two beds, and the second one is taken. The hearth is free. It is the only thing in the city that has not gone out, so we are all very polite to it.', next: 'dr_innkeeper.hub' };
D['dr_innkeeper.hub'] = {
  text: () => (queenDead() ? 'Slept right through the turn of the tide. First time since I was a girl. I woke up and cried like an idiot, and then I had two breakfasts.'
    : ['Soup is fish. Bread is fish. Do not ask about the pudding.', 'Sit by the fire. Osric cannot feel it, but he says he likes to watch somebody who can.'][Math.floor(Math.random() * 2)]),
  choices: [
    { text: 'Something warm, please. (6 gold)', if: () => (RR.Inventory?.gold || 0) >= 6, do: [{ gold: -6 }, { heal: 60 }], to: 'dr_innkeeper.soup' },
    { text: 'Who has the second bed?', to: 'dr_innkeeper.bed' }, { text: 'Who here is alive?', to: 'dr_innkeeper.alive' }, leave('Keep the fire in, Bettany.'),
  ],
};
D['dr_innkeeper.soup'] = { text: 'There. It is mostly hot. That is the important part.', next: 'dr_innkeeper.hub' };
D['dr_innkeeper.bed'] = { text: 'My husband. He went out for a walk along the causeway four years ago. He is not gone; I saw him Tuesday, in among the ringers. I change the sheets on Sundays, so that it is ready if he thinks of it.', next: 'dr_innkeeper.hub' };
D['dr_innkeeper.alive'] = { text: 'Me. Corran. Tobias, if you can call it that. Hester, on her good days. Osric is not, but he does not track mud in, so he is welcome. We came out here when the roofs came up. It is a good place, if you do not care to be found.', next: 'dr_innkeeper.hub' };

// =================================================================== HESTER, the net-mender
root('dr_widow', ['dr_names']);
const names = quest('dr_names', {
  hub: 'dr_widow.hub', ask: 'Who are the nets for?', askWait: 'About the name-tags...',
  offer: 'Nobody. It keeps my hands from doing something else. My husband\'s people were ringers, going all the way back to the flood. They are out there on the roofs now with the bells still in their fists. Each of them wears his name on his wrist, in brass. I should like to know which ones I have been walking round.',
  more: ['What will you do with the names?', 'I have not decided. My mother-in-law would have had them read in the square, every one, in a loud voice, so that they would be ashamed of themselves and come home. My husband would have said to leave a man his name; it is all he has got left.'],
  accept: 'I will bring you their names.',
  yes: 'Three would do. I do not think that I could listen to more than three. The bell thralls have them, on the left hand.',
  wait: ['On the left wrist. Brass, about so big.', 'They are not wicked. They are only still at work.'],
  turnin: 'Give them here. ...Piet. That was the uncle. Aldous, "Little Aldous", he was six foot four. And this one is worn right through. But see how the edge is rubbed, here? I know that thumb. I was married to that thumb. ...Well, {player}. You went and got them. Say what we do.',
  ends: [
    { text: 'Read them aloud, in the square.', flag: 'dr_names_read', reply: 'Stand next to me, then, and if I stop, you start. ...PIET MARSH. ALDOUS MARSH. JOREN QUILL-MARSH. COME IN, YOUR SUPPER IS COLD! ...There. Did you see? The one on the far roof. He put the bell down.' },
    { text: 'Give them back to the water.', flag: 'dr_names_returned', reply: 'Yes. He would have liked that better. He was never one for a fuss. ...Go on, Joren. Go on home, then. I will be along when the nets are finished. There are not so many left.' },
  ],
});
D['dr_widow.first'] = { text: 'Mind the twine. Hester. I mend nets. No, nobody fishes. Yes, I know. Everyone who comes off that boat tells me, in case it had slipped my mind.', next: 'dr_widow.hub' };
D['dr_widow.hub'] = {
  text: () => (F().dr_names_read ? 'Three of them have stopped ringing. I counted. Maren of yours, at that inn: does she still shout for people? Good. It works.'
    : F().dr_names_returned ? 'Quiet tonight. He is not on the roof any more. I looked. Then I finished a net.'
      : ['Over, under, through, and pull. You can do it for years.', 'The ringers are on the causeway tonight. You can hear them not talking.'][Math.floor(Math.random() * 2)]),
  choices: [...names, { text: 'What was the city like?', to: 'dr_widow.city' }, leave('I will leave you to it.')],
};
D['dr_widow.city'] = { text: 'I never saw it. I am not that old, whatever Corran says. But you find things in the nets. A child\'s shoe, a spoon, a key. I had a man bring me a key once and ask which door. I told him: pick one.', next: 'dr_widow.hub' };

// =================================================================== CORRAN DACE, the diver
root('dr_diver', ['dr_wreck']);
const wreck = quest('dr_wreck', {
  hub: 'dr_diver.hub', ask: 'What do you dive for?', askWait: 'About the Patience...',
  offer: 'Nails, pots, the odd saint. But last month I found a ship that I knew. The Patience, out of Hollowmere. Thirty-one people. Everybody says that the rocks took her. I have been down there twice, and I say she was steering at something.',
  more: ['Steering at what?', 'A lamp. There is nothing to steer at on that side of the reef, and there never was, so somebody put it there. There is a strongbox wedged in the chimneys above her, and it did not come off any ship. I would fetch it, only there is a fellow with an anchor who has taken against me.'],
  accept: 'I will open your strongbox.',
  yes: 'East out of the square, then south over the shingle. When he throws the anchor, be somewhere else. When he pulls it back, be somewhere else again.',
  wait: ['South-east, on the reef, up where the chimneys stick out.', 'Thirty-one. I keep counting them. I do not know why.'],
  turnin: 'T. Reave. Tobias. He taught me to splice. He gave my mother credit the whole year I was laid up, and he never wrote it down. ...And there are people in Hollowmere who still set a place at the table for that ship. You opened it. I am not sure I could have. What do I do with this?',
  ends: [
    { text: 'Read it out in the elder\'s hall. They deserve to know.', flag: 'dr_reave_exposed', reply: 'He will not run. I almost wish that he would. ...All right. Tonight, with everybody there, and I will stand beside him while it is read, because somebody should. Take the gloves. I do not want to go down there for a while.' },
    { text: 'Burn it. He has been paying for nine years.', flag: 'dr_reave_spared', reply: 'And he will go on paying, and only three of us will know what for. I do not know whether that is mercy. It is what he would do for me. ...Stand out of the wind. There. It burns green, look. Take the gloves; I will tell him myself.' },
  ],
});
D['dr_diver.first'] = { text: 'Oh! You are breathing. Good. One gets into the habit of checking. Corran Dace. If you drop anything off the edge, tell me what and where, and I keep a third.', next: 'dr_diver.hub' };
D['dr_diver.hub'] = {
  text: () => (F().dr_reave_exposed ? 'Hester was the one who spoke first. She said, "He still opens the shop at seven." And that was the trial. I have thought about it a great deal.'
    : queenDead() ? 'The water is clearer. I can see the cobbles. There is a whole street down there with its shutters open, as if it were a nice morning.'
      : ['The trick is to come up slowly. That goes for most things.', 'There is a tavern down there with the cups still on the bar. I always push my stool in.'][Math.floor(Math.random() * 2)]),
  choices: [...wreck, { text: 'Anything else hidden on these roofs?', to: 'dr_diver.secrets' }, leave('Mind how you go down, Corran.')],
};
D['dr_diver.secrets'] = { text: 'Plenty. People wall up the best room when they leave, as if they were coming back. Look for a wall that has no reason to be there. And there is a raft off the west roofs that has gone under but not down. I have been saving it. Go on, then, you have it.', next: 'dr_diver.hub' };

// =================================================================== OLD WICK and the ferry
const ferry = quest('dr_ferry', {
  hub: 'wick.hub', ask: 'Whose boat is that below the lighthouse?', askWait: 'About the boat...',
  offer: 'So you can see it as well. Good. It was there one morning, dry as a biscuit, tied up with my own knot. I did not tie it. I have not been down since. The drowned lads are walking the beach again, and I am old, and I would rather not be asked to row.',
  more: ['Where does it go?', 'I would rather show you than say. There is a lamp on the post beside it. Where I was a boy, a ferry with a cold lamp went one way only. Light it first. Then come back up, and I will tell you what my grandfather told me, and I will not enjoy it.'],
  accept: 'I will clear the beach and light the lamp.',
  yes: 'Three of them is usually enough; the others lose interest. The boat lies straight down from my door, in the shallows. Do not get in yet. It might take that as a yes.',
  wait: ['Clear the lads off the beach, and light the lamp by the boat.', 'Straight down from the door. You will not miss it. It is the only thing out there in good repair.'],
  turnin: 'I saw it from the window. Green, then gold. That is as it should be. ...There is a city out there, {player}. Arnmouth. It went down the night its Queen was married, and on a still day, when I was a boy, you could hear it ringing. Now it has come up, and it has sent a boat. It will wait for you on the other side as well. With the lamp lit, it always does.',
  ends: [{ text: 'Then I had better not keep it waiting.', flag: 'dr_ferry_open', reply: 'Step in from the sand, and sit down, and it does the rest. If you meet a man called Osric, tell him that the light is out because the lens broke, and not because I forgot. He used to wave.' }],
});
// Wick's own nodes are never replaced, only extended.
if (Array.isArray(D.keeper?.branch)) D.keeper.branch.unshift({ if: isA('dr_ferry', 'ready'), to: 'dr_ferry.turnin' });
if (Array.isArray(D['wick.hub']?.choices)) D['wick.hub'].choices.unshift(...ferry, { text: 'Osric Thane sends his regards.', if: () => (RR.NpcState?.visits('harbour_elder') || 0) > 0, to: 'dr_ferry.osric' });
D['dr_ferry.osric'] = { text: 'Does he! Well. Does he, now. He used to stand on the customs-house roof at low water and wave, and my grandfather would say: do not wave back. ...I waved back. Every time. I am glad that he saw.', next: 'wick.hub' };
})();
