// The grid of region maps the editor (?editor) shows; null = nothing there. In the game src/world/realm.js places the regions.
// Every region map is REGION_W x REGION_H tiles. Gates sit in the middle of each shared edge:
// north/south gates at columns 22-25, west/east gates at rows 14-17.
RR.WORLD = {
  regionW: 48,
  regionH: 32,
  fill: 'R',
  layout: [
    [null,           'frostfang',   'blackspire'],
    [null,           'elder_downs', null],
    ['ashen_wood',   'hollowmere',  'bone_fields'],
    ['sunken_coast', 'weeping_fen', null],
  ],
};
