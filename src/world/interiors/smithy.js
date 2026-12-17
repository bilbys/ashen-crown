// Ashforge Smithy: Brann's forge. Stone floor by the fire, planks by the shop counter. Legend: src/world/doors.js.
RR.interiors.smithy = {
  name: 'Ashforge Smithy',
  exitTo: { region: 'hollowmere', tx: 5, ty: 10 },
  light: { darkness: 0.8, color: 0x0c0506 },
  npcs: [{ id: 'blacksmith', tx: 8, ty: 5.4 }],
  props: [
    { key: 'interior/forge', tx: 5.5, ty: 3, z: -8, solid: true, w: 2, sh: 14, light: { radius: 86, color: 0xff7a2a, intensity: 1, flicker: 'fire', oy: 10 } },
    { key: 'interior/coal', tx: 3, ty: 3 }, { key: 'interior/coal', tx: 8, ty: 3 },
    { key: 'interior/anvil', tx: 6, ty: 5, solid: true },
    { key: 'interior/barrel', tx: 3, ty: 6, solid: true },
    { key: 'interior/grindstone', tx: 10, ty: 4, solid: true },
    { key: 'interior/weapon_rack', tx: 10.5, ty: 2 },
    { key: 'interior/weapon_rack', tx: 15.5, ty: 2 },
    { key: 'interior/tool_rack', tx: 1.5, ty: 2, flip: true },
    { key: 'interior/counter', tx: 15.5, ty: 6, z: -20, solid: true, w: 4, sh: 8 },
    { key: 'interior/candle', tx: 13, ty: 6, lift: 16, z: 3, light: { radius: 36, color: 0xffa858, intensity: 0.85, flicker: 'fire', oy: 8 } },
    { key: 'interior/crate', tx: 17, ty: 10, solid: true }, { key: 'interior/crate', tx: 18, ty: 10, solid: true },
    { key: 'interior/crate', tx: 18, ty: 9, solid: true },
    { key: 'interior/barrel', tx: 1, ty: 11, solid: true }, { key: 'interior/barrel', tx: 2, ty: 11, solid: true },
    { key: 'interior/table_long', tx: 3, ty: 9, solid: true, w: 3, sh: 10 },
    { key: 'interior/lantern', tx: 13, ty: 2, light: { radius: 44, color: 0xff9a4a, intensity: 0.75, flicker: 'fire', oy: 6 } },
    ...[3, 15].map((tx) => ({ tx, ty: 1, light: { radius: 22, color: 0x6a80c0, intensity: 0.4, oy: -4 } })),
  ],
  map: `
hhhhhhhhhhhhhhhhhhhh
hhh[hhhhhhhhhhh[hhhh
hhhhhhhhhhhhhhhhh]hh
hlllllllllllfffffffh
hlllllllllllfffffffh
hlllllllllllfffffffh
hlllllllllllfffffffh
hlllllllllllfffffffh
hlllllllllllfffffffh
hlllllllllllfffffffh
hlllllllllllfffffffh
hlllllllllllfffffffh
hhhhhhhhhphhhhhhhhhh
`,
};
