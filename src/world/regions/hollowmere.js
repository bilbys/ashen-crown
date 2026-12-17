// Hollowmere: the last lit town, a hub in the centre of the world (gates on all four sides; north leads to Elder Downs).
// Each character is one 16x16 tile; legend in src/world/tiles.js (+ src/world/doors.js for H). Size must stay 48x32.
// Gates: north/south at columns 22-25, west/east at rows 14-17. Keep them open so regions connect.
// Buildings: ^ roof / # wall footprints covered by facade art (facades, assets/town/), H = door into an interior
// (doors list, src/world/interiors/). The townsfolk live indoors now. B = plaza bonfire, P = fallback start, C = chest.
// props: small decorations from assets/town/ placed on tile (tx, ty), feet at the bottom of the tile.
RR.regions.hollowmere = {
  name: 'Hollowmere',
  ambient: 'ash',
  tier: 1,
  doors: [
    { tx: 15, ty: 10, interior: 'last_lantern' },
    { tx: 31, ty: 9, interior: 'chapel' },
    { tx: 40, ty: 14, interior: 'town_hall' },
    { tx: 5, ty: 10, interior: 'smithy' },
    { tx: 12, ty: 23, interior: 'general_store' },
    { tx: 4, ty: 27, interior: 'apothecary' },
    { tx: 30, ty: 26, interior: 'grave_hut' },
  ],
  // tx/ty: footprint top-left tile, w/h: footprint size in tiles (the art may rise above it)
  facades: [
    { key: 'town/tavern', tx: 11, ty: 5, w: 10, h: 6, smoke: [133, 2] },
    { key: 'town/chapel', tx: 27, ty: 2, w: 9, h: 8 },
    { key: 'town/town_hall', tx: 36, ty: 9, w: 9, h: 6 },
    { key: 'town/smithy', tx: 2, ty: 6, w: 7, h: 5, smoke: [89, 2] },
    { key: 'town/general_store', tx: 9, ty: 19, w: 7, h: 5 },
    { key: 'town/apothecary', tx: 2, ty: 23, w: 6, h: 5 },
    { key: 'town/grave_hut', tx: 28, ty: 23, w: 5, h: 4, smoke: [63, 4] },
  ],
  places: [
    { id: 'lantern_square', name: 'Lantern Square', tx: 24, ty: 15, r: 7 },
    { id: 'old_well', name: 'The Old Well', tx: 29, ty: 13, r: 3 },
    { id: 'ashen_rest', name: 'Ashen Rest Graveyard', tx: 39, ty: 23, r: 6 },
    { id: 'nettle_garden', name: 'Nettle\'s Herb Garden', tx: 9, ty: 26, r: 3 },
  ],
  props: [
    { key: 'town/well', tx: 29, ty: 13, solid: true },
    { key: 'town/market_stall', tx: 18.5, ty: 12, solid: true, w: 2 },
    { key: 'town/anvil', tx: 9, ty: 10, solid: true },
    { key: 'town/barrel', tx: 9, ty: 8, solid: true },
    { key: 'town/barrel', tx: 10, ty: 10, solid: true },
    { key: 'town/barrel', tx: 21, ty: 10, solid: true },
    { key: 'town/barrel', tx: 16, ty: 23, solid: true },
    { key: 'town/barrel', tx: 33, ty: 26, solid: true },
  ],
  map: `
TTTTTTTTTTTTTTTTTTTTTT====TTTTTTTTTTT~~~~~~~~~~~
TTT...,..........,....====..,........~~~~~~~~~~~
TT.......T..,....T....====.^^^^^^^^^.~~~~~~~~~~~
T..T...,..........,...====.^^^^^^^^^.~~~~~~~~~~~
T.,..........,........====.^^^^^^^^^..~~~~~~~~~~
T.......,..^^^^^^^^^^.====.^^^^^^^^^...~~~~~~~~~
T.^^^^^^^..^^^^^^^^^^.====.^^^^^^^^^,....~~~~~~~
T.^^^^^^^,.^^^^^^^^^^.====.#########....T.,.~~~~
T.^^^^^^^..##########.====,#########.,.........T
T.#######.,##########,====.####H####^^^^^^^^^..T
T.###H###..####H#####.==========....^^^^^^^^^..T
T....=.....,...cccccccccccccccccc,..^^^^^^^^^..T
T....=,........cccccccccccccccccc...#########..T
T,...=......,..cccccccccBccccccccT,.#########,.T
.....=.,.......cccccccccccccccccc...####H####...
===============cccccccccccccccccc===============
===============cccccccccccccccccc===============
...,..........,cccccccccccccccccc...,.......T...
T........,.....cccccccccPcccccccc.........,....T
T.T.,....^^^^^^^ccccccccccccccccc.############.T
T........^^^^^^^ccccccccccccccccc.#,,,,,,,,,,#.T
T....,...^^^^^^^,.....====.,......#,+,+,+,+,,#.T
T........#######......====.......,#,,,,,,,,,,#.T
T.^^^^^^.###H###.,....====..^^^^^.#,+,+,,,+,,#.T
T,^^^^^^....==============..^^^^^.#,,,,,,,,,,#.T
T.^^^^^^rrr.......,...====..#####..,+,+,+,+,,#.T
T.######rrr..,........====..##H##..,,,,,,,,,,#,T
T.##H###,r....T....,..=========...#,,,,,,,,C,#.T
T..,====.www..,.......====........############.T
T........www.......T,.====.....,..........,....T
TTT.,..........,......====,..........,.......TTT
TTTTTTTTTTTTTTTTTTTTTT====TTTTTTTTTTTTTTTTTTTTTT
`,
};
