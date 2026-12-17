// Sunken Coast: grey beaches and shipwrecks south west of the Ashen Wood. The Drowned Light (lighthouse, H door)
// stands on a rocky point; the Tidecaller's cultists keep a ring of stones by the shore.
// Secrets: a fake wall into a sea cave in the northern cliffs, a cache buried by the Grey Gull wreck.
// Each character is one 16x16 tile; legend in src/world/tiles.js (+ team files). Size must stay 48x32.
RR.regions.sunken_coast = {
  name: 'Sunken Coast',
  tier: 2,
  ambient: 'spore',
  weather: 'rain',
  places: [
    { id: 'drowned_light', name: 'The Drowned Light', tx: 11, ty: 19, r: 6 },
    { id: 'grey_gull', name: 'Wreck of the Grey Gull', tx: 12, ty: 8, r: 5 },
    { id: 'saltmarsh_ruins', name: 'Saltmarsh Ruins', tx: 35, ty: 11, r: 5 },
    { id: 'tidecaller_ring', name: "Tidecaller's Ring", tx: 37, ty: 22, r: 5 },
    { id: 'gravewater_strand', name: 'Gravewater Strand', tx: 28, ty: 25, r: 5 },
  ],
  doors: [{ tx: 11, ty: 19, interior: 'lighthouse' }],
  secrets: [
    { id: 'sea_cave', kind: 'fake', name: "Smugglers' Cave", tx: 33, ty: 3, loot: 'saltworn_helm', gold: 50 },
    { id: 'grey_gull_cache', kind: 'cache', name: "The Gull's Strongbox", tx: 15, ty: 10, loot: 'saltworn_boots', gold: 30 },
  ],
  decor: [
    { key: 'props/lighthouse', tx: 11, ty: 19, light: { radius: 96, color: 0x40e0c8, intensity: 0.9, flicker: 'magic', oy: -72 } },
    { key: 'props/shipwreck', tx: 12, ty: 8 },
    { key: 'props/shipwreck', tx: 28, ty: 25 },
    { key: 'props/wreck_planks', tx: 15, ty: 9, flat: true },
    { key: 'props/wreck_planks', tx: 9, ty: 10, flat: true },
    { key: 'props/wreck_planks', tx: 31, ty: 24, flat: true },
  ],
  map: `
EEEEEEEeTTTTTTTTTTTTTT.==.TTTTTTTTTTTTTTTTTTTTTT
EEEEEEee---,T.T,TxTT...==..T,TRRRRRRRRT.T.TT,T.T
EEEEEEEEe---....,x..,..==,....RRxxxxRR.x....x.xT
EEEEEEEe---.....,x.....==,y.x.RRx!xxRR......x.TT
EEEEEEEee----..,.x.,.x.==.x.,.RRxxxxRR.,.....,TT
EEEEEEEEE---xx....,,...==.....RRRGRRRR,,...C..TT
EEEEEEEEe----.x,..,....====xx...x...,,xx.,....TT
EEEEEEEEEe---..x.,.x..x====.,.x,..xx..x.,......T
EEEEEEEEEe-RRR....x......==.,.xx.,.x..xxr,.rmrTT
EEEEEEEEEee---.xx,J......==,x.x#####..##gxmm,mrT
EEEEEEEEEEe---.!.......,x==....#___#..#_#mrm..mT
EEEEEEEEEEee---x..x.,...,==x...#_C__..#u#.m..mmT
EEEEEEEEEEE-J--......xxx.==.,u,##_##..___.mrzr.T
EEEEEEEEEEEe---x.,,....,,==...x.......mm..m.mmTT
EEEEEEEEEEEee---..,,.cccc==.xx....u,,..mr...x...
EEEEEEEERRRRR---,...xccBc=======================
EEEEEEERRRRRRR--.z,..cccc=======================
EEEEEEERRRRRRR---.x....,....,...,,xx,.mmmm.m,...
EEEEEERRRRRRRRR--.,...x,==x.z..x.x..,..rmg.,.m.T
EEEEEEERRRRHRRe---......==..,.y..,x....rmmmm.,mT
EEEEEEE-------e---....x.==..,xx....|...|mmr..mmT
EEEEEE---------===========........|.%.%.|--m.--T
EEEEEEEEEEEEEEe===========.-------..JN...--g---T
EEEEEEEEEEEEEEEe--------------J---|...J.|------T
EEEEEEEEEEEEEEEe---s---------------q...|-eeee-eT
EEEEEEEEEEEEEEEEe-----e---eRRR--eeeeeEeEeEeeEEeT
EEEEEEEEEEEEEEEEeeeeeEeEEEEEeeEEEEEEEEEEEEEEEEET
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEET
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEET
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEET
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEET
EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEET
`,
};
