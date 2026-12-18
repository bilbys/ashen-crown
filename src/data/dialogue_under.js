// Dialogue of Emberwick, the town of the dead on the Cinder Shelf (v0.38). Node format: src/systems/dialogue.js.
// People: src/npcs/under_town.js. Quests: src/data/quests_under.js (mq5_chains from the Lampwarden; Pim's secret thread).
(() => {
const D = RR.DIALOGUE;
const isA = (q, s) => ({ quest: q, is: s });
const leave = (text) => ({ text, kind: 'leave' });
const ask = (text, to, cond) => ({ text, to, ...(cond ? { if: cond } : {}) });
const F = () => RR.Cond.flags();

// =================================================================== OSSERY TALLOW, the Lampwarden
D.uw_warden = { branch: [{ if: { met: false }, to: 'uw_warden.first' }, { to: 'uw_warden.hub' }] };
D['uw_warden.first'] = {
  text: 'A warm one. Mind the lamps, they are all we have. I am Ossery Tallow, and this is Emberwick: the last place down here where the dead still keep the lights on.',
  do: { flag: 'uw_met_warden' }, next: 'uw_warden.hub',
};
D['uw_warden.hub'] = {
  text: [
    'Every lamp in Emberwick is someone who would not be forgotten. Keep your voice down near them.',
    () => (F().under_chains ? 'The Chained Gate stands open. I did not think I would live to see it. In a manner of speaking.' : 'The Shelf is quiet today. That means it is listening.'),
    () => (RR.state.world?.bossesKilled?.uw_vael ? 'It is dark at the bottom now. An ordinary dark. The lamps burn steadier for it.' : 'Vael feels us burning up here. It does not like to share.'),
  ],
  choices: [
    { text: 'How do I go deeper?', if: isA('mq5_chains', 'available'), to: 'uw_warden.chains', kind: 'quest' },
    { text: 'About the soul chains...', if: isA('mq5_chains', 'active'), to: 'uw_warden.chainsWait' },
    ask('What is this place?', 'uw_warden.town'), ask('What is Vael?', 'uw_warden.vael'),
    ask('Who lives behind the walls here?', 'uw_warden.walls', () => !F().uw_pim_met),
    leave('Keep them lit.'),
  ],
};
D['uw_warden.chains'] = {
  text: 'East of town is a gate, and three soul chains hold it: one in the west, one in the north, one in the east. Each has keepers who were chained with it. Break all three and the gate will open on the Bone Orchard.',
  choices: [{ text: 'I will break them.', do: [{ flag: 'uw_met_warden' }, { start: 'mq5_chains' }], to: 'uw_warden.chainsYes', kind: 'quest' }, leave('Not yet.')],
};
D['uw_warden.chainsYes'] = { text: 'Touch a chain and its keepers wake. Stay near the blue fires when the place starts to notice you. It always starts to notice.' };
D['uw_warden.chainsWait'] = { text: () => `West, north and east. ${RR.Under?.chainsLeft?.() ?? 3} still hold. The blue braziers calm the place. Use them.`, next: 'uw_warden.hub' };
D['uw_warden.town'] = { text: 'A town of people who refused to go out. We came down with the first crown\'s fire, and we have been burning politely ever since.', next: 'uw_warden.hub' };
D['uw_warden.vael'] = { text: 'The first king asked the dark for a light that would never die. Vael is what answered. It has been lending out its fire ever since, and it always wants it back.', next: 'uw_warden.hub' };
D['uw_warden.walls'] = { text: 'Behind the walls? Stone, and more stone. ...Although the west wall by the huts has never cast a proper shadow. I have always meant to look.', next: 'uw_warden.hub' };

// =================================================================== MOTHER CINDER, trader
D.uw_trader = { branch: [{ if: { met: false }, to: 'uw_trader.first' }, { to: 'uw_trader.hub' }] };
D['uw_trader.first'] = { text: 'Living coin! It is still warm. Mother Cinder, at your service. I trade in last things: last draughts, last hopes, last good knives.', next: 'uw_trader.hub' };
D['uw_trader.hub'] = {
  text: ['Everything here belonged to somebody who needed it once.', 'Buy something. The dead are terrible customers.', 'Soul draughts, fresh from the well. Fresh-ish.'],
  choices: [{ text: 'Show me your stall.', do: { shop: 'uw_trader' }, kind: 'shop' }, ask('Where do your wares come from?', 'uw_trader.where'), leave('Burn bright.')],
};
D['uw_trader.where'] = { text: 'People fall down here with their pockets full. They do not need pockets after a while. I help.', next: 'uw_trader.hub' };

// =================================================================== GHARR, bone-smith
D.uw_smith = { branch: [{ if: { met: false }, to: 'uw_smith.first' }, { to: 'uw_smith.hub' }] };
D['uw_smith.first'] = { text: 'Gharr. I made swords for a king who is dust now. I still make them. Habit outlives the hand.', next: 'uw_smith.hub' };
D['uw_smith.hub'] = {
  text: ['Steel down here goes soft. Bone does not. I use both.', 'The foes below the Orchard will test what you carry. Come prepared, or come back as a customer of the well.'],
  choices: [{ text: 'Show me your arms.', do: { shop: 'uw_smith' }, kind: 'shop' }, ask('Any advice?', 'uw_smith.advice'), leave('Strike true.')],
};
D['uw_smith.advice'] = {
  text: ['The Gaoler swings slow and hard, then stands there like a door. Hit him while he stands.', 'Vael does not move. It does not need to. Watch the hand, not the sun.'],
  next: 'uw_smith.hub',
};

// =================================================================== THE MOURNER, at the well
D.uw_mourner = { branch: [{ to: 'uw_mourner.hub' }] };
D['uw_mourner.hub'] = {
  text: [
    'I sing the names, so the lamps stay lit. One name I cannot sing. There is a hole in the song where it should be.',
    'There was a child, long ago, who sang with me. She stopped coming. The song has a hole in it now, just her size.',
    () => (F().uw_wren_free ? 'The hole in the song is gone. Wren. Of course it was Wren. I can sing the whole of it now.' : 'Listen. Under the wind. Can you hear the hole?'),
  ],
  choices: [leave('Sing on.')],
};

// =================================================================== PIM, a lost child (the secret thread)
const embers = () => ['uw_ember_vent', 'uw_ember_grave', 'uw_ember_key'].filter((f) => F()[f]).length;
D.uw_pim = { branch: [
  { if: isA('uw_name', 'ready'), to: 'uw_pim.turnName' },
  { if: isA('uw_wren', 'ready'), to: 'uw_pim.turnWren' },
  { if: { met: false }, to: 'uw_pim.first' }, { to: 'uw_pim.hub' },
] };
D['uw_pim.first'] = {
  text: 'Oh! You found the wall that is not a wall. Nobody finds it. I am Pim. That is not my name, it is only short. I lost the long one.',
  do: { flag: 'uw_pim_met' }, next: 'uw_pim.hub',
};
D['uw_pim.hub'] = {
  text: [
    () => (F().uw_wren_free ? 'I am Wren. I keep saying it, in case it gets lost again.' : 'My lantern will not light. A lantern needs a name to burn, did you know?'),
    'Do not tell Ossery I am here. He would make me sit by a lamp and be remembered.',
  ],
  choices: [
    { text: 'How did you lose your name?', if: isA('uw_name', 'available'), to: 'uw_pim.offer', kind: 'quest' },
    { text: 'About the embers...', if: isA('uw_name', 'active'), to: 'uw_pim.wait' },
    { text: 'What do I do with your name?', if: isA('uw_wren', 'available'), to: 'uw_pim.wren', kind: 'quest' },
    { text: 'About Vael...', if: isA('uw_wren', 'active'), to: 'uw_pim.wrenWait' },
    leave('Stay hidden.'),
  ],
};
D['uw_pim.offer'] = {
  text: 'A big hot thing ate the light it was spoken in. But names do not burn all the way. They leave embers. Mine fell in three places, I think. I can feel them, like a cold tooth.',
  choices: [
    { text: 'I will find your embers.', do: { start: 'uw_name' }, to: 'uw_pim.yes', kind: 'quest' },
    { text: 'Where did they fall?', to: 'uw_pim.where' },
    leave('Not now.'),
  ],
};
D['uw_pim.where'] = {
  text: 'One is in a vent on the Shelf that forgot how to be hot; there is a crack in the rock east of town. One is in a grave in the Orchard that will not stop humming. And one... the Gaoler has it. He keeps everything on his ring.',
  choices: [{ text: 'I will find them.', do: { start: 'uw_name' }, to: 'uw_pim.yes', kind: 'quest' }, leave('Not now.')],
};
D['uw_pim.yes'] = { text: 'Bring them here. Do not show the lamps. They are jealous of anything brighter than them.' };
D['uw_pim.wait'] = { text: () => `You have ${embers()} of the three. The vent east of town, the humming grave in the Orchard, the Gaoler's ring.`, next: 'uw_pim.hub' };
D['uw_pim.turnName'] = {
  text: 'Three. Hold them up. ...W. R. E. N. Wren. My name is Wren. My father was the first king. He wanted a light that would never go out, and the dark said: give me the brightest thing you have.',
  choices: [{ text: 'The light was you.', do: [{ complete: 'uw_name' }, { take: { ember_name: 3 } }], to: 'uw_pim.named', kind: 'turnin' }],
};
D['uw_pim.named'] = { text: 'Take my name to Vael. Fold it small, keep it close. When it hears my name it will remember it is only a borrowed thing, and borrowed things are weaker than they pretend.', next: 'uw_pim.hub' };
D['uw_pim.wren'] = {
  text: 'Carry it into the fire. Say it. Vael will flinch, and while it flinches, put it out. Then come back and I will light my lantern for you.',
  choices: [{ text: 'I will say your name to Vael.', do: { start: 'uw_wren' }, to: 'uw_pim.wrenYes', kind: 'quest' }, leave('Not yet.')],
};
D['uw_pim.wrenYes'] = { text: 'Go east, all the way to the black sun. Do not be afraid of it. It is much more afraid of me.' };
D['uw_pim.wrenWait'] = { text: 'The Black Sun is east, past the Orchard. Keep my name close. It is the only one I have.', next: 'uw_pim.hub' };
D['uw_pim.turnWren'] = {
  text: 'It is out. I felt it go. It was cold for a moment, and then it was only dark, the ordinary kind. Here: I lit my lantern from the very last of it. I want you to have it. I am done being afraid of the dark.',
  choices: [{ text: 'Thank you, Wren.', do: { complete: 'uw_wren' }, to: 'uw_pim.free', kind: 'turnin' }],
};
D['uw_pim.free'] = { text: 'Say it once more? ...Wren. Yes. That is me.', next: 'uw_pim.hub' };
})();
