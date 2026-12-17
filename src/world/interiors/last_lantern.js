// The Last Lantern: Hollowmere's tavern, the hub and where a new game wakes. Two rooms: the hall (hearth, bar,
// notice board) and the back room (beds, kegs). Legend and def format: src/world/doors.js.
{
const C_FIRE = 0xff8a3a, C_CANDLE = 0xffa858;
const candle = (tx, ty, lift = 12, r = 34) => ({ key: 'interior/candle', tx, ty, lift, z: 3, light: { radius: r, color: C_CANDLE, intensity: 0.85, flicker: 'fire', oy: 8 } });
RR.interiors.last_lantern = {
  name: 'The Last Lantern',
  exitTo: { region: 'hollowmere', tx: 15, ty: 10 },
  light: { darkness: 0.8, color: 0x0b0508 },
  wake: { tx: 23, ty: 6 },
  npcs: [
    { id: 'barkeep', tx: 15, ty: 5.5 },
    { id: 'bard', tx: 8, ty: 4 },
    { id: 'patron_old_tom', tx: 2, ty: 8.4 },
    { id: 'patron_widow_kess', tx: 17.4, ty: 10.2 },
  ],
  props: [
    // hall: the hearth (the B bonfire burns in its opening) and its rug
    { key: 'interior/hearth', tx: 5, ty: 3, z: -16 },
    { key: 'interior/notice_board', tx: 10.5, ty: 2, label: 'Read the notices', notes: [
      'WANTED: strong arms to clear the east road of the risen dead. Ask Maren at the bar.',
      'By order of Reeve Aldric: the gates close at dusk. The Lantern does not.',
      'Mother Ysolde begs the curious to stop knocking on the north wall of the chapel.',
      'Ashforge Smithy buys old steel and pays fair. - Brann',
      'A sailor swears the Drowned Light still burns on the Sunken Coast. Nobody believes him.',
    ] },
    { key: 'interior/lantern', tx: 1, ty: 2, light: { radius: 46, color: C_FIRE, intensity: 0.8, flicker: 'fire', oy: 6 } },
    { key: 'interior/lantern', tx: 13, ty: 2, light: { radius: 44, color: C_FIRE, intensity: 0.8, flicker: 'fire', oy: 6 } },
    { key: 'interior/lantern', tx: 17, ty: 6, z: 200, lift: 40, light: { radius: 58, color: C_FIRE, intensity: 0.9, flicker: 'fire', oy: 6 } },
    { key: 'interior/lantern', tx: 9, ty: 10, z: 200, lift: 40, light: { radius: 50, color: C_FIRE, intensity: 0.75, flicker: 'fire', oy: 6 } },
    // the bar
    { key: 'interior/bar_counter_v', tx: 12, ty: 5, solid: true, sh: 46 },
    { key: 'interior/bar_counter', tx: 15.5, ty: 6, z: -20, solid: true, w: 6, sh: 7 },
    { key: 'interior/keg_rack', tx: 18.5, ty: 4, solid: true, w: 2, sh: 12 },
    { key: 'interior/barrel', tx: 13, ty: 3, solid: true },
    { key: 'interior/candles', tx: 13.2, ty: 6, lift: 18, z: 4, light: { radius: 40, color: C_CANDLE, intensity: 0.9, flicker: 'fire', oy: 8 } },
    { key: 'interior/stool', tx: 14, ty: 7 }, { key: 'interior/stool', tx: 16, ty: 7 }, { key: 'interior/stool', tx: 18, ty: 7 },
    // tables
    { key: 'interior/table_round', tx: 3.5, ty: 9, solid: true, w: 2, sh: 10 },
    candle(3.5, 9, 14),
    { key: 'interior/stool', tx: 2, ty: 10 }, { key: 'interior/stool', tx: 5, ty: 9 },
    { key: 'interior/table_round', tx: 15.5, ty: 10, solid: true, w: 2, sh: 10 },
    candle(15.5, 10, 14),
    { key: 'interior/stool', tx: 14, ty: 11 }, { key: 'interior/stool', tx: 17, ty: 11 },
    { key: 'interior/table_long', tx: 8.5, ty: 11, solid: true, w: 3, sh: 10 },
    candle(9, 11, 12),
    { key: 'interior/bench', tx: 8.5, ty: 12, solid: true, w: 2, sh: 6 },
    { key: 'interior/table_round', tx: 4.5, ty: 13, solid: true, w: 2, sh: 10 },
    { key: 'interior/stool', tx: 3, ty: 14 }, { key: 'interior/stool', tx: 6, ty: 13 },
    { key: 'interior/post', tx: 12, ty: 9, solid: true, sh: 6 },
    { key: 'interior/barrel', tx: 1, ty: 15, solid: true }, { key: 'interior/barrel', tx: 19, ty: 15, solid: true },
    { key: 'interior/crate', tx: 18, ty: 15, solid: true },
    // back room: where the wanderer wakes
    { key: 'interior/bed', tx: 22, ty: 4, solid: true, sh: 24 },
    { key: 'interior/bed', tx: 24, ty: 4, solid: true, sh: 24 },
    { key: 'interior/table_round', tx: 25.5, ty: 9, solid: true, w: 2, sh: 10 },
    candle(25.5, 9, 14, 40),
    { key: 'interior/chair', tx: 24, ty: 9 },
    { key: 'interior/keg_rack', tx: 27.5, ty: 4, solid: true, w: 2, sh: 12 },
    { key: 'interior/barrel', tx: 28, ty: 7, solid: true }, { key: 'interior/barrel', tx: 28, ty: 8, solid: true },
    { key: 'interior/crate', tx: 21, ty: 15, solid: true }, { key: 'interior/crate', tx: 22, ty: 15, solid: true },
    { key: 'interior/sack', tx: 27, ty: 15, solid: true }, { key: 'interior/sack', tx: 28, ty: 14, solid: true },
    { key: 'interior/lantern', tx: 26, ty: 2, light: { radius: 40, color: C_FIRE, intensity: 0.7, flicker: 'fire', oy: 6 } },
    // cold moonlight through the windows
    ...[2, 8, 16, 24].map((tx) => ({ tx, ty: 1, light: { radius: 22, color: 0x6a80c0, intensity: 0.4, oy: -4 } })),
  ],
  map: `
hhhhhhhhhhhhhhhhhhhhhhhhhhhhhh
hh[hhhhh[hhhhhhh[hhhhhhh[hhhhh
hhhhhhhhhhhhh]]]]]]hhhhhhh]]hh
hffffBffffffffffffffhffffffffh
hffoooooffffffffffffhffffffffh
hffoooooffffffffffffhffffffffh
hffoooooffffffffffffhffffffffh
hfffffffffffffffffffhffffffffh
hfffffffffffffffffffhffffffffh
hffffffffffffffffffffffffffffh
hffffffooooffffffffffffffffffh
hffffffoooofffffffffhffffffffh
hffffffoooofffffffffhffffffffh
hfffffffffffffffffffhffffffffh
hfffffffffffffffffffhffffffffh
hfffffffffffffffffffhffffffffh
hhhhhhhhhphhhhhhhhhhhhhhhhhhhh
`,
};

// A new game wakes here (used by the character creator and the menu). returnTo: just outside the tavern door.
{
  const d = RR.regions.hollowmere?.doors?.find((x) => x.interior === 'last_lantern');
  RR.NEW_GAME_START = { scene: 'Interior', data: { id: 'last_lantern', returnTo: d ? RR.doorWorldPos('hollowmere', d.tx, d.ty) : null } };
}
}
