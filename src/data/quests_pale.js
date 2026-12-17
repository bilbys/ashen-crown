// PALE quests and lore. Shape: src/data/quests.js. Dialogue and choices: dialogue_pale.js.
// Flags the choices leave behind (used by dialogue and by the world):
//   pale_sleeper_woken / pale_sleeper_left   woken: the Glass Sentinels of the wood let you pass
//   pale_stags_freed / pale_stags_kept       freed: the Hollow Stags of the wood let you pass; kept: the Warden's Lamp-Charm
//   pale_horn_broken / pale_horn_kept        broken: no more hounds in the wood; kept: the hounds of the wood run with you
{
const done = (q) => ({ quest: q, is: 'done' });
const R = 'pale_wood', at = (place) => ({ region: R, place });
const defs = {
  pale_names: {
    title: 'The Silent Court', giver: 'pale_warden', turnIn: 'pale_warden', region: R,
    summary: 'Saelith wants the names of the statues read aloud, once, by somebody alive.',
    journal: 'The elves of the Pale Wood held one last council, in the open, in the snow. They are still holding it. Saelith has not been able to make herself go and look. She asked me to read the names, and to tell her whether any of them looked cold.',
    journalDone: 'Five of them were stone. The sixth had no name on her plinth, because nobody had thought that she would need one. She was only asleep.',
    steps: [
      { type: 'place', place: 'silent_court', text: 'Find the Silent Court, in the north of the Pale Wood', target: at('silent_court') },
      { type: 'flag', flag: 'pale_names_read', text: 'Read all six statues of the court', target: at('silent_court') },
    ],
    rewards: { gold: 160, items: { potion_health_greater: 2 } },
  },
  pale_stags: {
    title: 'What the Herd Carries', giver: 'pale_warden', turnIn: 'pale_warden', region: R,
    summary: 'The stags of the wood are dead and still walking. Something is using them as lanterns.',
    journal: 'Saelith raised that herd. She named every calf. The hunt killed them all in one night, and in the morning they got up, hollow, with lights inside. She wants four of their antlers, and she would not say what for until I asked twice.',
    journalDone: 'The lights were the people of the wood: the ones who ran. The cold had put them where it was warm, and the last warm thing in the forest was the herd.',
    steps: [{ type: 'collect', items: { hollow_antler: 4 }, drop: { enemy: 'hollow_stag', region: [R, 'ice_palace'], chance: 0.75 }, text: 'Take four hollow antlers from the stags', target: at('white_mother') }],
    rewards: { gold: 200, take: { hollow_antler: 4 } },
  },
  pale_last_hunt: {
    title: 'The Last Hunt', giver: 'pale_warden', turnIn: 'pale_warden', region: R, requires: done('pale_names'),
    summary: 'The Huntsman was the king of this place, and Saelith\'s brother. She wants his horn.',
    journal: 'His name was Aurel. He rode out to find his people somewhere warm to live, and came home one winter late. Saelith says that he is not cruel. She says he is looking for someone to tell him it is over. She asked me to be that person. She asked me for his horn.',
    journalDone: 'Aurel of the Pale Wood is dead, four hundred years after everyone he was hunting for. His sister gave me the coat she had made him.',
    steps: [
      { type: 'boss', boss: 'pale_huntsman', text: 'End the Pale Huntsman, beneath the Ice Palace', target: at('ice_palace') },
      { type: 'collect', items: { huntsman_horn: 1 }, text: 'Bring Saelith the horn', target: at('wardens_vigil') },
    ],
    rewards: { gold: 400, take: { huntsman_horn: 1 }, items: { palehunt_chest: 1 } },
  },
};
Object.entries(defs).forEach(([id, d]) => { RR.QUEST_DEFS[id] = { id, ...d, objectives: d.steps }; });

const L = (id, title, text, event, match) => { RR.LORE[id] = { group: 'The Pale Wood', title, text, unlock: { event, match } }; };
L('pale_wood', 'The Pale Wood', 'There are four words for white in the old elvish, and all of them are the names of trees. The wood froze in a single night, between one verse of a song and the next. On still evenings the arches try to finish it.', 'region:enter', { id: 'pale_wood' });
L('pale_vote', 'Cut into the Root', 'We asked the White Mother what to do. She said what she always says, which is nothing, very kindly. So we voted.', 'pale:read', { id: 'pale_vote' });
L('pale_court', 'Minutes of the Last Council', 'Motion: that we leave before the snow. Against: the old, who could not, and the proud, who would not. For: one. Motion fails. Motion: that the king ride alone and find us a country. Carried. Motion: that we wait for him here. Carried, unanimously.', 'pale:read', { id: 'pale_court' });
L('pale_arches', 'The Singing Arches', 'Each arch was tuned to one voice. A child was given an arch at birth, and would stand under it and sing, and the stone would learn. They still know all the names. The wind is only asking.', 'pale:read', { id: 'pale_arches' });
L('pale_palace', 'A Notice by the Door', 'Guests are reminded that the mirrors are not for looking in. They are how the moon finds its way downstairs. Please leave them as you find them. Please do not turn them for fun. PLEASE.', 'pale:read', { id: 'pale_palace' });
L('pale_larder', 'The Larder Wall', 'Tally of stores, first winter: grain, oil, honey. Second winter: oil, honey. Third winter: honey. Below that, the same hand, very neat: "It is not so cold today. Everyone has agreed to lie down for a while."', 'pale:read', { id: 'pale_larder' });
L('pale_choir', 'The Choir', 'The last ball was held so that nobody would be alone. They danced until they were not cold any more. If you hear music in here, please do not tell them that it stopped.', 'pale:read', { id: 'pale_choir' });
L('pale_hunt', 'The King\'s Door', 'Scratched with an arrowhead: "I found it. South, past the sand, a green valley, nobody in it. I rode three horses dead to tell you. Why does nobody answer? I have blown the horn. I will blow it again."', 'pale:read', { id: 'pale_hunt' });
L('pale_huntsman_end', 'Aurel', 'He hunted whatever ran, because his people had been walking when he left them, and he thought that anything which moved might be one of them. Somebody should have told him sooner. Somebody was afraid to.', 'quest:completed', { id: 'pale_last_hunt' });
}
