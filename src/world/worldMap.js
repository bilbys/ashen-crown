// Builds the whole world from region ASCII maps: tile indices, collision, spawns, minimap colors.

// Editor drafts (saved in this browser's localStorage) can replace region maps when playing with ?drafts.
RR.DRAFTS_KEY = 'rr-editor-drafts';
RR.loadDrafts = () => { try { return JSON.parse(localStorage.getItem(RR.DRAFTS_KEY)) || {}; } catch { return {}; } };

// Region map text -> exactly regionW x regionH lines (pads with grass, trims overflow, warns).
RR.regionLines = (id, useDrafts) => {
  const { regionW: W, regionH: H } = RR.WORLD;
  const draft = useDrafts && RR.loadDrafts()[id];
  if (draft) return draft;
  const region = RR.regions[id];
  if (!region) { console.warn(`region '${id}' not found`); return Array(H).fill(RR.WORLD.fill.repeat(W)); }
  const lines = region.map.replace(/\r/g, '').split('\n').filter((l) => l.length > 0);
  if (lines.length !== H) console.warn(`[${id}] has ${lines.length} rows, expected ${H}`);
  const out = [];
  for (let y = 0; y < H; y++) {
    const l = lines[y] || '';
    if (l && l.length !== W) console.warn(`[${id}] row ${y} is ${l.length} wide, expected ${W}`);
    out.push((l + '.'.repeat(W)).slice(0, W));
  }
  return out;
};

// Whole world as an array of row strings: the round realm (realm.js), or in the map editor the plain grid of region maps.
RR.composeWorld = (useDrafts) => {
  if (!RR.EDITOR) return RR.Realm.get(useDrafts).rows;
  const { regionW: W, regionH: H, layout, fill } = RR.WORLD;
  const rows = [];
  layout.forEach((layoutRow) => {
    const blocks = layoutRow.map((id) => (id ? RR.regionLines(id, useDrafts) : Array(H).fill(fill.repeat(W))));
    for (let y = 0; y < H; y++) rows.push(blocks.map((b) => b[y]).join(''));
  });
  return rows;
};

RR.regionAt = (px, py) => {
  if (!RR.EDITOR) return RR.Realm.ownerAt(Math.floor(px / RR.TILE), Math.floor(py / RR.TILE));
  const { regionW: W, regionH: H, layout } = RR.WORLD;
  const cx = Math.floor(px / (W * RR.TILE)), cy = Math.floor(py / (H * RR.TILE));
  return (layout[cy] && layout[cy][cx]) || null;
};

RR.charInfo = (ch) => {
  const def = RR.LEGEND[ch] || { tile: 'missing' };
  return { def, index: RR.Terrain.index?.get(def.tile) ?? Math.max(0, RR.tileNames().indexOf(def.tile)) };
};

RR.buildWorld = (scene, rows) => {
  const T = RR.TILE;
  const data = rows.map((row, y) => [...row].map((ch, x) => RR.Terrain.resolve(scene, RR.charInfo(ch).index, x, y)));
  const map = scene.make.tilemap({ data, tileWidth: T, tileHeight: T });
  const tileset = map.addTilesetImage('tileset', 'tileset', T, T, 0, 0);
  const layer = map.createLayer(0, tileset, 0, 0);
  // Callers paint with base tile indexes (RR.charInfo, RR.tileNames); the layer shows this cell's regional art or variant.
  const put = layer.putTileAt, baseCount = RR.Terrain.index.size;
  layer.putTileAt = function (tile, x, y, ...rest) {
    const t = put.call(this, typeof tile === 'number' && tile >= 0 && tile < baseCount ? RR.Terrain.resolve(scene, tile, x, y) : tile, x, y, ...rest);
    RR.Terrain.touch(scene, x, y);
    return t;
  };
  const spawns = [];
  const unknown = new Set();
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (!RR.LEGEND[ch]) unknown.add(ch);
    const { def } = RR.charInfo(ch);
    if (def.solid) layer.getTileAt(x, y).setCollision(true, true, true, true, false);
    if (def.spawn) spawns.push({ type: def.spawn, ch, x: x * T + T / 2, y: y * T + T / 2, tx: x, ty: y });
  }));
  if (unknown.size) console.warn('unknown map chars:', [...unknown].join(' '));
  const width = rows[0].length, height = rows.length;
  layer.calculateFacesWithin(0, 0, width, height);
  return { map, layer, rows, spawns, width, height, pixelW: width * T, pixelH: height * T };
};
