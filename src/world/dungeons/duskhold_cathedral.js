// Duskhold Cathedral: a burnt cathedral under the Bone Fields. The Ash Knight (O) guards Duskreaver (L).
// Legend: & wall, @ floor, : carpet, > pew, ? pillar, t torch, % brazier, < exit stairs.
// Secrets: a fake wall (G) south of the west chapel hides the Hidden Chantry; a cracked wall (Q) in the south
// wall of the east hall opens the Bell Ossuary.
// Stained-glass windows are added automatically on walls facing the floor (windows: true).
RR.dungeons.duskhold_cathedral = {
  name: 'Duskhold Cathedral',
  ambient: 'ash',
  darkness: 0.84,
  tier: 3,
  packs: { chance: 0.5, max: 3, lone: 3.5, job: 'bone_pavise' }, // foes in groups (RR.Packs.planFor)
  secrets: [
    { id: 'hidden_chantry', name: 'Hidden Chantry', tx: 6, ty: 11, loot: ['bonewright_chest'], gold: 150 },
    { id: 'bell_ossuary', name: 'Bell Ossuary', tx: 36, ty: 24, loot: ['bonewright_gloves'], gold: 90 },
  ],
  windows: true,
  decor: [ // the apse: a rose window between two swordbearing angels, over the eclipse of the order
    { key: 'dungeon/props/seal_dusk', tx: 21.5, ty: 5, flat: true },
    { key: 'dungeon/props/rose_window', tx: 21.5, ty: 1, light: { radius: 80, color: 0x9a8aff, intensity: 0.8, flicker: 'magic', oy: 20 } },
    ...[15.5, 26.5].map((tx) => ({ key: 'dungeon/props/angel', tx, ty: 1 })),
    ...[11, 18, 24, 31].map((tx) => ({ key: 'dungeon/props/banner_dusk', tx, ty: 1 })),
  ],
  // key: 'cathedral_key', // uncomment to lock the door until the player carries this item
  exit: { region: 'bone_fields' }, // next to the region's D door (read at runtime)
  map: `
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&%@@@@@?@@@@@@@@@@?@@@@@%&&t&&&&t&&
&&&&&&&&&&@@?@@@@@@@@@@@@@@@@@@?@@&&@@@@@@&&
&&&&&&&&&&@@@@@@@@::::::::@@@@@@@@&&@@@@@@&&
&&&&&&&&&&@@@@@@@@:::O::::@@@@@@@@@@@@@@L@&&
&&&&&&&&&&@@@@@@@@::::::::@@@@@@@@&&@@@@@@&&
&&&&&&&&&&@@?@@@@@@@@@@@@@@@@@@?@@&&@@@@@@&&
&&&&&&&&&&%@@@@@@@@::::::@@@@@@@@%&&%&&&&%&&
&&&&&&&&&&&&&&&&&&&::::::&&&&&&&&&&&&&&&&&&&
&&&@@@@@%&&&&@@@@@@@::::@@@@@@@&&&&&&&&&&&&&
&&&@@@!@@&&&&?@@@@@@::::@@@@@S?&&&&&&&&&&&&&
&&&@@@@@@&&&&@@>>>>@::::@>>>>@@&&&&&&&&&&&&&
&&&&G&t&&&&&&@k@@@@@::::@@@@@@@&&&&&&t&&&&&&
&&&%@@@@@@@&&@@>>>>@::::j>>>>@@&&@@@@@@@%&&&
&&&@@@q@@@@&&?@@@@@@::::@@@@@@?&&@@k@@@@@&&&
&&&@@::::@@&&@@>>>>@::::@>>>>@@&&@@@@@@@@&&&
&&&@@::::@@@@@@@@@@@::::@@@@@@@@@@@@@@N$@&&&
&&&@N::::@@@@@@>>>>j::::@>>>>@@@@@@@@@@@@&&&
&&&@@::::@@&&?@@@@@@::::@@@@@@?&&@@@@@q@@&&&
&&&@@@@@@j@&&@@>>>>@::::@>>>>@@&&@y@@@@@@&&&
&&&%@@@@@@@&&@@@@@@@::::@@@@@q@&&@@@@@@@%&&&
&&&&&&&&&&&&&@@>>>>@::y:@>>>>@@&&&&&Q&&&&&&&
&&&&&&&&&&&&&?@@@@@@::::@@@@@@?&&&%@@@@&&&&&
&&&&&&&&&&&&&@@>>>>@::::@>>>>@@&&&@@!@@&&&&&
&&&&&&&&&&&&&@q@@@@@::::@@@@@@@&&&@@@@j&&&&&
&&&&&&&&&&&&&@@>>>>@::::@>>>>@@&&&&&&&&&&&&&
&&&&&&&&&&&&&?@@@@@@::::@@@@@@?&&&&&&&&&&&&&
&&&&&&&&&&&&&@@@@@@@::::@@@@@@@&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&%@@@::::@@@%&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&@@@@::::@@@@&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&@@k@::::@k@@&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&@@@@::::@@@@&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&@@@@::::@@@@&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&t&<<&t&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
`,
};
