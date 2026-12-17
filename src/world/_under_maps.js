// The Underworld: the three lands of part two. Each is a Dungeon scene with a large map grown from a short plan:
//   uw_shelf    the Cinder Shelf    the way in: vents, torment and the three soul chains (src/world/under.js)
//   uw_orchard  the Bone Orchard    Maur, the Gaoler
//   uw_sun      the Black Sun       Vael, the last boss of the game
// A plan is a list of open places (nodes) and the ways between them (ways). Round them lies a ragged shore of fire, then rock.
// Same plan and seed, same map: places, vents and foes are in tiles and never move. Check: node tools/check/under.js out.png
RR.UnderMaps = (() => {
  const PLANS = {
    uw_shelf: {
      w: 112, h: 88, seed: 11, shore: 4, pools: 0.7,
      nodes: {
        start: [56, 78, 7], cross: [56, 58, 9], west: [20, 56, 8], westmid: [36, 64, 6], east: [92, 58, 8], eastmid: [75, 49, 6],
        heart: [56, 34, 10], north: [24, 26, 8], gate: [56, 11, 8], cache: [94, 24, 5], ledge: [80, 22, 5],
      },
      ways: [['start', 'cross', 4], ['cross', 'westmid', 3], ['westmid', 'west', 3], ['cross', 'eastmid', 3], ['eastmid', 'east', 3], ['cross', 'heart', 4],
        ['west', 'north', 3], ['north', 'heart', 3], ['heart', 'gate', 4], ['heart', 'ledge', 3], ['ledge', 'cache', 2], ['eastmid', 'heart', 2]],
      stairs: 'start', fire: 'start',
      packs: [['cross', ['uw_imp', 'uw_imp', 'uw_hound']], ['westmid', ['uw_hound', 'uw_hound']], ['eastmid', ['uw_imp', 'uw_imp', 'uw_brute']],
        ['heart', ['uw_brute', 'uw_imp', 'uw_imp', 'uw_hound']], ['ledge', ['uw_hound', 'uw_hound', 'uw_imp']], ['cache', ['uw_brute']]],
      vents: 26, chests: ['cache', 'east'],
    },
    uw_orchard: {
      w: 108, h: 88, seed: 23, shore: 3, pools: 0.45,
      nodes: {
        start: [12, 74, 7], lane: [32, 66, 6], grove: [52, 72, 9], cells: [80, 74, 8], hill: [34, 42, 8], mill: [60, 48, 8],
        well: [90, 48, 7], yard: [62, 18, 14], gate: [92, 16, 6], cache: [14, 46, 5],
      },
      ways: [['start', 'lane', 4], ['lane', 'grove', 3], ['grove', 'cells', 3], ['lane', 'hill', 3], ['hill', 'mill', 3], ['grove', 'mill', 3], ['cells', 'well', 3],
        ['mill', 'well', 3], ['mill', 'yard', 4], ['yard', 'gate', 3], ['hill', 'cache', 2]],
      stairs: 'start', fire: 'start', boss: ['yard', 'uw_gaoler'],
      packs: [['lane', ['uw_hound', 'uw_imp']], ['grove', ['uw_weeper', 'uw_weeper', 'uw_hound', 'uw_imp']], ['cells', ['uw_brute', 'uw_weeper', 'uw_imp']],
        ['hill', ['uw_weeper', 'uw_hound', 'uw_hound']], ['mill', ['uw_brute', 'uw_weeper', 'uw_imp', 'uw_imp']], ['well', ['uw_brute', 'uw_hound', 'uw_hound']], ['cache', ['uw_weeper', 'uw_weeper']]],
      vents: 16, chests: ['cache', 'well', 'cells'],
    },
    uw_sun: {
      w: 92, h: 100, seed: 37, shore: 6, pools: 0.25,
      nodes: { start: [46, 90, 6], stair: [46, 76, 5], left: [26, 66, 7], right: [66, 66, 7], brink: [46, 54, 6], sun: [46, 24, 19] },
      ways: [['start', 'stair', 4], ['stair', 'left', 3], ['stair', 'right', 3], ['left', 'brink', 3], ['right', 'brink', 3], ['brink', 'sun', 5]],
      stairs: 'start', fire: 'brink', boss: ['sun', 'uw_vael'],
      packs: [['stair', ['uw_imp', 'uw_imp']], ['left', ['uw_brute', 'uw_weeper', 'uw_hound', 'uw_hound']], ['right', ['uw_brute', 'uw_weeper', 'uw_imp', 'uw_imp']]],
      vents: 10, chests: ['left', 'right'],
    },
  };
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function grow(id) {
    const p = PLANS[id], { w, h, seed } = p, hash = RR.Terrain.hash;
    const smooth = (x, y, cell, s) => {
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell), k = (t) => t * t * (3 - 2 * t), fx = k(x / cell - gx), fy = k(y / cell - gy);
      const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
      return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    };
    const nodes = Object.values(p.nodes), walk = [];
    // each way is a line that bends: its middle points are pushed sideways
    p.ways.forEach(([a, b, r], n) => {
      const [ax, ay] = p.nodes[a], [bx, by] = p.nodes[b], len = Math.hypot(bx - ax, by - ay), steps = Math.ceil(len);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, off = Math.sin(t * Math.PI) * (smooth(t * 9, n * 5, 3, seed + 3) - 0.5) * Math.min(16, len * 0.5);
        walk.push([ax + (bx - ax) * t - ((by - ay) / len) * off, ay + (by - ay) * t + ((bx - ax) / len) * off, r]);
      }
    });
    // distance to the open places and to the middle of the nearest way: stamped round each point, so a map takes a few ms
    const D = new Float32Array(w * h).fill(99), LINE = new Float32Array(w * h).fill(99), far = p.shore + 6;
    const stamp = (cx, cy, r, sy, isWay) => {
      const R = Math.ceil(r + far);
      for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(h - 1, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(w - 1, cx + R); x++) {
        const q = Math.hypot(x - cx, (y - cy) * sy), i = y * w + x;
        if (q - r < D[i]) D[i] = q - r;
        if (isWay && q < LINE[i]) LINE[i] = q;
      }
    };
    nodes.forEach(([nx, ny, r]) => stamp(nx, ny, r, 1.15, false));
    walk.forEach(([wx, wy, r]) => stamp(wx, wy, r, 1, true));
    const rows = [];
    for (let y = 0; y < h; y++) {
      let row = '';
      for (let x = 0; x < w; x++) {
        const d = D[y * w + x], line = LINE[y * w + x];
        const wob = (smooth(x, y, 5, seed) - 0.5) * 4.5 + (hash(x, y, seed + 1) - 0.5) * 0.8;
        const edge = x < 3 || y < 4 || x > w - 4 || y > h - 4;
        const pool = line > 3.2 && d < -2.2 && smooth(x, y, 4, seed + 7) > 1 - p.pools * 0.32;
        row += edge ? '&' : line < 1.6 || (d + wob < 0 && !pool) ? '@' : d + wob * 0.8 < p.shore || pool ? 'л' : '&';
      }
      rows.push(row);
    }
    const grid = rows.map((r) => [...r]), put = (x, y, ch) => { grid[y][x] = ch; };
    // places that must be clear ground: bosses, stairs, fires, chains and gates stand there
    Object.values(p.nodes).forEach(([nx, ny, r]) => { const q = Math.min(4, r - 1); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) if (i * i + j * j <= q * q) put(nx + i, ny + j, '@'); });
    if (p.boss) { const [bx, by, r] = p.nodes[p.boss[0]]; for (let y = by - r; y <= by + r; y++) for (let x = bx - r; x <= bx + r; x++) if (Math.hypot(x - bx, (y - by) * 1.15) < r - 2 && grid[y]?.[x] === 'л') put(x, y, '@'); }
    const [sx, sy] = p.nodes[p.stairs];
    put(sx, sy + 3, '<');
    const [fx, fy] = p.nodes[p.fire];
    put(fx - 3, fy, 'B');
    // ground no one can reach becomes fire
    const seen = new Set([`${sx},${sy}`]), q = [[sx, sy]];
    while (q.length) { const [x, y] = q.pop(); N4.forEach(([dx, dy]) => { const k = `${x + dx},${y + dy}`; if (!seen.has(k) && '@<'.includes(grid[y + dy]?.[x + dx] || ' ')) { seen.add(k); q.push([x + dx, y + dy]); } }); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[y][x] === '@' && !seen.has(`${x},${y}`)) put(x, y, 'л');
    p.chests.forEach((n) => { const [x, y] = p.nodes[n]; put(x + 2, y - 2, 'N'); });
    // vents: spread out, never by the stairs or the fire, never on the spot where a boss waits
    const vents = [], clear = [[sx, sy, 9], [fx, fy, 8]].concat(p.boss ? [[p.nodes[p.boss[0]][0], p.nodes[p.boss[0]][1], 5]] : []);
    for (let i = 0; i < 4000 && vents.length < p.vents; i++) {
      const x = 4 + Math.floor(hash(i, 1, seed + 31) * (w - 8)), y = 5 + Math.floor(hash(i, 2, seed + 31) * (h - 10));
      if (grid[y][x] !== '@' || vents.some((v) => Math.hypot(v[0] - x, v[1] - y) < 6) || clear.some(([cx, cy, r]) => Math.hypot(cx - x, cy - y) < r)) continue;
      vents.push([x, y]);
    }
    // packs stand in a loose ring round the middle of their place
    const foes = [];
    p.packs.forEach(([at, types], n) => types.forEach((type, i) => {
      const [nx, ny, r] = p.nodes[at], a = (i / types.length) * Math.PI * 2 + n;
      for (let k = 1; k > 0.1; k -= 0.15) {
        const x = Math.round(nx + Math.cos(a) * r * 0.6 * k), y = Math.round(ny + Math.sin(a) * r * 0.5 * k);
        if (grid[y]?.[x] === '@') { foes.push({ type, tx: x, ty: y }); break; }
      }
    }));
    if (p.boss) foes.push({ type: p.boss[1], tx: p.nodes[p.boss[0]][0], ty: p.nodes[p.boss[0]][1], boss: true });
    return { map: grid.map((r) => r.join('')).join('\n'), vents, foes, nodes: p.nodes };
  }

  const made = {};
  return { PLANS, get: (id) => (made[id] = made[id] || grow(id)), node(id, name) { const [tx, ty] = PLANS[id].nodes[name]; return { tx, ty }; } };
})();
