// The three tents of the caravan camp (SANDS): Ishra's pavilion, Odd Bellam's trading tent and the rest tent (its hearth is a bonfire).
// Legend and def format: src/world/doors.js. The exits match the H tiles in src/world/regions/hollow_sea.js.
{
const FIRE = 0xff9a4a, CANDLE = 0xffa858;
const I = (n) => `interior/${n}`;
const lamp = (tx, ty, r = 46) => ({ key: I('lantern'), tx, ty, z: 120, light: { radius: r, color: FIRE, intensity: 0.8, flicker: 'fire', oy: 6 } });
const candle = (tx, ty, o = {}) => ({ key: I('candles'), tx, ty, ...o, light: { radius: 34, color: CANDLE, intensity: 0.8, flicker: 'fire', oy: 8 } });

RR.interiors.sands_pavilion = {
  name: 'The Master\'s Pavilion',
  exitTo: { region: 'hollow_sea', tx: 32, ty: 21 },
  light: { darkness: 0.72, color: 0x120806 },
  npcs: [{ id: 'caravan_master', tx: 8, ty: 4.4 }],
  props: [
    { key: I('war_table'), tx: 8, ty: 7, solid: true, w: 3, sh: 14, label: 'Look at the map table', notes: [
      'A map of the Hollow Sea, redrawn so often the paper has gone soft. Every road on it is in pencil.',
      'Ten small wooden wagons. Nine stand in a line. The tenth has been put back in the box, and then taken out again.',
    ] },
    { key: I('banner'), tx: 4, ty: 2, flat: true }, { key: I('banner'), tx: 12, ty: 2, flat: true },
    candle(5, 4), candle(11, 4), lamp(8, 9, 60),
    { key: I('bed'), tx: 2, ty: 5, solid: true, sh: 24 }, { key: I('crate'), tx: 14, ty: 4, solid: true }, { key: I('crate'), tx: 14, ty: 5, solid: true }, { key: I('sack'), tx: 13, ty: 4, solid: true },
    { key: I('desk'), tx: 13.5, ty: 9, solid: true, w: 2, sh: 8 }, { key: I('stool'), tx: 13, ty: 8, z: -6 }, { key: I('barrel'), tx: 1, ty: 10, solid: true }, { key: I('barrel'), tx: 2, ty: 10, solid: true },
  ],
  map: `
hhhhhhhhhhhhhhhhh
hhhhhhhhhhhhhhhhh
hhhhhhhhhhhhhhhhh
hfffffffffffffffh
hffffoooooooffffh
hffffoooooooffffh
hffffoooooooffffh
hffffoooooooffffh
hffffoooooooffffh
hfffffffofffffffh
hfffffffofffffffh
hhhhhhhhphhhhhhhh
`,
};

RR.interiors.sands_bazaar = {
  name: 'Odd Bellam\'s Tent',
  exitTo: { region: 'hollow_sea', tx: 40, ty: 21 },
  light: { darkness: 0.7, color: 0x060812 },
  npcs: [{ id: 'sands_trader', tx: 6.5, ty: 4.4 }],
  props: [
    { key: I('counter'), tx: 6.5, ty: 6, solid: true, w: 4, sh: 10 }, { key: I('candle'), tx: 8, ty: 6, lift: 16, z: 3, light: { radius: 38, color: CANDLE, intensity: 0.85, flicker: 'fire', oy: 8 } },
    { key: I('goods_shelf'), tx: 2.5, ty: 3, solid: true, w: 2, sh: 12 }, { key: I('goods_shelf'), tx: 10.5, ty: 3, solid: true, w: 2, sh: 12 }, { key: I('weapon_rack'), tx: 11, ty: 8, solid: true, w: 2, sh: 8 },
    { key: I('crate'), tx: 1, ty: 8, solid: true }, { key: I('crate'), tx: 1, ty: 9, solid: true }, { key: I('barrel'), tx: 2, ty: 9, solid: true }, { key: I('sack'), tx: 12, ty: 5, solid: true },
    { key: I('rug_round'), tx: 6.5, ty: 9, flat: true }, lamp(3, 6), lamp(10, 6),
    { key: 'sands/urn', tx: 12, ty: 6, solid: true, label: 'Look at the urn', notes: ['"FROM THE CRYPT. GENUINE. DO NOT SHAKE." Under it, smaller: "It shakes itself."'] },
  ],
  map: `
hhhhhhhhhhhhhh
hhhhhhhhhhhhhh
hhhhhhhhhhhhhh
hffffffffffffh
hffffffffffffh
hffffffffffffh
hffffffffffffh
hffffffffffffh
hffffffffffffh
hffffffffffffh
hhhhhhphhhhhhh
`,
};

RR.interiors.sands_resthouse = {
  name: 'The Long Carpet',
  exitTo: { region: 'hollow_sea', tx: 40, ty: 28 },
  light: { darkness: 0.74, color: 0x100a04 },
  npcs: [{ id: 'sands_water', tx: 10, ty: 5 }],
  props: [
    { key: I('cot'), tx: 1, ty: 4, solid: true, sh: 24 }, { key: I('cot'), tx: 1, ty: 7, solid: true, sh: 24 }, { key: I('cot'), tx: 3, ty: 4, solid: true, sh: 24 },
    { key: I('kettle'), tx: 8, ty: 5, z: 2 }, { key: I('barrel'), tx: 12, ty: 4, solid: true }, { key: I('barrel'), tx: 12, ty: 5, solid: true },
    { key: 'decor/hollow_sea/water_jars', tx: 11.5, ty: 9, solid: true, w: 2, label: 'Read the jar labels', notes: ['"Drinking." "Washing." "Oxen." The fourth label has been scratched out and says "Drinking" again.'] },
    { key: I('fur_rug'), tx: 6.5, ty: 9, flat: true }, { key: I('table_round'), tx: 9.5, ty: 8, solid: true, w: 2, sh: 10 }, { key: I('stool'), tx: 8, ty: 8 }, lamp(4, 7), candle(5, 3),
  ],
  map: `
hhhhhhhhhhhhhh
hhhhhhhhhhhhhh
hhhhhhhhhhhhhh
hffffffffffffh
hfffffoooffffh
hfffffoBoffffh
hfffffoooffffh
hffffffffffffh
hffffffffffffh
hffffffffffffh
hhhhhhphhhhhhh
`,
};
}
