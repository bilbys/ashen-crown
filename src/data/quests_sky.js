// Act VI, "The Empyrean": part three of the story. Starts by itself when Vael is dead and the light stands in Lantern Square.
//   mq6_light -> mq6_beacons (the Hanging Isles) -> mq6_warden (the Storm Citadel) -> mq6_king (the Sun Throne, last boss)
// The flags are set by src/world/sky.js: sky_seen_<land>, sky_beacon_<west|east|north>, sky_beacons.
(() => {
if (!RR.QUEST_DEFS) return;
const done = (q) => ({ quest: q, is: 'done' });
const beam = { region: 'hollowmere', tx: 28, ty: 19 }; // the same tile as RR.Sky.BEAM
const quest = (o) => ({ main: true, act: 6, auto: true, giver: 'priest', turnIn: null, region: 'hollowmere', ...o });

Object.assign(RR.QUEST_DEFS, {
  mq6_light: quest({
    title: 'The Light Goes Up', requires: { flag: 'under_done' },
    summary: 'Where the fire went down, a thread of light now climbs into the clouds.',
    journal: 'When Vael went out, his light did not die. It went up. There is a column of it standing in Lantern Square, and it does not reach the sky so much as go into it. Aldric says there was a city up there once. Aldric says a lot of things.',
    journalDone: 'There is a sky above the sky, and it is raining in it.',
    steps: [{ type: 'flag', flag: 'sky_seen_sky_isles', text: 'Climb the light in Lantern Square', target: beam }],
    rewards: { gold: 800, items: { potion_health_greater: 3 } },
  }),
  mq6_beacons: quest({
    title: 'Three Beacons', requires: done('mq6_light'),
    summary: 'Three dark beacons hold the gate of the Storm Citadel.',
    journal: 'The isles hang on nothing, and the bridges between them are older than Hollowmere. The wind comes in gusts: when the air streaks, find stone behind you or raise a shield. Three beacons stand dark on the far isles. The gate will not open until all three burn.',
    journalDone: 'Three fires on three islands. From the gate, they look like a crown.',
    steps: [
      { type: 'flag', flag: 'sky_beacons', text: 'Light the beacons on the west, east and north isles', target: beam },
      { type: 'flag', flag: 'sky_seen_sky_citadel', text: 'Go through the gate to the Storm Citadel', target: beam },
    ],
    rewards: { gold: 1400, items: { potion_health_greater: 3, frost_shard: 4 } },
  }),
  mq6_warden: quest({
    title: 'The Tempest Warden', requires: done('mq6_beacons'),
    summary: 'Caelis, the Gale Warden, holds the way to the throne.',
    journal: 'The citadel bristles with rods of old brass, and the lightning goes to them like dogs to a whistle. Stay clear of the rings. The Warden waits in the keep. He was set at the door a thousand years ago and has not been told to stop.',
    journalDone: 'He knelt at the end. I think he was glad someone finally came up the stairs.',
    steps: [
      { type: 'boss', boss: 'sky_tempest', text: 'Defeat Caelis, the Gale Warden, in the keep of the Storm Citadel', target: beam },
      { type: 'flag', flag: 'sky_seen_sky_throne', text: 'Take the gate behind the keep', target: beam },
    ],
    rewards: { gold: 2200, items: { potion_soul: 2, rune_stone: 2 } },
  }),
  mq6_king: quest({
    title: 'The Sun-Crowned King', requires: done('mq6_warden'),
    summary: 'On the last isle the first king waits in his own rain.',
    journal: 'The first king asked the dark for a light that would never go out. When he saw what it cost, he climbed as high as there was and pulled every storm in the world over his head to hide it. He is still up there. He is still wet.',
    journalDone: 'The rain stopped. Below the isles there was the whole world, and it was morning in all of it.',
    steps: [{ type: 'boss', boss: 'sky_king', text: 'Defeat Solenne, the Sun-Crowned King, on the Sun Throne', target: beam }],
    rewards: { gold: 6000, items: { potion_soul: 3 } },
  }),
});
Object.entries(RR.QUEST_DEFS).forEach(([id, d]) => { d.id = id; });
if (RR.QUEST_ACTS) RR.QUEST_ACTS[6] = { title: 'Act VI: The Empyrean', blurb: 'Vael\'s light went up, not out. Above the clouds an old king keeps it, and it is always noon.' };
if (RR.REP_QUESTS) Object.assign(RR.REP_QUESTS, { mq6_light: { hollowmere: 4 }, mq6_beacons: { hollowmere: 6, hunters: 6 }, mq6_warden: { hollowmere: 8, hunters: 8 }, mq6_king: { hollowmere: 20, hunters: 15 } });
})();
