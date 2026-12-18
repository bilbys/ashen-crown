// RR.AtlasMap: the atlas data (fog of war, visited regions, discovered places) and the procedurally
// hand-inked map texture the Atlas scene shows. Art: assets/ui/atlas/ (tools/make-ui-art.js).
//   state:  RR.state.atlas = {visited: {regionId: true}, places: {placeId: true}, fog: base64 bitset, last: {x, y}}
//   events: emits 'place:discovered' {id, name}
// Reveal runs in a world plugin (World scene only). The map texture is cached and only recomposited when the fog changes.
(() => {
  const S = 3;        // texture px per tile
  const CELL = 2;     // a fog cell covers CELL x CELL tiles
  const REVEAL = 9;   // tiles revealed around the player
  const M = 34;       // parchment margin around the world, px
  const S0 = S, M0 = M; // the Atlas's own (place maps paint with their own)
  const INK = [42, 28, 16], RUBRIC = [138, 42, 24];

  const state = () => RR.ns('atlas', { visited: {}, places: {}, fog: '', last: null });
  const dims = () => ({ tw: RR.Realm.SIZE, th: RR.Realm.SIZE });
  const fogDims = () => { const { tw, th } = dims(); return { fw: Math.ceil(tw / CELL), fh: Math.ceil(th / CELL) }; };
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bayer = (x, y) => BAYER[((y & 3) << 2) | (x & 3)] / 16;
  // smooth value noise (not tileable), cell = feature size in px
  const vnoise = (x, y, cell, seed) => {
    const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), v = (i, j) => hash(i + seed * 977, j - seed * 613);
    const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx, b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };

  // ---------------------------------------------------------------- fog bitset (base64 in the save)
  let bits = null, bitsFor = null;
  function fogBits() {
    const st = state(), { fw, fh } = fogDims(), n = fw * fh;
    if (bits && bitsFor === st.fog && bits.length === n) return bits;
    bits = new Uint8Array(n);
    let raw = '';
    try { raw = atob(st.fog || ''); } catch (e) { raw = ''; }
    for (let i = 0; i < n; i++) bits[i] = ((raw.charCodeAt(i >> 3) || 0) >> (i & 7)) & 1;
    bitsFor = st.fog;
    return bits;
  }
  function encode() {
    const b = fogBits(), bytes = new Uint8Array(Math.ceil(b.length / 8));
    for (let i = 0; i < b.length; i++) if (b[i]) bytes[i >> 3] |= 1 << (i & 7);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    const st = state();
    st.fog = btoa(s); bitsFor = st.fog;
  }

  // ---------------------------------------------------------------- world lookups
  // Region-local tile coords -> world tiles (coords already past the region size are taken as world coords).
  const toWorld = (region, tx, ty) => {
    const { regionW, regionH } = RR.WORLD, p = RR.regionOrigin(region);
    if (!p || tx >= regionW || ty >= regionH) return { wx: tx, wy: ty };
    return { wx: p.tx + tx, wy: p.ty + ty };
  };
  const tierOf = (id) => RR.regions[id]?.tier ?? null;
  function places() {
    const out = [];
    RR.eachRegion((id) => {
      (RR.regions[id].places || []).forEach((p) => {
        if (!p || !p.id) return;
        const { wx, wy } = toWorld(id, p.tx ?? 0, p.ty ?? 0);
        out.push({ id: p.id, name: p.name || p.id, region: id, wx, wy, r: p.r ?? 4, tier: tierOf(id) });
      });
    });
    return out;
  }

  // ---------------------------------------------------------------- reveal + discovery (world plugin, World scene only)
  function reveal(tx, ty, r = REVEAL) {
    const b = fogBits(), { fw, fh } = fogDims();
    let changed = false;
    const c0 = Math.max(0, Math.floor((tx - r) / CELL)), c1 = Math.min(fw - 1, Math.floor((tx + r) / CELL));
    const r0 = Math.max(0, Math.floor((ty - r) / CELL)), r1 = Math.min(fh - 1, Math.floor((ty + r) / CELL));
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      const i = cy * fw + cx;
      if (b[i]) continue;
      if (Math.hypot((cx + 0.5) * CELL - (tx + 0.5), (cy + 0.5) * CELL - (ty + 0.5)) <= r) { b[i] = 1; changed = true; }
    }
    if (changed) encode();
    return changed;
  }
  const explored = (tx, ty) => { const { fw } = fogDims(); return !!fogBits()[Math.floor(ty / CELL) * fw + Math.floor(tx / CELL)]; };

  function discover(tx, ty) {
    const st = state();
    places().forEach((p) => {
      if (st.places[p.id] || Math.hypot(p.wx - tx, p.wy - ty) > p.r) return;
      st.places[p.id] = true;
      RR.bus.emit('place:discovered', { id: p.id, name: p.name });
    });
  }

  RR.bus.on('region:enter', (e) => {
    if (e && RR.regions[e.id] && !RR.dungeons[e.id] && e.scene?.scene?.key === 'World') state().visited[e.id] = true;
  });

  RR.addWorldPlugin({
    name: 'atlas',
    update(scene, time) {
      if (scene.scene.key !== 'World' || !scene.player || time < (scene._atlasNext || 0)) return;
      scene._atlasNext = time + 200;
      const p = scene.player, tx = Math.floor(p.x / RR.TILE), ty = Math.floor(p.y / RR.TILE);
      const st = state();
      st.last = { x: Math.round(p.x), y: Math.round(p.y) };
      if (tx === scene._atlasTx && ty === scene._atlasTy) return;
      scene._atlasTx = tx; scene._atlasTy = ty;
      reveal(tx, ty);
      discover(tx, ty);
    },
  });

  // ---------------------------------------------------------------- tile classes
  const K = { ground: 0, grass: 1, ash: 2, mud: 3, dirt: 4, snow: 5, sand: 6, blight: 7, bones: 8, reeds: 9, grave: 10,
    water: 11, bog: 12, ice: 13, road: 14, building: 15, rock: 16, tree: 17, pine: 18, dead: 19, crypt: 20, altar: 21, stone: 22, floor: 23,
    lava: 24, blank: 25 }; // lava and blank (bare paper: open sky, rock deep in a dungeon, the title band) are used by place maps
  const RULES = [
    [/water|sea|lake|river|flood|deep|ocean/, K.water], [/bog|swamp/, K.bog], [/ice|frozen/, K.ice],
    [/standing|menhir|monolith/, K.stone], [/rock|cliff|mountain|crag|boulder/, K.rock],
    [/pine|fir|spruce/, K.pine], [/dead_tree|burnt|bare|snag/, K.dead], [/tree|oak|forest|bush|shrub|hedge|willow/, K.tree],
    [/wall|roof|house|door|building|pillar|tower|fence|pew/, K.building], [/path|road|cobble|bridge|plank|stair|carpet|dock|pier/, K.road],
    [/floor|ruin/, K.floor], [/reed|rush|marsh/, K.reeds], [/grave|tomb/, K.grave], [/bone|skull/, K.bones],
    [/snow/, K.snow], [/sand|beach|dune/, K.sand], [/ash|cinder|char/, K.ash], [/mud/, K.mud],
    [/dirt|dry|soil|earth|gravel/, K.dirt], [/blight|corrupt|rot|wither/, K.blight], [/grass|moss|meadow|field/, K.grass],
  ];
  const classCache = {};
  function classifyCh(ch) {
    if (classCache[ch] !== undefined) return classCache[ch];
    const def = RR.LEGEND?.[ch] || {};
    let k = null;
    if (def.spawn === 'dungeon') k = K.crypt;
    else if (def.spawn === 'altar') k = K.altar;
    else if (def.spawn === 'interior_door') k = K.building;
    else if (def.spawn === 'bonfire') k = K.road;
    else {
      const name = String(def.tile || '');
      for (const [re, c] of RULES) if (re.test(name)) { k = c; break; }
      if (k === null) k = def.solid ? K.rock : K.ground;
    }
    classCache[ch] = k;
    return k;
  }
  // Paper wash per class: [r, g, b] multipliers and a lighten amount.
  const WASH = [];
  WASH[K.ground] = [1, 0.98, 0.94, 0]; WASH[K.grass] = [0.96, 0.99, 0.86, 0]; WASH[K.ash] = [0.88, 0.87, 0.88, 0];
  WASH[K.mud] = [0.9, 0.92, 0.8, 0]; WASH[K.dirt] = [1, 0.93, 0.8, 0]; WASH[K.snow] = [0.98, 1, 1.04, 0.3];
  WASH[K.sand] = [1.02, 0.98, 0.84, 0.12]; WASH[K.blight] = [0.82, 0.76, 0.82, 0]; WASH[K.bones] = [0.98, 0.93, 0.84, 0];
  WASH[K.reeds] = [0.9, 0.96, 0.82, 0]; WASH[K.grave] = [0.92, 0.9, 0.88, 0]; WASH[K.water] = [0.7, 0.84, 0.86, 0];
  WASH[K.bog] = [0.76, 0.84, 0.7, 0]; WASH[K.ice] = [0.92, 1, 1.06, 0.3]; WASH[K.road] = [1, 0.97, 0.9, 0.05];
  WASH[K.building] = [0.96, 0.93, 0.88, 0]; WASH[K.rock] = [0.94, 0.92, 0.88, 0]; WASH[K.tree] = [0.86, 0.94, 0.8, 0];
  WASH[K.pine] = [0.84, 0.93, 0.88, 0]; WASH[K.dead] = [0.9, 0.88, 0.84, 0]; WASH[K.crypt] = [0.9, 0.88, 0.88, 0];
  WASH[K.altar] = [1, 0.97, 0.9, 0.05]; WASH[K.stone] = [0.96, 0.96, 0.9, 0]; WASH[K.floor] = [0.98, 0.95, 0.9, 0];
  WASH[K.lava] = [1, 0.74, 0.6, 0]; WASH[K.blank] = [1, 1, 1, 0];

  // ---------------------------------------------------------------- art from PNGs (ink-art: light pixels show the paper)
  function pixelsOf(scene, key) {
    if (!scene.textures.exists(key)) return null;
    const img = scene.textures.get(key).getSourceImage();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
    return { w: img.width, h: img.height, d: ctx.getImageData(0, 0, img.width, img.height).data };
  }
  // Glyph sheet: 16x16 cells, trimmed to their content, anchored bottom-centre.
  const GLYPH = { mtnL: [0, 1, 2], mtnM: [3, 4, 5], mtnS: [6, 7], tree: [8, 9], pine: [10, 11], dead: [12, 13], reeds: [14], tuft: [15],
    grave: [16], bones: [17], crypt: [18], altar: [19], stone: [20], wave: [21], house: [22], ruin: [23] };
  function glyphSheet(scene) {
    const src = pixelsOf(scene, 'ui/atlas/glyphs');
    if (!src) return [];
    const out = [], cols = Math.floor(src.w / 16), rows = Math.floor(src.h / 16);
    for (let n = 0; n < cols * rows; n++) {
      const ox = (n % cols) * 16, oy = Math.floor(n / cols) * 16;
      let x0 = 16, y0 = 16, x1 = -1, y1 = -1;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (src.d[((oy + y) * src.w + ox + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < 0) { out.push(null); continue; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, d = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((oy + y0 + y) * src.w + ox + x0 + x) * 4, t = (y * w + x) * 4; for (let k = 0; k < 4; k++) d[t + k] = src.d[s + k]; }
      out.push({ w, h, d });
    }
    return out;
  }
  // Glyphs of one bitmap font PNG (white glyphs on a 16x7 grid), trimmed like RR.UIKit does.
  function fontGlyphs(scene, key, cw, ch) {
    const src = pixelsOf(scene, key);
    if (!src) return null;
    const map = {};
    for (let i = 0; i < 96; i++) {
      const cx = (i % 16) * cw, cy = Math.floor(i / 16) * ch;
      let x0 = cw, x1 = -1;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (src.d[((cy + y) * src.w + cx + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      if (x1 >= 0) map[32 + i] = { sx: cx + x0, sy: cy, w: x1 - x0 + 1 };
    }
    for (let c = 97; c <= 122; c++) if (!map[c] && map[c - 32]) map[c] = map[c - 32];
    return { src, map, ch, space: Math.max(3, Math.round(cw / 3)) };
  }

  // ---------------------------------------------------------------- raster helpers on RGBA buffers
  function makeBuf(W, H) { return { W, H, d: new Uint8ClampedArray(W * H * 4) }; }
  function blend(b, x, y, rgb, a) {
    if (x < 0 || y < 0 || x >= b.W || y >= b.H || a <= 0) return;
    const o = (y * b.W + x) * 4, d = b.d;
    d[o] += (rgb[0] - d[o]) * a; d[o + 1] += (rgb[1] - d[o + 1]) * a; d[o + 2] += (rgb[2] - d[o + 2]) * a;
  }
  function copyPx(dst, src, x, y, lift = 0) {
    if (x < 0 || y < 0 || x >= dst.W || y >= dst.H) return;
    const o = (y * dst.W + x) * 4;
    for (let k = 0; k < 3; k++) dst.d[o + k] = src.d[o + k] + (255 - src.d[o + k]) * lift;
  }
  // Ink art onto buffer b: light pixels show `paper` (lifted a touch), the rest blend in their own colour.
  function stampArt(b, paper, art, x0, y0) {
    for (let y = 0; y < art.h; y++) for (let x = 0; x < art.w; x++) {
      const s = (y * art.w + x) * 4, a = art.d[s + 3] / 255;
      if (!a) continue;
      const lum = 0.3 * art.d[s] + 0.59 * art.d[s + 1] + 0.11 * art.d[s + 2];
      if (lum > 170) copyPx(b, paper, x0 + x, y0 + y, 0.08);
      else blend(b, x0 + x, y0 + y, [art.d[s], art.d[s + 1], art.d[s + 2]], a);
    }
  }
  function textWidth(f, str) {
    let w = 0;
    for (const c of str) { const g = f.map[c.charCodeAt(0)]; w += c === ' ' ? f.space + 1 : g ? g.w + 1 : 0; }
    return Math.max(0, w - 1);
  }
  function drawText(b, f, str, cx, y, rgb) {
    if (!f) return;
    let x = Math.round(cx - textWidth(f, str) / 2);
    for (const c of str) {
      const g = f.map[c.charCodeAt(0)];
      if (c === ' ' || !g) { x += f.space + 1; continue; }
      for (let j = 0; j < f.ch; j++) for (let i = 0; i < g.w; i++) {
        const s = ((g.sy + j) * f.src.w + g.sx + i) * 4;
        if (f.src.d[s + 3]) blend(b, x + i, y + j, rgb, (f.src.d[s + 3] / 255) * Math.max(f.src.d[s], f.src.d[s + 1], f.src.d[s + 2]) / 255);
      }
      x += g.w + 1;
    }
  }

  // ---------------------------------------------------------------- the base map (paper + ink), cached per world layout
  // paint() inks any map of legend characters. The Atlas paints the realm (realm: true: region borders, cartouche, compass,
  // scale); place maps (RR.AtlasMap.place) pass their own tile size `S`, a `classify` and a `title` drawn inside the frame.
  let base = null, placeBase = null;
  function buildBase(scene, rows) { base = paint(scene, rows, { realm: true }); return base; }
  function paint(scene, rows, o = {}) {
    const S = o.S || S0, M = o.M || M0, classify = o.classify || classifyCh;
    const tw = rows[0].length, th = rows.length, W = tw * S + 2 * M, H = th * S + 2 * M;
    const paper = makeBuf(W, H);
    const tile = pixelsOf(scene, 'ui/atlas/parchment');
    // 1) parchment: the tile, broad mottling, age towards the edges, fold creases, a few stains
    const stains = [...Array(7)].map((_, i) => ({ x: hash(i, 11) * W, y: hash(i, 12) * H, r: 18 + hash(i, 13) * 38 }));
    const folds = { x: [Math.round(W / 2), Math.round(W / 4), Math.round(W * 3 / 4)], y: [Math.round(H / 2)] };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      let r = 220, g = 200, bl = 158;
      if (tile) { const s = ((y % tile.h) * tile.w + (x % tile.w)) * 4; r = tile.d[s]; g = tile.d[s + 1]; bl = tile.d[s + 2]; }
      let f = 1 + (vnoise(x, y, 70, 1) - 0.5) * 0.11 + (vnoise(x, y, 23, 2) - 0.5) * 0.05;
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      f *= 1 - Math.max(0, 1 - edge / 70) * 0.28;
      for (const st of stains) {
        const d = Math.hypot(x - st.x, y - st.y);
        if (d < st.r) f *= 0.975;
        if (Math.abs(d - st.r) < 1.6 + vnoise(x, y, 5, 3)) f *= 0.9;
      }
      if (folds.x.includes(x) || folds.y.includes(y)) f *= 0.9;
      else if (folds.x.includes(x - 1) || folds.y.includes(y - 1)) f *= 1.05;
      paper.d[o] = r * f; paper.d[o + 1] = g * f * 0.985; paper.d[o + 2] = bl * f * 0.96; paper.d[o + 3] = 255;
    }
    // 2) classify tiles
    const cls = new Uint8Array(tw * th);
    rows.forEach((row, y) => { for (let x = 0; x < tw; x++) cls[y * tw + x] = classify(row[x], x, y); });
    const C = (x, y) => cls[Math.max(0, Math.min(th - 1, y)) * tw + Math.max(0, Math.min(tw - 1, x))];
    // 3) colour washes, interpolated between tile centres
    const washed = makeBuf(W, H); washed.d.set(paper.d);
    for (let py = M; py < M + th * S; py++) for (let px = M; px < M + tw * S; px++) {
      const fx = (px - M) / S - 0.5, fy = (py - M) / S - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
      const w = [0, 0, 0, 0];
      [[x0, y0, (1 - ax) * (1 - ay)], [x0 + 1, y0, ax * (1 - ay)], [x0, y0 + 1, (1 - ax) * ay], [x0 + 1, y0 + 1, ax * ay]].forEach(([tx, ty, k]) => {
        const c = WASH[C(tx, ty)]; for (let i = 0; i < 4; i++) w[i] += c[i] * k;
      });
      const o = (py * W + px) * 4;
      for (let i = 0; i < 3; i++) { const v = washed.d[o + i] * w[i]; washed.d[o + i] = v + (255 - v) * w[3]; }
    }
    const ink = makeBuf(W, H); ink.d.set(washed.d);
    const tileAt = (px, py) => C(Math.floor((px - M) / S), Math.floor((py - M) / S));
    const inMap = (px, py) => px >= M && py >= M && px < M + tw * S && py < M + th * S;
    // 4) water: coastline, ripple lines and hatching (distance in px from the shore)
    const isWet = (k) => k === K.water || k === K.ice || k === K.lava || k === K.blank && o.voidShore;
    const MW = tw * S, MH = th * S, dist = new Uint8Array(MW * MH).fill(255), queue = [];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const k = cls[Math.floor(y / S) * tw + Math.floor(x / S)];
      if (!isWet(k)) { dist[y * MW + x] = 0; queue.push(y * MW + x); }
    }
    for (let qi = 0; qi < queue.length; qi++) {
      const i = queue[qi], d = dist[i];
      if (d >= 12) continue;
      const x = i % MW, y = (i / MW) | 0;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) return;
        const j = ny * MW + nx;
        if (dist[j] > d + 1) { dist[j] = d + 1; queue.push(j); }
      });
    }
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const d = dist[y * MW + x];
      if (!d) continue;
      const px = x + M, py = y + M, kk = cls[Math.floor(y / S) * tw + Math.floor(x / S)], ice = kk === K.ice;
      if (kk === K.blank) { if (d === 1) blend(ink, px, py, INK, 0.95); continue; } // open sky: only the edge of the isle
      if (d === 1) blend(ink, px, py, INK, 0.95);
      else if (kk === K.lava) { if ((x + y) % 3 === 0 || (d === 3 && (x & 1))) blend(ink, px, py, RUBRIC, 0.45); }
      else if (ice) { if (hash(Math.floor(x / 5), Math.floor(y / 3)) < 0.08 && (x + y) % 3 === 0) blend(ink, px, py, INK, 0.45); }
      else if (d === 3) { if ((x + y) & 1) blend(ink, px, py, INK, 0.55); }
      else if (d === 6) { if ((x + 2 * y) % 3 === 0) blend(ink, px, py, INK, 0.38); }
      else if (d >= 9 && y % 4 === 0 && (x % 7) < 4 && hash(Math.floor(x / 7), y) < 0.55) blend(ink, px, py, INK, 0.32);
    }
    // bog: short dashes over a green wash
    for (let py = M; py < M + MH; py++) for (let px = M; px < M + MW; px++) {
      const k = tileAt(px, py);
      if (k === K.bog && py % 3 === 0 && hash(Math.floor(px / 3), py) < 0.45) blend(ink, px, py, INK, 0.45);
    }
    // 5) roads: dotted edges along each road area; buildings: hatched blocks
    const isRoad = (px, py) => inMap(px, py) && tileAt(px, py) === K.road;
    const isBld = (px, py) => inMap(px, py) && tileAt(px, py) === K.building;
    for (let py = M; py < M + MH; py++) for (let px = M; px < M + MW; px++) {
      const k = tileAt(px, py);
      if (k === K.road) {
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = inMap(px + dx, py + dy) ? tileAt(px + dx, py + dy) : K.road; return n !== K.road && n !== K.building && n !== K.altar && n !== K.crypt; });
        if (edge && ((px + py) & 1) === 0) blend(ink, px, py, INK, 0.8);
      } else if (k === K.building) {
        const edge = !isBld(px + 1, py) || !isBld(px - 1, py) || !isBld(px, py + 1) || !isBld(px, py - 1);
        if (edge) blend(ink, px, py, INK, 0.95);
        else if ((px - py) % 3 === 0) blend(ink, px, py, INK, 0.6);
      } else if (k === K.floor) {
        if (px % 2 === 0 && py % 2 === 0) blend(ink, px, py, INK, 0.3);
      } else if (k === K.ash || k === K.dirt || k === K.mud || k === K.sand || k === K.blight) {
        const p = k === K.sand ? 0.07 : k === K.blight ? 0.06 : 0.025;
        if (hash(px, py) < p) blend(ink, px, py, INK, k === K.blight ? 0.55 : 0.35);
      } else if (isRoad(px, py)) blend(ink, px, py, INK, 0.2);
    }
    // 6) glyphs: mountains (bigger deep inside a range), trees, marsh, graves, landmarks - drawn back to front
    const G = glyphSheet(scene);
    const pick = (set, x, y) => G[set[Math.floor(hash(x * 7, y * 13) * set.length)]];
    // tiles from the edge of each rock mass (multi-source BFS, capped at 4); off-map counts as rock
    const depth = new Uint8Array(tw * th).fill(4), dq = [];
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (cls[y * tw + x] !== K.rock) { depth[y * tw + x] = 0; dq.push(y * tw + x); }
    for (let qi = 0; qi < dq.length; qi++) {
      const i = dq[qi], x = i % tw, y = (i / tw) | 0;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy, j = ny * tw + nx;
        if (nx >= 0 && ny >= 0 && nx < tw && ny < th && depth[j] > depth[i] + 1) { depth[j] = depth[i] + 1; dq.push(j); }
      });
    }
    const stamps = [];
    const add = (g, tx, ty, ox = 0, oy = 0) => { if (g) stamps.push({ g, x: M + tx * S + 2 + ox, y: M + (ty + 1) * S + oy }); };
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
      const k = cls[ty * tw + tx], h = hash(tx, ty), jx = Math.round((hash(tx + 51, ty) - 0.5) * 2), jy = Math.round((hash(tx, ty + 77) - 0.5) * 2);
      if (k === K.rock) {
        // ranges: staggered rows with a random phase per row and loose jitter, bigger peaks deep inside
        const d = depth[ty * tw + tx], phase = Math.floor(hash(ty, 5) * 3), mx = Math.round((hash(tx, ty + 9) - 0.5) * 6), my = Math.round((hash(tx + 3, ty) - 0.5) * 4);
        if (d >= 3 && ty % 3 === 0 && (tx + phase) % 3 === 0) add(pick(h < 0.68 ? GLYPH.mtnL : GLYPH.mtnM, tx, ty), tx, ty, mx, 3 + my);
        else if (d === 2 && ty % 2 === 0 && (tx + phase) % 3 === 0) add(pick(h < 0.5 ? GLYPH.mtnM : GLYPH.mtnS, tx, ty), tx, ty, mx, 1 + (my >> 1));
        else if (d === 1 && (tx + ty) % 2 === 0 && h < 0.8) add(pick(GLYPH.mtnS, tx, ty), tx, ty, mx >> 1, 0);
      } else if (k === K.tree) add(pick(GLYPH.tree, tx, ty), tx, ty, jx, jy);
      else if (k === K.pine) add(pick(GLYPH.pine, tx, ty), tx, ty, jx, jy);
      else if (k === K.dead) add(pick(GLYPH.dead, tx, ty), tx, ty, jx, jy);
      else if (k === K.reeds && h < 0.55) add(G[GLYPH.reeds[0]], tx, ty, jx, 0);
      else if ((k === K.bog) && h < 0.12) add(G[GLYPH.reeds[0]], tx, ty, jx, 0);
      else if ((k === K.grass || k === K.ground) && h < 0.045) add(G[GLYPH.tuft[0]], tx, ty, jx, 0);
      else if (k === K.grave) add(G[GLYPH.grave[0]], tx, ty, 0, 0);
      else if (k === K.bones && h < 0.4) add(G[GLYPH.bones[0]], tx, ty, jx, 0);
      else if (k === K.crypt) add(G[GLYPH.crypt[0]], tx, ty, 0, 1);
      else if (k === K.altar) add(G[GLYPH.altar[0]], tx, ty, 0, 1);
      else if (k === K.stone) add(G[GLYPH.stone[0]], tx, ty, 0, 0);
      else if (k === K.water && dist[Math.min(MH - 1, ty * S + 2) * MW + Math.min(MW - 1, tx * S + 2)] >= 10 && h < 0.05) add(G[GLYPH.wave[0]], tx, ty, 0, -1);
    }
    stamps.sort((a, b) => a.y - b.y || a.x - b.x);
    stamps.forEach((s) => stampArt(ink, washed, s.g, s.x - Math.floor(s.g.w / 2), s.y - s.g.h));
    // 7) region borders: a faint broken ink line between neighbouring regions
    const { owner, land } = o.realm ? RR.Realm.get(RR.USE_DRAFTS) : { owner: [], land: [] };
    if (o.realm) for (let ty = 0; ty < th - 1; ty++) for (let tx = 0; tx < tw - 1; tx++) {
      const i = ty * tw + tx;
      if (!land[i]) continue;
      if (land[i + 1] && owner[i + 1] !== owner[i]) for (let k = 0; k < S; k++) if ((ty * S + k + tx) % 6 < 3) blend(ink, M + (tx + 1) * S, M + ty * S + k, INK, 0.28);
      if (land[i + tw] && owner[i + tw] !== owner[i]) for (let k = 0; k < S; k++) if ((tx * S + k + ty) % 6 < 3) blend(ink, M + tx * S + k, M + (ty + 1) * S, INK, 0.28);
    }
    // 8) decorations shown through the fog: neat-line border, cartouche, compass, scale of leagues
    const deco = (fn) => { fn(ink, washed); fn(paper, paper); };
    deco((b) => {
      const box = (i, a) => { for (let x = i; x < W - i; x++) { blend(b, x, i, INK, a); blend(b, x, H - 1 - i, INK, a); } for (let y = i; y < H - i; y++) { blend(b, i, y, INK, a); blend(b, W - 1 - i, y, INK, a); } };
      box(M - 14, 0.95); box(M - 13, 0.95); box(M - 4, 0.9); box(M - 1, 0.6);
      for (let x = M - 12; x < W - M + 12; x++) if (Math.floor((x - M) / 12) % 2 === 0) for (let k = 0; k < 3; k++) { blend(b, x, M - 11 + k, INK, 0.75); blend(b, x, H - M + 8 + k, INK, 0.75); }
      for (let y = M - 12; y < H - M + 12; y++) if (Math.floor((y - M) / 12) % 2 === 0) for (let k = 0; k < 3; k++) { blend(b, M - 11 + k, y, INK, 0.75); blend(b, W - M + 8 + k, y, INK, 0.75); }
      [[M - 14, M - 14], [W - M + 4, M - 14], [M - 14, H - M + 4], [W - M + 4, H - M + 4]].forEach(([x, y]) => { for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) blend(b, x + i, y + j, (i + j) % 3 ? RUBRIC : INK, 0.9); });
    });
    const fTitle = fontGlyphs(scene, 'ui/atlas/font_script_title', 13, 14), fBody = fontGlyphs(scene, 'ui/atlas/font_script', 9, 9);
    if (o.title) deco((b) => { // a place: its name in rubric across the top band, a line of ink under it
      drawText(b, fTitle, o.title.toUpperCase(), W / 2, M + 4, RUBRIC);
      if (o.sub) drawText(b, fBody, o.sub, W / 2, M + 21, INK);
      for (let x = Math.round(W / 2 - 50); x < W / 2 + 50; x++) if (x % 4) blend(b, x, M + (o.sub ? 32 : 22), INK, 0.6);
    });
    const cart = o.realm && pixelsOf(scene, 'ui/atlas/cartouche'), compass = o.realm && pixelsOf(scene, 'ui/atlas/compass');
    const cartAt = { cx: M + 112, cy: M + 44 }, compAt = { cx: W - M - 62, cy: M + 62 }, scaleAt = { cx: M + 70, cy: H - M - 34 }; // the sea corners
    deco((b, under) => {
      if (cart) {
        const x0 = Math.round(cartAt.cx - cart.w / 2), y0 = Math.round(cartAt.cy - cart.h / 2);
        stampArt(b, under, cart, x0, y0);
        drawText(b, fTitle, 'ARNHOLLOW', cartAt.cx, y0 + 11, RUBRIC);
        drawText(b, fBody, 'the Sundered Realm', cartAt.cx, y0 + 26, INK);
      }
      if (compass) stampArt(b, under, compass, Math.round(compAt.cx - compass.w / 2), Math.round(compAt.cy - compass.h / 2));
      if (o.realm) {
        const x0 = Math.round(scaleAt.cx - 40), y0 = Math.round(scaleAt.cy);
        for (let x = 0; x <= 80; x++) { blend(b, x0 + x, y0, INK, 0.9); blend(b, x0 + x, y0 + 4, INK, 0.9); if (Math.floor(x / 16) % 2 === 0) for (let k = 1; k < 4; k++) blend(b, x0 + x, y0 + k, INK, 0.85); }
        for (let i = 0; i <= 5; i++) for (let k = -2; k <= 4; k++) blend(b, x0 + i * 16, y0 + k, INK, 0.9);
        drawText(b, fBody, 'Leagues', scaleAt.cx, y0 - 13, INK);
      }
    });
    // 9) burnt, torn edge: alpha mask + scorch ramp, and a soft shadow on the table
    const alpha = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, W - 1 - x, H - 1 - y);
      const notch = Math.pow(vnoise(x, y, 40, 7), 4) * 26;
      const burn = 4 + vnoise(x, y, 9, 5) * 8 + vnoise(x, y, 3, 6) * 2.5 + notch;
      const i = y * W + x;
      if (e < burn) { alpha[i] = 0; continue; }
      alpha[i] = 255;
      const t = e - burn;
      const scorch = t < 1.2 ? [24, 12, 6, 1] : t < 3 ? [60, 30, 12, 0.7] : t < 8 ? [90, 56, 26, 0.35 * (1 - (t - 3) / 5)] : null;
      if (scorch) [ink, paper].forEach((b) => blend(b, x, y, scorch, scorch[3]));
    }
    const out = { W, H, tw, th, S, M, paper, ink, alpha, noise: null, sig: rows.join('|') };
    const noise = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) noise[y * W + x] = vnoise(x, y, 6, 9) * 0.7 + bayer(x, y) * 0.3;
    out.noise = noise;
    return out;
  }
  // The finished sheet of a painted map: ink where show(tx, ty) is between 0 and 1 (charted), paper elsewhere, a charcoal
  // smudge where the charted part ends, the burnt edge, and the sheet's shadow on the table.
  function sheetPixels(b, show, CP) {
    const { W, H, tw, th, S, M } = b, out = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4;
      let src = b.paper.d, lift = 1;
      if (x >= M && y >= M && x < M + tw * S && y < M + th * S) {
        const fx = (x - M) / CP - 0.5, fy = (y - M) / CP - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
        const v = (show(x0, y0) * (1 - ax) + show(x0 + 1, y0) * ax) * (1 - ay) + (show(x0, y0 + 1) * (1 - ax) + show(x0 + 1, y0 + 1) * ax) * ay;
        const t = v + (b.noise[i] - 0.5) * 0.55;
        if (t > 0.5) src = b.ink.d;
        else if (t > 0.36) lift = 0.92;
      }
      out[o] = src[o] * lift; out[o + 1] = src[o + 1] * lift; out[o + 2] = src[o + 2] * lift; out[o + 3] = b.alpha[i];
      if (!b.alpha[i]) {
        const sx = x - 3, sy = y - 4;
        if (sx >= 0 && sy >= 0 && b.alpha[sy * W + sx]) { out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 120; }
      }
    }
    return out;
  }
  function toTextures(scene, key, out, W, H) {
    const full = ensureCanvas(scene, key, W, H);
    full.getContext().putImageData(new ImageData(out, W, H), 0, 0);
    full.refresh();
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2), half = ensureCanvas(scene, key + '_half', hw, hh);
    const hc = half.getContext();
    hc.clearRect(0, 0, hw, hh);
    hc.imageSmoothingEnabled = true;
    hc.drawImage(full.getSourceImage(), 0, 0, W, H, 0, 0, hw, hh);
    half.refresh();
  }

  // ---------------------------------------------------------------- compose (fog) into the canvas textures
  let composed = null; // {sig, fog}
  function compose(scene) {
    const b = base, { W, H, tw, th } = b, { fw, fh } = fogDims(), fb = fogBits();
    // what the map shows: explored cells, plus the sea next to them (seen from afar)
    const show = new Float32Array(fw * fh);
    const wild = (cx, cy) => RR.Realm.isSea(cx * CELL, cy * CELL);
    for (let cy = 0; cy < fh; cy++) for (let cx = 0; cx < fw; cx++) {
      let v = fb[cy * fw + cx];
      if (!v && wild(cx, cy)) for (let j = -3; j <= 3 && !v; j++) for (let i = -3; i <= 3 && !v; i++) { const x = cx + i, y = cy + j; if (x >= 0 && y >= 0 && x < fw && y < fh && fb[y * fw + x] && !wild(x, y)) v = 1; }
      show[cy * fw + cx] = v;
    }
    const sv = (x, y) => show[Math.max(0, Math.min(fh - 1, y)) * fw + Math.max(0, Math.min(fw - 1, x))];
    const out = new Uint8ClampedArray(W * H * 4), CP = S * CELL;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4;
      let src = b.paper.d, lift = 1;
      if (x >= M && y >= M && x < M + tw * S && y < M + th * S) {
        const fx = (x - M) / CP - 0.5, fy = (y - M) / CP - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
        const v = (sv(x0, y0) * (1 - ax) + sv(x0 + 1, y0) * ax) * (1 - ay) + (sv(x0, y0 + 1) * (1 - ax) + sv(x0 + 1, y0 + 1) * ax) * ay;
        const t = v + (b.noise[i] - 0.5) * 0.55;
        if (t > 0.5) src = b.ink.d;
        else if (t > 0.36) lift = 0.92; // a faint charcoal smudge where the charted land ends
      }
      out[o] = src[o] * lift; out[o + 1] = src[o + 1] * lift; out[o + 2] = src[o + 2] * lift; out[o + 3] = b.alpha[i];
      if (!b.alpha[i]) { // shadow of the sheet on the table
        const sx = x - 3, sy = y - 4;
        if (sx >= 0 && sy >= 0 && b.alpha[sy * W + sx]) { out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 120; }
      }
    }
    const full = ensureCanvas(scene, 'rr_atlas_map', W, H);
    full.getContext().putImageData(new ImageData(out, W, H), 0, 0);
    full.refresh();
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2), half = ensureCanvas(scene, 'rr_atlas_map_half', hw, hh);
    const hc = half.getContext();
    hc.clearRect(0, 0, hw, hh);
    hc.imageSmoothingEnabled = true;
    hc.drawImage(full.getSourceImage(), 0, 0, W, H, 0, 0, hw, hh);
    half.refresh();
  }
  function ensureCanvas(scene, key, w, h) {
    const tm = scene.textures;
    if (tm.exists(key)) { const t = tm.get(key); if (t.width === w && t.height === h && t.getContext) return t; tm.remove(key); }
    return tm.createCanvas(key, w, h);
  }

  RR.AtlasMap = {
    S, CELL, M, REVEAL, state, reveal, explored, places, toWorld, tierOf,
    // -> {key, half, W, H}: builds the inked map once, recomposites only when the fog (or the world) changed.
    build(scene) {
      const rows = RR.composeWorld(RR.USE_DRAFTS);
      const sig = rows.join('|');
      if (!base || base.sig !== sig) { base = null; composed = null; buildBase(scene, rows); }
      const fog = state().fog;
      if (!composed || composed.sig !== sig || composed.fog !== fog || !scene.textures.exists('rr_atlas_map')) {
        compose(scene);
        composed = { sig, fog };
      }
      return { key: 'rr_atlas_map', half: 'rr_atlas_map_half', W: base.W, H: base.H, rows };
    },
    // The map of a place off the overworld (a building, dungeon or realm), inked exactly like the Atlas: o = {id, name, rows,
    // whole (a building: shown whole), seen(tx, ty) (charted tiles)}. The sheet covers the walkable part of the map and a rim,
    // with a band on top for the name. -> {key, half, W, H, S, M, ox, oy}; px(tx, ty) of a map tile is M + (tx - ox + 0.5) * S.
    place(scene, o) {
      const PM = RR.PlaceMap, full = o.rows, fw = full[0].length, fh = full.length;
      const kind = full.map((r) => Array.from({ length: fw }, (_, x) => PM.kind(r[x])));
      const kAt = (x, y) => (x >= 0 && y >= 0 && x < fw && y < fh ? kind[y][x] : null);
      let x0 = fw, y0 = fh, x1 = -1, y1 = -1;
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (kind[y][x] && kind[y][x] !== 'wall') { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = fw - 1; y1 = fh - 1; }
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(fw - 1, x1 + 2); y1 = Math.min(fh - 1, y1 + 2);
      let cw = x1 - x0 + 1, chh = y1 - y0 + 1;
      const S = Math.max(3, Math.min(8, Math.floor(220 / Math.max(cw, chh))));
      // room for the name: a band of bare paper on top, and wider if the name is wider than the place
      const band = Math.ceil(38 / S), want = Math.ceil((o.name.length * 11 + 40) / S), side = Math.max(0, Math.ceil((want - cw) / 2));
      const PAD = '\u0001', rows = [];
      for (let j = 0; j < band; j++) rows.push(PAD.repeat(cw + 2 * side));
      for (let y = y0; y <= y1; y++) rows.push(PAD.repeat(side) + full[y].slice(x0, x1 + 1) + PAD.repeat(side));
      cw += 2 * side; chh += band;
      const ox = x0 - side, oy = y0 - band;
      // walls that touch a room are drawn as walls; rock deep inside, open sky and padding stay bare paper
      const classify = (ch, x, y) => {
        if (ch === PAD) return K.blank;
        const tx = x + ox, ty = y + oy, k = kAt(tx, ty);
        if (k === 'void') return K.blank;
        if (k === 'lava') return K.lava;
        if (k === 'wall') {
          const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => { const n = kAt(tx + dx, ty + dy); return n && n !== 'wall' && n !== 'void'; });
          return near ? K.building : K.blank;
        }
        const c = classifyCh(ch);
        return c === K.rock || c === K.ground ? K.floor : c;
      };
      const sig = o.id + '|' + S + '|' + rows.join('|');
      if (!placeBase || placeBase.sig !== sig) placeBase = { sig, b: paint(scene, rows, { S, M: 26, classify, title: o.name, sub: o.whole ? null : 'charted as you walk', voidShore: true }) };
      const b = placeBase.b;
      const show = (x, y) => { if (o.whole) return 1; const tx = x + ox, ty = y + oy; return y < band ? 0 : o.seen(tx, ty) ? 1 : 0; };
      toTextures(scene, 'rr_place_map', sheetPixels(b, show, S), b.W, b.H);
      return { key: 'rr_place_map', half: 'rr_place_map_half', W: b.W, H: b.H, S, M: b.M, ox, oy };
    },
    // Map-texture px of a world tile coordinate (tile centre).
    px(wx, wy) { return { x: M + (wx + 0.5) * S, y: M + (wy + 0.5) * S }; },
    // Bonfires on the overworld map (from the legend), revealed ones only.
    bonfires(rows) {
      const out = [];
      rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (RR.LEGEND?.[row[x]]?.spawn === 'bonfire') out.push({ wx: x, wy: y }); });
      return out.filter((b) => explored(b.wx, b.wy));
    },
  };
})();
