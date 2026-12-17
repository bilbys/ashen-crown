// The Pale Wood (tier 3, PALE): an elven forest that froze in one night and kept the light. West of the Frostfang Peaks.
// Size must stay 48x32. Gates: east at rows 14-17, south at columns 22-25. North and west edges are solid.
// Own map characters (Greek lower-case letters, shared with src/world/dungeons/ice_palace.js):
//   δ rime dancer   ε hollow stag   σ glass sentinel   η pale hound   φ the Warden   χ the Huntsman (palace)
//   α statue   τ lore stone   ω moonwell   ν snow that blocks (under the palace front, arches, tent, the White Mother)
//   palace only: λ mirror  μ moonlight source  ρ moon lock  π moon door  γ slick ice  ξ ice spikes  υ the Moon Lens
//                ζ shortcut lever  ι shortcut gate
// Trees (A) are the white `pale` type: assets/nature/trees/pale_*.png. What all of this does: src/world/pale_base.js, pale_palace.js.
Object.assign(RR.LEGEND, {
  'δ': { tile: 'snow', spawn: 'rime_dancer' },
  'ε': { tile: 'snow', spawn: 'hollow_stag' },
  'σ': { tile: 'snow', spawn: 'glass_sentinel' },
  'η': { tile: 'snow', spawn: 'pale_hound' },
  'φ': { tile: 'snow', spawn: 'npc_pale_warden' },
  'α': { tile: 'cobble', solid: true, spawn: 'pale_statue' },
  'τ': { tile: 'snow', solid: true, spawn: 'pale_lore_stone' },
  'ω': { tile: 'snow', solid: true, spawn: 'pale_moonwell' },
  'ν': { tile: 'snow', solid: true },
});
Object.assign(RR.SPAWN_SPRITES, {
  rime_dancer: 'pale/rime_dancer_idle', hollow_stag: 'pale/hollow_stag_idle', glass_sentinel: 'pale/glass_sentinel_idle', pale_hound: 'pale/pale_hound_idle',
  npc_pale_warden: 'pale/warden_idle', pale_statue: 'pale/statue_a', pale_lore_stone: 'pale/lore_stone', pale_moonwell: 'pale/moonwell',
});
RR.DUNGEON_DOORS.pale_wood = 'ice_palace';
if (RR.Foliage?.REGION) {
  RR.Foliage.REGION.pale_wood = { snow: [0.05, ['frost'], 0.04, 'snow'], path: [0, ['frost'], 0.02, 'snow'], cobble: [0.02, ['frost'], 0.02, 'snow'] };
  if (RR.Foliage.REGION_TREE) RR.Foliage.REGION_TREE.pale_wood = { pine: 'pale' };
  if (RR.Foliage.REGION_GROUND) RR.Foliage.REGION_GROUND.pale_wood = 'snow';
}
if (RR.Nodes?.PLAN) RR.Nodes.PLAN.pale_wood = { frost_crystal: 4, dark_vein: 1 };

RR.regions.pale_wood = {
  name: 'The Pale Wood',
  ambient: 'snow',
  tier: 3,
  weather: 'snow',
  darkness: 0.1,
  grade: { gain: [0.9, 0.97, 1.14], sat: 0.88 },
  climate: [['clear', 3], ['flurry', 3], ['snow', 2], ['mist', 2], ['fog', 1]],
  places: [
    { id: 'white_mother', name: 'The White Mother', tx: 11, ty: 11, r: 6 },
    { id: 'singing_arches', name: 'The Singing Arches', tx: 10, ty: 24, r: 5 },
    { id: 'silent_court', name: 'The Silent Court', tx: 24, ty: 9, r: 5 },
    { id: 'wardens_vigil', name: 'The Warden\'s Vigil', tx: 32, ty: 21, r: 5 },
    { id: 'ice_palace', name: 'Steps of the Ice Palace', tx: 38, ty: 7, r: 4 }, // the dungeon door (the atlas and Act IV point here)
  ],
  secrets: [
    { id: 'pale_grotto', kind: 'fake', name: 'The Poacher\'s Grotto', tx: 4, ty: 28, loot: ['potion_soul', 'frost_shard'], gold: 80 },
    { id: 'pale_vault', kind: 'cracked', name: 'What the Court Voted On', tx: 25, ty: 2, loot: ['rune_stone', 'soul_essence'], gold: 110 },
    { id: 'pale_trail', kind: 'cache', name: 'The Trail Nobody Drew', tx: 44, ty: 10, loot: ['potion_health_greater', 'soul_essence'], gold: 90 },
    { id: 'pale_mother_hollow', kind: 'horn', name: 'The Mother\'s Hollow', tx: 11, ty: 10 },
    { id: 'pale_moonwell', kind: 'offering', name: 'The Moonwell\'s Price', tx: 15, ty: 18 },
  ],
  decor: [
    { key: 'decor/pale_wood/palace_gate', tx: 38, ty: 6, light: { radius: 100, color: 0x6aa8ff, intensity: 0.8, flicker: 'magic', oy: -62 } },
    { key: 'decor/pale_wood/arch', tx: 8.5, ty: 21, light: { radius: 44, color: 0xa8d0ff, intensity: 0.5, flicker: 'magic', oy: -50 } },
    { key: 'decor/pale_wood/arch_broken', tx: 11.5, ty: 26 },
    { key: 'decor/pale_wood/warden_tent', tx: 35, ty: 19, light: { radius: 40, color: 0xffa860, intensity: 0.7, flicker: 'fire' } },
    { key: 'decor/pale_wood/elf_lantern', tx: 26, ty: 14, light: { radius: 52, color: 0xb8dcff, intensity: 0.9, flicker: 'magic', oy: -22 } },
    { key: 'decor/pale_wood/elf_lantern', tx: 22, ty: 19, light: { radius: 52, color: 0xb8dcff, intensity: 0.9, flicker: 'magic', oy: -22 } },
    { key: 'decor/pale_wood/elf_lantern', tx: 41, ty: 14, light: { radius: 52, color: 0xb8dcff, intensity: 0.9, flicker: 'magic', oy: -22 } },
    { key: 'decor/pale_wood/elf_lantern', tx: 30, ty: 23, light: { radius: 46, color: 0xb8dcff, intensity: 0.8, flicker: 'magic', oy: -22 } },
    { key: 'decor/pale_wood/column', tx: 18, ty: 6 }, { key: 'decor/pale_wood/column', tx: 30, ty: 6 },
    { key: 'decor/pale_wood/column_fallen', tx: 30, ty: 10 }, { key: 'decor/pale_wood/column_fallen', tx: 6, ty: 26 },
    { key: 'decor/pale_wood/moonpetals', tx: 8, ty: 11, flat: true }, { key: 'decor/pale_wood/moonpetals', tx: 14, ty: 8, flat: true },
    { key: 'decor/pale_wood/moonpetals', tx: 13, ty: 18, flat: true }, { key: 'decor/pale_wood/moonpetals', tx: 17.5, ty: 18, flat: true }, { key: 'decor/pale_wood/moonpetals', tx: 34, ty: 23, flat: true },
  ],
  map: `
RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR
ARRRARAARRRRAAARARRAARARAARRRRARRRRRRARRRRRRRARR
RA*******AAAA**A*A*AA##**!*##AAAARRRRRRRRRRRAAAR
RA*AAAA*A*AAA*A****AA##****##AAAARRRRRRRRRRRAARR
RA**AAA***AAA**A****A###Q####AAAAA*ννννννν**AAAR
RRAA**A*A******A*AA****ccc**AAA****νννννννA*AARR
RRA**V************Accccccccτcc*****νννDννν**A*RR
RR*****************cαcccαcccαc*A***ccccccc****AR
RRA**A****ννν****AAcccccccccccA*A**ccccccσ***ARR
RA********ννν***ε**ccσcccccσcc*****σ**=*A*AAAARR
RA****************Acαcccαcccαc********=*AAA*!ARR
RA*****************ccccccccccc***A***%=%AA**AAAR
RR*AA********τ*****A****=****η*η******=*A**AAARR
RAAAA******=*****AAA****=***A******A*c=*A*AAAARR
RR**A***ε*c==*******α**c=**α***c*cα**c=*********
RAA*AAA*****=****A***Ac*========================
RA***A****A*==ννν***c*==========================
RR**V*A**A**c=νων**======******c=***************
RA*******A**cc*c=====*c==***A***=*ννν**AAA*A**AR
RR***AA*τ****c*===c**A*==*A*****=*ννν**A**A***AR
RR*A*A*******==****ε**c==******φ=c*******ε*A**RR
RRA**A*ν**ν*==***A****c==cA*****=*****δ***A***AR
RA*AAA*****=δc***AA*A**==*******B*==*******A**RR
RA********==******A*A**==**********==*c*******AR
RA*AA**δ*************A*==*AA********=iiiii***ARR
RA*AA*******==========*==**********iiiiiiiii*AAR
RRRRRRRR**νccν*====η=====**A*******iiiiiiiii**RR
RARR***G*******A*******==***ε*AA***iiiiiiiiV**RR
RRRR!**R**A**AA***AAAA*==*******AA**δiiiii****RR
RARRRRRRRRA***A**AA****==*****A**A*********A*ARR
RRAAARRRRRRARRRAARRARR*==*RARRARRAARARRRRRARRARA
RRRRRRRRRRRRRRRRRRRRRR*==*RRRRRRRRRRRRRRRRRRRRRR
`,
};
RR.WORLD.layout[0][0] = 'pale_wood';
