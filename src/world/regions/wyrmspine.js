// The Wyrmspine (WYRM team): a ridge of black rock east of the Elder Downs, cut by rivers of lava. Tier 4.
// Gates: west (rows 14-17) to the Elder Downs, south (columns 22-25) to the Bone Fields. Every other edge is solid.
// D (40, 2) is the door of the Lava Forge. х is Hesk the hermit. Lava is drawn by src/world/wyrm_lava.js.
// The island in the caldera (24, 4) is reached over tide crust (т): walk it when it is black, never when it glows.
// Each character is one 16x16 tile. Size must stay 48x32.
Object.assign(RR.LEGEND, {
  'б': { tile: 'basalt' },
  'л': { tile: 'lava', solid: true }, // always molten
  'т': { tile: 'lava_crust' }, 'у': { tile: 'lava_crust' }, // tides A and B
  'к': { tile: 'lava_sluice', solid: true }, 'з': { tile: 'lava_sluice', solid: true }, // sluices: west and east bellows
  'ю': { tile: 'forge_bars', solid: true }, // bars, until the wyrm is dead
  'в': { tile: 'basalt', spawn: 'cinder_whelp' }, 'г': { tile: 'basalt', spawn: 'slag_golem' }, 'р': { tile: 'basalt', spawn: 'forge_thrall' },
  'м': { tile: 'crypt_floor', spawn: 'forge_master' }, 'ф': { tile: 'crypt_floor', spawn: 'wyrm_blue_fire' },
  'щ': { tile: 'crypt_floor', spawn: 'wyrm_bellows' }, 'ж': { tile: 'crypt_floor', spawn: 'wyrm_lift_top' }, 'ш': { tile: 'crypt_floor', spawn: 'wyrm_lift_low' },
  'н': { tile: 'crypt_floor', spawn: 'wyrm_anvil' },
});
RR.regions.wyrmspine = {
  name: 'The Wyrmspine',
  tier: 4,
  ambient: 'ember',
  weather: 'ash',
  darkness: 0.16,
  climate: [['ashfall', 5], ['embers', 4], ['ashgust', 2], ['overcast', 2], ['emberstorm', 1]],
  grade: { gain: [1.08, 0.95, 0.92], sat: 0.92 },
  places: [
    { id: 'emberford', name: 'Emberford', tx: 10, ty: 15, r: 5 },
    { id: 'the_ribs', name: 'The Ribs', tx: 8, ty: 25, r: 5 },
    { id: 'hermits_shelf', name: "Hermit's Shelf", tx: 8, ty: 6, r: 5 },
    { id: 'the_caldera', name: 'The Caldera', tx: 24, ty: 9, r: 5 },
    { id: 'glass_field', name: 'The Glass Field', tx: 40, ty: 15, r: 6 },
    { id: 'lava_forge', name: 'The Forge Gate', tx: 40, ty: 4, r: 4 },
  ],
  secrets: [
    { id: 'wyrm_reach', kind: 'fake', name: "The Reacher's Store", tx: 15, ty: 4, loot: ['wyrmscale_gloves'], gold: 60 },
    { id: 'wyrm_hoard', kind: 'cracked', name: "The Doorkeeper's Hoard", tx: 45, ty: 8, gold: 120 },
    { id: 'wyrm_cairn', kind: 'cache', name: "Rhunon's Cairn", tx: 43, ty: 13, loot: ['wyrmglass_hilt'] },
    { id: 'wyrm_island', kind: 'cache', name: 'The Offering Stone', tx: 24, ty: 4, loot: ['ring_caldera'], gold: 80 },
    { id: 'wyrm_nest', kind: 'fake', name: 'The Cold Nest', tx: 40, ty: 25 },
  ],
  decor: [
    { key: 'decor/wyrmspine/ribs', tx: 8, ty: 23 },
    { key: 'decor/wyrmspine/skull', tx: 12, ty: 22 },
    { key: 'decor/wyrmspine/hermit_hut', tx: 6, ty: 4, light: { radius: 44, color: 0xffa050, intensity: 0.8, flicker: 'fire', ox: 14, oy: -14 } },
    { key: 'decor/wyrmspine/forge_gate', tx: 40, ty: 2, light: { radius: 84, color: 0xff7a2a, intensity: 0.9, flicker: 'fire', oy: -14 } },
    { key: 'decor/wyrmspine/smiths_cairn', tx: 43, ty: 12 },
    { key: 'decor/wyrmspine/obsidian', tx: 36, ty: 11 }, { key: 'decor/wyrmspine/obsidian', tx: 44, ty: 16 },
    { key: 'decor/wyrmspine/obsidian', tx: 37, ty: 19 }, { key: 'decor/wyrmspine/obsidian', tx: 42, ty: 10 },
  ],
  map: `
RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR
RRRRRRRRRRRRRRRRRRRRбббббббббRRRRRRRRRRRRRRRRRRR
RRRRRRRRaRRRRRRRRббббблллллбббббRRRRRRRRDRRRRRRR
RRRRRaaaaaaaRRRaaбблллллллллллбббRRRбб%cccc%RRRR
RRRaaaaaaaaaaaGa!блллллб!блллллбббRбббccccccRRRR
RRRYaaaaхaaaaaRaaлллллббббблллллббббббcccccYбRRR
RRaaaaaaaaaaaaaбблллллбббббллллббббббббб==ббббRR
RRRaaaaaaaaaaaRRбллллллтттллллбллRббббрб==бббaaR
RRRaaaaaaaaaYaRRлллббблтттлббббллRRбббб===ббQaZR
RRRRRYaaaaaaRRRRллRRвббббббббRZллRRRббa==aбRRaaR
RRRRRRRRaaaRRRRRллRRRRRбббRRRRRллRRRaaa==aaRRRRR
RRRRRRббaaaббббRлллRбббббббббRRллRYaaaa==abaaRRR
RRRRRбббaccccбббRллббббббббвббRллaaaaba==aaaYaRR
RRRRббббccBcccбббллббббббббббббллaaaгa===aa!aaRR
aaaaaбббccccccбббллббббббббббббллббббa==aaaaaaaR
=========cccc==ccccc==========ccccc=====aaaвaaaR
===============ccccc==========ccccc=====aaaaaaaR
aaaaaббббббббббблллбббб==бббббббллббрaaaaвaaaaRR
RRRRRбббббббббYбRллббрб==бгбббRRллaaaaaabaaлллRR
RRRRRRббaaaббббRRлллббб==ббббRRлллaaaaaaaaлллллR
RRRRRRRRaaaRRRRRRRллRRa==aaRRRRллRRRaaaaaллллллR
RRRRRRaaaaaRRRRRRлллRaa==aaaRRRллбRaaaaRRRлллллR
RRRRaaaaaaaaaRRллллRaYa=рaaaaRбббббaaaaRRRRлллRR
RRRaaaaaaaaaaaлллллRaaa==aaaaбббббaaaaRRRRRRRRRR
RRaaabвaaaaaaлллллллaaa==aaYaббббгaaббRaaaaaRRRR
RRYaaaaaaaaabллллллYaaa==aaaaaaaaбaZббGaaaZaRRRR
RRaaaaaaaaвaaлллллллaaa==aaaaaaaaбbбббRaaвaaRRRR
RRRaaвaaaaaZaaлллллRaaa==aвaaaaaaбблллRaaaaaRRRR
RRRRaaababaaaRRлллRRaaa==aaaaлллллллллRRRRRRRRRR
RRRRRRaaaaaRRRRRRRRRRaa==aaaRлллллллRRRRRRRRRRRR
RRRRRRRRRRRRRRRRRRRRRRa==aaRRRRRRRRRRRRRRRRRRRRR
RRRRRRRRRRRRRRRRRRRRRRa==aRRRRRRRRRRRRRRRRRRRRRR
`,
};
// Scorched ground: only ash plants, and the burnt trees stand in ash.
if (RR.Foliage) {
  RR.Foliage.REGION.wyrmspine = { ash: [0.08, ['ash', 'thorn'], 0.07, 'ash'], basalt: [0.02, ['ash'], 0.05, 'ash'], bones: [0, ['ash'], 0.2, 'bone'] };
  RR.Foliage.REGION_GROUND.wyrmspine = 'ash';
}
if (RR.Nodes?.PLAN) RR.Nodes.PLAN.wyrmspine = { dark_vein: 3, cinder_vein: 3 };
RR.DUNGEON_DOORS.wyrmspine = 'lava_forge';
RR.WORLD.layout[1][2] = 'wyrmspine';
