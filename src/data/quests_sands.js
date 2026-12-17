// SANDS quests and lore: the caravan camp of the Hollow Sea. Shape: src/data/quests.js. Dialogue and choices: dialogue_sands.js.
// Flags the choices leave behind (used by dialogue and by the world):
//   sands_truth_told / sands_truth_kept     Tamar knows, or does not, why the rear guard was left
//   sands_well_open / sands_well_sealed     who may drink at the Well of Names
//   sands_names_carved / sands_names_burned what became of the names on the third floor
//   sands_bell_hung                         the camp's safe ground grows (sands_hollow_sea.js)
//   sands_bell_broken                       crypt foes have 15% less health (endless_crypt.js)
{
const done = (q) => ({ quest: q, is: 'done' });
const R = 'hollow_sea', at = (place) => ({ region: R, place });
const defs = {
  sands_ledger: {
    title: 'Nine Wagons', giver: 'caravan_master', turnIn: 'caravan_master', region: R,
    summary: 'Ishra Vane lost a wagon at the Ribs. She wants its ledger more than its cargo.',
    journal: 'Ten wagons went into the Hollow Sea and nine came out. Ishra Vane says the tenth is at the Ribs, and that the ledger inside is worth more to her than the salt. She did not say why. She did say the dead there used to be her guards.',
    journalDone: 'The last page of the ledger was a list of six names: the rear guard, told to hold the Ribs while the caravan moved on. Nobody went back to tell them they could stop.',
    steps: [
      { type: 'place', place: 'the_ribs', text: 'Find the Ribs, in the south-west of the Hollow Sea', target: at('the_ribs') },
      { type: 'flag', flag: 'sands_ledger_found', text: 'Search the lost wagon', target: { region: R, tx: 9, ty: 23 } },
      { type: 'kill', enemy: 'sand_husk', region: R, count: 4, text: 'Relieve the husks of their watch', target: at('the_ribs') },
    ],
    rewards: { gold: 180, take: { caravan_ledger: 1 }, items: { potion_health_greater: 2 } },
  },
  sands_well: {
    title: 'Something in the Water', giver: 'sands_water', turnIn: 'sands_water', region: R,
    summary: 'Old Nahl\'s well tastes of worm.',
    journal: 'Nahl has sold water from the Well of Names for thirty years. This month it started moving. Burrowers drink from below, he says, and they do not wipe their mouths. He wants three dead, and then he wants an opinion.',
    journalDone: 'The well runs clear again. It is the only one for four days in any direction, and I decided who gets to drink from it.',
    steps: [
      { type: 'place', place: 'well_of_names', text: 'Look at the Well of Names', target: at('well_of_names') },
      { type: 'kill', enemy: ['dune_burrower', 'dune_matriarch'], region: R, count: 3, text: 'Kill dune burrowers', target: at('well_of_names') },
    ],
    rewards: { gold: 140, items: { spiced_water: 3 } },
  },
  sands_names: {
    title: 'The Third Floor', giver: 'sands_scholar', turnIn: 'sands_scholar', region: R,
    summary: 'Fenn Quill wants what is written on the third floor of a crypt that is never the same twice.',
    journal: 'Fenn Quill has mapped the Endless Crypt eleven times and drawn eleven different crypts. Only the third floor\'s names stay put, whatever walls they are on. Fenn is too old for stairs. I have been asked to go down, read them, and come back up, in that order.',
    journalDone: 'They were the names of the drowned kingdom: everyone who was in the palace when the ash came in. Somebody had been adding to the list.',
    steps: [
      { type: 'place', place: 'buried_court', text: 'Find the Buried Court, in the north-west', target: at('buried_court') },
      { type: 'flag', flag: 'crypt_floor_3', text: 'Read the names on the crypt\'s third floor', target: at('endless_crypt') },
    ],
    rewards: { gold: 220, items: { scroll_return: 2 } },
  },
  sands_bell: {
    title: 'The Bell Below', giver: 'sands_guard', turnIn: 'sands_guard', region: R, requires: done('sands_ledger'),
    summary: 'A bell rings under the desert, and the dead get up for it. Tamar wants it silent.',
    journal: 'Every fifth floor of the Endless Crypt has a Warden, and the Warden has a bell. Tamar\'s brother was in the rear guard. He was dead two days when he heard it and got up. She wants the bell, and she wants two grave seals for the two graves she means to dig properly.',
    journalDone: 'I carried the Warden\'s bell up out of the crypt. It weighs less than it should. Tamar gave me her brother\'s boots, because he would not be needing to walk any more.',
    steps: [
      { type: 'flag', flag: 'sands_warden_slain', text: 'Kill the Crypt Warden on the fifth floor', target: at('endless_crypt') },
      { type: 'collect', items: { grave_seal: 2 }, text: 'Bring two grave seals from the crypt\'s marked dead', target: at('endless_crypt') },
    ],
    rewards: { gold: 350, take: { grave_seal: 2 }, items: { dunestalker_boots: 1 } },
  },
};
Object.entries(defs).forEach(([id, d]) => { RR.QUEST_DEFS[id] = { id, ...d, objectives: d.steps }; });

const L = (id, title, text, event, match) => { RR.LORE[id] = { group: 'The Hollow Sea', title, text, unlock: { event, match } }; };
L('sands_sea', 'The Hollow Sea', 'There was a kingdom here with a lake in the middle of it. When the Crown broke, the sky came down as ash for forty days and filled the lake, then the streets, then the rooms. It is called a sea because it still has tides. Things surface.', 'region:enter', { id: 'hollow_sea' });
L('sands_ribs', 'The Ribs', 'Nobody agrees what it was. Too big for a dragon, say the people who have opinions about dragons. The caravans camp inside it only once. The wind through the bones sounds like somebody being patient.', 'place:discovered', { id: 'the_ribs' });
L('sands_crypt', 'The Endless Crypt', 'The last king of the Hollow Sea ordered a tomb deep enough that grief could not find him. The masons were never told to stop. They died, and were not told that either. Each night the rooms are taken down and built again, a little further on.', 'place:discovered', { id: 'endless_crypt' });
L('sands_warden', 'The Crypt Warden', 'A jailer, not a guard. The bell is how it counts: one stroke for each of the dead, and it begins again if one is missing. It is never finished, because you keep leaving.', 'crypt:floor', { floor: 5 });
L('sands_tenth', 'The Tenth Floor', 'Scratched beside the stair, in a mason\'s hand: "We asked the king how deep. He said, until I cannot hear her. We are past the place where I can hear anything. He says he still can."', 'crypt:floor', { floor: 10 });
L('sands_rearguard', 'The Rear Guard', 'Six names on a page of cargo: Oren, Sul, Little Hask, Big Hask, Dima, and Yusuf Tamarsson, who signed for all of them because he had the best handwriting.', 'quest:completed', { id: 'sands_ledger' });
L('sands_fifth', 'The Fifth Grave', 'Four thieves robbed the king\'s funeral and hid the takings in four places. The fifth kept watch, and was buried with the watch still in his hand. The worm found him first. She has been sitting on him since, the way a hen would.', 'secret:found', { id: 'sands_fifth_grave' });
}
