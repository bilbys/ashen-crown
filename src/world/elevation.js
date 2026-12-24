// Height: draws the overworld's solid rock and stone walls as raised ground (top, lit rim, front face, shadow, rubble).
// Purely visual: the map, its rows, its tiles and all collision stay as they are.
//
// HOW IT WORKS
//   - Every raised cell gets a 4-bit mask of its open sides (N1 E2 S4 W8) and one 16x24 box from a sheet in
//     assets/cliffs/ (layout: assets/cliffs/README.md). The box stands on the cell and rises LIP px above it.
//   - Chunks of 16x16 tiles are baked when the camera nears them, into two canvas textures:
//       ground (depth 0.55): high ground, inner terraces, shadows, rubble, shelves and steps
//       raised (sorted by y): per map row, the south faces, plus the north lips in short pieces that fade to 35%
//         while the player or an enemy stands behind them. Lips also sort by y (not y + 300): they are only LIP px high,
//         and tall art standing in front of them (the lighthouse, bosses) must cover them.
//   - Chunks bake one per frame, before they scroll into view (all at once only after a scene start or a camera jump).
//     The last MAX_CHUNKS are kept, also between visits (leaving a building); older ones are freed and baked again on
//     demand. A chunk is redone when a cracked wall breaks in or near it.
//   - G (fake wall): the secrets system's own image is given the matching cliff art, so it still fades as before.
//     Q (cracked wall): its cracks are lifted onto the face.
// HEIGHTS (v1.4): the terraces, steps and mist cliffs of src/world/realm.js (step 3c) are drawn into the same ground canvases,
//   flat (depth 0.55, nothing sorts): a ledge always lies on the lower side, so nobody is ever covered by it.
//   Art: cliffs/ledge_<region>.png (tools/make-height-art.js). Below the high cliffs the map has holes, and two slow layers of
//   mist show through them (nature/mist/, see the 'mist' plugin at the end).
// MATERIALS: cliffs/rock_<region>.png and cliffs/wall_<region>.png, else cliffs/rock.png and cliffs/wall.png;
//   A new region needs no code: until its sheets exist it uses the two fallbacks. keep_wall tiles use cliffs/keep_wall.png.
RR.Elevation = (() => {
  const T = 16, BOX_H = 24, LIP = 8, CHUNK = 16, EXTRA_Y = 72, VARIANTS = 3, RUN = 3;
  const N = 1, E = 2, S = 4, W = 8;
  const NONE = 0, ROCK = 1, WALL = 2, KEEP = 3, ROOF = 4, DOOR = 5;
  const MAX_CHUNKS = 28, MAX_BYTES = 16 * 1024 * 1024; // baked textures kept; the least recently used go first
  const PASS = 6; // the widest path (tiles) that gets steps
  const hash = (x, y, s) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const noise = (x, y, s) => { // smooth, one bump about every 5 tiles
    const gx = Math.floor(x / 5), gy = Math.floor(y / 5), fx = x / 5 - gx, fy = y / 5 - gy;
    const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };

  // Which raised kind a map character is (graves, pillars, standing stones and trees are not terrain).
  const TILE_KIND = { rock: ROCK, wall: WALL, crypt_wall: WALL, keep_wall: KEEP, roof: ROOF, door: DOOR, crypt_gate: DOOR };
  const kindOf = (ch) => {
    const def = RR.LEGEND[ch];
    if (!def || !def.solid) return NONE;
    // a legend entry may opt in with raise: 'rock' | 'wall' (new region tiles)
    const k = TILE_KIND[def.tile] || { rock: ROCK, wall: WALL }[def.raise] || NONE;
    if (!k) return NONE;
    // TERRAIN may reclassify a tile; only an explicit "not rock or wall" answer is followed
    const sk = RR.Terrain?.solidKind ? RR.Terrain.solidKind(ch) : undefined;
    return sk === undefined || sk === 'rock' || sk === 'wall' ? k : NONE;
  };
  const joined = (a, b) => a === b || (a !== NONE && b !== NONE && (a === DOOR || b === DOOR || (a !== ROCK && b !== ROCK)));

  const cache = { sig: null, chunks: new Map(), bakes: 0, ms: 0, clock: 0 }; // "cx,cy" -> baked chunk (textures outlive the scene)

  // ---------------------------------------------------------------- the height grid
  const buildGrid = (scene) => {
    const { rows, width, height, spawns } = scene.world;
    const kind = new Uint8Array(width * height), fake = new Set();
    rows.forEach((row, y) => { for (let x = 0; x < width; x++) kind[y * width + x] = kindOf(row[x]); });
    const Sec = RR.Secrets;
    spawns.forEach((s) => {
      if (s.type !== 'fake_wall' && s.type !== 'cracked_wall') return;
      const i = s.ty * width + s.tx;
      const shut = s.type === 'fake_wall' || (scene._crackedWalls || []).some((w) => !w.broken && w.s.tx === s.tx && w.s.ty === s.ty);
      kind[i] = shut && Sec ? kindOf(Sec.neighbour(scene, s, true)) : NONE;
      if (s.type === 'fake_wall' && kind[i]) fake.add(i);
    });
    // Buildings drawn by a facade (assets/town/) keep that art.
    Object.entries(RR.regions).forEach(([id, region]) => {
      const o = region.facades && RR.regionOrigin?.(id);
      if (!o) return;
      region.facades.forEach((f) => {
        if (!scene.textures.exists(f.key)) return;
        for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) kind[(o.ty + f.ty + y) * width + o.tx + f.tx + x] = NONE;
      });
    });
    const realm = !RR.EDITOR && RR.Realm.get(RR.USE_DRAFTS), up = realm && realm.rows === rows && realm.led ? realm : null;
    return { kind, fake, width, height, up, tiers: new Uint8Array(width * height).fill(255) };
  };

  const kindAt = (g, x, y) => (x < 0 || y < 0 || x >= g.width || y >= g.height ? -1 : g.kind[y * g.width + x]);
  const maskAt = (g, x, y, k) => {
    const open = (dx, dy) => { const n = kindAt(g, x + dx, y + dy); return n >= 0 && !joined(k, n); }; // the map's edge is closed
    return (open(0, -1) ? N : 0) | (open(1, 0) ? E : 0) | (open(0, 1) ? S : 0) | (open(-1, 0) ? W : 0);
  };
  // Second and third terraces on big masses: cells with rock all round them, with a ragged border on natural rock.
  const tierAt = (g, x, y) => {
    if (kindAt(g, x, y) <= NONE) return 0;
    const i = y * g.width + x;
    return g.tiers[i] === 255 ? (g.tiers[i] = findTier(g, x, y)) : g.tiers[i];
  };
  const findTier = (g, x, y) => {
    const k = kindAt(g, x, y);
    if (k !== ROCK && k !== KEEP) return 0;
    const clear = (r) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const n = kindAt(g, x + dx, y + dy);
        if (n !== k && n >= 0) return false;
      }
      return true;
    };
    const rough = k === ROCK && hash(x >> 1, y >> 1, 21) < 0.3 ? 1 : 0;
    if (!clear(2 + rough)) return 0;
    return clear(5 + rough) ? 2 : 1;
  };

  // ---------------------------------------------------------------- materials
  const regionFor = (x, y) => RR.regionAt(x * T, y * T);
  const image = (scene, key) => (scene.textures.exists(key) ? scene.textures.get(key).getSourceImage() : null);
  const sheetFor = (scene, k, x, y) => {
    if (k === KEEP) { const s = image(scene, 'cliffs/keep_wall'); if (s) return s; }
    const base = k === ROCK ? 'rock' : 'wall';
    return image(scene, `cliffs/${base}_${regionFor(x, y)}`) || image(scene, `cliffs/${base}`);
  };

  // ---------------------------------------------------------------- drawing one cell
  const drawTile = (scene, ctx, tx, ty, px, py, sy = 0, h = T) => {
    const t = scene.world.layer.getTileAt(tx, ty), set = t && t.tileset;
    const c = set && set.getTileTextureCoordinates(t.index), img = set && set.image && set.image.getSourceImage();
    if (c && img) ctx.drawImage(img, c.x, c.y + sy, T, h, px, py, T, h);
    return !!(c && img);
  };
  // The ground that shows through the ragged rim of a raised cell: copied from an open neighbour.
  const AROUND = [[0, 1], [-1, 0], [1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [2, 0], [-2, 0], [0, -2]];
  const underlay = (scene, g, ctx, x, y, px, py) => {
    const rows = scene.world.rows;
    const walk = (dx, dy) => { const d = RR.LEGEND[(rows[y + dy] || '')[x + dx]]; return d && !d.solid && !d.spawn && kindAt(g, x + dx, y + dy) === NONE; };
    const wet = (dx, dy) => RR.LEGEND[(rows[y + dy] || '')[x + dx]]?.solid && /^(water|bog|sea)$/.test(RR.LEGEND[rows[y + dy][x + dx]].tile);
    const n = AROUND.find(([dx, dy]) => walk(dx, dy)) || AROUND.find(([dx, dy]) => wet(dx, dy));
    if (n) drawTile(scene, ctx, x + n[0], y + n[1], px, py);
  };
  const variant = (x, y) => Math.floor(hash(x, y, 41) * VARIANTS);
  const drawBox = (ctx, sheet, mask, v, px, py, from = 0, to = BOX_H) => {
    ctx.drawImage(sheet, mask * T, v * BOX_H + from, T, to - from, px, py - LIP + from, T, to - from);
  };
  const extra = (ctx, sheet, i, px, py) => ctx.drawImage(sheet, i * T, EXTRA_Y, T, T, px, py, T, T);

  // Where two regions' rock meets on open high ground, one spills over the other in a ragged 2-11 px fringe.
  const fringe = (scene, g, ctx, x, y, px, py) => {
    const own = regionFor(x, y);
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy]) => {
      if (kindAt(g, x + dx, y + dy) !== ROCK) return;
      const other = regionFor(x + dx, y + dy);
      if (!(other > own)) return;
      const sheet = sheetFor(scene, ROCK, x + dx, y + dy);
      if (!sheet) return;
      for (let i = 0; i < T; i += 2) {
        const at = (dx ? y : x) * T + i, n = 2 + Math.floor(noise(at / 2, dx ? x : y, 61) * 7 + hash(at, dx ? x : y, 62) * 3);
        const sx = dx > 0 ? T - n : dx < 0 ? 0 : i, sy = dy > 0 ? T - n : dy < 0 ? 0 : i, w = dx ? n : 2, h = dx ? 2 : n;
        ctx.drawImage(sheet, sx, LIP + sy, w, h, px + sx, py + sy, w, h);
      }
    });
  };

  // Roofs without a facade keep their tile and only gain a raised back edge.
  const drawRoofLip = (scene, ctx, x, y, px, py) => {
    drawTile(scene, ctx, x, y, px, py - LIP, 0, LIP);
    ctx.fillStyle = '#0d0b12'; ctx.fillRect(px, py - LIP, T, 1);
    ctx.fillStyle = 'rgba(255,226,190,0.22)'; ctx.fillRect(px, py - LIP + 1, T, 1);
  };

  // Steps: where a path squeezes between high ground on both sides (a pass, or the way up to a shrine). The whole width
  // of the path is stepped and it is walkable above and below, so they never point at a wall.
  const stepPiece = (scene, g, x, y) => {
    const rows = scene.world.rows, path = (i, j) => (rows[j] || '')[i] === '=';
    const walk = (i, j) => { const d = RR.LEGEND[(rows[j] || '')[i]]; return d && !d.solid; };
    if (!path(x, y)) return -1;
    let a = x, b = x;
    while (path(a - 1, y) && x - a < PASS) a--;
    while (path(b + 1, y) && b - x < PASS) b++;
    if (b - a + 1 > PASS) return -1;
    const high = (i, dir, j) => [1, 2].some((d) => { const k = kindAt(g, i + dir * d, j); return k > NONE && k !== DOOR && k !== ROOF; });
    const pass = (j) => high(a, -1, j) && high(b, 1, j) && !path(a - 1, j) && !path(b + 1, j)
      && [...Array(b - a + 1)].every((_, n) => path(a + n, j) && walk(a + n, j - 1) && walk(a + n, j + 1));
    if (!pass(y)) return -1;
    let top = y;
    while (y - top < 12 && pass(top - 1)) top--;
    if ((y - top) % 8 > 1) return -1; // flights of two tiles, with flat path between them
    return x === a ? 10 : x === b ? 12 : 11;
  };

  // ---------------------------------------------------------------- terraces (v1.4)
  const ledAt = (g, x, y) => (!g.up || x < 0 || y < 0 || x >= g.width || y >= g.height ? 0 : g.up.led[y * g.width + x]);
  const climbAt = (g, x, y) => (!g.up || x < 0 || y < 0 || x >= g.width || y >= g.height ? 0 : g.up.climb[y * g.width + x]);
  // Is (x, y) part of the ground that the ledge of terrace k holds up?
  const holds = (g, k, x, y) => {
    if (x < 0 || y < 0 || x >= g.width || y >= g.height) return true;
    const i = y * g.width + x, l = g.up.led[i];
    return l ? l === 1 && g.up.ledK[i] === k : !g.up.climb[i] && g.up.lev[i] >= k;
  };
  // Whose rock a ledge is: that of the land it carries.
  const ledgeSheet = (scene, g, x, y) => {
    let id = regionFor(x, y);
    if (!g.up.land[y * g.width + x]) for (let r = 1, hit = false; r < 4 && !hit; r++) for (let j = -r; j <= r && !hit; j++) for (let i = -r; i <= r; i++) {
      const X = x + i, Y = y + j;
      if (X >= 0 && Y >= 0 && X < g.width && Y < g.height && g.up.land[Y * g.width + X]) { id = regionFor(X, Y); hit = true; break; }
    }
    return image(scene, `cliffs/ledge_${id}`) || image(scene, 'cliffs/ledge');
  };
  const drawLedge = (scene, g, ctx, x, y, px, py) => {
    const sheet = ledgeSheet(scene, g, x, y), i = y * g.width + x, l = g.up.led[i], k = g.up.ledK[i];
    if (!sheet) return;
    const rock = (a, b) => kindAt(g, a, b) === ROCK;
    if (l === 1) { // the crown: the terrace's own ground (see dress) with a rim where it falls away
      const n = !holds(g, k, x, y - 1) && !rock(x, y - 1), e = !holds(g, k, x + 1, y) && !rock(x + 1, y), w = !holds(g, k, x - 1, y) && !rock(x - 1, y);
      if (e) ctx.drawImage(sheet, 16, 32, T, T, px, py, T, T);
      if (w) ctx.drawImage(sheet, 32, 32, T, T, px, py, T, T);
      if (n) ctx.drawImage(sheet, 0, 32, T, T, px, py, T, T);
      return;
    }
    const same = (a) => ledAt(g, a, y) === l || holds(g, k, a, y) || rock(a, y) || (l === 3 && ledAt(g, a, y) === 2);
    const left = !same(x - 1), right = !same(x + 1), col = left && right ? 6 : left ? 4 : right ? 5 : Math.floor(hash(x, y - l, 45) * 4);
    ctx.drawImage(sheet, col * T, (l - 2) * T, T, T, px, py, T, T);
  };
  const drawClimb = (scene, g, ctx, x, y, px, py) => {
    const c = climbAt(g, x, y);
    if (!c) return false;
    const dir = (c - 1) & 3, worn = c & 8, sheet = ledgeSheet(scene, g, x, y), on = (a, b) => climbAt(g, a, b) === c;
    if (!sheet) return false;
    const side = dir & 1 ? (!on(x, y - 1) ? 0 : !on(x, y + 1) ? 2 : 1) : !on(x - 1, y) ? 0 : !on(x + 1, y) ? 2 : 1;
    const col = side + (dir & 1 ? 3 : dir === 2 ? 6 : 0), sy = worn ? 64 : 48;
    if (dir === 3) { ctx.save(); ctx.translate(px + T, py); ctx.scale(-1, 1); ctx.drawImage(sheet, col * T, sy, T, T, 0, 0, T, T); ctx.restore(); } else ctx.drawImage(sheet, col * T, sy, T, T, px, py, T, T);
    // darker with every step down, and in the shade of the ledge it cuts through
    const above = dir === 0 && on(x, y - 1);
    if (above) { ctx.fillStyle = 'rgba(7,6,10,0.18)'; ctx.fillRect(px, py, T, T); }
    if (dir === 0 && ledAt(g, x - 1, y) > 1) { ctx.fillStyle = 'rgba(7,6,10,0.42)'; ctx.fillRect(px, py, 3, T); }
    return true;
  };
  // Gives every ledge tile the ground it shows: a crown that of its terrace, a front that of the ground below. Tiles of mist
  // are not drawn at all.
  const dress = (scene, g) => {
    if (!g.up) return;
    const { rows, layer } = scene.world, W = g.width, U = g.up, ring = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [0, -2], [2, 0], [-2, 0], [2, 2], [-2, 2], [0, 3], [0, -3]];
    for (let y = 0; y < g.height; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, l = U.led[i];
      if (!l && !U.mist[i]) continue;
      const cell = layer.getTileAt(x, y);
      if (!cell) continue;
      if (!l) { cell.setVisible(false); continue; }
      const n = ring.find(([a, b]) => {
        const j = (y + b) * W + x + a, d = RR.LEGEND[(rows[y + b] || '')[x + a]];
        return d && !d.solid && !d.spawn && d.tile !== 'path' && !U.led[j] && U.land[j] && (l === 1 ? U.lev[j] >= U.ledK[i] : U.lev[j] < U.ledK[i]);
      });
      if (n) cell.index = RR.Terrain.resolve(scene, RR.charInfo(rows[y + n[1]][x + n[0]]).index, x, y);
      else if (l > 1 && U.mist[i]) cell.setVisible(false); // a cliff over the mist
    }
  };

  const SOFT = new Set(['=', 'c', '_', '@', ':', 'l', 'f', 'o']); // paved or trodden: kept clear of rubble
  const drawOpenGround = (scene, g, ctx, x, y, px, py) => {
    const up = kindAt(g, x, y - 1), left = kindAt(g, x - 1, y), diag = kindAt(g, x - 1, y - 1);
    const ch = scene.world.rows[y][x], def = RR.LEGEND[ch] || {};
    const step = drawClimb(scene, g, ctx, x, y, px, py) ? -1 : stepPiece(scene, g, x, y);
    if (step >= 0) {
      const side = [1, 2, 3, 4, 5, 6].map((d) => x - d).find((i) => kindAt(g, i, y) > NONE);
      const sheet = side !== undefined && sheetFor(scene, kindAt(g, side, y), side, y);
      if (sheet) extra(ctx, sheet, step, px, py);
    }
    if (up > NONE && !def.solid && !SOFT.has(ch) && up !== DOOR && up !== ROOF) {
      const sheet = sheetFor(scene, up, x, y - 1);
      const shelf = (i) => up === ROCK && kindAt(g, i, y - 1) === ROCK && kindAt(g, i, y) === NONE
        && !RR.LEGEND[scene.world.rows[y][i]]?.solid && !SOFT.has(scene.world.rows[y][i]) && hash(Math.floor(i / 5), y, 51) < 0.4;
      if (sheet && shelf(x)) {
        const l = shelf(x - 1), r = shelf(x + 1);
        if (l || r) extra(ctx, sheet, !l ? 6 : !r ? 8 : 7, px, py);
      } else if (sheet && hash(x, y, 52) < 0.42) extra(ctx, sheet, Math.floor(hash(x, y, 53) * 6), px, py);
    }
    const shade = image(scene, 'cliffs/shadow');
    if (!shade || def.tile === 'sea_mist') return;
    const cast = (i) => ctx.drawImage(shade, i * T, 0, T, T, px, py, T, T);
    // below and beside a ledge
    const over = ledAt(g, x, y - 1) > 1, beside = ledAt(g, x - 1, y) === 1 && !holds(g, g.up.ledK[y * g.width + x - 1], x, y);
    if (over && up <= NONE) {
      cast(0);
      if (!def.solid && !SOFT.has(ch) && hash(x, y, 52) < 0.5) { const r = image(scene, `cliffs/rock_${regionFor(x, y)}`); if (r) extra(ctx, r, Math.floor(hash(x, y, 53) * 6), px, py); }
    }
    if (beside && left <= NONE) cast(1);
    if (up > NONE) cast(0);
    if (left > NONE) { // below another shadow the side one starts lower, so they do not add up
      const from = up > NONE ? 8 : 0;
      ctx.drawImage(shade, T, from, T, T - from, px, py + from, T, T - from);
    }
    if (up <= NONE && left <= NONE && diag > NONE) cast(2);
  };

  // ---------------------------------------------------------------- baking a chunk
  const makeCanvas = (scene, key, w, h) => {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, w, h), ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    return { tex, ctx };
  };
  const bake = (scene, g, cx, cy) => {
    const x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = Math.min(g.width, x0 + CHUNK), y1 = Math.min(g.height, y0 + CHUNK), size = CHUNK * T;
    const chunk = { ground: null, raised: null, pieces: [], fakes: [], bytes: 0, used: 0 };
    let any = false;
    for (let y = y0 - 1; y <= y1 && !any; y++) for (let x = x0 - 1; x < x1 && !any; x++) any = kindAt(g, x, y) > NONE || ledAt(g, x, y) > 0 || climbAt(g, x, y) > 0;
    if (!any) return chunk;

    // ---- ground
    const gKey = `elev_g_${cx}_${cy}`, gc = makeCanvas(scene, gKey, size, size);
    const faceRows = new Map(); // y -> raised cells of that row
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const k = kindAt(g, x, y), px = (x - x0) * T, py = (y - y0) * T;
      if (k === NONE && ledAt(g, x, y)) { drawLedge(scene, g, gc.ctx, x, y, px, py); continue; }
      if (k === NONE) { drawOpenGround(scene, g, gc.ctx, x, y, px, py); continue; }
      const mask = maskAt(g, x, y, k), fake = g.fake.has(y * g.width + x);
      if (k === DOOR || k === ROOF) {
        // above a door the wall carries on: its front face is drawn by the row below (see doorLintel)
        const lintel = k === DOOR && mask & S && kindAt(g, x, y - 1) > NONE;
        if (lintel || (k === ROOF && mask & N)) (faceRows.get(y) || faceRows.set(y, []).get(y)).push({ x, y, k, mask, lintel });
        continue;
      }
      const sheet = sheetFor(scene, k, x, y);
      if (!sheet) continue;
      if (!fake && mask) underlay(scene, g, gc.ctx, x, y, px, py);
      if (fake || mask & (N | S)) (faceRows.get(y) || faceRows.set(y, []).get(y)).push({ x, y, k, mask, sheet, fake });
      else {
        drawBox(gc.ctx, sheet, mask, variant(x, y), px, py, LIP);
        if (k === ROCK) fringe(scene, g, gc.ctx, x, y, px, py);
        if (!mask && hash(x, y, 43) < 0.16) extra(gc.ctx, sheet, 13 + Math.floor(hash(x, y, 44) * 3), px, py);
      }
    }
    // terraces, back to front (one row past the chunk, whose lips reach up into it)
    for (let tier = 1; tier <= 2; tier++) for (let y = y0; y <= Math.min(y1, g.height - 1); y++) for (let x = x0; x < x1; x++) {
      if (tierAt(g, x, y) < tier) continue;
      const open = (dx, dy) => kindAt(g, x + dx, y + dy) >= 0 && tierAt(g, x + dx, y + dy) < tier;
      const mask = (open(0, -1) ? N : 0) | (open(1, 0) ? E : 0) | (open(0, 1) ? S : 0) | (open(-1, 0) ? W : 0);
      const sheet = sheetFor(scene, kindAt(g, x, y), x, y);
      if (!mask || !sheet) continue;
      const px = (x - x0) * T, py = (y - y0) * T;
      drawBox(gc.ctx, sheet, mask, variant(x, y), px, py, mask & (N | S) ? 0 : LIP);
      if (mask & S) { gc.ctx.fillStyle = 'rgba(7,6,10,0.4)'; gc.ctx.fillRect(px, py + T, T, 4); }
    }
    gc.tex.refresh();
    chunk.ground = gKey;
    chunk.bytes = size * size * 4;
    if (!faceRows.size) return chunk;

    // ---- raised: each row gets a 24 px strip (faces) and an 8 px strip (lips)
    const rKey = `elev_r_${cx}_${cy}`, stride = BOX_H + LIP, rc = makeCanvas(scene, rKey, size, faceRows.size * stride);
    let i = 0;
    const frame = (name, fx, fy, w, h) => { rc.tex.add(name, 0, fx, fy, w, h); return name; };
    faceRows.forEach((cells, y) => {
      const oy = i++ * stride, depth = (y + 1) * T - 2; // just behind decor (bottom - 1) standing on the same tiles
      let strip = false, run = [];
      const flush = () => {
        if (!run.length) return;
        const a = run[0], w = run.length * T;
        chunk.pieces.push({ frame: frame(`l${y}_${a}`, (a - x0) * T, oy + BOX_H, w, LIP), x: a * T, y: y * T - LIP, depth, lip: true, w });
        run = [];
      };
      cells.forEach((c) => {
        const px = (c.x - x0) * T, py = oy + LIP;
        if (c.fake) { // one free-standing box, handed to the secrets system's image
          drawBox(rc.ctx, c.sheet, c.mask, variant(c.x, c.y), px, py);
          chunk.fakes.push({ x: c.x, y: c.y, frame: frame(`g${c.x}_${c.y}`, px, oy, T, BOX_H) });
          return;
        }
        if (c.lintel) {
          const sheet = sheetFor(scene, kindAt(g, c.x - 1, c.y) === ROCK ? ROCK : WALL, c.x, c.y);
          if (sheet) { drawBox(rc.ctx, sheet, S, variant(c.x, c.y), px, py, 0, LIP); strip = true; }
          return;
        }
        if (c.k !== ROOF) {
          const v = variant(c.x, c.y);
          // ragged box pixels must not show the old flat tile: the ground layer holds the underlay, this holds the rest
          drawBox(rc.ctx, c.sheet, c.mask, v, px, py, c.mask & N ? LIP : 0);
          strip = true;
        }
        if (!(c.mask & N)) return;
        if (run.length && (run[run.length - 1] !== c.x - 1 || run.length >= RUN)) flush();
        if (c.k === ROOF) drawRoofLip(scene, rc.ctx, c.x, c.y, px, oy + BOX_H + LIP);
        else rc.ctx.drawImage(c.sheet, c.mask * T, variant(c.x, c.y) * BOX_H, T, LIP, px, oy + BOX_H, T, LIP);
        run.push(c.x);
      });
      flush();
      if (strip) chunk.pieces.push({ frame: frame(`f${y}`, 0, oy, size, BOX_H), x: x0 * T, y: y * T - LIP, depth });
    });
    rc.tex.refresh();
    chunk.raised = rKey;
    chunk.bytes += size * faceRows.size * stride * 4;
    return chunk;
  };

  // ---------------------------------------------------------------- chunks in the scene
  const place = (scene, st, k) => {
    const [cx, cy] = k.split(',').map(Number);
    let chunk = cache.chunks.get(k);
    if (!chunk) {
      const t = performance.now();
      cache.chunks.set(k, (chunk = bake(scene, st.grid, cx, cy)));
      cache.bakes++; cache.ms += performance.now() - t; // cost so far, for tuning
    }
    const live = { images: [], lips: [], shown: true };
    if (chunk.ground) live.images.push(scene.add.image(cx * CHUNK * T, cy * CHUNK * T, chunk.ground).setOrigin(0).setDepth(0.55));
    chunk.pieces.forEach((p) => {
      const img = scene.add.image(p.x, p.y, chunk.raised, p.frame).setOrigin(0).setDepth(p.depth);
      live.images.push(img);
      if (p.lip) live.lips.push({ img, x1: p.x - 5, x2: p.x + p.w + 5, y1: p.y - 5, y2: p.y + LIP + 1 });
    });
    chunk.fakes.forEach((f) => {
      const wall = (scene._fakeWalls || []).find((w) => w.s.tx === f.x && w.s.ty === f.y);
      if (wall?.img?.active) wall.img.setTexture(chunk.raised, f.frame).setOrigin(0.5, (LIP + T / 2) / BOX_H);
    });
    st.live.set(k, live);
    return live;
  };
  const drop = (scene, st, k) => {
    const live = st.live.get(k), chunk = cache.chunks.get(k);
    chunk?.fakes.forEach((f) => {
      const wall = (scene._fakeWalls || []).find((w) => w.s.tx === f.x && w.s.ty === f.y);
      if (wall?.img?.active) wall.img.setTexture('tiles/rock').setOrigin(0.5);
    });
    live?.images.forEach((im) => im.destroy());
    st.live.delete(k);
    [chunk?.ground, chunk?.raised].forEach((key) => { if (key && scene.textures.exists(key)) scene.textures.remove(key); });
    cache.chunks.delete(k);
  };

  // Free the least recently used chunks over the limits; `near` (around the camera) always stays.
  const evict = (scene, st, near) => {
    let bytes = 0;
    cache.chunks.forEach((c) => { bytes += c.bytes; });
    if (cache.chunks.size <= MAX_CHUNKS && bytes <= MAX_BYTES) return;
    const old = [...cache.chunks].filter(([k]) => !near.has(k)).sort((a, b) => a[1].used - b[1].used);
    for (const [k, c] of old) {
      if (cache.chunks.size <= MAX_CHUNKS && bytes <= MAX_BYTES) break;
      bytes -= c.bytes;
      drop(scene, st, k);
    }
  };

  // A cracked wall fell: open its cell and redraw everything its neighbours' masks and terraces can touch.
  const openWall = (scene, st, x, y) => {
    const g = st.grid, tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (kindAt(g, tx, ty) <= NONE) return;
    g.kind[ty * g.width + tx] = NONE;
    g.tiers.fill(255);
    cache.sig = signature(scene, g);
    const R = 7, keys = new Set();
    for (let cy = Math.floor((ty - R) / CHUNK); cy <= Math.floor((ty + R) / CHUNK); cy++) {
      for (let cx = Math.floor((tx - R) / CHUNK); cx <= Math.floor((tx + R) / CHUNK); cx++) keys.add(`${cx},${cy}`);
    }
    keys.forEach((k) => { const was = st.live.has(k); drop(scene, st, k); if (was) place(scene, st, k); });
  };

  const signature = (scene, g) => `${scene.world.rows.join('\n')}|${g.kind.join('')}`;

  const api = { kindAt, maskAt, tierAt, cache };

  RR.addWorldPlugin({
    name: 'elevation',
    create(scene) {
      scene._elev = null;
      if (scene.scene.key !== 'World' || !scene.textures.exists('cliffs/rock')) return;
      const grid = buildGrid(scene);
      dress(scene, grid);
      const sig = signature(scene, grid);
      if (cache.sig !== sig) { // another map or save: start over
        cache.chunks.forEach((c) => [c.ground, c.raised].forEach((key) => { if (key && scene.textures.exists(key)) scene.textures.remove(key); }));
        cache.chunks.clear();
        cache.sig = sig;
      }
      const st = scene._elev = { grid, live: new Map(), tick: 0 };
      (scene._crackedWalls || []).forEach((w) => {
        if (kindAt(grid, w.s.tx, w.s.ty) <= NONE || !w.cracks) return;
        w.cracks.setDepth((w.s.ty + 1) * T - 1);
        if (scene.textures.exists('cliffs/cracks')) w.cracks.setTexture('cliffs/cracks');
      });
      st.onBroken = ({ x, y } = {}) => { if (scene._elev === st && scene.sys.isActive()) openWall(scene, st, x, y); };
      RR.bus.on('secret:wall_broken', st.onBroken);
    },
    // Baking waits for update, when every system has finished repainting tiles in create.
    update(scene) {
      const st = scene._elev;
      if (!st) return;
      const v = scene.cameras.main.worldView, size = CHUNK * T, M = 96;
      const cols = Math.ceil(st.grid.width / CHUNK), rows = Math.ceil(st.grid.height / CHUNK);
      const a = Math.max(0, Math.floor((v.x - M) / size)), b = Math.min(cols - 1, Math.floor((v.right + M) / size));
      const c = Math.max(0, Math.floor((v.y - M) / size)), d = Math.min(rows - 1, Math.floor((v.bottom + M) / size));
      const onScreen = (cx, cy) => (cx + 1) * size > v.x && cx * size < v.right && (cy + 1) * size + LIP > v.y && cy * size - LIP < v.bottom;
      const jumped = !st.at || Math.abs(v.x - st.at.x) > M || Math.abs(v.y - st.at.y) > M;
      st.at = { x: v.x, y: v.y };
      const near = new Set(), todo = [], stamp = ++cache.clock;
      for (let cy = c; cy <= d; cy++) for (let cx = a; cx <= b; cx++) {
        const k = `${cx},${cy}`, baked = cache.chunks.get(k);
        near.add(k);
        if (baked) baked.used = stamp;
        if (st.live.has(k)) continue;
        if (baked || (jumped && onScreen(cx, cy))) { place(scene, st, k); cache.chunks.get(k).used = stamp; }
        else if (onScreen(cx, cy)) todo.unshift(k); else todo.push(k);
      }
      if (todo.length) { place(scene, st, todo[0]); cache.chunks.get(todo[0]).used = stamp; }
      if (cache.bakes !== st.baked) { st.baked = cache.bakes; evict(scene, st, near); }
      const p = scene.player, look = st.tick++ % 4 === 0;
      if (look) st.near = (scene.enemies?.getChildren() || []).filter((e) => e.active && v.contains(e.x, e.y)).slice(0, 12);
      const behind = (l, o) => o && o.x > l.x1 && o.x < l.x2 && o.y > l.y1 && o.y < l.y2;
      st.live.forEach((live, k) => {
        const [cx, cy] = k.split(',').map(Number), show = onScreen(cx, cy);
        if (show !== live.shown) { live.shown = show; live.images.forEach((im) => im.setVisible(show)); }
        if (!show) return;
        live.lips.forEach((l) => {
          if (look) l.hide = behind(l, p) || st.near.some((e) => behind(l, e));
          const to = l.hide ? 0.35 : 1, at = l.img.alpha;
          if (at !== to) l.img.setAlpha(Math.abs(at - to) < 0.04 ? to : at + (to - at) * 0.2);
        });
      });
    },
    shutdown(scene) {
      const st = scene._elev;
      scene._elev = null;
      if (!st) return;
      RR.bus.off('secret:wall_broken', st.onBroken);
      st.live.clear(); // the scene destroys the images; the baked textures stay for the next visit
    },
  });
  return api;
})();

// The mist below the high lands (v1.4). The map is not drawn there, so two layers behind it show through: a deep one that lags
// far behind the camera and a high one that drifts. Loose banks lie along the cliffs and where the mist thins out over the sea.
// Everything sleeps while no mist is in view. Low effects: the deep layer only, and it stands still.
RR.addWorldPlugin({
  name: 'mist',
  create(scene) {
    scene._mist = null;
    const R = scene.scene.key === 'World' && !RR.EDITOR && RR.Realm.get(RR.USE_DRAFTS);
    if (!R || !R.mist || R.rows !== scene.world.rows || !scene.textures.exists('nature/mist/deep')) return;
    const T = RR.TILE, S = RR.Realm.SIZE, C = 16, st = scene._mist = { chunks: new Set(), banks: new Map(), pool: [], view: '', on: false, dx: 0 };
    if (!R.mistBanks) { // worked out once per realm
      R.mistBanks = [];
      const at = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? 1 : R.mist[y * S + x] && !R.led[y * S + x] ? 1 : R.led[y * S + x] ? 2 : R.land[y * S + x] ? 3 : 0);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        if (at(x, y) !== 1) continue;
        const cliff = at(x, y - 1) === 2 || at(x, y - 1) === 3, side = at(x - 1, y) === 2 || at(x + 1, y) === 2, behind = at(x, y + 1) === 2, sea = !at(x + 1, y) || !at(x - 1, y) || !at(x, y + 1) || !at(x, y - 1);
        if (RR.Realm.hash(x, y, 71) < (sea ? 0.8 : cliff ? 0.55 : side ? 0.22 : behind ? 0.12 : 0)) R.mistBanks.push([x, y, sea ? 1 : 0]);
      }
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (R.mist[y * S + x]) st.chunks.add(`${x >> 4},${y >> 4}`);
    R.mistBanks.forEach((b) => { const k = `${b[0] >> 4},${b[1] >> 4}`; if (!st.banks.has(k)) st.banks.set(k, []); st.banks.get(k).push(b); });
    const layer = (key, depth) => scene.add.tileSprite(0, 0, RR.VIEW_W + 2, RR.VIEW_H + 2, key).setOrigin(0).setScrollFactor(0).setDepth(depth).setVisible(false);
    st.deep = layer('nature/mist/deep', -5);
    st.high = layer('nature/mist/high', -4);
    st.C = C * T;
  },
  update(scene, time, delta) {
    const st = scene._mist;
    if (!st) return;
    const v = scene.cameras.main.worldView, C = st.C, low = RR.LOW_FX || !!RR.Settings?.get?.().lowFx;
    const x0 = Math.floor((v.x - 32) / C), x1 = Math.floor((v.right + 32) / C), y0 = Math.floor((v.y - 32) / C), y1 = Math.floor((v.bottom + 32) / C), view = `${x0},${y0},${x1},${y1}`;
    if (view !== st.view) {
      st.view = view; st.on = false;
      const list = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = `${x},${y}`; if (st.chunks.has(k) || x < 0 || y < 0) st.on = true; const b = st.banks.get(k); if (b) list.push(...b); }
      list.forEach(([x, y, sea], n) => {
        const h = RR.Realm.hash(x, y, 72), im = st.pool[n] || (st.pool[n] = scene.add.image(0, 0, 'nature/mist/puff_a'));
        im.setTexture(`nature/mist/puff_${'abc'[Math.floor(h * 3)]}`).setFlipX((h * 30) % 1 < 0.5).setDepth(0.65).setVisible(true);
        im._x = x * 16 + 8 + (h - 0.5) * 10; im._p = h * 40;
        im.setPosition(Math.round(im._x), y * 16 + (sea ? 8 : 14));
      });
      for (let n = list.length; n < st.pool.length; n++) st.pool[n].setVisible(false);
      st.n = list.length;
    }
    if (st.deep.visible !== st.on) st.deep.setVisible(st.on);
    if (st.high.visible !== (st.on && !low)) st.high.setVisible(st.on && !low);
    if (!st.on) return;
    if (!low) st.dx += delta * 0.004;
    st.deep.setTilePosition(Math.round(v.x * 0.6 + st.dx * 0.5), Math.round(v.y * 0.6));
    if (low) return;
    st.high.setTilePosition(Math.round(v.x * 0.8 + st.dx * 1.6), Math.round(v.y * 0.8));
    for (let n = 0; n < st.n; n++) { const im = st.pool[n]; im.x = Math.round(im._x + Math.sin(time * 0.0003 + im._p) * 6); }
  },
  shutdown(scene) { scene._mist = null; },
});
