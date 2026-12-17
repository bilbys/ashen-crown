// Hollowmere: the last lit town, a ruined hub in the centre of the world (gates on all four sides).
// Each character is one 16x16 tile; legend in src/world/tiles.js. Size must stay 48x32.
// Gates: north/south at columns 22-25, west/east at rows 14-17 - keep them open so regions connect.
// Townsfolk (src/npcs/): 1 blacksmith (smithy yard, NW), 2 priest (chapel, NE), 3 merchant (plaza stall),
// 4 witch (herb patch, SW), 5 gravekeeper (graveyard, SE). C = chest.
// props: decorations from assets/town/ placed on tile (tx, ty), feet at the bottom of the tile.
RR.regions.hollowmere = {
  name: 'Hollowmere',
  ambient: 'ash',
  props: [
    { key: 'town/forge', tx: 6, ty: 8, solid: true, light: { radius: 56, color: 0xff7a2a, flicker: 'fire' } },
    { key: 'town/anvil', tx: 8, ty: 9, solid: true },
    { key: 'town/barrel', tx: 11, ty: 8, solid: true },
    { key: 'town/barrel', tx: 12, ty: 8, solid: true },
    { key: 'town/well', tx: 14, ty: 10, solid: true },
    { key: 'town/market_stall', tx: 19.5, ty: 10, solid: true, w: 2 },
    { key: 'town/barrel', tx: 30, ty: 9, solid: true },
    { key: 'town/barrel', tx: 12, ty: 13, solid: true },
    { key: 'town/barrel', tx: 46, ty: 21, solid: true },
  ],
  map: `
TTTTTTTTTTTTTTTTTTTTTT====TTTTTTTTTTT~~~~~~~~~~~
TT..,...T.....,.......==......,.....~~~~~~~~~~~~
T...........,.........==..,.........,~~~~~~~~~~~
T..T....,.............==............,..~~~~~~~~T
T.....^^^^^^^.........==^^^^^^^.......~~~~~~~~.T
T,....^^^^^^^.........==^^^^^^^........~~~~~~..T
T.....#######....,....==#######..,.......~~~...T
T.....###d###.........==###d###................T
T...,cccc=ccc.........==ccc=c2c.....T.....,....T
T....cc1c=ccccccccccccc=ccc=ccc.............C..T
T..T.cccc====cccccccc3c=====..........,........T
T............cccccccccc.........T..............T
T....,.......ccccBccccc...........,.......T....T
T............cccccPcccc........................T
=============cccccccccc=========================
......................==..........,....T.......=
....T.................==.......................=
.......^^^^^^^........==...,....................
T....,.^^^^^^^........==.......................T
T......#######........==...T......############.T
T......###d###........==..........#.+.+.+.+.+#.T
T.........=...........==..........#.........C#.T
T.........==========================..+.+.+..#.T
T..,..................==..........#......5...#.T
TT.....T..............==......,...#.+.+...+.+#TT
T.....,...............==..........############.T
T...T.................==......,................T
T......^^^^^^^rr......==..........^^^^^^^......T
T,.....^^^^^^^r4r.....==..........^^^^^^^......T
T......###d###.rr.....==..........###d###......T
TT........============================......TTTT
TTTTTTTTTTTTTTTTTTTTTT====TTTTTTTTTTTTTTTTTTTTTT
`,
};
