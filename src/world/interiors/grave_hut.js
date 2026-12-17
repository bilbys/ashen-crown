// Sexton's Hut: Sexton Hale's one-room shack by the Hollowmere graveyard. Too many coffins for the space,
// shovels still muddy, and a lantern that burns with a pale grave-light he swears is just bad oil.
// Legend and def format: src/world/doors.js. Extra props: tools/make-interior-art-extra.js (assets/interior/extra/).
{
const STOVE = 0xff8a3a, CANDLE = 0xffa858, SOUL = 0x40e0c8, MOON = 0x6a80c0;
const X = (n) => `interior/extra/${n}`;
Object.assign(RR.ANIM_FPS, { [X('grave_lantern')]: 5 });
RR.interiors.grave_hut = {
  name: "Sexton's Hut",
  exitTo: { region: 'hollowmere', tx: 30, ty: 26 },
  light: { darkness: 0.86, color: 0x06060a },
  npcs: [{ id: 'gravekeeper', tx: 6.5, ty: 6 }],
  props: [
    // where Hale sleeps, eats and keeps warm
    { key: 'interior/cot', tx: 1, ty: 4, solid: true, sh: 24 },
    { key: 'interior/stove', tx: 3, ty: 3, solid: true, sh: 8, light: { radius: 48, color: STOVE, intensity: 0.85, flicker: 'fire', oy: 4 } },
    { key: 'interior/kettle', tx: 3, ty: 3, lift: 10, z: 2 },
    { key: X('skull_shelf'), tx: 5.5, ty: 2, flat: true, light: { radius: 22, color: CANDLE, intensity: 0.6, flicker: 'fire', oy: 22 } },
    { key: 'interior/table_round', tx: 3.5, ty: 8, solid: true, w: 2, sh: 10 },
    { key: 'interior/candle', tx: 3.5, ty: 8, lift: 14, z: 3, light: { radius: 36, color: CANDLE, intensity: 0.85, flicker: 'fire', oy: 8 } },
    { key: 'interior/chair', tx: 2, ty: 8 },
    { key: 'interior/bones', tx: 1, ty: 9 },
    // the trade: coffins on trestles, one still open, a lid against the wall
    { key: X('coffin_lid'), tx: 8, ty: 3 },
    { key: 'interior/coffin', tx: 9, ty: 6, solid: true, sh: 20 },
    { key: X('coffin_open'), tx: 11, ty: 6, solid: true, sh: 20 },
    { key: 'interior/candles', tx: 10, ty: 4, light: { radius: 30, color: CANDLE, intensity: 0.7, flicker: 'fire', oy: 8 } },
    { key: 'interior/tool_rack', tx: 12.5, ty: 3 },
    { key: X('shovels'), tx: 15, ty: 3, solid: true, sh: 6 },
    { key: X('headstones'), tx: 14.5, ty: 9, solid: true, w: 2, sh: 8 },
    { key: X('wheelbarrow'), tx: 11.5, ty: 9, solid: true, w: 2, sh: 8 },
    { key: 'interior/sack', tx: 15, ty: 6, solid: true },
    { key: 'interior/desk', tx: 5.5, ty: 9, solid: true, w: 2, sh: 8, label: 'Read the burial ledger', notes: [
      '"Brother Odo, drowned. Buried. Buried again. Third time, used the iron nails."',
      '"Unknown knight, ash-scarred, came in from the Bone Fields on his own two feet. Buried at his own request."',
      '"Row nine is empty. I did not empty it." - underlined three times.',
    ] },
    { key: X('grave_lantern'), tx: 7, ty: 9, z: 4, light: { radius: 40, color: SOUL, intensity: 0.75, flicker: 'magic', oy: 22 } },
    { key: X('cobweb'), tx: 6, ty: 3, flat: true, alpha: 0.75 },
    // a thin grey moon through two dirty panes
    ...[3, 12].map((tx) => ({ tx, ty: 1, light: { radius: 20, color: MOON, intensity: 0.35, oy: -4 } })),
  ],
  map: `
hhhhhhhhhhhhhhhhh
hhh[hhhhhhhh[hhhh
hhhhhhhhhhhhhhhhh
hfffffffffffffffh
hfffffffffffffffh
hfffffffffffffffh
hfffffffffffffffh
hfffffffffffffffh
hfffffffffffffffh
hfffffffffffffffh
hhhhhhhhphhhhhhhh
`,
};
}
