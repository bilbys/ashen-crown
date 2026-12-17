// Dialogue graph for every NPC. Node format: see src/systems/dialogue.js.
// Each NPC's entry node id is its NPC id (RR.NPCS[id].dialogue). Text arrays pick a random variant.
// Pattern per NPC: root branch (hand-ins and story beats first, then first meeting) -> hub with quest offers, shop, lore.
// Side quests use quest(): it writes the <quest>.offer / .yes / .wait / .turnin / .done nodes and the hub choices.
(() => {
const avail = (q) => ({ quest: q, is: 'available' });
const isA = (q, s) => ({ quest: q, is: s });
const farewell = (t = 'Farewell.') => ({ text: t, kind: 'leave' });
const D = {};

// ---- standard quest conversation
const QS = {};
function quest(id, o) {
  QS[id] = o;
  const take = { text: o.accept || "I'll do it.", do: { start: id }, to: `${id}.yes`, kind: 'quest' };
  D[`${id}.offer`] = {
    text: o.offer,
    choices: [take, ...(o.more ? [{ text: o.more[0], to: `${id}.more` }] : []), farewell(o.decline || 'Not now.')],
  };
  if (o.more) D[`${id}.more`] = { text: o.more[1], choices: [take, farewell(o.decline || 'Not now.')] };
  D[`${id}.yes`] = { text: o.yes };
  D[`${id}.wait`] = { text: o.wait, next: o.hub };
  if (!o.turnin) return;
  D[`${id}.turnin`] = {
    text: o.turnin,
    choices: [
      { text: o.hand || 'It is done.', if: () => RR.Quests.canComplete(id), do: { complete: id }, to: `${id}.done`, kind: 'turnin' },
      { text: '(You no longer carry what was asked for.)', if: () => !RR.Quests.canComplete(id), to: o.hub },
    ],
  };
  D[`${id}.done`] = { text: o.thanks, next: o.hub };
}
// Hub choices for a list of quest ids: offers, then progress check-ins.
const asks = (ids) => ids.flatMap((id) => [
  { text: QS[id].ask, if: avail(id), to: `${id}.offer`, kind: 'quest' },
  { text: QS[id].askWait || (() => `About "${RR.QUEST_DEFS[id]?.title}"...`), if: isA(id, 'active'), to: `${id}.wait` },
]);
// Root-branch entries that send the player straight to a hand-in.
const turnins = (ids) => ids.filter((id) => QS[id].turnin).map((id) => ({ if: isA(id, 'ready'), to: `${id}.turnin` }));
const END = [{ complete: 'mq_hollow_king' }, { flag: 'dawn_returned' }, { emit: 'story:epilogue' }];

// =================================================================== MAREN, barkeep of the Last Lantern
Object.assign(D, {
  barkeep: { branch: [
    { if: isA('mq_hollow_king', 'ready'), to: 'maren.epi1' },
    { if: isA('mq_last_lantern', 'ready'), to: 'maren.l1_done' },
    { if: { notFlag: 'intro_seen' }, to: 'maren.intro' },
    { if: { flag: 'dawn_returned' }, to: 'maren.post' },
    { to: 'maren.hub' },
  ] },
  // ---- Act I: waking up
  'maren.intro': {
    do: { flag: 'intro_seen' },
    text: 'Easy. Easy now. You came in out of the ash last night and fell flat on my floor. Nobody has robbed you; nobody had the chance. Drink that. It is hot, and it is mostly honest.',
    choices: [
      { text: 'Where am I?', to: 'maren.intro_where' },
      { text: 'Who are you?', to: 'maren.intro_who' },
      { text: "I don't remember anything.", to: 'maren.intro_mem' },
    ],
  },
  'maren.intro_where': { text: 'The Last Lantern, in Hollowmere. The last lit town in Arnhollow, if you believe the sign. You should. I painted it.', next: 'maren.intro2' },
  'maren.intro_who': { text: 'Maren. I keep the bar, the beds and the lantern in the window. The lantern is the important one. It has not gone out in eleven years, and it is not going out on my watch.', next: 'maren.intro2' },
  'maren.intro_mem': { text: 'No? The ash does that. Folk walk in out of it with nothing in their heads but the cold. It comes back, mostly. The parts worth having, anyway.', next: 'maren.intro2' },
  'maren.intro2': {
    text: 'Here is how it stands. The dead walk the north road again, and the carters will not come in while they do. No carts, no flour. No flour, no bread. I cannot pay you much. I can give you a bed, a fire, and a reason to get up in the morning.',
    choices: [
      { text: 'What do you need?', to: 'maren.errand' },
      { text: 'Why should I help?', to: 'maren.why' },
    ],
  },
  'maren.why': { text: 'Because you walked out of the ash alive, and most do not. Seems to me a thing like that wants spending on something.', next: 'maren.errand' },
  'maren.errand': {
    text: 'First, warm yourself at the hearth. You are grey to the bone, and I will not send a corpse to do a corpse\'s work. Then find yourself a proper weapon. Then clear the dead off the north road, past the town gate. Three of them. Enough that the carters see it done.',
    choices: [
      { text: 'Consider it done.', do: { pin: 'mq_last_lantern' }, to: 'maren.errand_yes', kind: 'quest' },
      { text: 'A weapon? I have nothing worth the name.', to: 'maren.blade' },
    ],
  },
  'maren.errand_yes': { text: 'Good. The hearth is behind you. Sit by it a while; it will do you more good than sleep. And if you lose your way, the journal in your pack keeps better track than my memory. (J opens your quest book.)' },
  'maren.blade': {
    text: 'There is a mace over the hearth. Jory\'s. My husband. He said swords were for men who expected to be thanked. He went out to look for stragglers the night the sky broke, and the mace came home without him. Take it, or buy fresh steel from Brann at the smithy. He overcharges, but his steel holds.',
    choices: [
      { text: "I'll carry Jory's mace.", if: { notFlag: 'took_jory_mace' }, do: [{ give: { iron_mace: 1 } }, { flag: 'took_jory_mace' }, { flag: 'armed' }], to: 'maren.blade_take', kind: 'quest' },
      { text: "I'll see what Brann has.", to: 'maren.blade_brann' },
      { text: 'Keep it. It is his.', to: 'maren.blade_keep' },
    ],
  },
  'maren.blade_take': { text: 'Mind the balance; it pulls left. So did he. Bring it back dented. Not empty-handed.' },
  'maren.blade_brann': { text: 'The smithy is the one with the noise. Tell Brann I sent you and he will charge you exactly the same. Brann is fair like that.' },
  'maren.blade_keep': { text: '...Thank you. Most people do not think of that. Brann, then. And if the road turns out worse than you think, the offer stands.' },
  'maren.l1_wait': { branch: [
    { if: () => (RR.Quests.S().active.mq_last_lantern?.step || 0) <= 1, to: 'maren.l1_rest' },
    { if: { notFlag: 'armed' }, to: 'maren.l1_arm' },
    { to: 'maren.l1_road' },
  ] },
  'maren.l1_rest': { text: 'The hearth will not bite. Sit. Rest. The road has waited eleven years; it can wait for you to stop shivering.', next: 'maren.hub' },
  'maren.l1_arm': { text: 'You are not going out there with your bare hands and good intentions. Take Jory\'s mace, or see Brann.', next: 'maren.hub' },
  'maren.l1_road': { text: 'North road, past the gate. Three of the dead, and the carters will take heart. Come back to me when it is done.', next: 'maren.hub' },
  'maren.l1_done': {
    text: 'The carters are already saying it: "a stranger cleared the road." Not "the dead are gone." "A stranger cleared it." That is worth more than you know. Here. Not much, but it is honest.',
    choices: [{ text: 'Glad to help.', do: { complete: 'mq_last_lantern' }, to: 'maren.l1_next', kind: 'turnin' }],
  },
  'maren.l1_next': {
    text: 'Now listen. Mother Ysolde at the chapel has been asking every stranger who comes in out of the ash the same question. None of them ever had the right answer. I have a feeling about you. Go and hear it.',
    choices: [{ text: 'What question?', to: 'maren.l1_q' }, farewell("I'll go to the chapel.")],
  },
  'maren.l1_q': { text: 'She will not tell me. She says the flame will know when it hears the answer. Priests. Go on.' },

  // ---- hub
  'maren.hub': {
    text: [
      'Sit anywhere. Not there; that is Tom\'s stool and he bites.',
      'The lantern is lit, the fire is hot, and the ale is nearly ale. What will it be?',
      'You look like the road. What do you need?',
      'Every night someone asks me how long the lantern can burn. I tell them: longer than you.',
    ],
    choices: [
      { text: 'About my errand...', if: isA('mq_last_lantern', 'active'), to: 'maren.l1_wait' },
      { text: 'I need a weapon.', if: { all: [isA('mq_last_lantern', 'active'), { notFlag: 'armed' }] }, to: 'maren.blade' },
      { text: 'Pour me something warm.', to: 'maren.drink' },
      { text: 'Tell me about Hollowmere.', to: 'maren.town' },
      { text: 'Any news?', to: 'maren.rumor' },
      { text: 'Who are the regulars?', to: 'maren.patrons' },
      farewell(),
    ],
  },
  'maren.drink': { do: { heal: true }, text: ['Mulled ale. The spices are mostly bark now, but the heat is real.', 'On the house. Do not tell Tom.', 'Drink it slow. You look like you could use the time.'], next: 'maren.hub' },
  'maren.town': { text: 'Hollowmere was a market town on the king\'s road. Too small to burn properly, Tom says. We have a chapel with the last ember of the old sun in it, a smith, a sexton, a witch, a merchant and a reeve. And me. That is a town, if you squint.', next: 'maren.hub' },
  'maren.rumor': {
    text: [
      'Brann is burning furniture in his forge. Coal ran out a year ago. If you find ember shards in the Ashen Wood, he will love you for it. Gruffly.',
      'Reeve Aldric has a map nailed to his table with knives. One knife for every place we have stopped hearing from. There are a lot of knives.',
      'Lysa says there are doors in this realm nobody has opened since the old masons died. She says it like she means to open all of them.',
      'Old Wick still keeps the lighthouse out on the Sunken Coast. Dark lighthouse. Nobody has told him there are no ships left. Nobody has the heart.',
      'Kaela came down from the peaks last month for salt and arrows. She said the wolves up there have started hunting in silence.',
    ],
    next: 'maren.hub',
  },
  'maren.patrons': { text: 'Old Tom was a pikeman in the king\'s army; ask him about Isildur if you have an hour. Widow Kess writes letters to a man the sea took. Lysa sings for her supper and earns it. Be kind to all three or drink somewhere else. There is nowhere else.', next: 'maren.hub' },
  'maren.post': {
    text: ['There is a dawn now. I keep looking at it. I keep the lantern lit anyway.', 'Come in, come in. There is always a seat for you. Tom tried to argue. Tom lost.', 'The carters are back on the road. The bread is terrible. I have never been happier.'],
    next: 'maren.hub',
  },

  // ---- Act III: the epilogue, in the tavern
  'maren.epi1': {
    text: 'You are back. You are... gods. Sit down before you fall down. Everyone is here. Everyone has been here three days, waiting, pretending not to wait.',
    choices: [
      { text: 'It is over. Isildur is dead.', to: 'maren.epi2a' },
      { text: '(Lay Andúril on the bar.)', to: 'maren.epi2b' },
      { text: 'I need a drink first.', to: 'maren.epi2c' },
    ],
  },
  'maren.epi2a': { text: 'Dead. Say it again, slower, so I can believe it.', choices: [{ text: 'The king is dead. The crown is broken.', to: 'maren.epi3' }] },
  'maren.epi2b': { text: 'That is... that is a king\'s sword. It is burning. Look at it, it is burning clean. There is no ash on it at all.', next: 'maren.epi3' },
  'maren.epi2c': { text: 'You will have every drink in the house. After you tell me. No: your face is telling me. Gods.', next: 'maren.epi3' },
  'maren.epi3': { as: 'priest', text: 'Maren. Look at the window. No, look. The lantern\'s light is going the wrong way. It is not shining out into the dark. It is shining in.', next: 'maren.epi4' },
  'maren.epi4': { as: 'reeve', text: 'The sky over the Downs has gone red at the edges. Not fire. I sent a boy up the bell tower to be sure. It is dawn. The first dawn in eleven years, and I have no idea what to do with it.', next: 'maren.epi5' },
  'maren.epi5': {
    as: 'bard',
    text: 'Then this house is owed a song, and I need an ending for it. Tell me, {player}. Tell me true. How did the king die?',
    choices: [
      { text: 'As a monster. The crown left nothing of him.', do: { flag: 'ending_monster' }, to: 'maren.epi6_monster' },
      { text: 'As a man. At the end, he remembered who he was.', do: { flag: 'ending_man' }, to: 'maren.epi6_man' },
      { text: 'Make something up. Make it a good one.', do: { flag: 'ending_tale' }, to: 'maren.epi6_tale' },
    ],
  },
  'maren.epi6_monster': { as: 'bard', text: 'Then I will sing it as a warning. Every child in Arnhollow will learn it, and every one of them will be afraid of crowns. There are worse things to be afraid of. Not many.', next: 'maren.epi7' },
  'maren.epi6_man': { as: 'bard', text: 'Then I will sing it as a lament. Tom will cry and say it is the smoke. A king who was loved, and a crown that ate him, and one moment of light at the end. That is the true song. Thank you.', next: 'maren.epi7' },
  'maren.epi6_tale': { as: 'bard', text: 'Oh, I will. There will be a dragon. You will be taller. Isildur will make a speech. Nobody will believe a word of it and everybody will sing it anyway. That is how you know a song is good.', next: 'maren.epi7' },
  'maren.epi7': {
    text: 'Whatever the song says. You walked in out of the ash with nothing in your head but the cold, and you brought us a morning. The lantern stays lit. Not because we need it now. So you can always find your way back.',
    choices: [
      { text: 'Then I am home.', do: END, to: 'maren.epi8', kind: 'turnin' },
      { text: 'Pour the drinks, Maren.', do: END, to: 'maren.epi8', kind: 'turnin' },
    ],
  },
  'maren.epi8': { text: 'Drinks are on the house. All of them, tonight. And tomorrow there is still a realm out there, full of the dead and the lost and things nobody has found. Go and find them, when you are ready. Welcome home, {player}.' },
});

// =================================================================== LYSA, bard
const LYSA_Q = ['lysa_verses', 'lysa_last_song'];
quest('lysa_verses', {
  hub: 'lysa.hub', ask: 'What are you writing?',
  offer: 'The Ballad of Arnhollow. Every verse is a place, and three of my places are missing. The old masons hid things: a wall that is only painted stone, a crack that opens to a heavy blow, a path behind leaves. Find me three of their secrets, anywhere at all, and you will finish my song.',
  accept: "I'll find your verses.", decline: 'I am no muse.',
  yes: 'Walk into walls that look wrong. Hit cracked stone hard. Push through trees that stand too neat. And come back and tell me everything, in order, with feeling.',
  wait: ['How many have you found? The ballad has a hole in it shaped like you.', 'Some walls are only paint. Some cracks are only waiting. Keep looking.'],
  turnin: 'Three! Three secrets, three verses. Sit, sit. No, stand: I need to see your face when I get the words right.',
  hand: 'Here is what I found.',
  thanks: 'There. The Ballad of Arnhollow, whole for the first time in eleven years. Take this ring; a sapphire for a song. It seems fair.',
});
quest('lysa_last_song', {
  hub: 'lysa.hub', ask: 'You look troubled, for a bard.',
  offer: 'There is a story among bards that Isildur wrote one last song before the crown took him, and hid it in the highland around his keep. Every song about him is about the monster. I want one about the man. Find where he hid it, in Blackspire.',
  accept: 'I will look for it.', decline: 'Blackspire is no place for songs.',
  yes: 'Thank you. If it is real, it will be somewhere he went to be alone. Kings never get to be alone. He would have had to hide very well.',
  wait: ['Anything from Blackspire? Even a scrap of a tune?', 'He was a person once. I need proof.'],
  turnin: 'You found it. Oh. Oh, it is a lullaby. He wrote a lullaby.',
  hand: 'It was hidden well.',
  thanks: 'I will not sing it until he is gone. Then I will sing it every night. Take this. A ruby for a king. It is the least I can do, and I always do the least I can.',
});
Object.assign(D, {
  bard: { branch: [...turnins(LYSA_Q), { if: { met: false }, to: 'lysa.first' }, { to: 'lysa.hub' }] },
  'lysa.first': { text: 'A new face! Thank the gods. I have sung every song I know to every face in this room, and Tom has started heckling. Lysa. Bard, liar, collector of other people\'s secrets. Yours, for instance?', next: 'lysa.hub' },
  'lysa.hub': {
    text: ['Requests? I warn you, I only know sad ones and ruder ones.', 'Sit close. The good verses are the quiet ones.', 'Every song is a map, if you know how to read it.'],
    choices: [
      ...asks(LYSA_Q),
      { text: 'Sing for me.', to: 'lysa.song' },
      { text: 'Tell me about the six blades.', to: 'lysa.blades' },
      { text: 'What do you know about Isildur?', to: 'lysa.king' },
      farewell(),
    ],
  },
  // Each verse hints at one of REALM's secrets (wardens_cellar, chapel_reliquary, sea_cave, kingsbarrow_tomb, rime_grotto...).
  'lysa.song': {
    text: [
      '"The warden\'s tower on the Downs has a cellar, so they say, / where the signal-men kept something back, against a darker day." ...Nobody ever found it. Nobody ever looked properly.',
      '"Knock upon the hollow wall, and if it does not knock back, / then it was never wall at all, but a door that lost its track." Masons\' humour. Very old. Very bad.',
      '"Strike the stone that\'s cracked and grey, with all the weight you bear, / the tired stone will give its way, and show what\'s hidden there." A heavy swing, I mean. Lean into it.',
      '"Under the chapel, under the flame, the old saints sleep in a room with no name." Ysolde will deny it. Ysolde denies a great many things.',
      '"The keeper\'s light went out at sea; the sea keeps a cave for the gulls and me." The Sunken Coast. Low tide, they say.',
      '"In the Kingsbarrow the old kings lie, with their gold and their grudges, and one door awry." Elder Downs. I have never had the nerve.',
      '"Under the summit the rime runs deep, in a grotto of glass where the cold things sleep." Frostfang, near Rimeheart\'s altar.',
    ],
    next: 'lysa.hub',
  },
  'lysa.blades': { text: 'Brisingr burns blue in the Ashen Wood. Rimeheart sleeps on the peaks. Grave Oath stands among the graves of the Bone Fields. Soulthirst drowned with the crypt in the fen. Stormbrand is in three pieces on Brann\'s wall. And Duskreaver... the Ash Knight keeps Duskreaver. You have {blades} of them. I am keeping count. For the song.', next: 'lysa.hub' },
  'lysa.king': { text: 'Isildur was the kind of king they write good songs about before anything goes wrong. Fair, brave, his queen died young. He went looking for a way to save the realm and came back wearing the Ashen Crown. The songs from after are not good songs. They are only true.', next: 'lysa.hub' },
});

// =================================================================== OLD TOM, patron
const TOM_Q = ['tom_ring'];
quest('tom_ring', {
  hub: 'tom.hub', ask: 'You keep rubbing your finger.',
  offer: 'Habit. Lost my wedding ring on the west road, years back. Robbed. The thief took my ring and then the ash took the thief, and now he walks about the Ashen Wood with my Elsa\'s ring still on his bony finger. I see him in my dreams. He waves.',
  more: ['Which one is the thief?', 'How should I know? One of the dead ones. Check their hands. All of them. I am old, not fussy.'],
  accept: "I'll bring it back.", decline: 'Sorry, Tom.',
  yes: 'Would you? Ha! Elsa would have liked you. She would have overcharged you for bread, but she would have liked you.',
  wait: ['Any luck? Check their hands. The ring\'s plain brass. Says "always" inside.', 'Still out there, is it? He always was a stubborn thief.'],
  turnin: 'Is that... show me. Show me. "T. and E., always." Oh, you beautiful corpse-robber. Oh, Elsa.',
  hand: 'Here is your ring.',
  thanks: '...Give me a moment. There. Take this; it is jade, it was hers too, and she would want it to go somewhere instead of sitting in a drawer. And the gold. Do not argue. Old men must be humoured.',
});
Object.assign(D, {
  patron_old_tom: { branch: [...turnins(TOM_Q), { if: { met: false }, to: 'tom.first' }, { to: 'tom.hub' }] },
  'tom.first': { text: 'Eh? Another one out of the ash. Sit, sit. Not on that stool. That is my stool. Tom. Pikeman, Third Company, King\'s Own. Retired. Very retired.', next: 'tom.hub' },
  'tom.hub': {
    text: ['Eh?', 'Buy an old soldier a drink? No? Then listen to one for free.', 'I was at the Sundering, you know. Did I tell you? I tell everyone.'],
    choices: [
      ...asks(TOM_Q),
      { text: 'Tell me about King Isildur.', to: 'tom.king' },
      { text: 'What was the Sundering like?', to: 'tom.sundering' },
      { text: 'Any advice for a fighter?', to: 'tom.advice' },
      farewell(),
    ],
  },
  'tom.king': {
    text: [
      'Saw him once, close as you are. He came down the line before Redmarch and he looked every man in the eye. Every one. Took an hour. Then he won the battle. That was the kind of king he was.',
      'When the queen died he did not eat for a month. Then he went away, and came back with that crown, and he never looked anyone in the eye again.',
      'People say he was always mad. He was not. I was there. He was the sanest man on that field. It was the crown. It is always the crown.',
    ],
    next: 'tom.hub',
  },
  'tom.sundering': { text: 'There was a noise. Not thunder. Like a bell the size of the sky, cracking. Then the sun went out and the ash came down and the dead in the camp graves started knocking on their lids. I ran. I am not ashamed. Everyone who stayed is walking about the Bone Fields now.', next: 'tom.hub' },
  'tom.advice': {
    text: [
      'Roll away from the big swings. Do not stand there admiring them.',
      'The heavy blow, the one you hold back for: it breaks guards, and stone, and some walls that ought not to break.',
      'Rest at every fire you find. Fires remember you. Dead men do not.',
      'Never fight the thing guarding the treasure first. Fight the thing guarding the thing guarding the treasure. Learn its tricks.',
    ],
    next: 'tom.hub',
  },
});

// =================================================================== WIDOW KESS, patron
const KESS_Q = ['kess_letters'];
quest('kess_letters', {
  hub: 'kess.hub', ask: 'Who are you writing to?',
  offer: 'My husband. Davin. He sailed from the Sunken Coast the week before the Sundering and the sea kept him. I write to him every month. I have nobody to carry them. Old Wick keeps the lighthouse there; he knew Davin. Would you take him this one? So that it is at least near the water.',
  accept: "I'll carry it to the lighthouse.", decline: 'I am sorry. Not now.',
  yes: 'Thank you. It is foolish. I know it is foolish. Wick will not laugh. Wick never laughs. That is why I chose him.',
  wait: ['Have you been to the lighthouse? The Sunken Coast is south-west, past the Ashen Wood.', 'Wick keeps strange hours. He keeps them in the lighthouse.'],
  turnin: 'You went. You actually went. What did Wick say? What is that you are holding?',
  hand: 'Wick sent this back. Davin\'s last log entry.',
  thanks: '"Turning for home. Fair wind. Tell K. to put the kettle on." ...He was coming home. That is all I ever wanted to know. Take this, please. I have nothing else worth giving and I want you to have it.',
});
Object.assign(D, {
  patron_widow_kess: { branch: [...turnins(KESS_Q), { if: { met: false }, to: 'kess.first' }, { to: 'kess.hub' }] },
  'kess.first': { text: 'Oh. Hello. Forgive me, I was somewhere else. Kess. I sit here because it is warm and because nobody makes me talk. You are welcome to sit too, on the same terms.', next: 'kess.hub' },
  'kess.hub': {
    text: ['...', 'The candle helps me think.', 'Sit, if you like. The quiet is free.'],
    choices: [
      ...asks(KESS_Q),
      { text: 'What is it like on the coast?', to: 'kess.coast' },
      { text: 'How are you, Kess?', if: isA('kess_letters', 'done'), to: 'kess.after' },
      farewell('I will leave you to it.'),
    ],
  },
  'kess.coast': { text: 'Grey water, black sand, ships on the rocks like broken teeth. The drowned crews walk up out of the surf at night and stand facing the lighthouse. Wick says they are waiting for a signal. I used to think that was the saddest thing I ever heard.', next: 'kess.hub' },
  'kess.after': { text: 'I sleep now. Isn\'t that strange? Eleven years, and one scrap of paper.', next: 'kess.hub' },
});

// =================================================================== REEVE ALDRIC
const ALDRIC_Q = ['downs_watchtower', 'aldric_scouts'];
quest('downs_watchtower', {
  hub: 'reeve.hub', ask: 'Is there work for me?',
  offer: 'The Warden\'s Tower on the Elder Downs was the first of our signal fires. The old garrison kept a cache there that appears on no map, because the men who built it did not want it found. I want to know if it is still there. Look for what does not look like anything.',
  accept: 'I will find the cache.', decline: 'Another time, Reeve.',
  yes: 'North, past the town gate and up onto the Downs. The tower is hard to miss. Its secret is not.',
  wait: ['The Warden\'s Tower, the Elder Downs. Look for a wall that is lying to you.', 'Nothing yet? The garrison were clever men. Cleverer than my clerks.'],
  turnin: 'You found it? Tell me everything. Leave nothing out.',
  hand: 'Here is what I found.',
  thanks: '...Good. Good. I will remember all of that and write none of it down. Take these. They are the best draughts Nettle makes, and I am not supposed to have them.',
});
quest('aldric_scouts', {
  hub: 'reeve.hub', ask: 'You look like you have bad news.',
  offer: 'I sent four scouts toward Blackspire before the council had even met. None came back. I am not asking you to find them. I am asking you to make the road safe enough that the next ones do.',
  accept: 'I will clear the road.', decline: 'Not yet.',
  yes: 'Blackspire lies north-east, beyond Frostfang. The air is wrong there. Go armed. Go angry.',
  wait: ['Blackspire still crawls with his servants. Keep at it.', 'The road to the Keep must be held, or nothing we plan here matters.'],
  turnin: 'You are back. And the road?',
  hand: 'The road is yours.',
  thanks: '...Thank you. I will put four names in my pocket and take four knives out of the map. Take this. It is what the realm can spare. It is not enough. It is never enough.',
});
Object.assign(D, {
  reeve: { branch: [
    { if: isA('war_council', 'ready'), to: 'reeve.council_done' },
    ...turnins(ALDRIC_Q),
    { if: { met: false }, to: 'reeve.first' },
    { to: 'reeve.hub' },
  ] },
  'reeve.first': { text: 'Close the door. The draught carries. I am Aldric, Reeve of Hollowmere, which means I count what we have left and tell people it is enough. You are the one Maren talks about. Good. I have a war to plan and nobody to plan it with.', next: 'reeve.hub' },
  'reeve.hub': {
    text: ['The map, the knives, the numbers. Speak.', 'We have {blades} of the six blades. It is a start. It is not a war.', 'Every knife on this table is a place we stopped hearing from.'],
    choices: [
      { text: 'Tell me about the war council.', if: avail('war_council'), to: 'reeve.council', kind: 'quest' },
      { text: 'About the scouting...', if: isA('war_council', 'active'), to: 'reeve.council_wait' },
      ...asks(ALDRIC_Q),
      { text: 'What do you know of Blackspire Keep?', if: { any: [isA('mq_sigil', ['active', 'done']), isA('six_blades', ['ready', 'done'])] }, to: 'reeve.keep' },
      { text: 'What are the knives for?', to: 'reeve.knives' },
      { text: 'How does the town fare?', to: 'reeve.town' },
      farewell(),
    ],
  },
  'reeve.council': {
    text: 'A council of one reeve, one priest, one smith and whoever else is still breathing. We cannot plan a war against a dead king without knowing what is left of his kingdom. Walk the old roads for me: the Downs, the peaks, the fen, the battlefield, the coast. Come back alive and tell me what you saw.',
    choices: [
      { text: 'I will be your eyes.', do: { start: 'war_council' }, to: 'reeve.council_yes', kind: 'quest' },
      { text: 'Why not send your own people?', to: 'reeve.council_why' },
      farewell('Not yet.'),
    ],
  },
  'reeve.council_why': { text: 'I did. Look at the knives.', choices: [{ text: 'I will be your eyes.', do: { start: 'war_council' }, to: 'reeve.council_yes', kind: 'quest' }, farewell('I will think on it.')] },
  'reeve.council_yes': { text: 'Then go. North to the Elder Downs and the Frostfang Peaks, south to the fen, east to the Bone Fields, south-west to the drowned coast. I will be here, moving knives about.' },
  'reeve.council_wait': { text: ['Every place you have walked, I can pull a knife out. Keep walking.', 'The realm is larger than Hollowmere remembers. Show me how much larger.'], next: 'reeve.hub' },
  'reeve.council_done': {
    text: 'Downs. Peaks. Fen. Fields. Coast. You walked all of it and came back. Sit. Tell me, place by place, and I will pull the knives.',
    choices: [{ text: '(Tell him everything.)', do: { complete: 'war_council' }, to: 'reeve.council_end', kind: 'turnin' }],
  },
  'reeve.council_end': { text: 'So there is still a realm. Ruined, haunted, half drowned. But there. Then it is worth defending. Take this. Rings and scrolls are all the treasury has left, and I would rather they went to someone who walks.', next: 'reeve.hub' },
  'reeve.keep': { text: 'Blackspire Keep sealed itself the night the sky broke. Only the king\'s own seal opens it: the Sigil of the Crown. Ser Calder carried it, the Ash Knight, as he carries everything of his king\'s. Take it from him, and the Keep will know you as its master. Do not let it convince you that you are.', next: 'reeve.hub' },
  'reeve.knives': { text: 'Every knife is a place we stopped hearing from. The first one I put in was for my brother\'s farm on the Downs. I keep meaning to take it out. I keep not knowing whether I am allowed.', next: 'reeve.hub' },
  'reeve.town': {
    text: [
      'Two hundred and six souls. Two hundred and seven, counting you. I count you.',
      'Grain for eight weeks, if Pell does not sell it first. Water for ever. Hope for about a fortnight, renewable.',
      'The chapel flame holds the dead off the streets. Nobody knows how. Nobody asks too loudly in case it hears.',
    ],
    next: 'reeve.hub',
  },
});

// =================================================================== KAELA, huntress (Frostfang)
const KAELA_Q = ['kaela_white_hunt', 'kaela_arrows'];
quest('kaela_white_hunt', {
  hub: 'kaela.hub', ask: 'Need another blade on the hunt?',
  offer: 'The wolves up here were ordinary once. Since the Sundering they hunt people, and they have learned to be patient about it. They do not howl any more. Eight of them, before the thaw, while their tracks still show. Break the pack.',
  accept: 'Eight wolves.', decline: 'Not now.',
  yes: 'Watch the ridges. They come from above and they come in pairs. If you hear nothing, they are already there.',
  wait: ['The pack is still out there. I can hear them not howling.', 'Keep your back to the rock.'],
  turnin: 'You smell like wolf. Good.',
  hand: 'The pack is broken.',
  thanks: 'That is the pack. The next one will be smarter. Take these boots: Frostborne, lodge-made. They grip ice like a grudge.',
});
quest('kaela_arrows', {
  hub: 'kaela.hub', ask: 'Anything else need doing?',
  offer: 'I tip my arrows with frost shards, so what I hit stays where it is. Three arrows left, nothing to tip them with. The dead on the peaks carry shards in their ribs. Three, if you can stomach the digging.',
  accept: 'Three frost shards.', decline: 'Later.',
  yes: 'Bring them before the wind changes.',
  wait: ['Three shards. I can fletch in the dark; I cannot fletch with nothing.', 'The skeletons on the high paths carry the best ones.'],
  turnin: 'Shards. Clean ones, too.',
  hand: 'Here are your shards.',
  thanks: 'There. Take the mittens; I had nothing to do with my hands while I waited. And the draughts. I do not drink them. They taste of the lowlands.',
});
Object.assign(D, {
  huntress: { branch: [
    { if: { all: [isA('pell_caravan', 'ready'), { notFlag: 'kaela_manifest' }] }, to: 'kaela.manifest' },
    ...turnins(KAELA_Q),
    { if: { met: false }, to: 'kaela.first' },
    { to: 'kaela.hub' },
  ] },
  'kaela.first': { text: 'You came up the north path alone. Either you are good, or you are lucky, or you are dead and have not noticed. Kaela. This is my lodge. Shut the door; the warmth costs me.', next: 'kaela.hub' },
  'kaela.hub': {
    text: ['Speak. The fire is low.', 'Snow is coming. It is always coming.', 'Mind the pelts. They bite back if you step on them wrong.'],
    choices: [
      ...asks(KAELA_Q),
      { text: 'Where is the altar of Rimeheart?', if: { not: isA('frozen_heart', 'done') }, to: 'kaela.rime' },
      { text: 'What happened to the caravans?', to: 'kaela.caravan' },
      { text: 'Why do you stay up here?', to: 'kaela.why' },
      farewell(),
    ],
  },
  'kaela.manifest': {
    do: { flag: 'kaela_manifest' },
    text: 'Pell\'s manifest. I wondered when he would ask. I found the drivers\' camp in Wolfjaw Pass last autumn. Wagons empty, fire cold, tracks heading back south. They turned around. Tell him they turned around. Tell him his brother led them.',
    choices: [{ text: 'His brother?', to: 'kaela.manifest2' }, farewell('I will tell him.')],
  },
  'kaela.manifest2': { text: '"Personal effects." Underlined twice. That crate was his brother\'s. Either way, they turned around. That is the whole story. Go and tell him.', next: 'kaela.hub' },
  'kaela.rime': { text: 'At the summit, where the wind stops. There is an altar there that the snow will not settle on. Something on it beats, slow, like a sleeping animal. I do not go near it. You will.', next: 'kaela.sigils' },
  'kaela.sigils': { text: 'It is chained. Three sigils of old ice hold it: at the Glass Mere, in the western drifts, on the road by my lodge. Break one and the cold starts healing it, so do not stop to admire your work. Forty-five breaths, no more. Run it west to east. And when the last one cracks, go up rested. Something up there has been standing guard since before the snow.', next: 'kaela.hub' },
  'kaela.caravan': { text: 'The pass closed with the first winter after the Sundering, and the caravans stopped. Pell\'s last one tried anyway. Ask him about it. Then ask him what was in the last crate.', next: 'kaela.hub' },
  'kaela.why': { text: 'Down there, everyone waits for the light to come back. Up here, the snow is white without it. I like a thing that does not need saving.', next: 'kaela.hub' },
});

// =================================================================== OLD WICK, lighthouse keeper (Sunken Coast)
const WICK_Q = ['wick_light', 'wick_wreckers'];
quest('wick_light', {
  hub: 'wick.hub', ask: 'Why is the lighthouse dark?',
  offer: 'Because the great lamp needs a flame that will not drown, and the sea drowns everything. The old keepers knew a trick for it. Stored something somewhere on this coast I have never found, and I have looked for thirty years. Find their hiding place. Bring two ember shards for the spark. We will light her up.',
  accept: 'Let us light her.', decline: 'Not today, keeper.',
  yes: 'Keepers are lazy; we never put anything far from the water. Look for a wall that sounds wrong, or a cave the tide forgets.',
  wait: ['The hiding place first. Then the shards. Then the light.', 'Two ember shards for the spark. The burnt wood is full of them, they tell me.'],
  turnin: 'You have the shards. And the keepers\' cache? Show me. Show me!',
  hand: 'Here are the shards.',
  thanks: 'There. There! Look at her burn. The ships will see it. There are no ships. I know. I lit her anyway. Take this coat; it belonged to the keeper before me. Salt-stiff, but it has never let in a drop.',
});
quest('wick_wreckers', {
  hub: 'wick.hub', ask: 'What walks on your beach at night?',
  offer: 'The drowned crews. Every night they come up out of the surf and stand on the sand facing my light, waiting for a signal. I do not know what signal. I do not want to find out. Ten of them back in the water and I will sleep.',
  accept: 'Ten, back in the sea.', decline: 'Let them stand.',
  yes: 'They are slow until they are not. Mind the tide line.',
  wait: ['Still standing out there. Still waiting.', 'The beach, the rocks, the wrecks. They are everywhere the water was.'],
  turnin: 'The beach is quiet. I can hear the gulls again. I forgot there were gulls.',
  hand: 'Your beach is clear.',
  thanks: 'Here. A helm from a wreck. Salt has had it for eleven years and could not eat it; neither will anything else.',
});
Object.assign(D, {
  keeper: { branch: [
    { if: { all: [isA('kess_letters', 'ready'), { notFlag: 'wick_letter' }] }, to: 'wick.letter' },
    ...turnins(WICK_Q),
    { if: { met: false }, to: 'wick.first' },
    { to: 'wick.hub' },
  ] },
  'wick.first': { text: 'A visitor! Mind the stairs; the seventh one is gone. Wick. Keeper of the Drowned Light. Not that she has been lit in eleven years. Not that there is anyone to see her if she were.', next: 'wick.hub' },
  'wick.letter': {
    do: { flag: 'wick_letter' },
    text: 'A letter? For Davin. From Kess. Of course it is. ...Wait there. I kept something. Davin\'s ship put in here on her last run and he left his log for me to post. I never had the heart. Here: his last page. Take it back to her. Tell her I am sorry it took so long.',
    choices: [{ text: 'I will bring it to her.', kind: 'quest' }],
  },
  'wick.hub': {
    text: ['The sea is loud today. It is always loud today.', 'Watch the tide. It comes in faster than it should.', 'You are dripping on my floor. Everyone does.'],
    choices: [
      ...asks(WICK_Q),
      { text: 'What happened to the ships?', to: 'wick.ships' },
      { text: 'What lies under the lighthouse?', to: 'wick.cellar' },
      farewell(),
    ],
  },
  'wick.ships': { text: 'Isildur\'s fleet sailed out the morning of the Sundering to meet a storm that came from nowhere. The storm was him, they say, or the crown. Every ship came back. Most of them are on my rocks now. Some of the crews are still aboard.', next: 'wick.hub' },
  'wick.cellar': { text: 'Rock, mostly. Rock and a cellar the old keepers swore was there. I have knocked on every stone. Maybe you knock differently. And there is a sea cave past the Grey Gull that only shows at low tide.', next: 'wick.hub' },
});

// =================================================================== BRANN ASHFORGE, blacksmith
const SMITH_Q = ['brann_embers'];
quest('brann_embers', {
  hub: 'smith.hub', ask: 'Your forge burns low.',
  offer: 'Coal ran out a year ago. I have been burning chairs. The Ashen Wood still smoulders, and its dead carry ember shards in them that burn for a month. Three would keep this forge hot through the winter. I will make it worth your while in steel.',
  accept: 'Three ember shards.', decline: 'Not now.',
  yes: 'West, into the burning wood. Mind your eyebrows.',
  wait: ['Three ember shards. I am down to the last stool.', 'No shards, no forge. No forge, no steel. Think about it.'],
  turnin: 'Embers! Real ones. Give them here.',
  hand: 'Three ember shards.',
  thanks: 'Hear that roar? That is a forge that has been waiting a year to be angry. Take this mail from the back. Ashguard. I made it for a man who did not come back for it.',
});
Object.assign(D, {
  blacksmith: { branch: [
    { if: isA('storms_edge', 'ready'), to: 'smith.turnin' },
    ...turnins(SMITH_Q),
    { if: { met: false }, to: 'smith.first' },
    { to: 'smith.hub' },
  ] },
  'smith.first': { text: "Another one with ash in the joints. Brann. If it's sharp, I made it, or I can mend it. If Maren sent you, I charge the same. If she didn't, I charge the same.", next: 'smith.hub' },
  'smith.hub': {
    text: ['Forge is hot. Talk fast.', "Hammer's waiting. What do you need?", "Mind the sparks. They're the only warm thing left in this town."],
    choices: [
      { text: 'Show me your steel.', do: { shop: 'blacksmith' }, kind: 'shop' },
      { text: "What's that broken blade on the wall?", if: avail('storms_edge'), to: 'smith.storm', kind: 'quest' },
      { text: 'About Stormbrand...', if: isA('storms_edge', 'active'), to: 'smith.storm_wait' },
      ...asks(SMITH_Q),
      { text: 'What happened to this town?', to: 'smith.lore' },
      farewell(),
    ],
  },
  'smith.storm': {
    text: 'Stormbrand. My grandfather forged it in a storm that lasted a week. Lightning in a blade, until the Sundering cracked it in three. I can bind it again. Frost to temper it, fire to wake it, a rune to hold it. Two frost shards, two ember shards, a rune stone. And a heart for it. A storm blade wants a storm.',
    choices: [
      { text: "I'll find them.", do: { start: 'storms_edge' }, to: 'smith.storm_yes', kind: 'quest' },
      { text: 'Where do I find the heart of a storm?', to: 'smith.storm_heart' },
      farewell('Not now.'),
    ],
  },
  'smith.storm_heart': {
    text: 'The Field of Spears, east side of the Bone Fields. One spear out there has been struck so often it never stopped humming. Put your hand on it and the thing that does the striking comes down to see who you are. Watch the ground, not the sky. It marks where it will hit.',
    choices: [
      { text: "I'll bring you its heart.", if: avail('storms_edge'), do: { start: 'storms_edge' }, to: 'smith.storm_yes', kind: 'quest' },
      farewell('Not now.'),
    ],
  },
  'smith.storm_yes': { text: 'The humming spear is in the Field of Spears, in the Bone Fields. Go there armoured. The peaks hold frost. The Ashen Wood still smoulders. Runes... the dead hoard them, and Nettle sells them at a witch\'s markup. Go.' },
  'smith.storm_wait': { text: ["Two frost, two ember, one rune, one Storm Heart. I don't forge with excuses.", "Still no heart? The humming spear, Field of Spears, Bone Fields. Touch it and stand somewhere else."], next: 'smith.hub' },
  'smith.turnin': {
    text: 'Frost, fire, the rune. And that. You can hear it, can you not? Good. Stand back from the anvil. Further.',
    choices: [
      { text: 'Reforge it.', if: () => RR.Quests.canComplete('storms_edge'), do: { complete: 'storms_edge' }, to: 'smith.turnin_done', kind: 'turnin' },
      { text: '(You no longer carry the materials.)', if: () => !RR.Quests.canComplete('storms_edge'), to: 'smith.hub' },
    ],
  },
  'smith.turnin_done': { text: "There. Feel it hum? That's the storm, remembering itself. Grandfather would have wept. I won't. Don't waste it on rats." },
  'smith.lore': { text: 'The sky split, the sun went out like a kicked candle, and the ash came down. Six blades kept the old kingdom whole. Now they are scattered, and so are we. One of them is on my wall in three pieces. I look at it every morning.', next: 'smith.hub' },
});

// =================================================================== MOTHER YSOLDE, priest of the Last Flame
const PRIEST_Q = ['ysolde_saints'];
quest('ysolde_saints', {
  hub: 'priest.hub', ask: 'You seem troubled, Mother.',
  offer: 'Cultists of the Hollow Crown are digging up the saints buried around Duskhold and carrying their bones away. I do not know what they want with them. I do not want to know. Drive them off, six of them, and let the saints sleep.',
  accept: 'The saints will sleep.', decline: 'Not now, Mother.',
  yes: 'East, in the Bone Fields, near the Oath Cemetery. They work at night, with lanterns. They are not ashamed. That is the worst of it.',
  wait: ['The saints are still being stolen. Please.', 'Six of the diggers. Then perhaps the others will think twice.'],
  turnin: 'You have come from the Bone Fields. I can smell the grave-dirt. Are they gone?',
  hand: 'The diggers are gone.',
  thanks: 'I will light a candle for every saint they took, and one more for the cultists. They were somebody\'s too. Take this helm; it belonged to the cathedral guard. They would want it guarding someone.',
});
Object.assign(D, {
  priest: { branch: [
    { if: isA('six_blades', 'ready'), to: 'priest.ending' },
    { if: isA('blue_fire', 'ready'), to: 'priest.blue_done' },
    { if: isA('last_cathedral', 'ready'), to: 'priest.cathedral_done' },
    ...turnins(PRIEST_Q),
    { if: avail('blue_fire'), to: 'priest.calling' },
    { if: { met: false }, to: 'priest.first' },
    { to: 'priest.hub' },
  ] },
  'priest.first': { text: 'The flame told me someone would come. Stand by it a while. You are colder than the ash outside.', next: 'priest.hub' },
  // ---- Act I: the calling
  'priest.calling': {
    text: 'Maren sent you. Come into the light. Let me see you. ...Yes. I have asked every soul who came in out of the ash one question, and none of them could answer it. Will you answer it?',
    choices: [{ text: 'Ask.', to: 'priest.question' }, { text: 'What is this place?', to: 'priest.lore_first' }],
  },
  'priest.lore_first': { text: 'The Chapel of the Last Flame. That fire is the last ember of the old sun, carried here the night the sky broke. While it burns, the dead do not walk Hollowmere\'s streets. Now. My question.', choices: [{ text: 'Ask.', to: 'priest.question' }] },
  'priest.question': {
    text: 'When the flame looks at you, what does it see?',
    choices: [
      { text: 'Someone who has been dead before.', do: { flag: 'answer_dead' }, to: 'priest.answer' },
      { text: 'Someone who does not know who they are.', do: { flag: 'answer_lost' }, to: 'priest.answer' },
      { text: 'A sword that has not been drawn yet.', do: { flag: 'answer_sword' }, to: 'priest.answer' },
    ],
  },
  'priest.answer': { text: 'Look. It leaned toward you. It has never leaned toward anyone. Then it is you, and I will tell you what I have told no one else. Sit.', next: 'priest.sundering' },
  'priest.sundering': {
    text: 'Isildur was our king, and a good one. When his queen died and the realm began to sicken, he took up the Ashen Crown to save it. The crown feeds on light. It ate the sun, and then it ate him. What sits in Blackspire now is a hollow thing wearing his face. We call it the Sundering. He calls it mourning.',
    choices: [{ text: 'How can a king be stopped?', to: 'priest.blades' }, { text: 'Why tell me?', to: 'priest.why' }],
  },
  'priest.why': { text: 'Because you rose from the ash when no one else did. The dead are rarely given a second calling. The flame thinks you should not waste yours. So do I.', next: 'priest.blades' },
  'priest.blades': {
    text: 'Six champions held Arnhollow, and their six blades outlived them: Brisingr, Rimeheart, Grave Oath, Soulthirst, Stormbrand, Duskreaver. The Sundering flung them across the waste. One of them burns blue on an altar in the Ashen Wood, west of here. It will know you. Bring it home, and we will begin.',
    choices: [
      { text: 'I will bring Brisingr home.', do: [{ start: 'blue_fire' }, { pin: 'blue_fire' }], to: 'priest.calling_yes', kind: 'quest' },
      farewell('I need time.'),
    ],
  },
  'priest.calling_yes': { text: 'Then go with the flame. West, through the town gate and into the burning wood. Rest at every fire you find; the flame remembers you now, and it will raise you if you fall.', next: 'priest.ward' },
  'priest.ward': { text: 'One thing more. We chained that altar ourselves, the night we ran. Three braziers stand cold around it: in Emberfall, by the Cinder Pool, and in Wraith Hollow. Light all three and the chains will loosen. The dead will come to the light, so be ready each time. And the Cinder Warden will wake at the altar. He was told to let no one pass, and no one is left to tell him otherwise.' },
  'priest.blue_done': {
    text: 'Blue. It burns blue in your hand. I had forgotten that colour. Come here, let me look at it. ...It knows you. I knew it would.',
    choices: [{ text: 'One of six.', do: { complete: 'blue_fire' }, to: 'priest.six', kind: 'turnin' }],
  },
  'priest.six': {
    text: 'One of six. Rimeheart sleeps on the Frostfang peaks; Nettle dreams of it. Grave Oath stands among the graves of the Bone Fields; Hale knows the way. Soulthirst drowned with the crypt in the fen. Brann has Stormbrand in pieces on his wall. And the Ash Knight holds Duskreaver in Duskhold. Speak to Reeve Aldric too. He has been planning a war with nobody to fight it.',
    next: 'priest.hub',
  },
  // ---- hub
  'priest.hub': {
    text: ['The flame still burns. So do you.', 'Sit. Warm your hands. The ash will wait.', 'You have reclaimed {blades} of the six. Each one makes the flame stand taller.'],
    choices: [
      { text: 'What waits in Duskhold?', if: avail('last_cathedral'), to: 'priest.cathedral', kind: 'quest' },
      { text: 'The altar in the Ashen Wood is chained.', if: isA('blue_fire', 'active'), to: 'priest.ward' },
      { text: 'How do I open the altar of Duskhold?', if: isA('last_cathedral', 'active'), to: 'priest.candles' },
      ...asks(PRIEST_Q),
      { text: 'Where are the other blades?', if: isA('six_blades', 'active'), to: 'priest.six' },
      { text: 'Tell me about the Ashen Crown.', if: { any: [isA('mq_sigil', ['active', 'done']), isA('mq_hollow_king', ['active', 'ready'])] }, to: 'priest.crown' },
      { text: 'Bless me, Mother.', do: { heal: true }, to: 'priest.bless' },
      { text: 'What is the flame?', to: 'priest.lore' },
      farewell(),
    ],
  },
  'priest.cathedral': {
    text: 'Duskhold Cathedral stands in the Bone Fields. My order prayed there until the Ash Knight took it. He was Ser Calder once, the king\'s own shield. He keeps Duskreaver on his altar. Take my abbess\'s key, and do not let him keep you as well.',
    choices: [
      { text: 'Give me the key.', kind: 'quest', to: 'priest.go', do: [{ start: 'last_cathedral' }, () => { if (!RR.Inventory?.has?.('cathedral_key')) RR.Quests.giveItem('cathedral_key'); }] },
      farewell('Not yet.'),
    ],
  },
  'priest.go': { text: ['Walk in the light.', 'The flame goes with you.'], next: 'priest.candles' },
  'priest.candles': { text: 'Duskreaver will not leave its altar until evening is kept. Light the two vesper candles, one in the west chapel and one in the east hall. Then stand at the altar and keep the last hour. We used to do it with psalms. You will need the sword.' },
  'priest.cathedral_done': {
    text: 'He is gone? Calder is truly gone? Then the bells of Duskhold may ring again, some day. And I may stop praying for him. I never knew whether I was praying for his soul or against it.',
    choices: [{ text: 'He knelt before he fell.', do: { complete: 'last_cathedral' }, to: 'priest.hub', kind: 'turnin' }],
  },
  'priest.bless': { text: ['The flame mends what the ash has worn away. Go, whole again.', 'Breathe. There. Your wounds remember being closed.'], next: 'priest.hub' },
  'priest.lore': { text: "The last ember of the old sun, carried here the night the sky broke. While it burns, the dead do not walk Hollowmere's streets. Rest at it, and it will raise you should you fall.", next: 'priest.hub' },
  'priest.crown': { text: 'It is a circlet of grey iron that is always warm. It gives its wearer strength and certainty and the voices of everyone they have lost. Isildur heard his queen in it. When you face him, he will offer you that. Whatever you hear, it is the crown talking. Remember that.', next: 'priest.hub' },
  // ---- Act II -> Act III
  'priest.ending': {
    text: 'Six blades. Six. I had stopped believing I would live to see it. Look. The flame is white. It has never burned white.',
    choices: [{ text: 'Let it burn.', do: { complete: 'six_blades' }, to: 'priest.ending2', kind: 'turnin' }],
  },
  'priest.ending2': {
    text: 'And still it is not enough. The flame can hold the dark back. It cannot end it. Only the one who called the dark can do that, and he waits in Blackspire Keep, behind a gate that opens only to the Sigil of the Crown. The Ash Knight carries it. Take it from him, then go and end this.',
    choices: [{ text: 'I will end it.', to: 'priest.ending3' }, { text: 'And if I cannot?', to: 'priest.ending_fear' }],
  },
  'priest.ending_fear': { text: 'Then you will rise again at the fire, as you always have, and try again. That is the one gift the ash gave you. Use it.', next: 'priest.ending3' },
  'priest.ending3': { text: 'Whatever you were before the ash, you are its ending now. Go. The whole of Hollowmere is holding its breath.' },
});

// =================================================================== PELL MARROW, merchant
const MERCH_Q = ['teeth_on_the_road', 'sealed_letter', 'pell_caravan'];
quest('teeth_on_the_road', {
  hub: 'merch.hub', ask: 'You look troubled.',
  offer: "Troubled? I'm ruined! Wolves took three mules and a cart of good glass. Thin the pack, six of the brutes, and I'll pay in honest coin. Well. Coin.",
  accept: 'Six wolves. Done.', decline: 'Not my problem.',
  yes: ['Splendid! Mind the teeth.', "You're a credit to the dead, friend."],
  wait: ['The wolves are still out there. I can hear them counting my mules.', 'Any luck? They prowl the wilds past every gate.'],
  turnin: "The howling's stopped. Was that you? Of course it was. Your coin, every piece. I counted twice.",
  hand: 'Pleasure doing business.',
  thanks: 'And if you ever want a discount... no, I am joking. But I will think of you fondly, which is nearly the same.',
});
quest('sealed_letter', {
  hub: 'merch.hub', ask: 'Anything else need doing?',
  offer: "Since you're so reliable: this letter goes to Sexton Hale in the graveyard. Sealed, you'll note. Sealed things stay sealed, yes?",
  accept: "I'll deliver it.", decline: 'Not a chance.',
  yes: 'Splendid. Do not read it. Do not even think about reading it. Thank you.',
  wait: 'The graveyard, the sexton, the letter. In that order, ideally.',
});
quest('pell_caravan', {
  hub: 'merch.hub', ask: 'Do you have work further afield?',
  offer: 'My last caravan went north to the Frostfang peaks and never came back. Twelve crates of glass, four of salt, and... some personal effects. Take the manifest to Kaela at the Hunter\'s Lodge. If anyone found the wagons, she did. This is about the cargo, you understand. Purely the cargo.',
  accept: 'I will take it to Kaela.', decline: 'Not now, Pell.',
  yes: 'North through the Elder Downs, then up into the peaks. The lodge is the only roof up there with smoke coming out of it.',
  wait: ['Kaela, the Hunter\'s Lodge, the peaks. She will know.', 'Have you been north yet? It is about the cargo. Mostly.'],
  turnin: 'You saw Kaela. What did she say? Tell me straight.',
  hand: 'They turned around. Your brother led them home.',
  thanks: '...Turned around. He turned them around. The fool. The wonderful fool, he never got lost in his life. Take this. Take more. No: take it. I am in a generous mood, and it will not last.',
});
Object.assign(D, {
  merchant: { branch: [...turnins(MERCH_Q), { if: { met: false }, to: 'merch.first' }, { to: 'merch.hub' }] },
  'merch.first': { text: 'A customer! A living one, even. Pell Marrow: potions, keys and other necessities for the end of the world. Prices are fair. Mostly.', next: 'merch.hub' },
  'merch.hub': {
    text: ['Coin for comfort, friend. Coin for comfort.', 'Back again? I knew you had taste.', 'Potions, keys, a little hope. Hope costs extra.'],
    choices: [
      { text: 'Let me see your wares.', do: { shop: 'merchant' }, kind: 'shop' },
      ...asks(MERCH_Q),
      { text: 'Any news?', to: 'merch.rumor' },
      farewell(),
    ],
  },
  'merch.rumor': {
    text: [
      'They say the cathedral bells rang last night. No bell-ringers left, mind you.',
      "Old Nettle buys bone dust. Don't ask what for. I didn't.",
      "Brann won't say it, but he's stared at that broken sword for a year. Bring him something to forge.",
      'The Frostfang caravans stopped coming. Ice in the passes, or something worse in the ice.',
      'A crypt key for the fen? I may have one. I may have several. Prices vary with desperation.',
    ],
    next: 'merch.hub',
  },
});

// =================================================================== OLD NETTLE, fen witch
const WITCH_Q = ['bog_remedy', 'frozen_heart', 'fen_swallowed', 'nettle_fen_heart'];
quest('bog_remedy', {
  hub: 'witch.hub', ask: 'Need help with your brewing?',
  offer: 'The ash-cough is in half the town. I can brew against it, but I need bone dust, five pinches, and soul essence, two drops. The dead carry both. They have no use for it.',
  accept: "I'll gather them.", decline: 'Not now.',
  yes: ['Good. Off you go.', "Mm. Don't die. Dead things make poor errand-runners."],
  wait: ['Five pinches of bone dust, two drops of essence. I can count, you know.', 'The cough gets louder every night.'],
  turnin: 'Bone dust and soul essence. Yes, yes...', hand: 'Take them.',
  thanks: 'Here: draughts for you, and coin for your trouble. The town will cough a little less.',
});
quest('frozen_heart', {
  hub: 'witch.hub', ask: 'You spoke of a frozen heart.',
  offer: 'Three nights I dreamed it: a heart of rime, still beating, under the Frostfang snow. A blade wearing the shape of a heart. North, ashen thing, past the Downs and up. There is a huntress up there, Kaela, who knows every path. Mind the wolves.',
  accept: "I'll find it.", decline: 'Strange dreams.',
  yes: 'Good. There was ice in the dream, too: three sigils, and they mended as fast as I looked away. Be quick between them. Ask Kaela where they stand.',
  wait: ['North. Cold. Beating. You will know it when it ignores you.', 'Three sigils of ice, broken in one run, or they grow back. Then the thing that guards the heart wakes up. I woke up too, at that point.'],
});
quest('fen_swallowed', {
  hub: 'witch.hub', ask: 'What lies in the fen?',
  offer: 'The fen swallowed a crypt, and the crypt swallowed a sword that drinks souls. A colossus of bone guards it, stitched from everyone the fen ever drowned. South, through the reeds. Find the crypt key first; Pell will sell you one, and overcharge.',
  accept: "I'll take the sword.", decline: 'Not today.',
  yes: 'Off you go. Breathe through your mouth. And find the Healer\'s Chalice while you are down there; the altar will not open for anyone who comes without a cup.',
  wait: ['South, the crypt, the colossus. The sword is past it. They always are.', 'The Healer\'s Chalice, north-west chamber of the crypt. Pour it out at the altar, then mind who comes to drink.'],
});
quest('nettle_fen_heart', {
  hub: 'witch.hub', ask: 'Your herb beds look chewed.',
  offer: 'Bog slimes. Something in the fen is feeding them, and they are eating my beds. Six of them boiled down, if you please. The jelly in the middle is the heart of the fen. Bring the fen to heel, and I stop it beating so loud.',
  accept: 'Six slimes.', decline: 'They look sticky.',
  yes: 'They are. Hit them before they split.',
  wait: ['Six slimes. My nightshade is not getting any less chewed.', 'The fen, south. Follow the smell.'],
  turnin: 'You smell of the fen. Wonderful.', hand: 'Six slimes, boiled down.',
  thanks: 'My herbs thank you. I do not; I am a witch. But here, poison and mana. Throw the one and drink the other. Do not mix them up.',
});
Object.assign(D, {
  witch: { branch: [...turnins(WITCH_Q), { if: { met: false }, to: 'witch.first' }, { to: 'witch.hub' }] },
  'witch.first': { text: "Hm. You smell of graves and cold iron. Sit if you like, ashen thing. Nettle doesn't bite. Much.", next: 'witch.hub' },
  'witch.hub': {
    text: ['The fen whispers, the peaks groan. What is it, little knight?', 'Brewing. Always brewing. Speak.', 'Mind the reeds. Some of them are listening.'],
    choices: [
      ...asks(WITCH_Q),
      { text: 'Show me your brews.', do: { shop: 'witch' }, kind: 'shop' },
      { text: 'Read my fortune.', to: 'witch.fortune' },
      farewell(),
    ],
  },
  'witch.fortune': {
    text: [
      "I see ash. A great deal of ash. Also a sword. It's always a sword with your sort.",
      "The bones say you'll die again. And again. And get up every time. Lucky bones.",
      'A blue fire in the west. A white one in the north. Go and look, before someone else does.',
      "Your future's foggy. That's the fen, not you. Probably.",
      'A crown. Grey, warm, whispering. Do not put it on. I do not need bones to tell you that.',
    ],
    next: 'witch.hub',
  },
});

// =================================================================== SEXTON HALE, gravekeeper
const GRAVE_Q = ['restless_dead', 'oath_beneath', 'downs_barrow', 'hale_colossus'];
quest('restless_dead', {
  hub: 'grave.hub', ask: 'Why bury them twice?',
  offer: "Since the Sundering, the dead get up. Skeletons, mostly; the bones remember walking. Put eight down for good and I'll pay what the church pays me. Not much, but it's yours.",
  accept: 'Eight it is.', decline: 'Let them walk.',
  yes: ['Good. Aim for the skull.', "I'll dig the holes."],
  wait: ['Still walking, are they? Keep at it.', 'Bones in the fields, bones in the woods. Plenty to go round.'],
  turnin: "Eight? You've done more good than my shovel in a month.", hand: 'Let them rest.',
  thanks: 'Here. And this: something to keep your soul where it belongs.',
});
quest('oath_beneath', {
  hub: 'grave.hub', ask: 'Tell me of the Bone Fields.',
  offer: "East lie the Bone Fields, where the old kingdom buried its armies. An altar stands in the Oath Cemetery, and on it a blade sworn to the dead: Grave Oath. The dead obey whoever holds it. Don't let it go to your head.",
  accept: "I'll claim it.", decline: 'Another time.',
  yes: 'Walk soft. They are all listening for the oath. Speak it at the altar and they will get up to hear the rest: two companies, then the marshal\'s champion. Keep your back off the stones.',
  wait: ['East, among the graves. You will feel it before you see it.', 'Speak the oath at the altar and hold your ground. What you put down there stays down, even if you have to come back for the rest.'],
});
quest('downs_barrow', {
  hub: 'grave.hub', ask: 'Anything else stirring?',
  offer: 'Shepherds on the Elder Downs see lights moving between the Nine Stones at night. Barrow-lights. The old kings\' dead from the Kingsbarrow, awake and looking for something to follow. Ten of them put down before they find the road to Hollowmere.',
  accept: 'I will douse the lights.', decline: 'Not tonight.',
  yes: 'North, on the Downs. Go by day if you can. You can\'t, but try.',
  wait: ['The lights still move on the Downs. Ten, I said.', 'Barrow-dead are old and slow and very, very stubborn.'],
  turnin: 'The Downs are dark again. The ordinary kind. Best kind.', hand: 'The barrows are quiet.',
  thanks: 'Take these boots. A traveller left them on a grave. I think he meant them for someone who walks further than he could.',
});
quest('hale_colossus', {
  hub: 'grave.hub', ask: 'What is that list you carry?',
  offer: 'Names. Everyone the Weeping Fen drowned since the Sundering. Sixty-three. I believe the Bone Colossus in the crypt is made of them. All of them. I cannot bury them while it stands. Break it, and I will.',
  accept: 'I will break it.', decline: 'Not yet.',
  yes: 'South, the Drowned Crypt. Pell sells the key. Of course he does.',
  wait: ['It still stands. I can feel it in the soil.', 'Sixty-three names, waiting for a grave.'],
  turnin: 'It has fallen. I felt it. The whole graveyard sighed.', hand: 'It is broken.',
  thanks: 'I will read every name aloud at the graveside. It will take an hour. Stay, if you like. And take this ring. It was on the first name.',
});
Object.assign(D, {
  gravekeeper: { branch: [
    ...turnins(GRAVE_Q),
    { if: { all: [isA('sealed_letter', 'done'), { notFlag: 'letter_read' }] }, to: 'grave.letter' },
    { if: { met: false }, to: 'grave.first' },
    { to: 'grave.hub' },
  ] },
  'grave.first': { text: "Careful where you step. Everyone here was somebody. I'm Hale. I dig, I bury, and lately I bury the same folk twice.", next: 'grave.hub' },
  'grave.letter': { text: 'A letter? From Pell? Hm. He owes me for three burials and pays in apologies. ...Oh. It is an apology. A real one. For his brother\'s grave marker, that he never paid for. Well. My thanks anyway.', do: { flag: 'letter_read' }, next: 'grave.hub' },
  'grave.hub': {
    text: ['The dead are quiet today. Mostly.', "Shovel's sharp, ground's hard. What brings you?", 'A visitor still breathing. Rare thing, these days.'],
    choices: [...asks(GRAVE_Q), { text: 'Who lies here?', to: 'grave.lore' }, farewell()],
  },
  'grave.lore': {
    text: [
      'Farmers, mostly. A baker. Two knights who thought they were heroes. Be a better one.',
      "That one's my brother. Never could stay put, and he's worse now.",
      'Half the stones have no names. The ash ate the letters. I remember them anyway.',
    ],
    next: 'grave.hub',
  },
});

RR.DIALOGUE = D;
})();
