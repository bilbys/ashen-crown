// DROWNED quests and lore: the ferry and Saltrest. Shape: src/data/quests.js. Dialogue and choices: dialogue_drowned.js.
// Flags:
//   dr_ferry_lamp, dr_ferry_open        the mooring lamp is lit; the ferry on the Sunken Coast sails (world/drowned_ferry.js)
//   dr_bell_kept / dr_bell_cut          the belfry's bell: kept, Saltrest's safe water reaches the link bridge; cut, Anneke sleeps
//   dr_names_read / dr_names_returned   the three names: read aloud in the square, or given back to the sea
//   dr_reave_exposed / dr_reave_spared  what became of the wrecker's accounts
//   dr_queen_crowned / dr_queen_freed   how the Queen is remembered
//   dr_rung_belfry, _causeway, _reef, dr_bells_rung     the three city bells (world/drowned_town.js), one half of Ninthbell's demand
{
const done = (q) => ({ quest: q, is: 'done' });
const R = 'drowned_city', at = (place) => ({ region: R, place });
const defs = {
  dr_ferry: {
    title: 'A Boat With Nobody In It', giver: 'keeper', turnIn: 'keeper', region: 'sunken_coast',
    summary: 'A ferry has come up at Old Wick\'s landing. He did not build it, and nobody rowed it.',
    journal: 'The boat was there in the morning, Wick says, dry inside, with its rope already tied in a knot that only he uses. There is a lamp on its post. He will not go near it while the sailors walk his beach, and he will not tell me where it goes until the lamp burns.',
    journalDone: 'It goes to the city in the bay. Wick has known about the city since he was a boy. He thought that if he never said so, it would stay down.',
    steps: [
      { type: 'kill', enemy: 'drowned_sailor', region: 'sunken_coast', count: 3, text: 'Clear the drowned sailors from the coast', target: { region: 'sunken_coast', tx: 9, ty: 21 } },
      { type: 'flag', flag: 'dr_ferry_lamp', text: 'Light the mooring lamp at the boat below the lighthouse', target: { region: 'sunken_coast', tx: 9, ty: 21 } },
    ],
    rewards: { gold: 90, items: { potion_health_greater: 1 }, flags: { dr_ferry_open: true } },
  },
  dr_silent_bell: {
    title: 'Nobody Is Ringing It', giver: 'harbour_elder', turnIn: 'harbour_elder', region: R,
    summary: 'The Leaning Belfry rings every night at the turn of the tide. Osric has been up there. There is no one on the rope.',
    journal: 'The whole town steers by the belfry bell, Osric says, and the whole town pretends not to know that nobody rings it. He would like somebody with steady hands to look inside.',
    journalDone: 'Anneke Marsh, sixteen, rang the flood in and did not let go. Four hundred people got to the roofs because of that bell. She had been ringing it ever since, in case there was somebody she had missed.',
    steps: [
      { type: 'place', place: 'leaning_belfry', text: 'Cross the roofs to the Leaning Belfry, in the north-west', target: at('leaning_belfry') },
      { type: 'flag', flag: 'dr_belfry_searched', text: 'Look inside the great bell', target: at('leaning_belfry') },
      { type: 'kill', enemy: ['bell_thrall', 'chorister'], region: R, count: 4, text: 'Quiet the drowned around it', target: at('leaning_belfry') },
    ],
    rewards: { gold: 260, items: { potion_soul: 1 } },
  },
  dr_names: {
    title: 'Whose Hands', giver: 'dr_widow', turnIn: 'dr_widow', region: R,
    summary: 'The ringers wore their names on their wrists. Hester wants them back.',
    journal: 'Hester mends nets for people who do not fish any more. She says the bell thralls were her husband\'s people, ringers, all of them, and that each of them still has a brass tag on his wrist. She does not want them dead. They have managed that. She wants to know which ones.',
    journalDone: 'Piet Marsh. Little Aldous. And a third tag, rubbed smooth by three hundred years of the same thumb. Hester read that one, too. She said that she knew the thumb.',
    steps: [{ type: 'collect', items: { name_token: 3 }, text: 'Take three brass name-tags from bell thralls', target: at('kings_causeway') }],
    rewards: { gold: 220, take: { name_token: 3 }, items: { rune_stone: 2 } },
  },
  dr_wreck: {
    title: 'What the Reef Kept', giver: 'dr_diver', turnIn: 'dr_diver', region: R,
    summary: 'Corran has found the Patience. He does not like how she lies.',
    journal: 'The Patience, out of Hollowmere, thirty-one souls, went down on Wreckers\' Reef nine years ago on a clear night. Corran has dived her twice. He says a ship steered by a good lamp does not turn left there. There is a strongbox on the reef above her that he cannot get near.',
    journalDone: 'Tobias Reave lit a false lamp to bring one ship onto the rocks, for her cargo, in a hungry winter. He had not known she carried people. He has fed this town ever since.',
    steps: [
      { type: 'place', place: 'wreckers_reef', text: 'Go out to Wreckers\' Reef, in the south-east', target: at('wreckers_reef') },
      { type: 'kill', enemy: 'anchor_husk', region: R, count: 1, text: 'Put an anchor husk to rest', target: at('wreckers_reef') },
      { type: 'flag', flag: 'dr_wreck_opened', text: 'Open the strongbox by the wreck', target: at('wreckers_reef') },
    ],
    rewards: { gold: 240, take: { wreck_papers: 1 }, items: { undertow_gloves: 1 } },
  },
  dr_queen: {
    title: 'The Ninth Hour', giver: 'harbour_elder', turnIn: 'harbour_elder', region: R,
    summary: 'The Queen of Arnmouth calls the hours from her cathedral, and nobody in the city can sleep.',
    journal: 'Three Voices hold the Queen\'s gate shut, down in the cathedral, and the bells there move the sea: low, middle, high. Osric drew me a picture of it. It was not a good picture. "Ring, and look at what got dry," he said. "That is all there is to it. It is also how we drowned."',
    journalDone: 'She said the last of her vows to me, across an empty hall, and then there was nobody holding up the dress. Behind the altar the window is open. You can see fish go by.',
    steps: [
      { type: 'place', place: 'drowned_cathedral', text: 'Climb the Cathedral Stair, in the north-east', target: at('drowned_cathedral') },
      { type: 'dungeon', dungeon: 'drowned_cathedral', text: 'Enter the Drowned Cathedral', target: at('drowned_cathedral') },
      { type: 'boss', boss: 'drowned_queen', text: 'Free three Voices and lay the Queen to rest', target: at('drowned_cathedral') },
    ],
    rewards: { gold: 600, items: { undertow_chest: 1 } },
  },
};
Object.entries(defs).forEach(([id, d]) => { RR.QUEST_DEFS[id] = { id, ...d, objectives: d.steps }; });
if (RR.REP_QUESTS) Object.assign(RR.REP_QUESTS, { dr_ferry: { hollowmere: 4 } });

const L = (id, title, text, event, match) => { RR.LORE[id] = { group: 'The Drowned City', title, text, unlock: { event, match } }; };
L('dr_city', 'Arnmouth', 'It had nine churches, four hundred bridges and a law against sleeping through the bells. The sea had been coming for a hundred years, an inch at a time, and each year the city built a little higher and called it progress. Then one night it came all at once.', 'region:enter', { id: R });
L('dr_saltrest', 'Saltrest', 'A village of rafts and roof-ridges, tied to the old city like a goat to a post. Half of the people in it are alive. It is considered rude to ask which half.', 'place:discovered', { id: 'saltrest' });
L('dr_causeway', 'The King\'s Causeway', 'The King came this way from the north to be married. He was late. The guests could see his lanterns on the causeway, coming on very well, and then they could see them under the water, still coming on.', 'place:discovered', { id: 'kings_causeway' });
L('dr_belfry', 'The Leaning Belfry', 'It leaned before the flood. The mason said that it was looking out to sea. He was asked what for, and he said, "It has not told me, but look at it. It is not doing that for pleasure."', 'place:discovered', { id: 'leaning_belfry' });
L('dr_reef', 'Wreckers\' Reef', 'It is not a reef. It is the old fish market, the customs house and a street of good hotels. Ships break on the chimneys.', 'place:discovered', { id: 'wreckers_reef' });
L('dr_tides', 'On the Ringing of Tides', 'From the bishop\'s notebook: "Three bells for three waters. The low bell draws it down, the high bell calls it up, the middle one asks it to be reasonable. I have told the council that a bell which can send the sea away can also be heard by it. They asked whether it would be ready for the wedding."', 'dungeon:enter', { id: 'drowned_cathedral' });
L('dr_bishop', 'The Bishop\'s Cell', 'A bed, a lamp and a pair of boots by the door. On the wall, a hundred and six small lines in chalk, each an inch above the last, each with a year beside it. The highest one is at eye level, and is signed.', 'secret:found', { id: 'dr_bishops_boots' });
L('dr_queen', 'The Queen of Arnmouth', 'Nobody remembers her name; the city had only been saying it for a week. She would not leave the altar, because he might still come. She was right. He did, in his way, with the causeway on his shoulders, some hours after everyone had drowned. It was too dark by then to see who it was.', 'boss:end', { 'enemy.type': 'drowned_queen', killed: true });
L('dr_ninth', 'The Ninth Bell', 'Eight bells had voices. The bronze for the ninth went to the swordsmith, and the council was told there had been an accident at the foundry. The founder\'s account says only: "A bell asks people to come. I do not think that is what we shall need."', 'legendary:taken', { id: 'ninthbell' });
L('dr_anneke', 'Anneke Marsh', 'Bell-ringer\'s daughter, sixteen. Her father was at the wedding. She had been told to ring if the water reached the seventh step, and it was at the ninth before she could see it. She is the reason there is a Saltrest.', 'quest:completed', { id: 'dr_silent_bell' });
}
