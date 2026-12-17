// Frostfang Peaks: snowfields and wolf packs. Rimeheart's summit shrine (L) at the top of the pass.
// Each character is one 16x16 tile; legend in src/world/tiles.js. Size must stay 48x32.
RR.regions.frostfang = {
  name: 'Frostfang Peaks',
  ambient: 'snow',
  tier: 3,
  places: [
    { id: 'rimeheart_summit', name: "Rimeheart's Summit", tx: 24, ty: 4, r: 6 },
    { id: 'glass_mere', name: 'The Glass Mere', tx: 10, ty: 8, r: 6 },
    { id: 'hunters_lodge', name: "Hunter's Lodge", tx: 39, ty: 12, r: 5 },
    { id: 'wolfjaw_pass', name: 'Wolfjaw Pass', tx: 23, ty: 22, r: 5 },
  ],
  doors: [{ tx: 39, ty: 12, interior: 'hunters_lodge' }],
  secrets: [
    { id: 'rime_grotto', kind: 'fake', name: 'Rime Grotto', tx: 39, ty: 4, loot: 'speedster_boots', gold: 70 },
    { id: 'frozen_shrine', kind: 'cracked', name: 'Frozen Shrine', tx: 3, ty: 20, loot: 'speedster_chest', gold: 70 },
  ],
  weather: 'blizzard',
  decor: [
    // scenery (tools/make-region-tiles.js). Nothing here is solid; `flat` art lies on the ground
    { key: 'decor/frostfang/ice_shards', tx: 5, ty: 5, light: { radius: 34, color: 0x88c8ec, intensity: 0.5, flicker: 'magic', oy: -10 } },
    { key: 'decor/frostfang/ice_shards', tx: 17, ty: 13, light: { radius: 34, color: 0x88c8ec, intensity: 0.5, flicker: 'magic', oy: -10 } },
    { key: 'decor/frostfang/ice_shards', tx: 12, ty: 14, light: { radius: 34, color: 0x88c8ec, intensity: 0.5, flicker: 'magic', oy: -10 } },
    { key: 'decor/frostfang/ice_shards', tx: 14, ty: 5, light: { radius: 34, color: 0x88c8ec, intensity: 0.5, flicker: 'magic', oy: -10 } },
    { key: 'decor/frostfang/ice_shards', tx: 34, ty: 4, light: { radius: 34, color: 0x88c8ec, intensity: 0.5, flicker: 'magic', oy: -10 } },
    { key: 'decor/frostfang/ice_shards', tx: 8, ty: 22, light: { radius: 34, color: 0x88c8ec, intensity: 0.5, flicker: 'magic', oy: -10 } },
    { key: 'decor/frostfang/snow_cairn', tx: 22, ty: 10 },
    { key: 'decor/frostfang/snow_cairn', tx: 26, ty: 12 },
    { key: 'decor/frostfang/snow_cairn', tx: 19, ty: 20 },
    { key: 'decor/frostfang/snow_cairn', tx: 28, ty: 15 },
    { key: 'decor/frostfang/snow_cairn', tx: 19, ty: 28 },
    { key: 'decor/frostfang/frozen_log', tx: 30, ty: 19 },
    { key: 'decor/frostfang/frozen_log', tx: 13, ty: 23 },
    { key: 'decor/frostfang/frozen_log', tx: 41, ty: 27 },
    { key: 'decor/frostfang/frozen_log', tx: 32, ty: 10 },
    { key: 'decor/frostfang/lost_sled', tx: 33, ty: 17 },
    { key: 'decor/frostfang/lost_sled', tx: 24, ty: 22 },
    { key: 'decor/frostfang/buried_banner', tx: 20, ty: 11 },
    { key: 'decor/frostfang/buried_banner', tx: 26, ty: 9 },
    { key: 'decor/frostfang/buried_banner', tx: 16, ty: 24 },
    { key: 'decor/frostfang/frozen_column', tx: 6, ty: 18 },
    { key: 'decor/frostfang/frozen_column', tx: 22, ty: 28 },
    { key: 'decor/frostfang/frozen_column', tx: 33, ty: 7 },
    { key: 'decor/frostfang/snow_drift', tx: 31, ty: 12, flat: true },
    { key: 'decor/frostfang/snow_drift', tx: 39, ty: 21, flat: true },
    { key: 'decor/frostfang/snow_drift', tx: 10, ty: 25, flat: true },
    { key: 'decor/frostfang/snow_drift', tx: 37, ty: 25, flat: true },
    { key: 'decor/frostfang/snow_drift', tx: 15, ty: 27, flat: true },
    { key: 'decor/frostfang/snow_drift', tx: 30, ty: 21, flat: true },
    { key: 'decor/frostfang/snow_drift', tx: 8, ty: 15, flat: true },
    { key: 'decor/frostfang/wolf_tracks', tx: 34, ty: 21, flat: true },
    { key: 'decor/frostfang/wolf_tracks', tx: 24, ty: 20, flat: true },
    { key: 'decor/frostfang/wolf_tracks', tx: 42, ty: 17, flat: true },
    { key: 'decor/frostfang/wolf_tracks', tx: 15, ty: 20, flat: true },
    { key: 'decor/frostfang/wolf_tracks', tx: 37, ty: 28, flat: true },
  ],
  map: `
AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
AA*AAAAAAAAAAAAAARRRRRRRRRRRRRRRAA*AAA**A*AAAAAA
AR*A*A****R******RRcccccccccccRR**ARRRRRRRRA***A
AA***A***********Rcc%cccLccc%ccR****RRRRRRRA**AA
AA*******A*******RcccccccccccccRA***RRi!iRR***AA
AA*A****iiiii****RcccccccccccccR***ARRiiiRR***AA
AAAA**iiiiiiiii**RcccccccccccccR*A**RRRGRRR**AAA
AA***iiiiiiiiiii*RRtccccccccctRR****RRRGRRRA*A*A
AA**iiiiiA**iiiiiRRRRRRR==RRRRRRA**ARRRGRRR****A
AA**iiiii*V*iiiii*******==******A*R***A********A
A*A*iiiii***iiiiiK*A***A==***A******^^^^^^^***RA
A*R**iiiiiiiiiii********==***A******^^^^^^^****A
AA****iiiiiiiii*****AR**==**v*******###H###****A
A**A****iiiii*******A***=======AA***t*****t**A*A
*********************A**==**A*=====***V*********
====================****==*A********============
============K=======*R**==**********============
**************v*****======**A*******************
AA***A***Av*********==***R*A*****A****K***A***AA
ARRRRRR*********A***==****A********AK***v*A**AAA
AR*!**R*************==*****K*******AAA********AA
AR****R*ARA*********==A***A*A*************A***AA
ARRRQRR***********A*==********A***************AA
AA********A******R**==******RA*****A*A**A***A**A
AA*****A***A*****A**==****R*****KA**A*****AAAAAA
AA****K********AA***==***RcBc***A*v*******v**AAA
AA******************=====Accc***************AAAA
AA*********************==****A***AA*AA*A*******A
AAA*A*A********A*******==*********************AA
AAAA****A*A*A*A***AA*A*==**AA**A*A****A**A*****A
AAAAAAAAAAAAA*A*AAAAAA*==***AA*A*AA*AAAAAA*A*AAA
AAAAAAAAAAAAAAAAAAAAAA*==*AAAAAAAAAAAAAAAAAAAAAA
`,
};
