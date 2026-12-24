// ASCII legend for region maps.
// tile  = PNG name in assets/tiles/ (without .png)
// solid = blocks movement
// spawn = object placed on top of the tile (player start, bonfire, enemies...)
RR.LEGEND = {
  // Hollowmere / general
  '.': { tile: 'grass' },
  ',': { tile: 'grass2' },
  '=': { tile: 'path' },
  'c': { tile: 'cobble' },
  '_': { tile: 'floor' },
  '#': { tile: 'wall', solid: true },
  '^': { tile: 'roof', solid: true },
  'd': { tile: 'door', solid: true },
  '~': { tile: 'water', solid: true },
  'T': { tile: 'dead_tree', solid: true },
  // Ashen Wood
  'a': { tile: 'ash' },
  'Y': { tile: 'burnt_tree', solid: true },
  // Weeping Fen
  'm': { tile: 'mud' },
  'w': { tile: 'bog', solid: true },
  'r': { tile: 'reeds' },
  // Bone Fields
  'x': { tile: 'dry_dirt' },
  'b': { tile: 'bones' },
  '+': { tile: 'grave', solid: true },
  // Frostfang Peaks
  '*': { tile: 'snow' },
  'i': { tile: 'ice' },
  'A': { tile: 'pine', solid: true },
  'R': { tile: 'rock', solid: true },
  // Heights (v1.4; laid by src/world/realm.js, drawn by src/world/elevation.js)
  'Ɫ': { tile: 'ledge', solid: true },    // the edge of a terrace or a cliff
  'Ɱ': { tile: 'sea_mist', solid: true }, // mist far below the high lands
  // Spawns (the tile under them is listed here too)
  'P': { tile: 'cobble', spawn: 'player' },
  'B': { tile: 'cobble', spawn: 'bonfire', solid: true },
  's': { tile: 'grass', spawn: 'skeleton' },
  'S': { tile: 'ash', spawn: 'skeleton' },
  'k': { tile: 'dry_dirt', spawn: 'skeleton' },
  'K': { tile: 'snow', spawn: 'skeleton' },
  'g': { tile: 'mud', spawn: 'skeleton' },
};

// Ordered list of tile names -> tileset index (built at boot).
RR.tileNames = () => {
  const names = ['missing'];
  Object.values(RR.LEGEND).forEach((d) => { if (!names.includes(d.tile)) names.push(d.tile); });
  return names;
};
