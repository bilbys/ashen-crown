// The realm: composes the overworld from the hand-made region maps into ONE round landmass in a sea.
//
// Each region map (src/world/regions/<id>.js, 48x32) is a "core" placed at ORIGINS[id]. Everything else is grown here:
//   - biomes: every land tile belongs to the nearest core, measured with a warped distance, so the biomes are uneven blobs
//   - the tree and rock borders of the region maps are dropped (only what hides a secret stays); WILD fills in open land
//   - roads wind between the old gates (ROADS); beaches and shallows line the coast
//   - every land lies at a height (HEIGHT, step 3c): ledges cut the wild ground of the high lands into terraces, steps and broken
//     paths climb them, and a high coast is a cliff over a sea of mist, so the ocean is never seen from up there
// Region-local coordinates (places, doors, secrets, props) still count from the core's top-left tile: use RR.regionOrigin(id).
// v1.2: a region may add hand-made patches outside its 48x32 core, `annex: [{tx, ty, map}]` (region-local top-left, the
// map's rows as text; a space leaves that tile to the wild). They are stamped like the core; roads run along their '='.
// The result depends only on the maps and on SEED, so saved tile positions stay valid. Moving a core or changing SEED moves
// things in old saves: raise RR.Save.VERSION and remap them (see migrateRealm at the end).
// The map editor (?editor) still shows the plain grid of RR.WORLD.layout, because only the region maps can be edited.
RR.Realm = (() => {
  // v0.29: every region a bit bigger. The realm is the v0.15 layout spread out by SPREAD around its middle: the cores keep
  // their maps, and each gets about 44% more of its own wild land around it. Saves from before move with it (RR.migrateRealm4).
  const SPREAD = 1.2, OLD = { SIZE: 232, MID: 116 };
  const SIZE = 278, MID = SIZE / 2, RADIUS = 122, SEED = 7;
  const W = 48, H = 32;
  const OLD_ORIGINS = { // tile of each core's top-left corner, as laid out in v0.15 (232 tiles across)
    pale_wood: [36, 48], frostfang: [88, 24], blackspire: [148, 46],
    hollow_sea: [18, 88], elder_downs: [92, 66], wyrmspine: [166, 88],
    ashen_wood: [26, 128], hollowmere: [92, 108], bone_fields: [158, 128],
    sunken_coast: [32, 166], weeping_fen: [96, 164], drowned_city: [150, 196],
  };
  const spread = (t, half) => Math.round(MID + (t + half - OLD.MID) * SPREAD - half); // a core's corner, its middle moved out
  const ORIGINS = Object.fromEntries(Object.entries(OLD_ORIGINS).map(([id, [x, y]]) => [id, [spread(x, W / 2), spread(y, H / 2)]]));
  // A v0.15-v0.28 realm tile where it lies now: inside a core it moves with the core; out in the wild it spreads.
  const fromV3 = (tx, ty) => {
    for (const id in OLD_ORIGINS) {
      const [ox, oy] = OLD_ORIGINS[id];
      if (tx >= ox && ty >= oy && tx < ox + W && ty < oy + H) return { tx: tx - ox + ORIGINS[id][0], ty: ty - oy + ORIGINS[id][1] };
    }
    return { tx: Math.round(MID + (tx - OLD.MID) * SPREAD), ty: Math.round(MID + (ty - OLD.MID) * SPREAD) };
  };
  const IDS = Object.keys(ORIGINS);
  const ROADS = [ // gate to gate: [region, side, region, side]
    ['pale_wood', 'E', 'frostfang', 'W'], ['pale_wood', 'S', 'hollow_sea', 'N'], ['frostfang', 'E', 'blackspire', 'W'], ['frostfang', 'S', 'elder_downs', 'N'],
    ['hollow_sea', 'E', 'elder_downs', 'W'], ['elder_downs', 'E', 'wyrmspine', 'W'], ['elder_downs', 'S', 'hollowmere', 'N'], ['hollow_sea', 'S', 'ashen_wood', 'N'],
    ['wyrmspine', 'S', 'bone_fields', 'N'], ['ashen_wood', 'E', 'hollowmere', 'W'], ['hollowmere', 'E', 'bone_fields', 'W'], ['ashen_wood', 'S', 'sunken_coast', 'N'],
    ['hollowmere', 'S', 'weeping_fen', 'N'], ['sunken_coast', 'E', 'weeping_fen', 'W'],
  ];
  const GATE = { N: [23, 0, 0, -1], S: [23, 31, 0, 1], W: [0, 15, -1, 0], E: [47, 15, 1, 0] };
  // Open land per biome. ground: [char, weight]; tree: char and how thick the groves get; pool: water in hollows;
  // foes: who roams there (map characters), decor: art from assets/decor/ scattered about.
  const WILD = {
    hollowmere: { ground: '..,', tree: 'T', grove: 0.34, pool: '~', decor: ['hollowmere/fallen_leaves'] },
    elder_downs: { ground: '.,,', tree: 'T', grove: 0.3, coreGrove: 0.2, rock: 0.03, pool: '~', foes: 'sMy', decor: ['elder_downs/heather', 'elder_downs/heather', 'elder_downs/cairn', 'elder_downs/sunken_slabs', 'elder_downs/mossy_log', 'elder_downs/fallen_menhir'] },
    ashen_wood: { ground: 'a', tree: 'Y', grove: 0.44, foes: 'SSj', decor: ['ashen_wood/ash_drift', 'ashen_wood/cinder_crack', 'ashen_wood/charred_log', 'ashen_wood/ember_stump'] },
    weeping_fen: { ground: 'mmmr', tree: 'T', grove: 0.22, pool: 'w', foes: 'ggzu', decor: ['weeping_fen/gnarled_root', 'weeping_fen/fungus_log', 'weeping_fen/algae_mat', 'weeping_fen/rotten_planks', 'weeping_fen/skull_totem'] },
    bone_fields: { ground: 'xxxb', tree: 'T', grove: 0.12, coreGrove: 0.1, rock: 0.05, foes: 'kkq', decor: ['bone_fields/bone_litter', 'bone_fields/rusted_swords', 'bone_fields/fallen_shields', 'bone_fields/spear_row', 'bone_fields/war_banner', 'bone_fields/ribcage'] },
    frostfang: { ground: '*', tree: 'A', grove: 0.3, rock: 0.07, pool: 'i', foes: 'Kv', decor: ['frostfang/snow_drift', 'frostfang/wolf_tracks', 'frostfang/snow_cairn', 'frostfang/frozen_log', 'frostfang/frozen_column'] },
    pale_wood: { ground: '*', tree: 'A', grove: 0.36, rock: 0.02, pool: 'i', foes: 'εη', decor: ['pale_wood/moonpetals', 'pale_wood/moonpetals', 'pale_wood/column_fallen', 'pale_wood/column'] },
    blackspire: { ground: '///xa', tree: 'T', grove: 0.2, coreGrove: 0.08, rock: 0.08, foes: 'jqU', decor: ['blackspire/red_vein', 'blackspire/black_thorns', 'blackspire/ruined_column', 'blackspire/fallen_masonry'] },
    hollow_sea: { ground: '---a', tree: 'T', grove: 0.09, coreGrove: 0.06, rock: 0.05, foes: 'ãä', decor: ['hollow_sea/dune_ripple', 'hollow_sea/dune_ripple', 'hollow_sea/waymark', 'hollow_sea/tiny_bones', 'hollow_sea/broken_column', 'hollow_sea/giant_rib'] },
    wyrmspine: { ground: 'aaб', tree: 'Y', grove: 0.18, coreGrove: 0.08, rock: 0.12, foes: 'вв', decor: ['wyrmspine/obsidian', 'wyrmspine/obsidian', 'ashen_wood/cinder_crack', 'ashen_wood/ember_stump'] },
    sunken_coast: { ground: '.,,x', tree: 'T', grove: 0.24, coreGrove: 0.12, foes: 'sJ', decor: ['sunken_coast/driftwood', 'sunken_coast/shells', 'sunken_coast/seaweed'] },
    drowned_city: { ground: '-', tree: 'T', grove: 0 },
  };
  // v1.4: how high each land lies. 0 = at the sea (beach and surf), 1 = the middle (low cliffs over the sea), 2 = high (terraces,
  // cliffs over mist). A region file may say otherwise with `height`. RR.heightAt(px, py) gives the height of a spot.
  const HEIGHT = { sunken_coast: 0, weeping_fen: 0, drowned_city: 0, hollowmere: 1, elder_downs: 1, ashen_wood: 1, bone_fields: 1, hollow_sea: 1, frostfang: 2, pale_wood: 2, wyrmspine: 2, blackspire: 2 };
  const heightOf = (id) => RR.regions[id]?.height ?? HEIGHT[id] ?? 1;
  const LEDGE = 'Ɫ', MIST = 'Ɱ'; // tiles.js; both solid
  const CREST = { frostfang: 'frostfang/frozen_column', pale_wood: 'pale_wood/column', blackspire: 'blackspire/ruined_column', wyrmspine: 'wyrmspine/obsidian' }; // what stands on an upper terrace
  // v1.3: wild props that glow, like the Fen's corpse lanterns
  const WILD_LIGHT = {
    'ashen_wood/ember_stump': { radius: 30, color: 0xff6a2a, intensity: 0.6, flicker: 'fire', oy: -9 },
  };
  const NATURAL = /^(dead_tree|burnt_tree|pine|rock)$/; // what a region's border is made of

  const hash = (x, y, s) => {
    let h = Math.imul(x + 211, 374761393) ^ Math.imul(y + 97, 668265263) ^ Math.imul(s + SEED, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, y, size, s) => { // smooth 0..1, one bump about every `size` tiles
    const gx = Math.floor(x / size), gy = Math.floor(y / size), u = x / size - gx, v = y / size - gy, fx = u * u * (3 - 2 * u), fy = v * v * (3 - 2 * v);
    const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
  const def = (ch) => RR.LEGEND[ch] || {};
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // Which cells of a region map stay: everything but the natural rock and trees that close it in. A sealed pocket with
  // something in it (a secret) keeps its walls.
  function coreMask(id, lines) {
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : lines[y][x]);
    const natural = (x, y) => { const d = def(at(x, y)); return d.solid && !d.spawn && NATURAL.test(d.tile); };
    const keep = new Uint8Array(W * H).fill(1), open = new Uint8Array(W * H), drop = [];
    const flood = (starts) => {
      const q = starts.slice(), out = [];
      q.forEach(([x, y]) => { open[y * W + x] = 1; });
      while (q.length) {
        const [x, y] = q.pop(); out.push([x, y]);
        N4.forEach(([dx, dy]) => {
          const nx = x + dx, ny = y + dy, c = at(nx, ny);
          if (c === null || open[ny * W + nx] || def(c).solid || c === 'G' || c === 'Q') return; // fake and cracked walls count as shut
          open[ny * W + nx] = 1; q.push([nx, ny]);
        });
      }
      return out;
    };
    flood([[23, 0], [23, 31], [0, 15], [47, 15]].filter(([x, y]) => !def(at(x, y)).solid));
    // the border, from the edge inwards: 3 to 6 tiles deep, uneven
    const depth = new Int8Array(W * H).fill(-1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((!x || !y || x === W - 1 || y === H - 1) && natural(x, y)) { depth[y * W + x] = 0; drop.push([x, y]); }
    for (let i = 0; i < drop.length; i++) {
      const [x, y] = drop[i];
      N4.forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        if (at(nx, ny) === null || depth[ny * W + nx] >= 0 || !natural(nx, ny)) return;
        const d = Math.min(nx, ny, W - 1 - nx, H - 1 - ny);
        if (d > 2 + noise(nx, ny, 5, 40 + IDS.indexOf(id)) * 5) return;
        depth[ny * W + nx] = d; drop.push([nx, ny]);
      });
    }
    const guard = new Uint8Array(W * H);
    const secrets = new Set((RR.regions[id]?.secrets || []).map((s) => `${s.tx},${s.ty}`));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (open[y * W + x] || def(at(x, y)).solid) continue;
      const pocket = flood([[x, y]]);
      if (!pocket.some(([a, b]) => secrets.has(`${a},${b}`) || def(at(a, b)).spawn)) continue;
      pocket.forEach(([a, b]) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (at(a + i, b + j) !== null) guard[(b + j) * W + a + i] = 1; });
    }
    drop.forEach(([x, y]) => { if (!guard[y * W + x]) keep[y * W + x] = 0; });
    return keep;
  }

  // Cheapest way from a to b over `cost` (one number per tile, Infinity = closed); uneven costs make it wind.
  // near: when b cannot be reached, go to the reachable tile closest to it instead of giving up.
  const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.45], [1, -1, 1.45], [-1, 1, 1.45], [-1, -1, 1.45]];
  function route(a, b, cost, near) {
    const N = SIZE * SIZE, g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), heap = RR.Heap();
    const s = a[1] * SIZE + a[0], t = b[1] * SIZE + b[0];
    g[s] = 0; heap.push(s, 0);
    while (heap.size()) {
      const i = heap.pop();
      if (i === t) break;
      const x = i % SIZE, y = (i - x) / SIZE;
      if (x < 1 || y < 1 || x > SIZE - 2 || y > SIZE - 2) continue;
      for (let n = 0; n < 8; n++) {
        const d = N8[n], j = i + d[1] * SIZE + d[0], c = (j === t ? 1 : cost[j]) * d[2];
        if (n > 3 && (cost[i + d[0]] === Infinity || cost[i + d[1] * SIZE] === Infinity)) continue; // no cutting corners
        if (g[i] + c >= g[j]) continue;
        g[j] = g[i] + c; from[j] = i;
        heap.push(j, g[j] + Math.hypot(x + d[0] - b[0], y + d[1] - b[1]));
      }
    }
    const path = [];
    let end = t;
    if (from[t] < 0) {
      if (!near) return path;
      let bd = Infinity;
      for (let i = 0; i < N; i++) if (g[i] < Infinity) { const x = i % SIZE, d = Math.hypot(x - b[0], (i - x) / SIZE - b[1]); if (d < bd) { bd = d; end = i; } }
    }
    for (let i = end; i >= 0; i = from[i]) path.push([i % SIZE, Math.floor(i / SIZE)]);
    return path.reverse();
  }

  function grow(useDrafts) {
    const N = SIZE * SIZE, out = new Array(N), owner = new Uint8Array(N), core = new Uint8Array(N), land = new Uint8Array(N), decor = [];
    const I = (x, y) => y * SIZE + x, inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
    // 1) the cores
    IDS.forEach((id, n) => {
      const [ox, oy] = ORIGINS[id], lines = RR.regionLines(id, useDrafts), keep = coreMask(id, lines);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (keep[y * W + x]) {
        const i = I(ox + x, oy + y), ch = lines[y][x];
        out[i] = ch; core[i] = 1; owner[i] = n; land[i] = ch === 'E' ? 0 : 1;
      }
    });
    // 1b) annexes: more hand-made ground of a region, outside its core (Hollowmere's lower town)
    const annex = new Uint8Array(N);
    IDS.forEach((id, n) => (RR.regions[id]?.annex || []).forEach((a) => {
      const [ox, oy] = ORIGINS[id], rows = a.map.replace(/^\n/, '').replace(/\n$/, '').split('\n');
      rows.forEach((row, y) => [...row].forEach((ch, x) => {
        const X = ox + a.tx + x, Y = oy + a.ty + y;
        if (ch === ' ' || !inside(X, Y)) return;
        const i = I(X, Y);
        out[i] = ch; core[i] = 1; owner[i] = n; land[i] = 1; annex[i] = 1;
      }));
    }));
    // 2) who owns the rest: the nearest core, by a distance that wavers at three scales
    const nearest = (x, y) => {
      const wx = x + (noise(x, y, 23, 1) - 0.5) * 26 + (noise(x, y, 9, 2) - 0.5) * 10 + (noise(x, y, 3, 3) - 0.5) * 4;
      const wy = y + (noise(x, y, 23, 4) - 0.5) * 26 + (noise(x, y, 9, 5) - 0.5) * 10 + (noise(x, y, 3, 6) - 0.5) * 4;
      let best = 0, bd = Infinity;
      IDS.forEach((id, n) => {
        if (id === 'drowned_city') return; // it lies in the sea and has no land of its own
        const [ox, oy] = ORIGINS[id], dx = Math.abs(wx - ox - W / 2) / W, dy = Math.abs(wy - oy - H / 2) / H * 0.86;
        const d = Math.hypot(Math.max(0, dx - 0.3), Math.max(0, dy - 0.3)) + Math.max(dx, dy) * 0.05;
        if (d < bd) { bd = d; best = n; }
      });
      return best;
    };
    const coast = ORIGINS.sunken_coast, city = ORIGINS.drowned_city, CITY = IDS.indexOf('drowned_city');
    const base = new Uint8Array(N).fill(255); // whose land a tile would be without the city's bay (borders follow this)
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = I(x, y);
      if (core[i]) { if (owner[i] !== CITY) base[i] = owner[i]; continue; }
      owner[i] = base[i] = nearest(x, y);
      const wob = (noise(x, y, 17, 10) - 0.5) * 12 + (noise(x, y, 6, 11) - 0.5) * 6;
      let dry = Math.hypot(x + 0.5 - MID, y + 0.5 - MID) < RADIUS + wob;
      const lx = x - coast[0], ly = y - coast[1]; // the Sunken Coast keeps its sea, south and west
      if ((lx < 9 + wob * 0.5 && ly > -3 + wob * 0.4) || (ly > 24 + wob * 0.4 && lx < 40 + wob)) dry = false;
      const cx = Math.max(city[0] - x, 0, x - city[0] - W + 1), cy = Math.max(city[1] - y, 0, y - city[1] - H + 1);
      if (Math.hypot(cx, cy) < 3 + wob * 0.4) { dry = false; owner[i] = cx + cy < 4 ? CITY : owner[i]; } // the bay of the Drowned City
      land[i] = dry ? 1 : 0;
    }
    // land right around a core's own ground is always there, so no region ends in a straight cliff into the sea
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = I(x, y);
      if (core[i] || land[i] || owner[i] === CITY) continue;
      for (let j = -3; j <= 3 && !land[i]; j++) for (let k = -3; k <= 3; k++) {
        if (k * k + j * j > 10 || !inside(x + k, y + j)) continue;
        const o = I(x + k, y + j);
        if (core[o] && out[o] !== 'E' && out[o] !== 'e' && out[o] !== '-' && owner[o] !== CITY) { land[i] = 1; break; }
      }
    }
    // tiles from the sea (capped at 9) and from a core's lakes
    const spread = (test, cap) => {
      const d = new Uint8Array(N).fill(cap), q = [];
      for (let i = 0; i < N; i++) if (test(i)) { d[i] = 0; q.push(i); }
      for (let n = 0; n < q.length; n++) {
        const i = q[n], x = i % SIZE, v = d[i] + 1;
        if (v >= cap) continue;
        if (x && d[i - 1] > v) { d[i - 1] = v; q.push(i - 1); }
        if (x < SIZE - 1 && d[i + 1] > v) { d[i + 1] = v; q.push(i + 1); }
        if (i >= SIZE && d[i - SIZE] > v) { d[i - SIZE] = v; q.push(i - SIZE); }
        if (i < N - SIZE && d[i + SIZE] > v) { d[i + SIZE] = v; q.push(i + SIZE); }
      }
      return d;
    };
    const sea = spread((i) => !land[i], 9);
    const lake = spread((i) => core[i] && (out[i] === '~' || out[i] === 'w'), 9);
    // 3) roads
    const road = new Uint8Array(N);
    const cost = new Float32Array(N);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = I(x, y);
      cost[i] = annex[i] && out[i] === '=' ? 0.5 : core[i] ? (def(out[i]).solid || owner[i] === CITY ? Infinity : 7) : !land[i] ? Infinity : 1 + Math.max(0, noise(x, y, 9, 20) - 0.3) * 9 + (sea[i] < 6 ? 5 : 0) + (lake[i] < 5 ? 8 : 0);
    }
    ROADS.forEach(([a, sa, b, sb]) => {
      const p = (id, side) => { const [gx, gy, dx, dy] = GATE[side], o = ORIGINS[id]; return [o[0] + gx + dx, o[1] + gy + dy]; };
      route(p(a, sa), p(b, sb), cost).forEach(([x, y]) => {
        for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) { const i = I(x + k, y + j); if (!core[i] && land[i]) road[i] = 1; }
      });
    });
    const way = spread((i) => road[i], 9), used = spread((i) => core[i] && !!def(out[i]).spawn, 9);
    // 3b) borders (v1.4): where two lands meet a ridge rises, so the way from one land into the next is a road.
    // edge 1 = ridge, 2 = a pass: the ground left open where a road crosses (RR.Passes may shut it, src/world/passes.js)
    const edge = new Uint8Array(N), across = new Uint8Array(N).fill(255), passes = [];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = I(x, y);
      if (core[i]) continue;
      const reach = noise(x, y, 7, 50) > 0.6 ? 2 : 1;
      let other = -1;
      for (let j = -reach; j <= reach && other < 0; j++) for (let k = -reach; k <= reach; k++) {
        if (!inside(x + k, y + j)) continue;
        const o = base[I(x + k, y + j)];
        if (o !== base[i] && o !== 255) { other = o; break; }
      }
      if (other < 0) continue;
      across[i] = other;
      if (way[i] > 1 || !land[i]) edge[i] = 1;
      else { edge[i] = 2; passes.push({ tx: x, ty: y, a: IDS[base[i]], b: IDS[other] }); }
    }
    // a gap beside a road that no road runs through is no pass: the ridge closes it
    for (let n = passes.length - 1, seen = new Uint8Array(N); n >= 0; n--) {
      const p = passes[n], start = I(p.tx, p.ty);
      if (seen[start]) continue;
      const q = [start], all = [];
      let paved = false;
      seen[start] = 1;
      while (q.length) {
        const i = q.pop(), x = i % SIZE, y = (i - x) / SIZE;
        all.push(i); paved = paved || !!road[i];
        for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const o = I(x + k, y + j); if (inside(x + k, y + j) && edge[o] === 2 && !seen[o]) { seen[o] = 1; q.push(o); } }
      }
      if (!paved) all.forEach((i) => { edge[i] = 1; });
    }
    for (let n = passes.length - 1; n >= 0; n--) if (edge[I(passes[n].tx, passes[n].ty)] !== 2) passes.splice(n, 1);
    const H3 = heights({ N, I, inside, out, owner, core, land, road, edge, across, sea, way, passes, spread, CITY });
    const { led, mist, climb, lev } = H3, nearClimb = spread((i) => climb[i] > 0, 4);
    // 4) the open land
    const foeAt = [];
    // v1.3: the bare middles of some lands get a few of their own trees, only on open ground with open ground all
    // round (so no path, door or secret pocket can be closed), away from roads and anything that spawns
    const OPEN = /^[.,xab/\-]$/;
    function coreGrove(x, y, i) {
      const B = WILD[IDS[owner[i]]];
      if (!B?.coreGrove || annex[i] || !OPEN.test(out[i]) || way[i] < 3 || used[i] < 4) return;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = I(x + dx, y + dy); if (!inside(x + dx, y + dy) || !OPEN.test(out[j]) || (dx || dy) && out[j] === B.tree) return; }
      const thick = Math.max(0, noise(x, y, 9, 21) - 0.45) * 2;
      if (hash(x, y, 22) < B.coreGrove * thick) out[i] = B.tree;
    }
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = I(x, y);
      if (core[i]) { coreGrove(x, y, i); continue; }
      const B = WILD[IDS[owner[i]]], s = sea[i] + (noise(x, y, 5, 12) - 0.5) * 2.4;
      if (led[i]) { out[i] = LEDGE; continue; }
      if (mist[i]) { out[i] = MIST; continue; }
      const low = H3.H[owner[i]] === 0;
      if (!land[i]) { // shallows near the shore, then open sea (deep where a border runs out, so nobody wades round it)
        if (edge[i]) { out[i] = 'E'; continue; }
        let near = 9;
        for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (inside(x + k, y + j) && land[I(x + k, y + j)]) near = Math.min(near, Math.abs(j) + Math.abs(k));
        out[i] = near + (noise(x, y, 5, 13) - 0.5) * 2 < 1.9 ? 'e' : 'E';
        continue;
      }
      if (road[i] || climb[i] & 8) { out[i] = '='; continue; } // roads, and the broken paths up a ledge
      if (H3.fill[i]) { out[i] = 'R'; continue; }
      if (edge[i] === 1) { out[i] = noise(x, y, 4, 51) > 0.72 && hash(x, y, 52) < 0.6 ? B.tree : 'R'; continue; }
      if (edge[i] === 2) { out[i] = low && s < 2.6 ? '-' : B.ground[0]; continue; }
      const clear = way[i] > 2 && nearClimb[i] > 2, r = hash(x, y, 30);
      if (low && s < 2.6) { out[i] = '-'; if (clear && B.decor && hash(x, y, 31) < 0.02) decor.push({ key: `decor/sunken_coast/${['driftwood', 'shells', 'seaweed'][Math.floor(r * 3)]}`, tx: x, ty: y }); continue; }
      // a lake or bog of the region runs on past the edge of its map
      const wet = lake[i] < 9 && lake[i] < noise(x, y, 6, 14) * 7 && way[i] > 2;
      if (wet) { out[i] = B.pool && B.pool !== 'i' ? B.pool : '~'; continue; }
      if (B.pool && way[i] > 3 && used[i] > 3 && noise(x, y, 11, 15) > 0.8) { out[i] = B.pool; continue; }
      const g = B.ground[Math.floor(noise(x, y, 4, 16) * 0.6 * B.ground.length + hash(x, y, 32) * 0.4 * B.ground.length)] || B.ground[0];
      out[i] = g;
      if (!clear || used[i] < 3) continue;
      // groves: trees gather where the noise is high, and never stand shoulder to shoulder
      const thick = Math.max(0, noise(x, y, 10, 17) - 0.48) * 2, free = !N4.some(([dx, dy]) => def(out[I(x + dx, y + dy)] || '.').solid);
      if (free && r < B.grove * thick + 0.004) { out[i] = B.tree; continue; }
      if (B.rock && noise(x, y, 5, 18) > 0.8 - B.rock && noise(x, y, 14, 19) > 0.5) { out[i] = 'R'; continue; } // crags
      if (B.foes && way[i] > 3 && sea[i] > 5 && r > 0.985 && !foeAt.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 9)) { foeAt.push([x, y]); out[i] = B.foes[Math.floor(hash(x, y, 33) * B.foes.length)]; continue; }
      if (B.decor && r > 0.55 && r < 0.566) {
        const k = B.decor[Math.floor(hash(x, y, 34) * B.decor.length)];
        decor.push({ key: `decor/${k}`, tx: x, ty: y, ...(WILD_LIGHT[k] ? { light: WILD_LIGHT[k] } : {}) });
      }
    }
    // pockets that a ledge and a grove close between them become rock (never in the low lands, never in a core)
    const start = out.indexOf('P');
    if (start >= 0) {
      const seen = new Uint8Array(N), q = [start], shut = {};
      const solid = (c) => (shut[c] ??= !!def(c).solid);
      seen[start] = 1;
      while (q.length) { const i = q.pop(); for (const d of [1, -1, SIZE, -SIZE]) { const j = i + d; if (j >= 0 && j < N && !seen[j] && !solid(out[j])) { seen[j] = 1; q.push(j); } } }
      for (let i = 0; i < N; i++) if (land[i] && !core[i] && !seen[i] && H3.H[owner[i]] > 0 && !solid(out[i])) out[i] = 'R';
      for (let n = decor.length - 1; n >= 0; n--) if (out[I(decor[n].tx, decor[n].ty)] === 'R') decor.splice(n, 1);
    }
    H3.crests.forEach(([x, y]) => decor.push({ key: `decor/${CREST[IDS[owner[I(x, y)]]]}`, tx: x, ty: y }));
    const rows = [];
    for (let y = 0; y < SIZE; y++) rows.push(out.slice(y * SIZE, y * SIZE + SIZE).join(''));
    return { rows, owner, core, land, road, decor, passes, lift: H3.lift, led, ledK: H3.ledK, lev, climb, mist };
  }

  // Step 3c, the lie of the land. Works on the grids of grow() and hands back, per tile:
  //   lev   terrace: 0 the sea, 1 the foot of a high land, 2 its ground (and all other land), 3 an upper terrace
  //   led   the ledge between two terraces, always on the lower side: 1 the crown (its back and sides), 2 and 3 the two rows of its
  //         front; ledK = the terrace it carries. mist: open sea hidden from the high lands
  //   climb steps: 1 + the way up (0 north, 1 east, 2 south, 3 west), + 8 when it is a broken path instead of a road's steps
  //   lift  the height in quarters (RR.heightAt); fill: slivers no path can reach; crests: a spot on each upper terrace
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  function heights({ N, I, inside, out, owner, core, land, road, edge, across, sea, way, passes, spread, CITY }) {
    const HT = IDS.map(heightOf), lev = new Uint8Array(N), led = new Uint8Array(N), ledK = new Uint8Array(N), mist = new Uint8Array(N), climb = new Uint8Array(N), fill = new Uint8Array(N), lift = new Uint8Array(N), crests = [];
    const high = (i) => HT[owner[i]] === 2, each = (fn) => { for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) fn(I(x, y), x, y); };
    // mist: all the sea a high land could look out on (half a screen and some, every way)
    const see = new Uint8Array(N), RX = 19, RY = 12;
    for (let y = 0; y < SIZE; y++) for (const back of [0, 1]) for (let n = 0, left = 0; n < SIZE; n++) { const x = back ? SIZE - 1 - n : n, i = I(x, y); left = land[i] && high(i) ? RX : left - 1; if (left >= 0) see[i] = 1; }
    for (let x = 0; x < SIZE; x++) for (const back of [0, 1]) for (let n = 0, left = 0; n < SIZE; n++) { const y = back ? SIZE - 1 - n : n, i = I(x, y); left = see[i] & 1 ? RY : left - 1; if (left >= 0) see[i] |= 2; }
    for (let i = 0; i < N; i++) if (!land[i] && !core[i] && owner[i] !== CITY && (see[i] || high(i))) mist[i] = 1;
    const dMist = spread((i) => mist[i], 9); // its edge wanders
    each((i, x, y) => { if (dMist[i] && dMist[i] < 9 && !land[i] && !core[i] && owner[i] !== CITY && dMist[i] < noise(x, y, 7, 64) * 9) mist[i] = 1; });
    { // no loose scraps of it
      const got = new Uint8Array(N);
      for (let s = 0; s < N; s++) {
        if (!mist[s] || got[s]) continue;
        const q = [s]; got[s] = 1;
        for (let n = 0; n < q.length; n++) for (const d of [1, -1, SIZE, -SIZE]) { const j = q[n] + d; if (j >= 0 && j < N && mist[j] && !got[j]) { got[j] = 1; q.push(j); } }
        if (q.length < 60) q.forEach((i) => { mist[i] = 0; });
      }
    }
    // terraces
    const dCore = spread((i) => core[i], 9), dEdge = spread((i) => edge[i], 6);
    const falls = (i) => edge[i] && across[i] !== 255 && high(i) && HT[across[i]] < 2; // where a high land comes down to a lower one
    const dLow = spread(falls, 14), dPass = spread((i) => edge[i] === 2 && falls(i), 30);
    const smooth = (m, ok) => {
      const list = [];
      each((i, x, y) => { if (x && y && x < SIZE - 1 && y < SIZE - 1 && ok(i)) list.push(i); else m[i] = 0; });
      for (let r = 0; r < 3; r++) {
        const was = m.slice();
        for (const i of list) m[i] = was[i - SIZE - 1] + was[i - SIZE] + was[i - SIZE + 1] + was[i - 1] + was[i] + was[i + 1] + was[i + SIZE - 1] + was[i + SIZE] + was[i + SIZE + 1] >= 5 ? 1 : 0;
      }
      return m;
    };
    const wild = (i) => land[i] && !core[i] && high(i);
    const footOk = (i) => wild(i) && dCore[i] > 2, foot = new Uint8Array(N), peak = new Uint8Array(N);
    each((i, x, y) => { if (dPass[i] < 29 && dLow[i] < 13 && footOk(i) && dLow[i] < 6 + noise(x, y, 9, 60) * 7) foot[i] = 1; });
    smooth(foot, footOk);
    const dFoot = spread((i) => foot[i], 6), peakOk = (i) => wild(i) && !edge[i] && dCore[i] > 4 && way[i] > 4 && dEdge[i] > 2 && dFoot[i] > 4 && sea[i] > 4;
    each((i, x, y) => { if (peakOk(i) && noise(x, y, 11, 61) > 0.52) peak[i] = 1; });
    smooth(peak, peakOk);
    for (let i = 0; i < N; i++) lev[i] = !land[i] ? 0 : foot[i] ? 1 : peak[i] ? 3 : 2;
    { // small knolls are not worth a climb
      const seen = new Uint8Array(N);
      for (let s = 0; s < N; s++) {
        if (lev[s] !== 3 || seen[s]) continue;
        const q = [s]; seen[s] = 1;
        for (let n = 0; n < q.length; n++) for (const d of [1, -1, SIZE, -SIZE]) if (lev[q[n] + d] === 3 && !seen[q[n] + d]) { seen[q[n] + d] = 1; q.push(q[n] + d); }
        if (q.length < 24) q.forEach((i) => { lev[i] = 2; });
      }
    }
    // ledges: a crown round the back and the sides, a front two tiles deep below. Land falls to land inside one high land,
    // and to the sea or the mist wherever the coast is not low
    const at = (x, y) => (inside(x, y) ? I(x, y) : -1);
    for (let k = 3; k >= 1; k--) {
      const holds = (i, j) => j >= 0 && lev[j] >= k && (land[i] ? owner[j] === owner[i] && !edge[j] : k < 3 && (HT[owner[j]] > 0 || mist[i]));
      const free = (i) => !led[i] && lev[i] < k && !core[i] && (land[i] ? high(i) && !edge[i] : k === 1 || lev[i] === 0);
      const crown = [], front = [], rims = []; // rims: the tiles with higher ground close by
      for (let i = 2 * SIZE; i < N - 2 * SIZE; i++) if (lev[i] < k && (lev[i + 1] >= k || lev[i - 1] >= k || lev[i + SIZE] >= k || lev[i - SIZE] >= k || lev[i + SIZE + 1] >= k || lev[i + SIZE - 1] >= k || lev[i - SIZE + 1] >= k || lev[i - SIZE - 1] >= k)) rims.push(i);
      rims.forEach((i) => { const x = i % SIZE, y = (i - x) / SIZE; if (free(i) && [[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1]].some(([a, b]) => holds(i, at(x + a, y + b)))) crown.push(i); });
      crown.forEach((i) => { led[i] = 1; ledK[i] = k; });
      const mass = (i, j) => j >= 0 && (holds(i, j) || led[j] === 1 && ledK[j] === k);
      new Set(rims.concat(crown.map((i) => i + SIZE))).forEach((i) => { if (i < N && free(i) && mass(i, i - SIZE)) front.push(i); });
      front.forEach((i) => { led[i] = 2; ledK[i] = k; });
      front.forEach((f) => { const i = f + SIZE; if (i < N && free(i)) { led[i] = 3; ledK[i] = k; } });
    }
    // where a road crosses a ledge it gets steps; one flight climbs one way
    const wayUp = (i) => { const k = ledK[i], x = i % SIZE, y = (i - x) / SIZE; if (led[i] > 1) return 0; const d = [2, 1, 3].find((n) => { const j = at(x + DIR[n][0], y + DIR[n][1]); return j >= 0 && lev[j] >= k && !led[j]; }); return d ?? 0; };
    const plain = (i) => i >= 0 && land[i] && !led[i] && !climb[i] && edge[i] !== 1;
    const steps = (cells, dir, worn) => {
      cells.forEach((i) => { lift[i] = 1; led[i] = 0; climb[i] = 1 + dir + worn; });
      if (dir) cells.forEach((i) => { const j = i - DIR[dir][1] * SIZE - DIR[dir][0]; if (plain(j) && !core[j] && !edge[j] && (worn || road[j])) climb[j] = 1 + dir + worn; }); // sideways a ledge is one tile: the flight runs on below it
    };
    const flights = (test, use) => {
      const seen = new Uint8Array(N);
      for (let s = 0; s < N; s++) {
        if (seen[s] || !test(s)) continue;
        const q = [s]; seen[s] = 1;
        for (let n = 0; n < q.length; n++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const o = q[n] + j * SIZE + k; if (o >= 0 && o < N && !seen[o] && test(o)) { seen[o] = 1; q.push(o); } }
        use(q);
      }
    };
    const levOf = new Map();
    flights((i) => road[i] && led[i], (q) => { const n = [0, 0, 0, 0]; q.forEach((i) => { n[wayUp(i)]++; levOf.set(i, ledK[i]); }); steps(q, n.indexOf(Math.max(...n)), 0); });
    // broken paths: first wherever ground would be cut off, then so many that nobody walks far along a ledge
    const sites = [], walk = (i) => i >= 0 && land[i] && !led[i] && edge[i] !== 1 && (core[i] ? !def(out[i]).solid || !!def(out[i]).spawn && def(out[i]).spawn === 'player' : 1);
    const open = (i, k) => i >= 0 && land[i] && !led[i] && !edge[i] && !core[i] && !climb[i] && lev[i] === k;
    each((i, x, y) => {
      const k = ledK[i];
      if (!led[i] || k < 2 || x < 4 || y < 4 || x > SIZE - 6 || y > SIZE - 6 || !land[i]) return;
      const site = (cells, top, foot, dir) => { if (cells.every((c) => led[c] && ledK[c] === k && land[c]) && top.every((c) => open(c, k)) && foot.every((c) => open(c, k - 1))) sites.push({ cells, top: top[0], foot: foot[0], dir, k, r: hash(x, y, 63) + (dir === 0 ? 1 : 0) }); };
      if (led[i] === 2) site([i, i + 1, i + SIZE, i + SIZE + 1], [i - SIZE, i - SIZE + 1], [i + 2 * SIZE, i + 2 * SIZE + 1], 0);
      else if (led[i] === 1) for (const d of [1, 3]) { const s = DIR[d][0]; site([i, i + SIZE], [i + s, i + s + SIZE], [i - s, i - s + SIZE, i - 2 * s, i - 2 * s + SIZE], d); }
    });
    sites.sort((a, b) => b.r - a.r);
    const seen = new Uint8Array(N), q = [out.indexOf('P')];
    const flood = () => { while (q.length) { const i = q.pop(); if (seen[i]) continue; seen[i] = 1; for (const d of [1, -1, SIZE, -SIZE]) if (!seen[i + d] && walk(i + d)) q.push(i + d); } };
    const carve = (s) => { s.cells.forEach((i) => levOf.set(i, s.k)); steps(s.cells, s.dir, 8); s.done = true; };
    if (q[0] >= 0) flood();
    for (let s; (s = sites.find((c) => !c.done && !seen[c.top] !== !seen[c.foot]));) { carve(s); q.push(...s.cells.filter((i) => [1, -1, SIZE, -SIZE].some((d) => seen[i + d])), seen[s.top] ? s.top : s.foot); [s.top, s.foot].forEach((i) => { if (seen[i]) { seen[i] = 0; q.push(i); } }); flood(); }
    const far = []; climb.forEach((c, i) => { if (c) far.push(i); });
    for (const s of sites) {
      const x = s.cells[0] % SIZE, y = (s.cells[0] - x) / SIZE;
      if (s.done || !s.cells.every((i) => led[i]) || far.some((i) => Math.hypot(i % SIZE - x, Math.floor(i / SIZE) - y) < 15)) continue;
      carve(s); far.push(s.cells[0]);
    }
    if (out.indexOf('P') >= 0) for (let i = 0; i < N; i++) if (wild(i) && !edge[i] && !led[i] && !seen[i]) fill[i] = 1;
    // the passes: steps up to the higher land
    const pass = new Map(passes.map((p) => [I(p.tx, p.ty), p]));
    flights((i) => pass.has(i), (cells) => {
      const up = [0, 0, 0], dn = [0, 0, 0];
      cells.forEach((i) => { const p = pass.get(i), d = HT[IDS.indexOf(p.a)] - HT[IDS.indexOf(p.b)]; if (d) { const c = d > 0 ? up : dn; c[0] += p.tx; c[1] += p.ty; c[2]++; } });
      const lo = Math.min(...cells.map((i) => HT[owner[i]])), hi = Math.max(...cells.map((i) => HT[owner[i]]));
      if (!up[2] || !dn[2]) return;
      const dx = up[0] / up[2] - dn[0] / dn[2], dy = up[1] / up[2] - dn[1] / dn[2], dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy < 0 ? 0 : 2;
      cells.forEach((i) => { climb[i] = 1 + dir; lift[i] = Math.round((lo + hi) * 2); });
    });
    // the height of every tile, in quarters: a terrace is half a step
    for (let i = 0; i < N; i++) {
      if (climb[i] && edge[i] === 2) continue;
      const k = levOf.get(i) || (led[i] ? ledK[i] : 0), h = HT[owner[i]] * 4;
      if (k) lift[i] = (h || 4) + (k - 2) * 2 - 1;
      else lift[i] = !land[i] ? 0 : high(i) ? h + (lev[i] - 2) * 2 : h;
    }
    // one landmark per upper terrace, at the tile farthest from its rim
    const rim = spread((i) => lev[i] !== 3, 9);
    flights((i) => lev[i] === 3, (c) => { const b = c.reduce((a, i) => (rim[i] > rim[a] ? i : a)); if (rim[b] > 1) crests.push([b % SIZE, Math.floor(b / SIZE)]); });
    return { H: HT, lev, led, ledK, mist, climb, fill, lift, crests };
  }

  let made = null, sig = null;
  return {
    SIZE, IDS, ORIGINS, ROADS, WILD, HEIGHT, heightOf, hash, noise, fromV3, OLD_SIZE: OLD.SIZE,
    // The composed realm: { rows, owner (index into IDS), core, land, road, decor, passes: [{tx, ty, a, b}], and the heights: lift, lev, led, ledK, climb, mist }. Grown once, again only when drafts change.
    get(useDrafts) {
      const s = useDrafts ? JSON.stringify(RR.loadDrafts()) : '';
      if (!made || s !== sig) { made = grow(useDrafts); sig = s; }
      return made;
    },
    route,
    origin(id) { const o = ORIGINS[id]; return o ? { tx: o[0], ty: o[1] } : null; },
    ownerAt(tx, ty) { return tx < 0 || ty < 0 || tx >= SIZE || ty >= SIZE ? null : IDS[(made || this.get(RR.USE_DRAFTS)).owner[ty * SIZE + tx]]; },
    isSea(tx, ty) { return tx < 0 || ty < 0 || tx >= SIZE || ty >= SIZE || !(made || this.get(RR.USE_DRAFTS)).land[ty * SIZE + tx]; },
  };
})();

// A small binary heap of [value, priority], used by the route finders.
RR.Heap = () => {
  const v = [], p = [];
  const swap = (a, b) => { const x = v[a], y = p[a]; v[a] = v[b]; p[a] = p[b]; v[b] = x; p[b] = y; };
  return {
    size: () => v.length,
    push(val, pri) { let i = v.push(val) - 1; p.push(pri); while (i && p[(i - 1) >> 1] > p[i]) { swap(i, (i - 1) >> 1); i = (i - 1) >> 1; } },
    pop() {
      const top = v[0], lv = v.pop(), lp = p.pop();
      if (v.length) {
        v[0] = lv; p[0] = lp;
        for (let i = 0; ;) { let m = i; const l = 2 * i + 1, r = l + 1; if (l < v.length && p[l] < p[m]) m = l; if (r < v.length && p[r] < p[m]) m = r; if (m === i) break; swap(i, m); i = m; }
      }
      return top;
    },
  };
};

// How high the ground lies at a world pixel: 0 at the sea, 1 the middle lands, 2 the high lands; their foot is 1.5, their upper
// terraces 2.5, and steps, ledges and passes lie between.
RR.heightAt = (px, py) => {
  const S = RR.Realm.SIZE, x = Math.floor(px / RR.TILE), y = Math.floor(py / RR.TILE);
  return RR.EDITOR || x < 0 || y < 0 || x >= S || y >= S ? 0 : RR.Realm.get(RR.USE_DRAFTS).lift[y * S + x] / 4;
};

// Calls fn(id, {tx, ty}) for every region on the map, with the tile its local coordinates count from.
RR.eachRegion = (fn) => RR.WORLD.layout.flat().forEach((id) => { const o = id && RR.regions[id] && RR.regionOrigin(id); if (o) fn(id, o); });

// Saves from before v0.14 hold positions on the old 3x4 grid of regions: move them along with their region.
RR.migrateRealm = (data) => {
  const grid = RR.WORLD.layout, T = RR.TILE, W = RR.WORLD.regionW, H = RR.WORLD.regionH, st = data.state;
  const tile = (tx, ty) => { const id = grid[Math.floor(ty / H)]?.[Math.floor(tx / W)], o = id && RR.Realm.origin(id); return o ? { tx: o.tx + (tx % W), ty: o.ty + (ty % H) } : null; };
  const spot = (p) => { const t = tile(Math.floor(p.x / T), Math.floor(p.y / T)); return t && { x: t.tx * T + (p.x % T), y: t.ty * T + (p.y % T) }; };
  const key = (k) => { const m = /^World:(\d+),(\d+)$/.exec(k), t = m && tile(+m[1], +m[2]); return t ? `World:${t.tx},${t.ty}` : k; };
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if (o.scene === 'World' && Number.isFinite(o.x) && Number.isFinite(o.y)) Object.assign(o, spot(o) || {});
    const moved = {};
    Object.keys(o).forEach((k) => {
      if (typeof o[k] === 'string') o[k] = key(o[k]); else walk(o[k]);
      const n = key(k);
      if (n !== k) { moved[n] = o[k]; delete o[k]; }
    });
    Object.assign(o, moved);
  };
  walk(st);
  if (data.pos?.scene === 'World') data.pos = { ...data.pos, ...(spot(data.pos) || {}) };
  const A = st.atlas;
  if (!A) return;
  if (A.last) A.last = spot(A.last) || null;
  // the charted land: every explored 2x2 cell of the old map, seen again where it lies now
  const fw = grid[0].length * W / 2, n = Math.ceil(RR.Realm.SIZE / 2), raw = (() => { try { return atob(A.fog || ''); } catch { return ''; } })(), bytes = new Uint8Array(Math.ceil(n * n / 8));
  for (let i = 0; i < raw.length * 8; i++) {
    if (!((raw.charCodeAt(i >> 3) >> (i & 7)) & 1)) continue;
    const t = tile((i % fw) * 2, Math.floor(i / fw) * 2);
    if (!t) continue;
    for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const j = Math.min(n - 1, (t.ty >> 1) + b) * n + Math.min(n - 1, (t.tx >> 1) + a); bytes[j >> 3] |= 1 << (j & 7); }
  }
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  A.fog = btoa(s);
};

// Saves from v0.15 to v0.28 (save version 3) hold positions on the smaller realm: move them where they lie now.
RR.migrateRealm4 = (data) => {
  const T = RR.TILE, st = data.state, R = RR.Realm;
  const spot = (p) => { const t = R.fromV3(Math.floor(p.x / T), Math.floor(p.y / T)); return { x: t.tx * T + (p.x % T), y: t.ty * T + (p.y % T) }; };
  const key = (k) => { const m = /^World:(\d+),(\d+)$/.exec(k); if (!m) return k; const t = R.fromV3(+m[1], +m[2]); return `World:${t.tx},${t.ty}`; };
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if (o.scene === 'World' && Number.isFinite(o.x) && Number.isFinite(o.y)) Object.assign(o, spot(o));
    const moved = {};
    Object.keys(o).forEach((k) => {
      if (typeof o[k] === 'string') o[k] = key(o[k]); else walk(o[k]);
      const n = key(k);
      if (n !== k) { moved[n] = o[k]; delete o[k]; }
    });
    Object.assign(o, moved);
  };
  walk(st);
  if (data.pos?.scene === 'World') data.pos = { ...data.pos, ...spot(data.pos) };
  const A = st.atlas;
  if (!A) return;
  if (A.last) A.last = spot(A.last);
  if (A.pin) { const t = R.fromV3(Math.floor(A.pin.wx), Math.floor(A.pin.wy)); A.pin = { wx: t.tx + (A.pin.wx % 1), wy: t.ty + (A.pin.wy % 1) }; }
  // the charted land: every explored 2x2 cell, seen again where it lies now (a little wider, so spreading leaves no holes)
  const n0 = Math.ceil(R.OLD_SIZE / 2), n = Math.ceil(R.SIZE / 2), raw = (() => { try { return atob(A.fog || ''); } catch { return ''; } })(), bytes = new Uint8Array(Math.ceil(n * n / 8));
  for (let i = 0; i < Math.min(raw.length * 8, n0 * n0); i++) {
    if (!((raw.charCodeAt(i >> 3) >> (i & 7)) & 1)) continue;
    const t = R.fromV3((i % n0) * 2, Math.floor(i / n0) * 2), cx = t.tx >> 1, cy = t.ty >> 1;
    for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const x = Math.min(n - 1, cx + a), y = Math.min(n - 1, cy + b), j = y * n + x; bytes[j >> 3] |= 1 << (j & 7); }
  }
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  A.fog = btoa(s);
};
