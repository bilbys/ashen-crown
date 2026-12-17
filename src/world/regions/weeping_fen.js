// Weeping Fen: foggy poison swamp. The boardwalk leads to the Drowned Crypt (D) in the south east.
// Each character is one 16x16 tile; legend in src/world/tiles.js. Size must stay 48x32.
RR.regions.weeping_fen = {
  name: 'Weeping Fen',
  ambient: 'spore',
  tier: 2,
  places: [
    { id: 'drowned_crypt_gate', name: 'The Drowned Crypt', tx: 36, ty: 23, r: 6 },
    { id: 'mirewatch', name: 'Mirewatch', tx: 27, ty: 5, r: 4 },
    { id: 'sorrowpool', name: 'The Sorrowpool', tx: 9, ty: 9, r: 6 },
    { id: 'black_reach', name: 'Black Reach', tx: 36, ty: 8, r: 6 },
  ],
  secrets: [
    { id: 'drowned_isle', kind: 'fake', name: 'The Drowned Isle', tx: 8, ty: 9, loot: 'fenwarden_gloves', gold: 40 },
  ],
  weather: 'fog',
  darkness: 0.08,
  decor: [
    // scenery (tools/make-region-tiles.js). Nothing here is solid; `flat` art lies on the ground
    { key: 'decor/weeping_fen/gnarled_root', tx: 18, ty: 12 },
    { key: 'decor/weeping_fen/gnarled_root', tx: 23, ty: 19 },
    { key: 'decor/weeping_fen/gnarled_root', tx: 42, ty: 20 },
    { key: 'decor/weeping_fen/gnarled_root', tx: 4, ty: 22 },
    { key: 'decor/weeping_fen/gnarled_root', tx: 14, ty: 4 },
    { key: 'decor/weeping_fen/gnarled_root', tx: 24, ty: 28 },
    { key: 'decor/weeping_fen/sunken_boat', tx: 23, ty: 23 },
    { key: 'decor/weeping_fen/sunken_boat', tx: 42, ty: 9 },
    { key: 'decor/weeping_fen/sunken_boat', tx: 14, ty: 12 },
    { key: 'decor/weeping_fen/corpse_lantern', tx: 19, ty: 6, light: { radius: 48, color: 0x80c030, intensity: 0.75, flicker: 'magic', oy: -20 } },
    { key: 'decor/weeping_fen/corpse_lantern', tx: 23, ty: 13, light: { radius: 48, color: 0x80c030, intensity: 0.75, flicker: 'magic', oy: -20 } },
    { key: 'decor/weeping_fen/corpse_lantern', tx: 33, ty: 17, light: { radius: 48, color: 0x80c030, intensity: 0.75, flicker: 'magic', oy: -20 } },
    { key: 'decor/weeping_fen/corpse_lantern', tx: 11, ty: 13, light: { radius: 48, color: 0x80c030, intensity: 0.75, flicker: 'magic', oy: -20 } },
    { key: 'decor/weeping_fen/corpse_lantern', tx: 38, ty: 18, light: { radius: 48, color: 0x80c030, intensity: 0.75, flicker: 'magic', oy: -20 } },
    { key: 'decor/weeping_fen/corpse_lantern', tx: 22, ty: 4, light: { radius: 48, color: 0x80c030, intensity: 0.75, flicker: 'magic', oy: -20 } },
    { key: 'decor/weeping_fen/fungus_log', tx: 17, ty: 18 },
    { key: 'decor/weeping_fen/fungus_log', tx: 39, ty: 15 },
    { key: 'decor/weeping_fen/fungus_log', tx: 5, ty: 5 },
    { key: 'decor/weeping_fen/fungus_log', tx: 44, ty: 25 },
    { key: 'decor/weeping_fen/skull_totem', tx: 31, ty: 23 },
    { key: 'decor/weeping_fen/skull_totem', tx: 41, ty: 23 },
    { key: 'decor/weeping_fen/skull_totem', tx: 3, ty: 9 },
    { key: 'decor/weeping_fen/skull_totem', tx: 10, ty: 18 },
    { key: 'decor/weeping_fen/rotten_planks', tx: 24, ty: 7, flat: true },
    { key: 'decor/weeping_fen/rotten_planks', tx: 34, ty: 14, flat: true },
    { key: 'decor/weeping_fen/rotten_planks', tx: 23, ty: 25, flat: true },
    { key: 'decor/weeping_fen/algae_mat', tx: 29, ty: 19, flat: true },
    { key: 'decor/weeping_fen/algae_mat', tx: 13, ty: 18, flat: true },
    { key: 'decor/weeping_fen/algae_mat', tx: 30, ty: 14, flat: true },
    { key: 'decor/weeping_fen/algae_mat', tx: 9, ty: 28, flat: true },
  ],
  map: `
TTTTTTTTTTTTTTTTTTTTTTm==mTTTTTTTTTTTTTTTTTTTTTT
TTmTTTTrTTT.TmTTmmTTmTm==mTm.TmTTTTmmTmmTTmmmTTT
TTmmmmTmmmmTmmrrmrmTTmm==mTTmm.TT.mTmmmTmmmmmTTT
TTTTmTmmmrrT.mrmmmrmrrm==mm.mmmmmTmrmmmmmmrrmTTT
TTmrrmmrmmrrrmmmmmTmmmm==rcBcmrmmmmmmmmrmmTmgmmT
Tmmmmmmmmrmmrmmmmmmrmmm==mcccmTmwwwwwwwwwmmmmTTT
TTmmrmwwwwwww.mmmmmm=====mTmmmmwwwwwwwwwwwrmmmTT
TTmmwwwwwwwwwwwmrmmm==mmmmm.TmmwwwwwwwwwwwmmmTTT
TTrmwwwmrmwwwwwmmrm.==mmrmrmmmmwwwwwwwwwwwmrmTmT
TTmmwwwm!mwwwwwmmzmm==mmmmm.mmmrwwwwwwwwwmmmmTmT
TT.mwwwrmrwwwwwmmmmr==mmmmmmmm.mmmmmTmmmmmmmmrTT
TTrmwwwwGwwwwwwmTmmm==T.mmrmmrrmmmmmrmT.TmmrmTTT
TTTmmmwwGwwwwmmmrmmm==mmmmmmmmgmmmmmmrm..W..mTTT
TTm.y..rmmrmmmmmrmmr==rmmmrmmmmrmmm.mrm.y...mmmT
mmmmm..mmmmrmTmmrmmm==mm.mmmmmmmrmmmmmm...y.mTTT
======================rmmmrmmmmrmmmmmmm.....mTmT
=================================mrmrmTmmm.mmTTT
mmmmmmmmgmmrmmmmrmmmmmmmmr=======mrmmmmmmmzmmmTT
Tmmrmrmm.mm.mmmmmmmmmmmmmTmmmTm======mmmmmmmmmmT
TmTrurmmmmrmmmmTmmmmTmmmmrmTmm.======mmTmmmmmmmT
TTTmrmmmwwwwwwwwwTmmmrmmmmwwwwwmmmr==mmmmmmm.mTT
TTTmmmwwwwwwwwwwwwwmmmmmmwwwwwwwmmr==mmmmmmmmTmT
TTmmmmwwwwwwwwwwwwwmmmmmmwwwwwwwmrt==mtrmmmmmmmT
TmTmmrwwwwwwwwwwwwwmmmmmmwwwwwwm####D####mmmmmmT
TmTmmmwwwwwwwwwwwwwmmmmrmmwwwwwm#;;;;;;;#mmmmrTT
Tmmrmmwwwwwwwwwwwwwmmmmmmrmmmmmm#;;W;;;;#mmmmmTT
TT.rmmmmwwwwwwwwwmmmu.mmmmmmmm.mm;g;;u;;#mmmmTmT
TTTmmmmmmmmmmrTmmrmmmmm.mmrgrmmm#;;;;;;;#mmmmTTT
TTT.mmzrmmm.mmmmmmmrmmmmmmmTm.mm####c####mmmmTTT
TTmTm.mrmmmTmmmmTTmmTm.TTTmTTmTmmmmmmmmmmmm.TmTT
TTTTTTTrTmmTTTT.TTTrTTTTTTTTTTmTTTTTTTTTTmTTTmTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
`,
};
