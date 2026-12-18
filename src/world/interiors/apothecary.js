// Nettle's Apothecary: Old Nettle's crooked shop at the south-west edge of Hollowmere. The front room is her
// counter and cauldron; through the gap in the partition is her ritual nook, with a rune circle painted on the boards.
// Legend and def format: src/world/doors.js. Extra props: tools/make-interior-art-extra.js (assets/interior/extra/).
{
const GREEN = 0x7ad040, CANDLE = 0xffa858, FIRE = 0xff9a4a, MOON = 0x6a80c0;
const X = (n) => `interior/extra/${n}`;
const candles = (tx, ty, o = {}) => ({ key: 'interior/candles', tx, ty, ...o, light: { radius: 34, color: CANDLE, intensity: 0.8, flicker: 'fire', oy: 8 } });
Object.assign(RR.ANIM_FPS, { [X('alembic')]: 5 });
RR.interiors.apothecary = {
  name: "Nettle's Apothecary",
  exitTo: { region: 'hollowmere', tx: 4, ty: 27 },
  light: { darkness: 0.84, color: 0x050a06 },
  npcs: [{ id: 'witch', tx: 9.5, ty: 4.4 }],
  props: [
    // the cauldron corner: flagstones, a green glow that never quite goes out
    { key: 'interior/cauldron', tx: 2.5, ty: 6, solid: true, sh: 8, light: { radius: 64, color: GREEN, intensity: 0.95, flicker: 'magic', oy: 8 } },
    { key: 'interior/coal', tx: 1, ty: 7 },
    { key: X('mushroom_basket'), tx: 1, ty: 4, solid: true },
    { key: 'interior/sack', tx: 4, ty: 4, solid: true },
    { key: X('cobweb'), tx: 1, ty: 3, flat: true, alpha: 0.8 },
    // the back wall: drying bundles, jars, a dripping alembic
    { key: X('drying_rack'), tx: 7, ty: 2, flat: true },
    { key: 'interior/herbs', tx: 14.5, ty: 2, flat: true },
    { key: X('alembic'), tx: 5, ty: 3, solid: true, sh: 8, light: { radius: 30, color: GREEN, intensity: 0.7, flicker: 'magic', oy: 14 } },
    { key: X('jar_shelf'), tx: 11.5, ty: 3, solid: true, w: 2, sh: 12 },
    // her counter
    { key: 'interior/counter', tx: 9.5, ty: 6, solid: true, w: 4, sh: 10 },
    { key: X('mortar'), tx: 8, ty: 6, lift: 16, z: 3 },
    { key: 'interior/candle', tx: 11, ty: 6, lift: 16, z: 3, light: { radius: 38, color: CANDLE, intensity: 0.85, flicker: 'fire', oy: 8 } },
    { key: 'interior/stool', tx: 9, ty: 4, z: -6 },
    // the shop floor
    { key: 'interior/table_round', tx: 4.5, ty: 10, solid: true, w: 2, sh: 10 },
    { key: X('scroll_pile'), tx: 4, ty: 10, lift: 12, z: 3 },
    { key: 'interior/chair', tx: 3, ty: 10 },
    { key: 'interior/potion_shelf', tx: 11.5, ty: 10, solid: true, w: 2, sh: 12 },
    { key: 'interior/barrel', tx: 1, ty: 11, solid: true }, { key: 'interior/crate', tx: 2, ty: 11, solid: true },
    { key: X('mushroom_basket'), tx: 10, ty: 11, solid: true },
    { key: 'interior/lantern', tx: 8, ty: 8, z: 120, light: { radius: 46, color: FIRE, intensity: 0.7, flicker: 'fire', oy: 6 } },
    // the ritual nook
    { key: X('rune_circle'), tx: 17.5, ty: 8, flat: true, light: { radius: 44, color: GREEN, intensity: 0.75, flicker: 'magic', oy: 16 },
      label: 'Look at the green circle', onUse: (s) => RR.Occult.circle(s) }, // Nettle's ritual (src/world/occult.js)
    candles(16, 6), candles(19, 9),
    { key: X('lectern'), tx: 19, ty: 4, solid: true, sh: 8, label: 'Read the spellbook', notes: [
      'In a spidery hand: "Wolfsbane for the wound, hemlock for the liar, and for the Crown... nothing grows that can mend it."',
      'A recipe, half burned: "Fen-lily, three drops of grave-salt, and the breath of someone who has died once already."',
      'The margin reads: "The bones in the Drowned Crypt hum when the moon is thin. Do not answer them."',
    ] },
    { key: X('cobweb'), tx: 14, ty: 3, flat: true, alpha: 0.8 },
    { key: 'interior/bones', tx: 19, ty: 11 },
    { key: X('jar_shelf'), tx: 16.5, ty: 11, solid: true, w: 2, sh: 12 },
    { key: 'interior/kettle', tx: 19, ty: 6, solid: true },
    // moonlight through the grimy windows
    ...[2, 9, 17].map((tx) => ({ tx, ty: 1, light: { radius: 20, color: MOON, intensity: 0.35, oy: -4 } })),
  ],
  map: `
hhhhhhhhhhhhhhhhhhhhh
hh[hhhhhh[hhhhhhh[hhh
h]]hhhhhhhhhhhhh]]hhh
hllllffffffffhffffffh
hllllffffffffhffffffh
hllllffffffffhffffffh
hllllffffffffhffffffh
hfffffffffffffffffffh
hffffffoooffffffffffh
hffffffooofffhffffffh
hffffffooofffhffffffh
hffffffffffffhffffffh
hhhhhhhhphhhhhhhhhhhh
`,
};
}
