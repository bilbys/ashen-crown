// Terrain: what each map tile is made of, and the soft ragged edges where two kinds of ground meet.
//
// To add a ground type: 1) list its tile in GROUND, 2) give it a place in ORDER, 3) add assets/terrain/<ground>_edges.png
// (add a style to tools/make-terrain-art.js, or copy a sheet; without one it borrows the dirt sheet).
//
// Tile art: assets/tiles/<regionId>/<tile>.png replaces a tile in one region (or dungeon or interior, by its id), and
// <tile>_alt1.png, _alt2... are variants. Boot packs them all into one tileset after the base tiles, so index i of
// RR.tileNames() is still the base tile. The map layer's putTileAt() takes base indexes and picks the art for that cell.
//
// Helper API (used by every world team, instead of hard-coding legend characters):
//   RR.Terrain.groundAt(scene, tx, ty) -> 'grass' 'ash' 'mud' 'snow' 'sand' 'dirt' 'cobble' 'path' 'blight' 'ice' 'surf'
//        'water' (any deep water) 'floor' ..., a tile name for anything else (walls, rock), or null outside the map.
//        Trees, reeds, bones and graves report the ground they stand on.
//   RR.Terrain.isWater(ch)    -> true for water, bog, sea and surf (surf is shallow and walkable; the others are solid)
//   RR.Terrain.solidKind(ch)  -> 'rock' | 'wall' | 'tree' | 'water' | null. Roofs, doors and gates count as 'wall'.
//        Walkable tiles and small solid things (graves, pews, torches) are null.
//   RR.Terrain.tileName(scene, tx, ty) -> the base tile name now on the map (regional art and variants resolved back)
RR.Terrain = (() => {
  // tile name -> ground name. Tiles not listed here are not ground and never blend.
  const GROUND = {
    grass: 'grass', grass2: 'grass', ash: 'ash', mud: 'mud', snow: 'snow', sand: 'sand', dry_dirt: 'dirt',
    cobble: 'cobble', path: 'path', blight: 'blight', ice: 'ice', surf: 'surf', floor: 'floor',
    reeds: 'mud', bones: 'dirt', // dressed versions of a ground
  };
  // Things painted on top of a ground: the ground that is visible around them in the tile art.
  const ON_GROUND = { dead_tree: 'grass', burnt_tree: 'ash', pine: 'snow', grave: 'dirt', standing_stone: 'grass' };
  // Which ground overlaps which: later in the list lies on top and spills over the earlier ones.
  const ORDER = ['surf', 'ice', 'path', 'cobble', 'floor', 'dirt', 'mud', 'sand', 'ash', 'grass', 'blight', 'snow'];
  const NO_SPILL = new Set(['surf', 'floor']); // these get edges from others but never spill themselves
  const WATER = new Set(['water', 'bog', 'sea', 'surf']);
  const TREE = new Set(['dead_tree', 'burnt_tree', 'pine']);
  const ROCK = new Set(['rock', 'standing_stone']);
  const WALL = /^(wall|roof|door|crypt_wall|keep_wall|crypt_gate|pillar|in_(wall|window|shelf).*)$/;

  const tileOf = (ch) => RR.LEGEND[ch]?.tile;
  const hash = (x, y, s) => { // stable 0..1 value per cell
    let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(s + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, y, s) => { // smooth, one bump about every 4 tiles
    const gx = Math.floor(x / 4), gy = Math.floor(y / 4), fx = x / 4 - gx, fy = y / 4 - gy;
    const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };

  const T = {
    GROUND, ON_GROUND, ORDER, hash,
    info: [],            // tileset index -> { name, region, alt }
    index: null,         // tile name -> base index (set at boot)
    artSets: new Map(),  // 'region/name' -> { base, alts: [] } ('/name' = the shared art)

    // ---- tileset (called once by Boot): base tiles in RR.tileNames() order, then every regional tile and variant
    buildTileset(scene) {
      const S = RR.TILE, COLS = 32, names = RR.tileNames();
      const tex = scene.textures, entries = [];
      T.index = new Map(names.map((n, i) => [n, i]));
      T.info = []; T.artSets = new Map();
      T._pick = new Map();
      const add = (key, name, region, alt) => {
        const id = `${region}/${name}`, set = T.artSets.get(id) || { base: null, alts: [] };
        T.artSets.set(id, set);
        if (alt) set.alts.push(entries.length); else set.base = entries.length;
        T.info.push({ name, region, alt });
        entries.push(key);
      };
      names.forEach((name) => {
        const key = `tiles/${name}`;
        if (!tex.exists(key)) console.warn(`missing assets/tiles/${name}.png`);
        add(tex.exists(key) ? key : 'tiles/missing', name, '', 0);
      });
      Object.keys(RR.ASSETS).map((key) => ({ key, m: /^tiles\/(?:([^/]+)\/)?([^/]+?)(?:_alt(\d+))?$/.exec(key) }))
        .filter(({ key, m }) => m && (m[1] || m[3]) && T.index.has(m[2]) && tex.exists(key))
        .sort((a, b) => (a.m[3] || 0) - (b.m[3] || 0) || (a.key < b.key ? -1 : 1))
        .forEach(({ key, m }) => add(key, m[2], m[1] || '', +(m[3] || 0)));

      const w = COLS * S, h = Math.ceil(entries.length / COLS) * S;
      const canvas = tex.createCanvas('tileset', w, h), ctx = canvas.getContext();
      entries.forEach((key, i) => ctx.drawImage(tex.get(key).getSourceImage(), 0, 0, S, S, (i % COLS) * S, Math.floor(i / COLS) * S, S, S));
      canvas.refresh();
      const data = ctx.getImageData(0, 0, w, h).data;
      T.pixels = { data, w, COLS };
      // average colour of each tile, for the minimap
      RR.tileColors = entries.map((_, i) => {
        let r = 0, g = 0, b = 0, n = 0;
        const ox = (i % COLS) * S, oy = Math.floor(i / COLS) * S;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const o = ((oy + y) * w + ox + x) * 4;
          if (data[o + 3] > 0) { r += data[o]; g += data[o + 1]; b += data[o + 2]; n++; }
        }
        return n ? [r / n, g / n, b / n] : [0, 0, 0];
      });
    },

    // base index + region -> { base, all } (all = the tiles to pick from; the base tile is twice as likely as a variant)
    art(index, region) {
      const id = `${region || ''}/${index}`;
      let a = T._pick?.get(id);
      if (a) return a;
      const name = T.info[index]?.name, shared = T.artSets.get(`/${name}`), own = region && T.artSets.get(`${region}/${name}`);
      const base = own?.base ?? shared?.base ?? index;
      const alts = own?.alts.length ? own.alts : own?.base != null ? [] : shared?.alts || [];
      a = { base, all: alts.length ? [base, base, ...alts] : [base] };
      T._pick?.set(id, a);
      return a;
    },
    // Which region's art a cell uses. Open ground wanders up to 3 tiles over a region border, so the change looks grown.
    artRegion(scene, index, x, y) {
      if (scene.isDungeon) return scene.dungeonId;
      if (scene.isInterior) return scene.interiorId;
      const S = RR.TILE, own = RR.regionAt(x * S, y * S), name = T.info[index]?.name;
      if (!own || !(GROUND[name] || ON_GROUND[name])) return own;
      const nx = x + Math.round((noise(x, y, 1) - 0.5) * 8), ny = y + Math.round((noise(x, y, 2) - 0.5) * 8);
      return RR.regionAt(nx * S, ny * S) || own;
    },
    // base tile index -> the index to show at this cell (regional art + variant)
    resolve(scene, index, x, y) {
      const { all } = T.art(index, T.artRegion(scene, index, x, y));
      return all.length > 1 ? all[Math.floor(hash(x, y, 3) * all.length)] : all[0];
    },

    isWater: (ch) => WATER.has(tileOf(ch)),
    solidKind(ch) {
      const def = RR.LEGEND[ch];
      if (!def || !def.solid) return null;
      const t = def.tile;
      if (def.raise) return def.raise; // 'rock' | 'wall': new region tiles drawn as raised terrain
      return WATER.has(t) ? 'water' : TREE.has(t) ? 'tree' : ROCK.has(t) ? 'rock' : WALL.test(t) ? 'wall' : null;
    },
    tileName(scene, tx, ty) {
      const w = scene?.world, row = w?.rows?.[ty];
      if (!row || row[tx] === undefined) return null;
      const t = w.layer?.getTileAt?.(tx, ty);
      const name = t && T.info[t.index]?.name;
      return name || tileOf(row[tx]) || 'missing';
    },
    groundAt(scene, tx, ty) {
      const name = T.tileName(scene, tx, ty);
      if (!name) return null;
      if (GROUND[name]) return GROUND[name];
      if (WATER.has(name)) return 'water';
      if (!ON_GROUND[name]) return name;
      const n = {};
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const g = GROUND[T.tileName(scene, tx + dx, ty + dy)];
        if (g && g !== 'surf' && g !== 'floor') n[g] = (n[g] || 0) + (dx && dy ? 1 : 2);
      }
      const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
      return best ? best[0] : ON_GROUND[name];
    },
  };

  // ================================================================ ground edges
  // Baked into one transparent texture per 24x16-tile chunk, only for chunks near the camera.
  const CW = 24, CH = 16, PIECES = 12, KEEP = 36; // KEEP: baked chunks in memory (0.4 MB each); the ones out of sight longest go first
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]]; // N E S W, NE SE SW NW
  const CORNER_SIDES = [[0, 1], [2, 1], [2, 3], [0, 3]]; // the two sides next to each corner
  const sheets = {};
  const sheetOf = (scene, ground) => {
    if (ground in sheets) return sheets[ground];
    const key = [`terrain/${ground}_edges`, 'terrain/dirt_edges'].find((k) => scene.textures.exists(k));
    if (!key) return (sheets[ground] = null);
    const src = scene.textures.get(key).getSourceImage(), c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0);
    const rows = Math.floor(src.height / 16);
    return (sheets[ground] = rows && src.width >= PIECES * 16 ? { data: ctx.getImageData(0, 0, src.width, src.height).data, w: src.width, rows } : null);
  };

  // What a cell is made of, for blending: { ground, rank, tex } (tex = tileset index of the plain ground art), or null.
  const cellAt = (scene, x, y) => {
    const t = scene.world.layer.getTileAt(x, y), info = t && T.info[t.index];
    const ground = info && (GROUND[info.name] || ON_GROUND[info.name]);
    if (!ground) return null;
    const base = T.index.get(ground === 'dirt' ? 'dry_dirt' : ground);
    if (base === undefined) return null;
    return { ground, rank: ORDER.indexOf(ground), tex: T.art(base, T.artRegion(scene, base, x, y)).base };
  };

  const over = (out, o, r, g, b, a) => { // normal alpha blending onto a pixel that may be transparent
    const A = out[o + 3] / 255, k = a / 255, n = k + A * (1 - k);
    out[o] = (r * k + out[o] * A * (1 - k)) / n; out[o + 1] = (g * k + out[o + 1] * A * (1 - k)) / n;
    out[o + 2] = (b * k + out[o + 2] * A * (1 - k)) / n; out[o + 3] = n * 255;
  };

  // Draws one ground's spill (several pieces) onto a cell whose top-left pixel is (ox, oy) of `out`.
  const grey = new Int16Array(256);
  const spill = (out, stride, ox, oy, sheet, pieces, tex, shadow) => {
    const P = T.pixels, tx = (tex % P.COLS) * 16, ty = Math.floor(tex / P.COLS) * 16;
    grey.fill(-1);
    for (let pass = 0; pass < 2; pass++) for (const [piece, row] of pieces) for (let i = 0; i < 256; i++) {
      const px = i & 15, py = i >> 4, s = ((row * 16 + py) * sheet.w + piece * 16 + px) * 4, d = sheet.data, a = d[s + 3];
      if (!a) continue;
      const o = ((oy + py) * stride + ox + px) * 4;
      if (a < 255) { if (pass === 0 && shadow) over(out, o, d[s], d[s + 1], d[s + 2], a); continue; }
      if (pass === 0) continue;
      let r = d[s], g = d[s + 1], b = d[s + 2];
      if (Math.abs(r - g) < 3 && Math.abs(g - b) < 3) {
        if (grey[i] >= 0 && Math.abs(grey[i] - 200) <= Math.abs(g - 200)) continue; // no outline where two pieces overlap
        grey[i] = g;
        const t = ((ty + py) * P.w + tx + px) * 4, k = shadow ? g / 200 : 1;
        r = P.data[t] * k; g = P.data[t + 1] * k; b = P.data[t + 2] * k;
      }
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255; // the clamped array caps bright values
    }
  };

  const bake = (scene, st, cx, cy) => {
    const { width, height } = scene.world, x0 = cx * CW, y0 = cy * CH, stride = CW * 16;
    const img = st.img || (st.img = new ImageData(stride, CH * 16));
    img.data.fill(0);
    const cells = [];
    for (let y = -1; y <= CH; y++) for (let x = -1; x <= CW; x++) {
      const wx = x0 + x, wy = y0 + y;
      cells.push(wx < 0 || wy < 0 || wx >= width || wy >= height ? null : cellAt(scene, wx, wy));
    }
    const at = (x, y) => cells[(y + 1) * (CW + 2) + x + 1];
    let drawn = 0;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const c = at(x, y);
      if (!c) continue;
      const found = new Map(); // tex -> { cell, sides: bit per DIRS entry }
      DIRS.forEach(([dx, dy], i) => {
        const n = at(x + dx, y + dy);
        if (!n || n.tex === c.tex || NO_SPILL.has(n.ground)) return;
        if (n.rank < c.rank || (n.rank === c.rank && n.tex < c.tex)) return;
        const f = found.get(n.tex) || { cell: n, bits: 0 };
        f.bits |= 1 << i;
        found.set(n.tex, f);
      });
      [...found.values()].sort((a, b) => a.cell.rank - b.cell.rank || a.cell.tex - b.cell.tex).forEach(({ cell, bits }) => {
        const sheet = sheetOf(scene, cell.ground);
        if (!sheet) return;
        const pieces = [], has = (i) => bits & (1 << i);
        const push = (p) => pieces.push([p, Math.floor(hash(x0 + x, y0 + y, 10 + p) * sheet.rows)]);
        for (let i = 0; i < 4; i++) if (has(i)) push(i);
        CORNER_SIDES.forEach(([a, b], i) => {
          if (has(a) && has(b)) push(8 + i);
          else if (!has(a) && !has(b) && has(4 + i)) push(4 + i);
        });
        if (!pieces.length) return;
        spill(img.data, stride, x * 16, y * 16, sheet, pieces, cell.tex, cell.ground !== c.ground);
        drawn++;
      });
    }
    const k = `${cx},${cy}`, key = `terrain_${scene.scene.key}_${k}`;
    let chunk = st.chunks.get(k);
    if (!chunk) st.chunks.set(k, (chunk = { image: null, key }));
    if (!drawn) { chunk.image?.destroy(); chunk.image = null; return; }
    const tex = scene.textures.exists(key) ? scene.textures.get(key) : scene.textures.createCanvas(key, stride, CH * 16);
    tex.getContext().putImageData(img, 0, 0);
    tex.refresh();
    if (!chunk.image) chunk.image = scene.add.image(x0 * 16, y0 * 16, key).setOrigin(0).setDepth(0.3);
  };

  // A tile changed: redo the chunks whose edges it can touch.
  T.touch = (scene, x, y) => {
    const st = scene._terrain;
    if (!st) return;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) st.dirty.add(`${Math.floor((x + dx) / CW)},${Math.floor((y + dy) / CH)}`);
  };

  RR.addWorldPlugin({
    name: 'terrain_edges',
    create(scene) { scene._terrain = { chunks: new Map(), dirty: new Set(), img: null }; },
    // Baking waits for update, when every system has finished repainting tiles in create.
    update(scene, time) {
      const st = scene._terrain;
      if (!st || !T.pixels) return;
      const v = scene.cameras.main.worldView, cw = CW * 16, ch = CH * 16;
      const maxX = Math.ceil(scene.world.width / CW) - 1, maxY = Math.ceil(scene.world.height / CH) - 1;
      const x1 = Math.floor(v.x / cw), x2 = Math.floor(v.right / cw), y1 = Math.floor(v.y / ch), y2 = Math.floor(v.bottom / ch);
      const seen = (x, y) => x >= x1 && x <= x2 && y >= y1 && y <= y2;
      let spare = 1; // on-screen chunks bake at once, the ring around them one per frame
      for (let y = Math.max(0, y1 - 1); y <= Math.min(maxY, y2 + 1); y++) for (let x = Math.max(0, x1 - 1); x <= Math.min(maxX, x2 + 1); x++) {
        const k = `${x},${y}`;
        if (st.chunks.has(k) && !st.dirty.has(k)) { st.chunks.get(k).used = time; continue; }
        if (!seen(x, y) && spare-- <= 0) continue;
        st.dirty.delete(k);
        bake(scene, st, x, y);
        st.chunks.get(k).used = time;
      }
      if (st.chunks.size > KEEP) {
        const [k, old] = [...st.chunks].reduce((a, b) => (b[1].used < a[1].used ? b : a));
        old.image?.destroy();
        if (scene.textures.exists(old.key)) scene.textures.remove(old.key);
        st.chunks.delete(k);
      }
      st.chunks.forEach((c, k) => { if (c.image) { const [x, y] = k.split(','); c.image.setVisible(seen(+x, +y)); } });
    },
    shutdown(scene) {
      const st = scene._terrain;
      scene._terrain = null;
      st?.chunks.forEach((c) => { c.image?.destroy(); if (scene.textures.exists(c.key)) scene.textures.remove(c.key); });
    },
  });
  return T;
})();
