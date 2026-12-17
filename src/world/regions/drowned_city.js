// The Drowned City (tier 4, DROWNED): the roofs, bell towers and broken bridges of a city under a black sea.
// Size must stay 48x32. All four edges are solid: the only way in is the ferry from the Sunken Coast (src/world/drowned_ferry.js).
// Own map characters (Cyrillic upper case, one character each; several look like Latin letters but are not):
//   walkable   У slate roof   З planks   Й rubble
//   enemies    Б bell thrall (roof)   Г chorister (roof)   И anchor husk (rubble)   Ё drowned sailor (rubble)
//   people     Т the widow   Х the diver       things   Ъ silent city bell (solid)
//   in the Drowned Cathedral: Ж pit, dry only at low water   Л shallows, deep at high water   П raft, afloat at middle and high water
//              Ф raft, afloat at high water   Д / Ц / Ш the low, middle and high bell   Ч a Voice   Ы lever   Ь shortcut gate
//              Щ the Queen's gate   Э Ninthbell's altar   Я the Drowned Queen   В thrall   К chorister   М husk
// Solid ground sits on the sea; its south edges get eaves from src/world/drowned_town.js. Saltrest is a safe zone (same file).
// Wall and rock tiles (# R) are raised by src/world/elevation.js with assets/cliffs/{wall,rock}_drowned_city.png.
Object.assign(RR.LEGEND, {
  У: { tile: 'dr_roof' }, З: { tile: 'dr_plank' }, Й: { tile: 'dr_rubble' },
  Б: { tile: 'dr_roof', spawn: 'bell_thrall' }, Г: { tile: 'dr_roof', spawn: 'chorister' },
  И: { tile: 'dr_rubble', spawn: 'anchor_husk' }, Ё: { tile: 'dr_rubble', spawn: 'drowned_sailor' },
  Т: { tile: 'dr_plank', spawn: 'npc_dr_widow' }, Х: { tile: 'dr_plank', spawn: 'npc_dr_diver' },
  Ъ: { tile: 'dr_rubble', solid: true, spawn: 'dr_city_bell' },
  Ж: { tile: 'crypt_floor' }, Л: { tile: 'crypt_floor' }, П: { tile: 'crypt_floor' }, Ф: { tile: 'crypt_floor' },
  Д: { tile: 'crypt_floor', solid: true, spawn: 'dr_bell_low' }, Ц: { tile: 'crypt_floor', solid: true, spawn: 'dr_bell_mid' }, Ш: { tile: 'crypt_floor', solid: true, spawn: 'dr_bell_high' },
  Ч: { tile: 'crypt_floor', solid: true, spawn: 'dr_voice' }, Ы: { tile: 'crypt_floor', solid: true, spawn: 'dr_lever' }, Э: { tile: 'crypt_floor', solid: true, spawn: 'dr_altar' },
  Ь: { tile: 'crypt_floor', solid: true }, Щ: { tile: 'crypt_floor', solid: true },
  Я: { tile: 'crypt_floor', spawn: 'drowned_queen' }, В: { tile: 'crypt_floor', spawn: 'bell_thrall' }, К: { tile: 'crypt_floor', spawn: 'chorister' }, М: { tile: 'crypt_floor', spawn: 'anchor_husk' },
});
// The base tiles share the region's art, so the files live in assets/tiles/drowned_city/ only.
['dr_roof', 'dr_plank', 'dr_rubble'].forEach((t) => { if (RR.ASSETS && !RR.ASSETS[`tiles/${t}`]) RR.ASSETS[`tiles/${t}`] = RR.ASSETS[`tiles/drowned_city/${t}`]; });
RR.DUNGEON_DOORS.drowned_city = 'drowned_cathedral';

RR.regions.drowned_city = {
  name: 'The Drowned City',
  ambient: 'spore',
  tier: 4,
  weather: 'fog',
  darkness: 0.1,
  grade: { gain: [0.86, 0.98, 1.06], sat: 0.82 },
  climate: [['overcast', 2], ['fog', 3], ['drizzle', 2], ['rain', 2], ['storm', 1]],
  doors: [
    { tx: 16, ty: 21, interior: 'drowned_chandlery' },
    { tx: 23, ty: 21, interior: 'drowned_low_tide' },
    { tx: 29, ty: 21, interior: 'drowned_elders_hall' },
    { tx: 13, ty: 7, interior: 'drowned_belfry' },
  ],
  facades: [
    { key: 'drowned/house_chandlery', tx: 15, ty: 19, w: 4, h: 3 },
    { key: 'drowned/house_inn', tx: 21, ty: 19, w: 5, h: 3, smoke: [62, 4] },
    { key: 'drowned/house_hall', tx: 27, ty: 19, w: 5, h: 3 },
    { key: 'drowned/house_belfry', tx: 12, ty: 5, w: 4, h: 3 },
    { key: 'drowned/cathedral_front', tx: 35, ty: 3, w: 11, h: 7 },
  ],
  places: [
    { id: 'lantern_quay', name: 'Lantern Quay', tx: 7, ty: 26, r: 5 },
    { id: 'saltrest', name: 'Saltrest', tx: 23, ty: 25, r: 7 },
    { id: 'leaning_belfry', name: 'The Leaning Belfry', tx: 14, ty: 9, r: 4 },
    { id: 'kings_causeway', name: "The King's Causeway", tx: 29, ty: 12, r: 5 },
    { id: 'wreckers_reef', name: "Wreckers' Reef", tx: 41, ty: 25, r: 5 },
    { id: 'drowned_cathedral', name: 'The Cathedral Stair', tx: 40, ty: 11, r: 4 }, // the cathedral door (the atlas and Act IV point here)
  ],
  secrets: [
    { id: 'dr_chimney_room', kind: 'fake', name: "The Sweep's Garret", tx: 6, ty: 10, loot: ['potion_soul', 'rune_stone'], gold: 120 },
    { id: 'dr_sunken_raft', kind: 'cache', name: 'The Raft That Waited', tx: 9, ty: 18, loot: ['soul_essence', 'potion_health_greater'], gold: 90 },
    { id: 'dr_toll_house', kind: 'cracked', name: "The King's Toll House", tx: 32, ty: 8, loot: ['rune_stone', 'potion_mana_greater'], gold: 180 },
    { id: 'dr_vestry', kind: 'fake', name: 'The Dry Vestry', tx: 39, ty: 19, loot: ['potion_soul', 'soul_essence'], gold: 130 },
    { id: 'dr_wreck_cache', kind: 'cache', name: "The Last Ship's Wages", tx: 38, ty: 28, loot: ['rune_stone', 'driftwood'], gold: 200 },
  ],
  decor: [
    { key: 'decor/drowned_city/lantern_pole', tx: 4, ty: 23, light: { radius: 54, color: 0xffa858, intensity: 0.85, flicker: 'fire', ox: 4, oy: -22 } },
    { key: 'decor/drowned_city/lantern_pole', tx: 9, ty: 28, light: { radius: 60, color: 0xffa858, intensity: 0.9, flicker: 'fire', ox: 4, oy: -22 } },
    { key: 'decor/drowned_city/lantern_pole', tx: 13, ty: 25, light: { radius: 54, color: 0xffa858, intensity: 0.85, flicker: 'fire', ox: 4, oy: -22 } },
    { key: 'decor/drowned_city/lantern_pole', tx: 21, ty: 27, light: { radius: 60, color: 0xffa858, intensity: 0.9, flicker: 'fire', ox: 4, oy: -22 } },
    { key: 'decor/drowned_city/lantern_pole', tx: 31, ty: 24, light: { radius: 54, color: 0xffa858, intensity: 0.85, flicker: 'fire', ox: 4, oy: -22 } },
    { key: 'decor/drowned_city/lantern_pole', tx: 19, ty: 18, light: { radius: 50, color: 0xffa858, intensity: 0.8, flicker: 'fire', ox: 4, oy: -22 } },
    { key: 'decor/drowned_city/mooring_post', tx: 5, ty: 28 }, { key: 'decor/drowned_city/mooring_post', tx: 10, ty: 27 },
    { key: 'decor/drowned_city/net_rack', tx: 16, ty: 27 }, { key: 'decor/drowned_city/net_rack', tx: 27, ty: 27 }, { key: 'decor/drowned_city/net_rack', tx: 9, ty: 23 },
    { key: 'decor/drowned_city/crate_stack', tx: 19, ty: 23 }, { key: 'decor/drowned_city/crate_stack', tx: 26, ty: 23 }, { key: 'decor/drowned_city/crate_stack', tx: 3, ty: 27 },
    { key: 'decor/drowned_city/chimney', tx: 5, ty: 13 }, { key: 'decor/drowned_city/chimney', tx: 18, ty: 11 }, { key: 'decor/drowned_city/chimney', tx: 15, ty: 14 }, { key: 'decor/drowned_city/chimney', tx: 21, ty: 14 },
    { key: 'decor/drowned_city/bell_tower', tx: 25, ty: 5 }, { key: 'decor/drowned_city/bell_tower', tx: 32, ty: 22 }, { key: 'decor/drowned_city/bell_tower', tx: 2, ty: 9 },
    { key: 'decor/drowned_city/broken_spire', tx: 24, ty: 17 }, { key: 'decor/drowned_city/broken_spire', tx: 28, ty: 4 }, { key: 'decor/drowned_city/broken_spire', tx: 18, ty: 3 }, { key: 'decor/drowned_city/broken_spire', tx: 32, ty: 18 },
    { key: 'decor/drowned_city/drowned_saint', tx: 38, ty: 11, light: { radius: 30, color: 0x40e0c8, intensity: 0.5, flicker: 'magic', oy: -28 } },
    { key: 'decor/drowned_city/drowned_saint', tx: 42, ty: 11, light: { radius: 30, color: 0x40e0c8, intensity: 0.5, flicker: 'magic', oy: -28 } },
    { key: 'props/shipwreck', tx: 40, ty: 27 }, { key: 'props/wreck_planks', tx: 43, ty: 25, flat: true },
    { key: 'decor/drowned_city/flotsam', tx: 28, ty: 11, flat: true }, { key: 'decor/drowned_city/flotsam', tx: 37, ty: 22, flat: true }, { key: 'decor/drowned_city/flotsam', tx: 13, ty: 29, flat: true },
    { key: 'decor/drowned_city/kelp', tx: 28, ty: 13, flat: true }, { key: 'decor/drowned_city/kelp', tx: 5, ty: 17, flat: true }, { key: 'decor/drowned_city/kelp', tx: 34, ty: 28, flat: true }, { key: 'decor/drowned_city/kelp', tx: 44, ty: 13, flat: true },
  ],
  map: `
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE
EERREEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE###########EE
EEREEEEEEREEEEEEEEEERREEEEEEEEEEEEE###########EE
EEEEEEEEEEEE^^^^EEEEEREEEEEEEEEEEEE###########EE
EEEEEEEEEEEE^^^^EEEEEEEEEEEEEE################EE
EEEEEEEEEEEE#H##EEEEEEEEEEEREE#ЙЙЙ############EE
EEEE#####УeЙЙЙЙЙЙeEEEEEEEEEEEE#ЙЙЙ############EE
EEEE#УУУ#ЪУeЙЙЙЙЙЙEEEEEEEEEEEE#ЙЙЙ######D#####EE
EEEE#УУУ#УУEEEУУУУУУУУУEEEEEEE##Q##EЙЙЙcccЙЙЙЙEE
EEEE##G##ГУEEEУУУУУУУБУcccceeeccccccЙЙЙcccЙЙЙЙEE
EEEEУУУУУУУЗЗЗУУУУУГУУУccЁceЙecИccЁcЙЙЙcccЙИЙЙEE
EEEEУУУУУУУЗЗЗУУБУУУУУУcccceeeccccccЙЙЙcccЙЙЙЙEE
EEEEУУБУУУУEEEУУУУУУУУУEcЪcEEEEEEEEEЙЙБЙЙЙЙЙЙЙEE
EEEEeУУУУУeEEEeУУУУУУУeEEEEEEEEEEEEEeЙЙЙЙЙЙГЙЙEE
EEEEEeeeEEEEEEEEEEEЗЗEEEEEEEEEEEEREEeЙЙЙЙЙЙЙЙeEE
EEEEEeeЗЗЗЗEEEEEEEEЗЗEEEEERREEEEEREEE##G##ЙЙЙeEE
EEEEEeeЗЗ!ЗEEEEEEEEЗЗEEEEEEEEEEEEEEEE#ЙЙЙ#eЙЙeEE
ERREEEEЗЗЗeEEEE^^^^ЗЗ^^^^^E^^^^^EEEEE#ЙЙЙ#eЙЙeEE
EEEEEEEEEEEEEEE^^^^ЗЗ^^^^^E^^^^^EEEEE#####eЙЙЙEE
EEEEEEEEEEEEEEE#H##ЗЗ##H##E##H##EEEEEEEEEEeЙЙЙEE
EEEEEEEEEEEEEEeЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗEEEeeeЙЙЙЙЙГЙEE
EEEЗЗЗЗЗЗЗЗEEEЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗEEEeeeЙЙЙЁЙЙЙRE
EEEЗЗЗЗЗЗЗЗЗEEЗЗЗЗТЗЗЗЗЗЗЗЗЗЗЗЗЗЗEEEЙЙЁЙ---ЙЪЙEE
EEEЗЗBЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗcccccЗЗЗЗХЗЗЗЗЗЙЙЙЙ---ЙЙЙEE
EEEЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗcccccЗЗЗЗЗЗЗЗЗЗЙЙЙЙЙЙЙЙЙЙEE
EEEЗЗЗЗЗЗЗЗЗEEЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗeeeЙ----ЙИeeeEE
EEEEЗЗЗЗЗЗЗЗEEeЗЗЗЗЗЗЗЗЗЗЗЗЗЗЗeeeeeee-!--ЙЙeeeEE
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE
EEEEEEEEEEEEEEEEERREEEEEEEEEEEREEEEEEEEEEEEEEEEE
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE
`,
};
RR.WORLD.layout[3][2] = 'drowned_city';
