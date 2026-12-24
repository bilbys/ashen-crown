// Drowned Light: the base of Old Wick's lighthouse on the Sunken Coast. A round stone room under the spiral stair,
// hung with nets and dried fish, the cracked great lens brought down for mending.
// Secret: one stone in the north wall is no wall at all (G, a REALM fake wall). Behind it, a flooded smugglers'
// cellar with a hidden cache (!). The two upper wall courses over the passage get their proper wall art as props.
// Legend and def format: src/world/doors.js. Extra props: tools/make-interior-art-extra.js (assets/interior/extra/).
{
const FIRE = 0xff9a4a, CANDLE = 0xffa858, SOUL = 0x40e0c8, SEA = 0x5a78b8;
const X = (n) => `interior/extra/${n}`;
Object.assign(RR.ANIM_FPS, { 'interior/lamp_great': 6 });
RR.interiors.lighthouse = {
  name: 'Drowned Light',
  exitTo: { region: 'sunken_coast', tx: 11, ty: 19 },
  light: { darkness: 0.85, color: 0x04070c },
  npcs: [{ id: 'keeper', tx: 7.5, ty: 12.5 }],
  // REALM's G / ! tiles: every tile of the passage and the cache belong to this one secret
  secrets: [{ id: 'drowned_cellar', kind: 'fake', name: "Wick's Drowned Cellar", tx: 11, ty: 4, loot: 'saltworn_chest', gold: 60 }],
  props: [
    // the secret passage: cap and upper course drawn over the fake-wall stones (they would otherwise show a wall face)
    { key: 'interior/wall_cap', tx: 11, ty: 6, z: 1 },
    { key: 'interior/wall_stone_hi', tx: 11, ty: 7, z: 1 },
    // round room: the stair up to the lamp, the lens, the keeper's things
    { key: 'interior/spiral_stairs', tx: 14.5, ty: 11, solid: true, w: 2, sh: 22 },
    { key: X('lens'), tx: 4.5, ty: 11, solid: true, w: 2, sh: 10, label: 'Examine the lens', notes: [
      'The great lens of the Drowned Light, cracked clean across. Something struck it from the inside.',
      'Scratched into the brass rim: "Light it green and they come home. Light it gold and they stay drowned."',
    ] },
    { key: 'interior/lamp_great', tx: 9.5, ty: 15, solid: true, w: 2, sh: 10, light: { radius: 80, color: FIRE, intensity: 1, flicker: 'fire', oy: 14 } },
    { key: 'interior/cot', tx: 2, ty: 14, solid: true, sh: 24 },
    { key: 'interior/table_round', tx: 13.5, ty: 15, solid: true, w: 2, sh: 10 },
    { key: 'interior/candle', tx: 13.5, ty: 15, lift: 14, z: 3, light: { radius: 34, color: CANDLE, intensity: 0.8, flicker: 'fire', oy: 8 } },
    { key: 'interior/chair', tx: 12, ty: 15 },
    { key: 'interior/desk', tx: 15.5, ty: 15, solid: true, w: 2, sh: 8, label: "Read the keeper's log", notes: [
      '"Night 4,012. Lamp lit. Sea calm. The ship with black sails came round the point again, and again it did not exist."',
      '"Night 4,013. Something knocked on the north wall from inside. I have stopped telling the Reeve these things."',
      '"Night 4,014. Moved the old cellar stone back into place. My father\'s things should stay down there with him."',
    ] },
    // walls: nets, fish, portholes on the sea
    { key: 'interior/net', tx: 5.5, ty: 8, flat: true },
    { key: X('fish_line'), tx: 13.5, ty: 8, flat: true },
    { key: X('ship_wheel'), tx: 8.5, ty: 8, flat: true },
    { key: X('porthole'), tx: 3, ty: 9, flat: true }, { key: X('porthole'), tx: 16, ty: 9, flat: true },
    // floor clutter
    { key: X('rope_coil'), tx: 2, ty: 11, solid: true }, { key: X('crab_trap'), tx: 17, ty: 12, solid: true },
    { key: X('oil_drum'), tx: 17, ty: 13, solid: true }, { key: 'interior/barrel', tx: 16, ty: 13, solid: true },
    { key: X('sea_chest'), tx: 6.5, ty: 15, solid: true, w: 2, sh: 8 },
    { key: X('puddle'), tx: 11.5, ty: 12, flat: true },
    { key: 'interior/lantern', tx: 11, ty: 10, z: 140, light: { radius: 46, color: FIRE, intensity: 0.75, flicker: 'fire', oy: 6 } },
    // the drowned cellar: kelp, seawater and a pale light that should not be there
    { key: X('kelp_floor'), tx: 8.5, ty: 5, flat: true }, { key: X('kelp_floor'), tx: 11.5, ty: 5, flat: true },
    { key: X('puddle'), tx: 9.5, ty: 4, flat: true },
    { key: X('sea_chest'), tx: 8.5, ty: 3, solid: true, w: 2, sh: 8, label: 'Open the sea chest', onUse: (s) => RR.Trident.chest(s), light: { radius: 40, color: 0x60e8d0, intensity: 0.7, flicker: 'magic', oy: 6 } }, // Earthshaker (src/legendaries/trident.js)
    { key: X('crab_trap'), tx: 13, ty: 5, solid: true },
    { key: 'interior/bones', tx: 7, ty: 5 },
    { key: X('grave_lantern'), tx: 13, ty: 3, light: { radius: 52, color: SOUL, intensity: 0.8, flicker: 'magic', oy: 22 } },
    { key: X('cobweb'), tx: 7, ty: 3, flat: true, alpha: 0.75 },
    // grey sea light through the portholes
    ...[3, 16].map((tx) => ({ tx, ty: 9, light: { radius: 22, color: SEA, intensity: 0.4, oy: 6 } })),
  ],
  map: `
nnnnnnnnnnnnnnnnnnnn
nnnnnnnnnnnnnnnnnnnn
nnnnnnnnnnnnnnnnnnnn
nnnnnnnlllllllnnnnnn
nnnnnnnllll!llnnnnnn
nnnnnnnlllllllnnnnnn
nnnnnnnnnnnGnnnnnnnn
nnnnnnnnnnnGnnnnnnnn
nnnnnnnnnnnGnnnnnnnn
nnnnllllllllllllnnnn
nnnllllllllllllllnnn
nnllllllllllllllllnn
nlllllllllllllllllln
nlllllllllllllllllln
nlllllllllllllllllln
nnllllllllllllllllnn
nnnllllllllllllllnnn
nnnnllllllllllllnnnn
nnnnnnnnnpnnnnnnnnnn
`,
};
}
