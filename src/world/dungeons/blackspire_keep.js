// Blackspire Keep: the Hollow King's fortress on Blackspire. Corrupted Isildur (I) waits on the Ashen Throne.
// The gate stays sealed until the player carries the Sigil of the Crown (dropped by the Ash Knight); see RR.spawners.dungeon.
// Route: gatehouse (bottom) -> courtyard -> great hall -> throne room arena (top). Barracks west, armory east.
// Secrets: a cracked wall in the gatehouse opens the old crypt, a flooded passage that comes up behind a fake wall
// in the barracks (a shortcut past the courtyard); a fake wall in the armory hides the King's Treasury.
// Legend: & wall, @ floor, : carpet, ; flooded floor, > bunk, ? pillar, t torch, % brazier, < exit stairs,
// G fake wall, Q cracked wall, ! hidden cache, I Corrupted Isildur, U blight knight.
RR.dungeons.blackspire_keep = {
  name: 'Blackspire Keep',
  tier: 4,
  packs: { chance: 0.5, max: 3, lone: 3.5, job: 'censer_bearer' }, // foes in groups (RR.Packs.planFor)
  ambient: 'ember',
  darkness: 0.9,
  windows: true,
  key: 'sigil_crown',
  sealed: "The gate is bound by the Crown's sigil.",
  exit: { region: 'blackspire' }, // the door position is read from the Blackspire map at runtime
  secrets: [
    { id: 'kings_treasury', name: "The King's Treasury", tx: 43, ty: 9, loot: ['hollow_king_helm'], gold: 220 },
    { id: 'keep_crypt', name: 'Crypt of the Kingsguard', tx: 2, ty: 29, loot: ['hollow_king_boots'], gold: 120 },
  ],
  decor: [
    { key: 'keep/ashen_throne', tx: 23.5, ty: 3, light: { radius: 90, color: 0xc03030, intensity: 0.85, flicker: 'magic', oy: -38 } },
    { key: 'dungeon/props/seal_crown', tx: 23.5, ty: 7, flat: true },
    { key: 'dungeon/props/crown_relief', tx: 23.5, ty: 1 },
    { key: 'dungeon/props/chain_big', tx: 18.5, ty: 1 }, { key: 'dungeon/props/chain', tx: 28, ty: 1 },
    ...[12, 16, 31, 35].map((tx) => ({ key: 'keep/banner_hollow', tx, ty: 1 })),
    ...[8, 16, 31, 39].map((tx) => ({ key: 'keep/banner_hollow', tx, ty: 22 })),
    ...[10, 17, 30, 37].map((tx) => ({ key: 'keep/fallen_statue', tx, ty: 25 })),
  ],
  map: `
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&t&&&&&t&&&&&&t&&&&&t&&&&&&&&&&&&&&
&&&&&&&&&&%@@@@@@@@@@@@@@@@@@@@@@@@@@%&&&&&&&&&&
&&&&&&&&&&@?@@@@@@@@@@::::@@@@@@@@@@?@&&&&&&&&&&
&&&&&&&&&&@@@@@@@@@@@@:I::@@@@@@@@@@@@&&&&&&&&&&
&&&&&&&&&&@@@@@@@@@@@@::::@@@@@@@@@@@@&&&&&&&&&&
&&&&&&&&&&@?@@@@@@@@@@::::@@@@@@@@@@?@&&&&&&&&&&
&&&&&&&&&&@@@@@@@@@@@@::::@@@@@@@@@@@@&&&&&&&&&&
&&&&&&&&&&@@@@@@@@@@@@::::@@@@@@@@@@@@&&%@@@@@&&
&&&&&&&&&&@?@@@@@@@@@@::::@@@@@@@@@@?@&&@@@!@@&&
&&&&&&&&&&@@@@@@@@@@@@::::@@@@@@@@@@@@&&@@@@@@&&
&&&&&&&&&&%@@@@@@@@@@@::::@@@@@@@@@@@%&&@@@@@@&&
&&&&&&&&&&&&&&&&&&&&&&::::&&&&&&&&&&&&&&@@@@@@&&
&&&&&&&&t&&&&&&&&@@@@@::::@@@@@&&&&&&&t&&&G&&&&&
&&@@@@@@@@@@N@&&&@?@@@::::@@@?@&&&@@@@@@@@@@@@&&
&&@>>@>>@>>@@@&&t@@@U@::::@@@@@t&&@@??@@@@??@@&&
&&@@@@@@@@@@@@&&&@@@@@::::@@@@@&&&@@@@@@@@@@@@&&
&&@@@k@@@@@q@@@@@@?@@@::::@@@?@@@@@@@@@@U@@@@@&&
&&@@@@@@@@@@@@&&&@@@@@::::@U@@@&&&@@@@@@@@@@@@&&
&&@>>@>>@>>@@@&&t@@@@@::j:@@@@@t&&@@??@@@@??@@&&
&&@@@@@@@@@@@@&&&@?@@@::::@@@?@&&&@@@@@@@@@@N@&&
&&&G&&&&&&&&&&&&&@@@@@::::@@@@@&&&&&&&&&&&&&&&&&
&&;;&&&&&&&&t&&&&&&&t&::::&t&&&&&&&t&&&&&&&&&&&&
&&;;&&%@@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@@%&&&&&&
&&;;&&@@@@@@@@@@@@@@q@::::@@@@@@@@@@@@@k@@&&&&&&
&&;j&&@@@@?@@@@@@?@@@@::::@@@@?@@@@@@?@@@@&&&&&&
&&;;&&@@@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@@@&&&&&&
&&;;&&@@@@@@@U@@@@@@@@::::@@@@@@@@U@@@@@@@&&&&&&
&&@@%&@@@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@@@&&&&&&
&&!@@&@@@@?@@@@@@?@@@@::::@@@@?@@@@@@?@@@@&&&&&&
&&@@@&@@j@@@@@@@@@@@@@::::@@q@@@@@@@@@@@N@&&&&&&
&&@@@&%@@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@@%&&&&&&
&&;;&&&&&&&&&&&&&&&@k@::::@k@&&&&&&&&&&&&&&&&&&&
&&;;&&&&&&&&&&&&&&&?@@::::@@?&&&&&&&&&&&&&&&&&&&
&&;;&&&&&&&&&&&&&&t@@@::::@@@t&&&&&&&&&&&&&&&&&&
&&&;;;;;u;;;;;;;;;Q@@@::::@@@&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&?@@::::@@?&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&@@@::::@@@&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&t<<t&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
`,
};
