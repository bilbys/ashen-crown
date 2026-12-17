// Act IV dialogue (ACT4 team). Node format: src/systems/dialogue.js. Quests: quests_act4.js. Runtime: src/npcs/act4.js.
// Ysolde, Aldric and Maren get new root branches here. The four keepers belong to the region teams: RR.Act4.install()
// puts RR.ACT4_KEEPERS[key] in front of whatever dialogue they have, and every page of it leads back there.
(() => {
const D = RR.DIALOGUE;
if (!D) return;
const F = () => RR.Cond.flags();
const step = (q, flag) => () => RR.Quests.progressState(q) === 'active' && !F()[flag];
// Sets a story flag and lets the quest notice at once (dialogue flags alone do not).
const mark = (flag) => () => { F()[flag] = true; RR.Act4?.sync(); RR.Quests.evaluateAll(); };
const root = (npc, entry) => D[npc]?.branch?.unshift(entry);
const bye = (text) => ({ text, kind: 'leave' });

// =================================================================== the opening, in Hollowmere
root('priest', { if: step('mq4_embers', 'act4_ysolde'), to: 'act4.ys1' });
root('reeve', { if: () => step('mq4_embers', 'act4_aldric')() && !!F().act4_ysolde, to: 'act4.al1' });
Object.assign(D, {
  'act4.ys1': {
    text: 'You slept badly on the first good night in eleven years. What is it? ...Your hand. Open your hand.',
    choices: [{ text: '(Show her the shard. It is warm.)', to: 'act4.ys2' }, { text: 'I thought it was dead.', to: 'act4.ys2' }, bye('It can wait.')],
  },
  'act4.ys2': { text: 'Look at the flame: it is leaning away. It did that the night Isildur rode home with the crown on his head.', next: 'act4.ys3' },
  'act4.ys3': {
    text: 'You broke the crown, {player}. You did not unmake it. Four points flew out when he fell. Your shard can feel every one.',
    choices: [
      { text: 'Then it will lead me to them.', do: mark('act4_ysolde'), to: 'act4.ys4' },
    ],
  },
  'act4.ys4': { text: 'Go to Aldric. Letters have come in since sunrise. He files them under "weather", poor man.' },

  'act4.al1': {
    text: 'I had taken all the knives out of the map. This morning I had to put four back. Sit down.',
    choices: [{ text: 'Four splinters of the crown.', to: 'act4.al2' }, { text: 'Read me the letters.', to: 'act4.al2' }],
  },
  'act4.al2': { text: 'Horns in the Pale Wood. Digging in the Hollow Sea. A blue glow on the Wyrmspine. And a whole city has come up in Wick\'s bay.', next: 'act4.al3' },
  'act4.al3': {
    text: 'Each of those places has somebody stubborn still living in it. Find them first. Ask the person who stayed.',
    choices: [
      { text: 'Four lands. I will start walking.', do: mark('act4_aldric'), to: 'act4.al4', kind: 'quest' },
    ],
  },
  'act4.al4': { text: 'It is all in your journal and on the atlas. Start with the Pale Wood or the Hollow Sea. And come back between them, {player}.' },
});

// =================================================================== the four keepers: first words, and words for afterwards
RR.ACT4_KEEPERS = {
  pale: {
    first: 'You carry a piece of it; the snow is bending toward you. One like it fell here, into the hand of an old hunter.',
    ask: ['What is it hunting?', 'He hunts whatever runs, and then whatever walks. His palace is open again. If you go after him, do not run in a straight line.'],
    go: 'I will end his hunt.', yes: 'Then I will keep the fire in and put out a second bowl. I have done that before. Surprise me.',
    after: 'No horns. I sat up all night to be sure. Do you know what I heard? An owl.',
  },
  sea: {
    first: 'Water first, questions second. ...You have come about the star that fell down the crypt. Everyone does. I sell them rope.',
    ask: ['What is down there?', 'Stairs. The dead in there dig all night now, in shifts. Your star went to the fifth floor. I heard it land.'],
    go: 'Five floors. I can manage that.', yes: 'Free advice: the fifth floor is far enough. There is always another stair. That is not a reason.',
    after: 'You came back up! With the same rope! Sit. Eat. My drivers had a wager on you, and I won it.',
  },
  wyrm: {
    first: 'Hush. Listen. The mountain used to snore. Since your crown broke it weeps, and it burns things.',
    ask: ['The wyrm swallowed a splinter?', 'The old wyrm swallowed a falling spark. Now its fire is blue. It cannot sleep and it cannot die. Be kind, and help it with that.'],
    go: 'I will give it its rest.', yes: 'Go in by the old forge. Stay beside it, never in front, and when it breathes in, be somewhere else.',
    after: 'It is very quiet up here now. No, do not be sorry. It was the right thing. I will get a dog.',
  },
  drowned: {
    first: 'Mind the step; there is a street under that water. You came by the ferry? Then our Queen wants you here.',
    ask: ['Who is she?', 'The sea came in on her wedding night and we all drowned. Then something bright woke her, and us. I would like to lie down again.'],
    go: 'I will lay her to rest.', yes: 'Bless you. She will sing. Do not go toward it. If she calls you by another name, it costs nothing to answer.',
    after: 'She is asleep. I can feel it, like a rope going slack. Best evening I have had in three hundred years.',
  },
};

// =================================================================== the finale: what becomes of the last shard
root('priest', { if: step('mq4_crown', 'act4_ysolde2'), to: 'act4.yf1' });
root('barkeep', { if: () => step('mq4_crown', 'act4_choice')() && !!F().act4_ysolde2, to: 'act4.m1' });
const decide = (id, text) => ({ text, do: () => RR.Act4.choose(id), to: `act4.end_${id}`, kind: 'quest' });
const back = { text: 'Wait. Let me think.', to: 'act4.m3' };
Object.assign(D, {
  'act4.yf1': { text: 'Four lands, and you walked home from all of them. And there it is. Whole. Such a small thing.', next: 'act4.yf2' },
  'act4.yf2': {
    text: 'It cannot be broken again. The flame could unmake it, and go out. Or wardens could watch it, for ever. Or...',
    choices: [{ text: 'Or?', to: 'act4.yf3' }],
  },
  'act4.yf3': { text: 'Or you keep it. Isildur stood where you stand, and I said nothing. Take it to Maren\'s. Nobody should decide this alone.', choices: [{ text: 'I will meet you there.', do: mark('act4_ysolde2'), kind: 'leave' }] },

  'act4.m1': {
    text: 'So that is what ate my husband and the sun. ...They are all here. Say the word and I will have the room quiet.',
    choices: [{ text: '(Put the shard on the bar.)', to: 'act4.m2' }, { text: 'Not yet. Something else first.', to: 'maren.hub' }],
  },
  'act4.m2': { as: 'reeve', text: 'Do not spend the flame. Give the shard to nine wardens, in turns. Every soul it took, it took alone.', next: 'act4.m2b' },
  'act4.m2b': { as: 'priest', text: 'And I say spend it. I kept that flame so there would be a morning. There is one. I do not need the candle too.', next: 'act4.m2c' },
  'act4.m2c': {
    as: 'merchant',
    text: () => (RR.Rep?.atLeast('ashen_cult', 'friendly')
      ? 'The camp asked me to pass something on. They say a kind person might hold it and stay kind. I am only passing it on.'
      : 'Nobody is saying the third thing, so I shall. It is worth a kingdom. Somebody here is thinking it.'),
    next: 'act4.m3',
  },
  'act4.m3': {
    text: 'You have heard them. I have no advice. But you carried it, so you are the one who says.',
    choices: [
      { text: 'Give it to the flame.', to: 'act4.c_quench' },
      { text: 'Give it to the wardens.', to: 'act4.c_guard' },
      { text: 'I will keep it.', to: 'act4.c_wear' },
      bye('I need more time.'),
    ],
  },
  'act4.c_quench': { as: 'priest', text: 'It will take the flame with it. You understand that? There will be nothing left of the old sun.', choices: [decide('quench', 'Let them both go out.'), back] },
  'act4.c_guard': { as: 'reeve', text: 'It will be a burden for longer than any of us will live. I can live with that. Can you?', choices: [decide('guard', 'We will watch it together.'), back] },
  'act4.c_wear': { text: 'Look at me when you say that. Not at it. At me.', choices: [decide('wear', 'I am strong enough. I will keep it.'), back] },
  'act4.end_quench': { as: 'priest', text: 'Then come with me, all of you. Bring your coats. The chapel is going to be a little colder.' },
  'act4.end_guard': { as: 'reeve', text: 'Nine names. Well, I have mine. Who else? ...Hands down, one at a time, I can only write so fast!' },
  'act4.end_wear': { text: '...All right. The lantern stays lit, {player}. Whatever else is talking, you walk toward that.' },
});

// Maren afterwards, once: a word about the choice.
const word = {
  quench: 'I went and sat in the chapel this morning. It is just a room. It has a nice window. Who knew?',
  guard: 'Tom is a warden. He has a band and a whistle, and he has not had a drink in a week. He is insufferable.',
  wear: 'You have not touched your cup. It has gone cold. It was hot a moment ago. ...Never mind. I will pour another.',
};
root('barkeep', { if: () => !!F().act4_done && !F().act4_maren_after, to: 'act4.m_after' });
D['act4.m_after'] = { do: { flag: 'act4_maren_after' }, text: () => word[F().act4_ending] || word.quench, next: 'maren.hub' };
})();
