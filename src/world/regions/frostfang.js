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
A*****A************R*A**==**A*=====***V*********
AA*A**A*********A**A****==*A********============
AAA**R*A**A*K**A*****R**==**********============
AAA*********RAv*****======**A*******************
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
