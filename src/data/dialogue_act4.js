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
    text: 'You have the look of someone who slept badly on the first good night in eleven years. What is it? ...Your hand. Open your hand.',
    choices: [{ text: '(Show her the shard. It is warm.)', to: 'act4.ys2' }, { text: 'I thought it was dead.', to: 'act4.ys2' }, bye('It can wait.')],
  },
  'act4.ys2': { text: 'So did I. I wanted to. Look at the flame: it is leaning away. It did that the night Isildur rode home with the thing on his head, and I told everyone there was a draught.', next: 'act4.ys3' },
  'act4.ys3': {
    text: 'You broke the crown, {player}. You did not unmake it. Four points of it flew out when he fell. The shard you carry is what they flew out of, and it can feel every one.',
    choices: [
      { text: 'Then it will lead me to them.', do: mark('act4_ysolde'), to: 'act4.ys4' },
      { text: 'What happens if I leave them where they are?', to: 'act4.ys_leave' },
    ],
  },
  'act4.ys_leave': { text: 'What happened to Isildur, only slower, and to whole countries. It does not need a king. It only needs somebody lonely enough to listen. Every land has one of those.', choices: [{ text: 'Then I will find them.', do: mark('act4_ysolde'), to: 'act4.ys4' }] },
  'act4.ys4': { text: 'Go to Aldric. Letters have been coming in since the sunrise. He has been filing them under "weather", poor man, because he so badly wanted three quiet days.' },

  'act4.al1': {
    text: 'I have taken the knives out of the map. All of them. It took an hour; it is mostly holes. And this morning I had to put four back. Sit down.',
    choices: [{ text: 'Four splinters of the crown.', to: 'act4.al2' }, { text: 'Read me the letters.', to: 'act4.al2' }],
  },
  'act4.al2': { text: 'Kaela writes that there are horns in the Pale Wood, west of her peaks. The salt traders say the Hollow Sea has started digging. Brann can see a blue glow on the Wyrmspine from his own doorstep. And Wick says there is a city in his bay, and would I please send someone to ask it to leave.', next: 'act4.al3' },
  'act4.al3': {
    text: 'Each of those places has somebody stubborn still living in it. Find them first. I have learned that much from eleven years of knives: ask the person who stayed. Then do whatever it is you do.',
    choices: [
      { text: 'In what order?', to: 'act4.al_order' },
      { text: 'Four lands. I will start walking.', do: mark('act4_aldric'), to: 'act4.al4', kind: 'quest' },
    ],
  },
  'act4.al_order': { text: 'Whichever you like. The Pale Wood and the Hollow Sea are the gentler pair, and I use the word loosely. The Wyrmspine and the drowned city are not gentle at all.', choices: [{ text: 'I will start walking.', do: mark('act4_aldric'), to: 'act4.al4', kind: 'quest' }] },
  'act4.al4': { text: 'It is all in your journal, and on the atlas. And, {player}: come back between them. People like to see you in the street. It helps them believe in the sun.' },
});

// =================================================================== the four keepers: first words, and words for afterwards
RR.ACT4_KEEPERS = {
  pale: {
    first: 'You carry a piece of it. Do not deny it; the snow is bending toward you. One like it came down here, the night the sky went red. It fell into the hand of something that had almost forgotten how to hunt.',
    ask: ['What is it hunting?', 'Whatever runs. Then whatever walks. Last night it took a man who was standing quite still. The old palace is open again, and the horns go in there at dawn. If you mean to go after him: do not run in a straight line. He has had a thousand years of straight lines.'],
    go: 'I will end his hunt.', yes: 'Then I will keep the fire in, and I will put out a second bowl. I have put out a second bowl before. Surprise me.',
    after: 'No horns. I sat up all night to be sure. Do you know what I heard? An owl. I had forgotten that they have opinions.',
  },
  sea: {
    first: 'Water first, questions second. ...Good. You have come about the star that fell down the crypt. Everyone does. I sell them rope. I have never yet sold anyone a second rope.',
    ask: ['What is down there?', 'Stairs. The dead in that place used to lie still, like decent people. Now they dig, all night, in shifts. My grandfather swore the crypt had one floor. Your star went to the fifth. I heard it land. I was counting.'],
    go: 'Five floors. I can manage that.', yes: 'Here is advice, and I charge nothing for it: the fifth floor is far enough. There is always another stair. That does not mean there is another reason.',
    after: 'You came back up! With the same rope! Sit. Eat. My drivers have a wager on you, and I have just become a wealthy man.',
  },
  wyrm: {
    first: 'Hush. Listen to the mountain. It used to snore. Forty years I have slept on that sound. Since your crown broke it does not snore any more. It weeps, and it burns things.',
    ask: ['The wyrm swallowed a splinter?', 'It was a red-fire wyrm, old and fat, and it ate one sheep a month. It went after a falling spark, the way a trout takes a fly. Now the fire comes up blue, and it cannot sleep, and it cannot die of it. Somebody should be kind enough to help with the second part.'],
    go: 'I will give it its rest.', yes: 'Go in by the old forge. Stay beside it and not before it, and when it breathes in, be somewhere else. And tell it... no. It would not know my name. I only ever knew its snoring.',
    after: 'It is very quiet up here now. I thought that I would like it. ...No, do not be sorry. It was the right thing. I will get a dog.',
  },
  drowned: {
    first: 'Mind the step; there is a street under that water. You came by the ferry? Then she wants you here. She sends it for anybody with a bit of crown about them. She has been waiting for her husband a long while.',
    ask: ['Who is she?', 'Our queen. The sea came in on her wedding night, hundreds of years back, and we all drowned politely and lay down. Then something bright sank through her window. She sat up and called the hours, and so did the rest of us. I would dearly like to lie down again.'],
    go: 'I will lay her to rest.', yes: 'Bless you. She will sing. Do not go toward it. And if she calls you by a name that is not yours, well. It costs nothing to answer.',
    after: 'She is asleep. I can feel it, like a rope going slack. I shall sit here until the tide turns, I think, and then I shall not get up. Best evening I have had in three hundred years.',
  },
};

// =================================================================== the finale: what becomes of the last shard
root('priest', { if: step('mq4_crown', 'act4_ysolde2'), to: 'act4.yf1' });
root('barkeep', { if: () => step('mq4_crown', 'act4_choice')() && !!F().act4_ysolde2, to: 'act4.m1' });
const decide = (id, text) => ({ text, do: () => RR.Act4.choose(id), to: `act4.end_${id}`, kind: 'quest' });
const back = { text: 'Wait. Let me think.', to: 'act4.m3' };
Object.assign(D, {
  'act4.yf1': { text: 'Four lands, and you walked home from all of them. And there it is. Whole. Such a small thing. I had thought it would be uglier.', next: 'act4.yf2' },
  'act4.yf2': {
    text: 'It cannot be broken again; you would only be sowing it. I can see three roads. The flame can have it. I think the last of the old sun is just strong enough to unmake it, and I think it would go out doing so. Or it can be kept, and watched, for ever, by people who are tired. Or...',
    choices: [{ text: 'Or?', to: 'act4.yf3' }],
  },
  'act4.yf3': { text: 'Or you keep it. I will not pretend that is not on the table; it is in your hand. Isildur stood where you are standing. He asked me what I thought, and I told him it was not my place to say. Take it to Maren\'s. Put it on the bar, with people around it. Nobody should decide this alone in a chapel.', choices: [{ text: 'I will meet you there.', do: mark('act4_ysolde2'), kind: 'leave' }] },

  'act4.m1': {
    text: 'So that is it. That is what ate my husband and the sun. It would fit in a soup ladle. ...They are all here. Nobody told them to come. Say the word and I will have the room quiet.',
    choices: [{ text: '(Put the shard on the bar.)', to: 'act4.m2' }, { text: 'Not yet. Something else first.', to: 'maren.hub' }],
  },
  'act4.m2': { as: 'reeve', text: 'Then I will say my piece first. Do not spend the flame. We may need it. Give the shard to wardens: ours, and the hunters, nine of them, in turns. It was never strong against a crowd. Every soul it took, it took alone.', next: 'act4.m2b' },
  'act4.m2b': { as: 'priest', text: 'And I say spend it. I have kept that flame for eleven years so that there would be a morning. There is one. I do not need to keep the candle as well.', next: 'act4.m2c' },
  'act4.m2c': {
    as: 'merchant',
    text: () => (RR.Rep?.atLeast('ashen_cult', 'friendly')
      ? 'I have been asked to pass something on. From the camp. They say it chose well once and it could choose well again. They say you were kind to them, and that a kind person might hold it and stay kind. I am only passing it on.'
      : 'Nobody is saying the third thing, so I shall. It is worth a kingdom. It did make the harvests good, for a year. I am only saying it because somebody here is thinking it.'),
    next: 'act4.m3',
  },
  'act4.m3': {
    text: 'You have heard them. I have no advice. I keep a lantern in a window, and that is all I know about light. But you were the one who carried it, so you are the one who says.',
    choices: [
      { text: 'Give it to the flame.', to: 'act4.c_quench' },
      { text: 'Give it to the wardens.', to: 'act4.c_guard' },
      { text: 'I will keep it.', to: 'act4.c_wear' },
      bye('I need more time.'),
    ],
  },
  'act4.c_quench': { as: 'priest', text: 'It will take the flame with it. You understand that? There will be nothing left of the old sun at all. Only the new one.', choices: [decide('quench', 'Let them both go out.'), back] },
  'act4.c_guard': { as: 'reeve', text: 'It will be a burden for longer than any of us will live. Somebody not yet born will curse our names at four in the morning. I can live with that. Can you?', choices: [decide('guard', 'We will watch it together.'), back] },
  'act4.c_wear': { text: 'Look at me when you say that. Not at it. At me.', choices: [decide('wear', 'I am strong enough. I will keep it.'), back] },
  'act4.end_quench': { as: 'priest', text: 'Then come with me, all of you. Bring your coats. The chapel is going to be a little colder than you are used to.' },
  'act4.end_guard': { as: 'reeve', text: 'Nine names. Well, I have mine. Who else? ...Put your hands down, one at a time, I can only write so fast. Put your hands down!' },
  'act4.end_wear': { text: '...All right. The lantern stays lit, {player}. You remember what it is for. You walk toward it. Whatever else is talking, you walk toward that.' },
});

// Maren afterwards, once: a word about the choice.
const word = {
  quench: 'I went and sat in the chapel this morning. It is just a room. It has a nice window. Who knew?',
  guard: 'Tom is a warden. Tom! He has a band and a whistle. He has been insufferable, and he has not had a drink in a week.',
  wear: 'You have not touched your cup. It has gone cold. It was hot a moment ago. ...Never mind. I will pour another.',
};
root('barkeep', { if: () => !!F().act4_done && !F().act4_maren_after, to: 'act4.m_after' });
D['act4.m_after'] = { do: { flag: 'act4_maren_after' }, text: () => word[F().act4_ending] || word.quench, next: 'maren.hub' };
})();
