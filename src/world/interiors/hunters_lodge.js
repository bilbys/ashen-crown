// Hunter's Lodge: Kaela's log lodge high in Frostfang. A stone fire pit in the middle of the floor (a bonfire: the
// only warm place to rest in the peaks), furs everywhere, trophies on the walls and snow piling on the sills.
// Legend and def format: src/world/doors.js. Extra props: tools/make-interior-art-extra.js (assets/interior/extra/).
{
const FIRE = 0xff8a3a, CANDLE = 0xffa858, SNOW = 0x8ab0e8;
const X = (n) => `interior/extra/${n}`;
Object.assign(RR.ANIM_FPS, { [X('fire_pit')]: 8 });
RR.interiors.hunters_lodge = {
  name: "Hunter's Lodge",
  exitTo: { region: 'frostfang', tx: 39, ty: 12 },
  light: { darkness: 0.82, color: 0x060710 },
  npcs: [{ id: 'huntress', tx: 13.5, ty: 8 }],
  props: [
    // the fire pit (the B bonfire burns inside the stone ring)
    { key: X('fire_pit'), tx: 10, ty: 7, z: -14, solid: true, w: 2, sh: 10, light: { radius: 96, color: FIRE, intensity: 1, flicker: 'fire', oy: 10 } },
    { key: X('bear_rug'), tx: 6, ty: 9, flat: true },
    { key: X('bear_rug'), tx: 15, ty: 6, flat: true, flip: true },
    { key: 'interior/stool', tx: 8, ty: 7 }, { key: 'interior/stool', tx: 12, ty: 6 },
    { key: 'interior/kettle', tx: 12, ty: 8, solid: true },
    // trophies and the tools of the trade
    { key: X('elk_head'), tx: 10, ty: 2, flat: true, label: 'Look at the trophy', notes: [
      'A brass tag on the plaque: "Old Greymantle. Took three winters and two of my arrows to bring down. - K."',
      'Someone has hung a tiny wreath of pine on one antler. It is fresh.',
    ] },
    { key: 'interior/antlers', tx: 5, ty: 2, flat: true }, { key: 'interior/antlers', tx: 15, ty: 2, flat: true },
    { key: X('meat_hooks'), tx: 7, ty: 2, flat: true }, { key: X('meat_hooks'), tx: 13.5, ty: 2, flat: true },
    { key: X('pelt_rack'), tx: 1.5, ty: 3, solid: true, w: 2, sh: 8 },
    { key: X('bow_rack'), tx: 19.5, ty: 3, solid: true, w: 2, sh: 8 },
    { key: X('snowshoes'), tx: 17, ty: 3, solid: true, sh: 6 },
    { key: 'interior/weapon_rack', tx: 1.5, ty: 7, solid: true, w: 2, sh: 8 },
    // Kaela's corner: bunk, table, maps of the passes
    { key: 'interior/cot', tx: 20, ty: 7, solid: true, sh: 24 },
    { key: 'interior/candles', tx: 20, ty: 12, light: { radius: 34, color: CANDLE, intensity: 0.8, flicker: 'fire', oy: 8 } },
    { key: 'interior/table_round', tx: 17.5, ty: 10, solid: true, w: 2, sh: 10 },
    { key: 'interior/candle', tx: 17.5, ty: 10, lift: 14, z: 3, light: { radius: 38, color: CANDLE, intensity: 0.85, flicker: 'fire', oy: 8 } },
    { key: 'interior/chair', tx: 16, ty: 10 },
    { key: X('scroll_pile'), tx: 18, ty: 10, lift: 12, z: 3, label: "Read Kaela's notes", notes: [
      '"Wolves gone quiet north of the ridge. Something bigger moved in. Tracks like a man in armour, but far too deep."',
      '"The Rimeheart altar hums at dawn. The snow around it never melts, and never drifts."',
      '"Saw lights in Blackspire again. Not campfires. Too red, too still."',
    ] },
    // firewood, stores and the cold by the door
    { key: X('log_pile'), tx: 3.5, ty: 12, solid: true, w: 2, sh: 8 },
    { key: X('log_pile'), tx: 5.5, ty: 12, solid: true, w: 2, sh: 8 },
    { key: 'interior/barrel', tx: 14, ty: 12, solid: true }, { key: 'interior/sack', tx: 15, ty: 12, solid: true },
    { key: 'interior/crate', tx: 20, ty: 3, solid: true },
    { key: 'interior/lantern', tx: 16, ty: 4, z: 120, light: { radius: 40, color: FIRE, intensity: 0.6, flicker: 'fire', oy: 6 } },
    { key: 'interior/lantern', tx: 5, ty: 5, z: 120, light: { radius: 44, color: FIRE, intensity: 0.7, flicker: 'fire', oy: 6 } },
    // frosted windows: snow on the sills and a cold blue spill of light
    ...[3, 18].flatMap((tx) => [
      { key: X('window_snow'), tx, ty: 1, flat: true },
      { tx, ty: 1, light: { radius: 26, color: SNOW, intensity: 0.5, oy: -4 } },
    ]),
  ],
  map: `
hhhhhhhhhhhhhhhhhhhhhh
hhh[hhhhhhhhhhhhhh[hhh
hhhhhhhhhhhhhhhhhhhhhh
hffffffffffffffffffffh
hffffffffffffffffffffh
hffffffffffffffffffffh
hffffffffffffffffffffh
hfffffffffBffffffffffh
hffffffffffffffffffffh
hffffffffffffffffffffh
hffffffffffffffffffffh
hffffffffffffffffffffh
hffffffffffffffffffffh
hhhhhhhhhhphhhhhhhhhhh
`,
};
}
