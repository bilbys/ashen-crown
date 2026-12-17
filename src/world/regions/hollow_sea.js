// The Hollow Sea (tier 3, SANDS): grey ash dunes over a drowned kingdom, west of the Elder Downs.
// Size must stay 48x32. Gates: north and south at columns 22-25, east at rows 14-17. The west edge is solid.
// Own map characters (Latin-1 letters, one character each):
//   á / â  crypt stairs down / out (only in the Endless Crypt)    ã husk   ä burrower   å djinn
//   æ the gate guard   ç the scholar   é the Fifth Grave   ê sand that blocks (under tents, wagons, ribs and ruins)
// Tents: their footprints are ê tiles covered by `facades`; H = door into src/world/interiors/sands_*.js.
// The camp is a safe zone: src/world/sands_hollow_sea.js turns enemies back at its edge.
Object.assign(RR.LEGEND, {
  '\u00e1': { tile: 'crypt_floor', spawn: 'crypt_down' },
  '\u00e2': { tile: 'crypt_floor', spawn: 'crypt_leave' },
  '\u00e3': { tile: 'sand', spawn: 'sand_husk' },
  '\u00e4': { tile: 'sand', spawn: 'dune_burrower' },
  '\u00e5': { tile: 'sand', spawn: 'ash_djinn' },
  '\u00e6': { tile: 'dry_dirt', spawn: 'npc_sands_guard' },
  '\u00e7': { tile: 'dry_dirt', spawn: 'npc_sands_scholar' },
  '\u00e9': { tile: 'sand', solid: true, spawn: 'sands_cairn' },
  '\u00ea': { tile: 'sand', solid: true },
});
Object.assign(RR.SPAWN_SPRITES, {
  crypt_down: 'sands/crypt_down', crypt_leave: 'sands/crypt_leave', sand_husk: 'sands/sand_husk_idle', dune_burrower: 'sands/dune_burrower_idle',
  ash_djinn: 'sands/ash_djinn_idle', npc_sands_guard: 'sands/sands_guard_idle', npc_sands_scholar: 'sands/sands_scholar_idle', sands_cairn: 'sands/cairn',
});
RR.DUNGEON_DOORS.hollow_sea = 'endless_crypt';
if (RR.Foliage?.REGION) {
  RR.Foliage.REGION.hollow_sea = {
    sand: [0.03, ['thorn', 'ash'], 0.06, 'bone'], ash: [0.04, ['ash'], 0.06, 'ash'], dry_dirt: [0.05, ['dry'], 0.05, 'bone'], path: [0, ['ash'], 0.02, 'ash'],
    cobble: [0.02, ['dry'], 0.03, 'bone'],
  };
  if (RR.Foliage.REGION_GROUND) RR.Foliage.REGION_GROUND.hollow_sea = 'sand';
}
if (RR.Water?.REGION_KIND) RR.Water.REGION_KIND.hollow_sea = { water: 'lake' };

RR.regions.hollow_sea = {
  name: 'The Hollow Sea',
  ambient: 'ash',
  tier: 3,
  weather: 'ashfall',
  darkness: 0.04,
  grade: { gain: [1.05, 0.99, 0.9], sat: 0.82 },
  climate: [['clear', 3], ['ashfall', 2], ['ashgust', 2], ['ashstorm', 3]],
  doors: [
    { tx: 32, ty: 21, interior: 'sands_pavilion' },
    { tx: 40, ty: 21, interior: 'sands_bazaar' },
    { tx: 40, ty: 28, interior: 'sands_resthouse' },
  ],
  facades: [
    { key: 'sands/tent_master', tx: 29, ty: 18, w: 6, h: 4 },
    { key: 'sands/tent_trader', tx: 38, ty: 18, w: 5, h: 4 },
    { key: 'sands/tent_rest', tx: 38, ty: 25, w: 5, h: 4 },
  ],
  places: [
    { id: 'last_well_camp', name: 'Camp of the Last Caravan', tx: 35, ty: 23, r: 8 },
    { id: 'the_ribs', name: 'The Ribs', tx: 9, ty: 23, r: 5 },
    { id: 'sunken_belfry', name: 'The Sunken Belfry', tx: 37, ty: 6, r: 4 },
    { id: 'well_of_names', name: 'The Well of Names', tx: 15, ty: 12, r: 3 },
    { id: 'buried_court', name: 'The Buried Court', tx: 9, ty: 8, r: 3 },
    { id: 'endless_crypt', name: 'Mouth of the Endless Crypt', tx: 9, ty: 3, r: 2 }, // the crypt door (the atlas and Act IV point here)
  ],
  secrets: [
    { id: 'sands_rib_cache', kind: 'cache', name: 'The Smuggler\'s Rib', tx: 4, ty: 27, loot: ['potion_soul', 'spiced_water'], gold: 60 },
    { id: 'sands_bell_vault', kind: 'cracked', name: 'The Bell-Ringer\'s Cell', tx: 44, ty: 4, loot: ['rune_stone', 'soul_essence'], gold: 90 },
    { id: 'sands_false_rock', kind: 'fake', name: 'The Hollow Rock', tx: 5, ty: 14, loot: ['potion_health_greater', 'frost_shard'], gold: 80 },
    { id: 'sands_wine_cellar', kind: 'cracked', name: 'The King\'s Cellar', tx: 1, ty: 6, loot: ['potion_soul', 'ember_shard'], gold: 110 },
    { id: 'sands_fifth_grave', kind: 'cairn', name: 'The Fifth Grave', tx: 29, ty: 2 },
  ],
  // animated or lit camp props, placed by src/world/sands_hollow_sea.js
  props: [
    { key: 'sands/cookfire', tx: 30, ty: 24, light: { radius: 58, color: 0xff9a4a, intensity: 0.85, flicker: 'fire' } },
    { key: 'sands/cookfire', tx: 37, ty: 27, light: { radius: 58, color: 0xff9a4a, intensity: 0.85, flicker: 'fire' } },
    { key: 'sands/pack_beast', tx: 43, ty: 23, solid: true, w: 2 },
    { key: 'sands/pack_beast', tx: 28, ty: 28, solid: true, w: 2 },
  ],
  decor: [
    { key: 'decor/hollow_sea/wagon', tx: 28.5, ty: 26 },
    { key: 'decor/hollow_sea/wagon', tx: 31.5, ty: 28 },
    { key: 'decor/hollow_sea/wagon', tx: 34.5, ty: 28 },
    { key: 'decor/hollow_sea/awning', tx: 35.5, ty: 20, light: { radius: 44, color: 0xffb060, intensity: 0.7, flicker: 'fire', oy: -18 } },
    { key: 'decor/hollow_sea/water_jars', tx: 43, ty: 27 },
    { key: 'decor/hollow_sea/water_jars', tx: 37, ty: 20 },
    { key: 'decor/hollow_sea/waymark', tx: 26, ty: 19 },
    { key: 'decor/hollow_sea/waymark', tx: 21, ty: 13 },
    { key: 'decor/hollow_sea/waymark', tx: 26, ty: 3 },
    { key: 'decor/hollow_sea/waymark', tx: 44, ty: 13 },
    { key: 'decor/hollow_sea/waymark', tx: 21, ty: 29 },
    { key: 'decor/hollow_sea/giant_rib', tx: 5.6, ty: 20 }, { key: 'decor/hollow_sea/giant_rib', tx: 8.6, ty: 20 }, { key: 'decor/hollow_sea/giant_rib', tx: 11.6, ty: 20 },
    { key: 'decor/hollow_sea/giant_rib_r', tx: 4.6, ty: 25 }, { key: 'decor/hollow_sea/giant_rib_r', tx: 7.6, ty: 25 }, { key: 'decor/hollow_sea/giant_rib_r', tx: 10.6, ty: 25 },
    { key: 'decor/hollow_sea/giant_skull', tx: 13, ty: 23 },
    { key: 'decor/hollow_sea/sunken_belfry', tx: 36.5, ty: 5, light: { radius: 40, color: 0x40e0c8, intensity: 0.45, flicker: 'magic', oy: -50 } },
    { key: 'decor/hollow_sea/sunken_tower', tx: 30.5, ty: 4 },
    { key: 'decor/hollow_sea/broken_column', tx: 5, ty: 4 }, { key: 'decor/hollow_sea/broken_column', tx: 13, ty: 4 },
    { key: 'decor/hollow_sea/broken_column', tx: 5, ty: 8 }, { key: 'decor/hollow_sea/broken_column', tx: 13, ty: 8 },
    { key: 'decor/hollow_sea/half_statue', tx: 6, ty: 11 }, { key: 'decor/hollow_sea/half_statue', tx: 12, ty: 28 },
    { key: 'decor/hollow_sea/dune_ripple', tx: 10, ty: 29, flat: true }, { key: 'decor/hollow_sea/dune_ripple', tx: 16, ty: 22, flat: true },
    { key: 'decor/hollow_sea/dune_ripple', tx: 40, ty: 10, flat: true }, { key: 'decor/hollow_sea/dune_ripple', tx: 29, ty: 12, flat: true },
    { key: 'decor/hollow_sea/dune_ripple', tx: 19, ty: 8, flat: true }, { key: 'decor/hollow_sea/tiny_bones', tx: 10, ty: 22, flat: true },
    { key: 'decor/hollow_sea/tiny_bones', tx: 34, ty: 9, flat: true }, { key: 'decor/hollow_sea/tiny_bones', tx: 30, ty: 3, flat: true },
  ],
  map: `
RRRRRRRRRRRRRRRRRRRRRR====RRRRRRRRRRRRRRRRRRRRRR
RR--RRRRRR--RR--RRRRRR-==-RRRRRR--RRRRRRRRRRRRRR
R--######D######-RRRRR=--aRabéaa----cccxcc----RR
Ra-#c-cc__ccccc#-RRR---==aaabbaa-#xx----ccRRRRRR
RRR#cccc_c_cc-c#-RRR--====a---êê--ccac-ãxxRb!bRR
RRR#--ãc___cccc---RRaaa==-aaT---ac-cêêcc-cQbbbRR
R!xQ--cc__cãc---aaRRx--=-xxx---ãaca--cca-cRRRRRR
RRR#ccc-_c_c-cc-aaaaãx===x------a--ccaccc#RRRRRR
RRR#c-c-___cåcc#-xx----===--RRRR--#c-cåcx-----RR
Rxx#cccc___cc-c-x-ä-T-===a--RRRR------x-------RR
RR--###-ccc###------a-a===xxaRRa----a-aaa-aT-RRR
RR----------=-----==-====-xxa-a--ä--a---aaaa-RRR
RaaRRRãRRRa--==---=-=--===-T-a-a----RRRR--aä---R
RaaRRRRRRR-a-|-~~x|x--===------a----RRRRRRaa---R
RR-RR!xxG-aax-~~~~----====-=--=-=---=----=-----=
RR-RRRRRRR-a--~~~~-x--===--===========-====-====
R--RRRRRRR--x|-~~-|-aa===a========-=-===-===-===
R---aaaa-aT-x-xx--------=a-----=--==---=---===-=
RRT------åx-ä---RRR----==aaaaêêêêêê---êêêêêa-RRR
RRR-b-b----xb-b-RRR----==aax-êêêêêê-xxêêêêê--RRR
RR--aêabê-aê-----RRR---==---xêêêêêêêêxêêêêê-xRRR
RR--babaaaaa--b--------===-æ-êêêHêêxxxêêHêê-xRRR
RRR-aabãab--êêê--aa-ä--==a=============x=x-x-RRR
RRR-abaa--ãbêêêaaaaaaaa==a===========x-===x=xRRR
RRx-a--a------a-T-aa---============B========-RRR
RRx-bê-aê--ê----aaaa--===-a--xx-x-xxxxêêêêê--RRR
RR--b---b---bbã-----aa====a-êêx--çx--xêêêêê-RRRR
RR--!b-äb-b--bb----Taaa===--xx--xx---xêêêêê-RRRR
RR-a--------aaa-aå-a-x-===----xêêxêê--êêHêê-RRRR
RR-----------aaaaa--xxx=-=-x-x-xx-xxxxxxxxxxRRRR
RRR-RRRR-x-x--RRRRRRRR===-RRRRRRRRRRRRRRRRRRRRRR
RRRRRRRRRRRRRRRRRRRRRR====RRRRRRRRRRRRRRRRRRRRRR
`,
};
RR.WORLD.layout[1][0] = 'hollow_sea';
