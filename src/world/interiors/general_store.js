// Marrow's Goods: Pell Marrow's general store. Legend: src/world/doors.js.
RR.interiors.general_store = {
  name: "Marrow's Goods",
  exitTo: { region: 'hollowmere', tx: 12, ty: 23 },
  light: { darkness: 0.78, color: 0x0a0608 },
  npcs: [{ id: 'merchant', tx: 8, ty: 4.5 }],
  props: [
    { key: 'interior/counter', tx: 7.5, ty: 5, z: -20, solid: true, w: 4, sh: 8 },
    { key: 'interior/candle', tx: 10, ty: 5, lift: 16, z: 3, light: { radius: 40, color: 0xffa858, intensity: 0.9, flicker: 'fire', oy: 8 } },
    { key: 'interior/goods_shelf', tx: 5.5, ty: 3, solid: true, w: 2, sh: 12 },
    { key: 'interior/goods_shelf', tx: 11.5, ty: 3, solid: true, w: 2, sh: 12 },
    { key: 'interior/potion_shelf', tx: 14.5, ty: 3, solid: true, w: 2, sh: 12 },
    { key: 'interior/herbs', tx: 8.5, ty: 1, z: 40 },
    { key: 'interior/barrel', tx: 1, ty: 9, solid: true }, { key: 'interior/barrel', tx: 1, ty: 10, solid: true },
    { key: 'interior/barrel', tx: 2, ty: 10, solid: true },
    { key: 'interior/crate', tx: 16, ty: 9, solid: true }, { key: 'interior/crate', tx: 16, ty: 10, solid: true },
    { key: 'interior/crate', tx: 15, ty: 10, solid: true },
    { key: 'interior/sack', tx: 2, ty: 4, solid: true }, { key: 'interior/sack', tx: 3, ty: 4, solid: true },
    { key: 'interior/sack', tx: 14, ty: 7, solid: true },
    { key: 'interior/table_round', tx: 8.5, ty: 8, solid: true, w: 2, sh: 10 },
    { key: 'interior/lantern', tx: 4, ty: 2, light: { radius: 44, color: 0xff9a4a, intensity: 0.75, flicker: 'fire', oy: 6 } },
    { key: 'interior/lantern', tx: 13, ty: 8, z: 120, light: { radius: 44, color: 0xff9a4a, intensity: 0.7, flicker: 'fire', oy: 6 } },
    ...[4, 13].map((tx) => ({ tx, ty: 1, light: { radius: 22, color: 0x6a80c0, intensity: 0.4, oy: -4 } })),
  ],
  map: `
hhhhhhhhhhhhhhhhhh
hhhh[hhhhhhhh[hhhh
h]]]hhhhhhhhhhhhhh
hffffffffffffffffh
hffffffffffffffffh
hffffffffffffffffh
hffffffffffffffffh
hfffffoooooofffffh
hfffffoooooofffffh
hfffffoooooofffffh
hffffffffffffffffh
hhhhhhhhphhhhhhhhh
`,
};
