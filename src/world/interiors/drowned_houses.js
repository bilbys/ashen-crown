// The houses of Saltrest and the Leaning Belfry (DROWNED): Reave's Chandlery (shop), the Low Tide (its hearth is a bonfire),
// the Elder's Hall and the ringing chamber of the belfry. Legend and def format: src/world/doors.js.
// The exits match the H tiles in src/world/regions/drowned_city.js.
{
const FIRE = 0xff9a4a, CANDLE = 0xffa858, SEA = 0x40e0c8;
const I = (n) => `interior/${n}`, X = (n) => `interior/extra/${n}`;
const lamp = (tx, ty, r = 50) => ({ key: I('lantern'), tx, ty, z: 120, light: { radius: r, color: FIRE, intensity: 0.8, flicker: 'fire', oy: 6 } });
const candles = (tx, ty) => ({ key: I('candles'), tx, ty, light: { radius: 36, color: CANDLE, intensity: 0.8, flicker: 'fire', oy: 8 } });
const at = (tx, ty) => ({ region: 'drowned_city', tx, ty });

RR.interiors.drowned_chandlery = {
  name: "Reave's Chandlery", exitTo: at(16, 21), light: { darkness: 0.72, color: 0x05080c },
  npcs: [{ id: 'dr_chandler', tx: 6.5, ty: 4.4 }],
  props: [
    { key: I('counter'), tx: 6.5, ty: 6, solid: true, w: 4, sh: 10 },
    { key: I('candle'), tx: 8, ty: 6, lift: 16, z: 3, light: { radius: 38, color: CANDLE, intensity: 0.85, flicker: 'fire', oy: 8 } },
    { key: I('goods_shelf'), tx: 2.5, ty: 3, solid: true, w: 2, sh: 12 }, { key: I('goods_shelf'), tx: 10.5, ty: 3, solid: true, w: 2, sh: 12 },
    { key: I('net'), tx: 6.5, ty: 2, flat: true }, { key: X('ship_wheel'), tx: 4.5, ty: 2, flat: true },
    { key: X('rope_coil'), tx: 1, ty: 7, solid: true }, { key: X('crab_trap'), tx: 1, ty: 8, solid: true }, { key: X('oil_drum'), tx: 12, ty: 8, solid: true }, { key: I('barrel'), tx: 12, ty: 7, solid: true },
    { key: X('sea_chest'), tx: 11, ty: 9, solid: true, w: 2, sh: 8, label: 'Read the tags', notes: [
      'Every chest in the corner has a ship\'s name filed off it. Not scratched. Filed, with patience.',
      'One tag was missed: PATIENCE, OF HOLLOWMERE. 31 SOULS.',
    ] },
    lamp(3, 6), lamp(10, 6),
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

RR.interiors.drowned_low_tide = {
  name: 'The Low Tide', exitTo: at(23, 21), light: { darkness: 0.72, color: 0x080605 },
  npcs: [{ id: 'dr_innkeeper', tx: 13, ty: 4.4 }],
  props: [
    { key: I('hearth'), tx: 5, ty: 4, z: -16, light: { radius: 84, color: FIRE, intensity: 1, flicker: 'fire', oy: -2 } },
    { key: I('bar_counter'), tx: 13, ty: 6, solid: true, w: 5, sh: 10 }, { key: I('keg_rack'), tx: 15.5, ty: 3, solid: true, w: 2, sh: 12 },
    { key: I('table_round'), tx: 4.5, ty: 8, solid: true, w: 2, sh: 10 }, { key: I('candle'), tx: 4.5, ty: 8, lift: 14, z: 3, light: { radius: 34, color: CANDLE, intensity: 0.8, flicker: 'fire', oy: 8 } },
    { key: I('stool'), tx: 3, ty: 8 }, { key: I('stool'), tx: 6, ty: 8 }, { key: I('table_round'), tx: 10.5, ty: 10, solid: true, w: 2, sh: 10 }, { key: I('stool'), tx: 12, ty: 10 }, { key: I('stool'), tx: 9, ty: 10 },
    { key: I('bed'), tx: 1, ty: 12, solid: true, sh: 24 },
    { key: I('bed'), tx: 3, ty: 12, solid: true, sh: 24, label: 'Look at the made bed', notes: [
      'The sheets are fresh. A pair of large boots stands under it, blacked and dry.',
      'The pillow has a dent in it, the size of a hand.',
    ] },
    { key: I('net'), tx: 9.5, ty: 2, flat: true }, { key: X('porthole'), tx: 1, ty: 2, flat: true }, { key: X('porthole'), tx: 17, ty: 2, flat: true },
    { key: I('barrel'), tx: 17, ty: 11, solid: true }, { key: I('barrel'), tx: 17, ty: 12, solid: true }, lamp(8, 7, 60), lamp(14, 9),
  ],
  map: `
hhhhhhhhhhhhhhhhhhh
hhhhhhhhhhhhhhhhhhh
hhhhhhhhhhhhhhhhhhh
hffffffffffffffffhh
hffffBfffffffffffhh
hfffffffffffffffffh
hfffffffffffffffffh
hfffffffffffffffffh
hfffffffffffffffffh
hfffffffffffffffffh
hfffffffffffffffffh
hfffffffffffffffffh
hfffffffffffffffffh
hhhhhhhhhphhhhhhhhh
`,
};

RR.interiors.drowned_elders_hall = {
  name: "The Elder's Hall", exitTo: at(29, 21), light: { darkness: 0.76, color: 0x05080e },
  npcs: [{ id: 'harbour_elder', tx: 8, ty: 5.4 }],
  props: [
    { key: I('table_long'), tx: 8, ty: 8, solid: true, w: 3, sh: 12, label: 'Look at the chart', notes: [
      'A street map of Arnmouth, the city under your feet. Someone has drawn a boat on it wherever a street is deep enough.',
      'Nine churches are marked. Beside each, the note its bell sang. Beside the ninth, nothing.',
    ] },
    candles(4, 4), candles(12, 4), { key: I('banner'), tx: 5, ty: 2, flat: true }, { key: I('banner'), tx: 11, ty: 2, flat: true },
    { key: I('bookshelf'), tx: 2.5, ty: 4, solid: true, w: 2, sh: 12 }, { key: I('bookshelf'), tx: 13.5, ty: 4, solid: true, w: 2, sh: 12, label: 'Read the register', notes: [
      'A parish register, dried page by page. Births on the left, deaths on the right.',
      'The last page has no left side. The right side is 4,112 names, in one hand, finished over eleven years.',
    ] },
    { key: I('desk'), tx: 13.5, ty: 10, solid: true, w: 2, sh: 8 }, { key: I('bench'), tx: 3.5, ty: 10, solid: true, w: 2, sh: 8 },
    { key: X('grave_lantern'), tx: 1, ty: 8, solid: true, light: { radius: 44, color: SEA, intensity: 0.6, flicker: 'magic', oy: 8 } }, lamp(8, 10, 60),
  ],
  map: `
nnnnnnnnnnnnnnnnn
nnnnnnnnnnnnnnnnn
nnnnnnnnnnnnnnnnn
nnnlllllllllllnnn
nllllllllllllllln
nllllloooooolllln
nllllloooooolllln
nllllloooooolllln
nllllloooooolllln
nlllllllollllllln
nlllllllollllllln
nnnnnnnnpnnnnnnnn
`,
};

RR.interiors.drowned_belfry = {
  name: 'The Leaning Belfry', exitTo: at(13, 7), light: { darkness: 0.84, color: 0x04080c },
  npcs: [],
  props: [
    // the great bell and what is written in it: src/world/drowned_town.js
    { key: X('puddle'), tx: 3, ty: 8, flat: true }, { key: X('kelp_floor'), tx: 9.5, ty: 9, flat: true }, { key: X('cobweb'), tx: 1, ty: 3, flat: true, alpha: 0.75 },
    { key: I('crate'), tx: 11, ty: 4, solid: true }, { key: X('rope_coil'), tx: 10, ty: 4, solid: true }, { key: I('bones'), tx: 2, ty: 5 },
    { key: X('porthole'), tx: 3, ty: 2, flat: true }, { key: X('porthole'), tx: 9, ty: 2, flat: true }, candles(1, 9),
    { key: X('grave_lantern'), tx: 11, ty: 9, solid: true, light: { radius: 48, color: SEA, intensity: 0.7, flicker: 'magic', oy: 8 } },
  ],
  map: `
nnnnnnnnnnnnn
nnnnnnnnnnnnn
nnnnnnnnnnnnn
nllllllllllln
nllllllllllln
nllllllllllln
nllllllllllln
nllllllllllln
nllllllllllln
nllllllllllln
nnnnnnpnnnnnn
`,
};
}
