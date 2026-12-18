// The Underworld (v0.38: one land, like the world above, with three great biomes side by side, west to east):
//   the Cinder Shelf   x 0-90     the way in: the portal stairs, Emberwick (the town of the dead), the three soul chains
//   the Bone Orchard   x 91-178   behind the first gate (the chains): the orchard of the dead and Maur, the Gaoler
//   the Black Sun      x 179-263  behind the second gate (the Gaoler's key): Vael, the last boss of the game
// A plan is a list of open places (nodes) and the ways between them (ways). Round them lies a ragged shore of fire, then rock.
// Gates are narrow passages cut through a wall of rock between two biomes (src/world/under.js shuts them). Secrets are small
// pockets reached through a fake wall (G) or a cracked one (Q). Same plan and seed, same map: places, vents and foes are in tiles.
// Check: node tools/check/under.js out.png
RR.UnderMaps = (() => {
  const PLANS = {
    uw_deep: {
      w: 264, h: 104, seed: 11, shore: 3, pools: 0.4, grow: 3, widen: 1,
      biomes: [['uw_shelf', 0], ['uw_orchard', 91], ['uw_sun', 179]], // id, first column
      nodes: {
        // the Cinder Shelf
        start: [16, 88, 7], wmid: [22, 70, 5], town: [44, 64, 16], west: [12, 46, 8], nmid: [36, 38, 6], north: [32, 18, 9],
        emid: [66, 52, 6], east: [74, 32, 8], g1a: [84, 22, 5], ledge: [64, 84, 6], cache: [80, 76, 5],
        pim: [6, 62, 2], vent: [86, 46, 2],
        // the Bone Orchard
        o_start: [100, 22, 6], lane: [114, 40, 6], hill: [126, 16, 7], grove: [124, 68, 10], cells: [150, 88, 8], mill: [144, 50, 9],
        well: [168, 66, 7], yard: [160, 24, 13], o_cache: [106, 86, 5],
        // the Black Sun
        s_start: [190, 24, 6], stair: [206, 38, 5], left: [196, 62, 7], right: [230, 42, 7], brink: [214, 74, 6], sun: [242, 80, 17],
      },
      ways: [['start', 'wmid', 4], ['wmid', 'town', 3], ['start', 'ledge', 3], ['ledge', 'town', 3], ['ledge', 'cache', 2], ['town', 'west', 3],
        ['west', 'nmid', 3], ['town', 'nmid', 4], ['nmid', 'north', 3], ['town', 'emid', 4], ['emid', 'east', 3], ['north', 'east', 2], ['east', 'g1a', 3],
        ['o_start', 'lane', 4], ['o_start', 'hill', 3], ['lane', 'grove', 3], ['lane', 'mill', 3], ['hill', 'yard', 3], ['grove', 'cells', 3], ['grove', 'o_cache', 2],
        ['mill', 'well', 3], ['cells', 'well', 3], ['mill', 'yard', 4],
        ['s_start', 'stair', 4], ['stair', 'left', 3], ['stair', 'right', 3], ['left', 'brink', 3], ['right', 'brink', 3], ['brink', 'sun', 5]],
      // gate: the passage at column x between two places, cut through a wall of rock (the barrier stands at [x, y])
      gates: [{ id: 'g1', from: 'g1a', to: 'o_start', x: 91 }, { id: 'g2', from: 'yard', to: 's_start', x: 179 }],
      // secret pockets: reached from `from` through a fake wall (G) or a cracked wall (Q)
      secrets: [{ node: 'pim', from: 'town', ch: 'G' }, { node: 'vent', from: 'emid', ch: 'Q' }],
      stairs: 'start', fires: ['start', 'town', 'o_start', 's_start', 'brink'],
      bosses: [['yard', 'uw_gaoler'], ['sun', 'uw_vael']],
      packs: [['wmid', ['uw_imp', 'uw_imp']], ['west', ['uw_hound', 'uw_hound', 'uw_imp']], ['nmid', ['uw_imp', 'uw_hound']], ['north', ['uw_brute', 'uw_imp', 'uw_hound']],
        ['emid', ['uw_hound', 'uw_imp', 'uw_imp']], ['east', ['uw_brute', 'uw_hound', 'uw_imp']], ['ledge', ['uw_hound', 'uw_hound']], ['cache', ['uw_brute']],
        ['lane', ['uw_hound', 'uw_imp', 'uw_weeper']], ['hill', ['uw_weeper', 'uw_hound', 'uw_hound']], ['grove', ['uw_weeper', 'uw_weeper', 'uw_hound', 'uw_imp']],
        ['cells', ['uw_brute', 'uw_weeper', 'uw_imp']], ['mill', ['uw_brute', 'uw_weeper', 'uw_imp', 'uw_imp']], ['well', ['uw_brute', 'uw_hound', 'uw_hound']], ['o_cache', ['uw_weeper', 'uw_weeper']],
        ['stair', ['uw_imp', 'uw_imp', 'uw_reaver']], ['left', ['uw_brute', 'uw_weeper', 'uw_hound', 'uw_hound']], ['right', ['uw_brute', 'uw_weeper', 'uw_imp', 'uw_imp']], ['brink', ['uw_reaver']]],
      safe: ['town'], // no packs, no vents
      vents: 46, chests: ['cache', 'west', 'north', 'o_cache', 'well', 'cells', 'left', 'right'],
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
    // gates: a point in the passage, joined to the places on both sides
    const gates = (p.gates || []).map((g) => ({ ...g, y: Math.round((p.nodes[g.from][1] + p.nodes[g.to][1]) / 2) }));
    const pts = Object.fromEntries(Object.entries(p.nodes).map(([n, [x, y, r]]) => [n, [x, y, (p.secrets || []).some((q) => q.node === n) ? r : r + (p.grow || 0)]]));
    gates.forEach((g) => { pts[g.id] = [g.x, g.y, 3]; });
    const ways = p.ways.map(([a, b, r]) => [a, b, r + (p.widen || 0)]).concat(gates.flatMap((g) => [[g.from, g.id, 2], [g.id, g.to, 2]]));
    const nodes = Object.entries(pts).filter(([n]) => !(p.secrets || []).some((q) => q.node === n)).map(([, v]) => v), walk = [];
    // each way is a line that bends: its middle points are pushed sideways
    ways.forEach(([a, b, r], n) => {
      const [ax, ay] = pts[a], [bx, by] = pts[b], len = Math.hypot(bx - ax, by - ay), steps = Math.ceil(len);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, off = Math.sin(t * Math.PI) * (smooth(t * 9, n * 5, 3, seed + 3) - 0.5) * Math.min(16, len * 0.5);
        walk.push([ax + (bx - ax) * t - ((by - ay) / len) * off, ay + (by - ay) * t + ((bx - ax) / len) * off, r]);
      }
    });
    // distance to the open places and to the middle of the nearest way: stamped round each point, so a map takes a few ms
    const D = new Float32Array(w * h).fill(99), LINE = new Float32Array(w * h).fill(99), far = p.shore + 4;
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
    const grid = rows.map((r) => [...r]), put = (x, y, ch) => { if (grid[y] && x >= 0 && x < w) grid[y][x] = ch; };
    // a wall of rock between the biomes, with one passage at each gate
    gates.forEach((g) => { for (let y = 0; y < h; y++) for (let x = g.x - 2; x <= g.x + 2; x++) put(x, y, Math.abs(y - g.y) <= 2 ? '@' : '&'); });
    // places that must be clear ground: bosses, stairs, fires, chains and gates stand there
    Object.entries(pts).forEach(([, [nx, ny, r]]) => { const q = Math.min(4, r - 1); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) if (i * i + j * j <= q * q) put(nx + i, ny + j, '@'); });
    (p.bosses || []).forEach(([n]) => { const [bx, by, r] = p.nodes[n]; for (let y = by - r; y <= by + r; y++) for (let x = bx - r; x <= bx + r; x++) if (Math.hypot(x - bx, (y - by) * 1.15) < r - 2 && grid[y]?.[x] === 'л') put(x, y, '@'); });
    (p.safe || []).forEach((n) => { const [bx, by, r] = p.nodes[n]; for (let y = by - r; y <= by + r; y++) for (let x = bx - r; x <= bx + r; x++) if (Math.hypot(x - bx, (y - by) * 1.15) < r - 3 && grid[y]?.[x] === 'л') put(x, y, '@'); });
    // secret pockets: a little room in the rock, and a corridor to the nearest open ground, shut by a fake or cracked wall
    const secrets = [];
    (p.secrets || []).forEach((q) => {
      const [px, py, r] = p.nodes[q.node], [tx, ty] = p.nodes[q.from];
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) put(px + i, py + j, '@');
      const dx = Math.sign(tx - px);
      let x = px + dx * (r + 1), last = null;
      for (let k = 0; k < 80 && x > 1 && x < w - 2; k++, x += dx) {
        if (grid[py][x] === '@' && Math.abs(x - px) > r + 1) break;
        put(x, py, '@'); put(x, py - 1, '&'); put(x, py + 1, '&'); last = x;
      }
      if (last != null) { put(last, py, q.ch); secrets.push({ node: q.node, ch: q.ch, tx: last, ty: py }); }
    });
    const [sx, sy] = p.nodes[p.stairs];
    put(sx, sy + 3, '<');
    (p.fires || []).forEach((n) => { const [fx, fy] = p.nodes[n]; put(fx - 3, fy, 'B'); });
    // ground no one can reach becomes fire
    const seen = new Set([`${sx},${sy}`]), qu = [[sx, sy]];
    while (qu.length) { const [x, y] = qu.pop(); N4.forEach(([dx, dy]) => { const k = `${x + dx},${y + dy}`; if (!seen.has(k) && '@<BGQ'.includes(grid[y + dy]?.[x + dx] || ' ')) { seen.add(k); qu.push([x + dx, y + dy]); } }); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[y][x] === '@' && !seen.has(`${x},${y}`)) put(x, y, 'л');
    p.chests.forEach((n) => { const [x, y] = p.nodes[n]; put(x + 2, y - 2, 'N'); });
    // vents: spread out, never by the stairs, a fire, a gate, the town or the spot where a boss waits
    const vents = [], clear = [[sx, sy, 9]].concat((p.fires || []).map((n) => [p.nodes[n][0], p.nodes[n][1], 8]), gates.map((g) => [g.x, g.y, 8]),
      (p.safe || []).map((n) => [p.nodes[n][0], p.nodes[n][1], p.nodes[n][2] + 3]), (p.bosses || []).map(([n]) => [p.nodes[n][0], p.nodes[n][1], 6]),
      (p.secrets || []).map((q) => [p.nodes[q.node][0], p.nodes[q.node][1], 5]));
    for (let i = 0; i < 9000 && vents.length < p.vents; i++) {
      const x = 4 + Math.floor(hash(i, 1, seed + 31) * (w - 8)), y = 5 + Math.floor(hash(i, 2, seed + 31) * (h - 10));
      if (grid[y][x] !== '@' || vents.some((v) => Math.hypot(v[0] - x, v[1] - y) < 7) || clear.some(([cx, cy, r]) => Math.hypot(cx - x, cy - y) < r)) continue;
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
    (p.bosses || []).forEach(([n, type]) => foes.push({ type, tx: p.nodes[n][0], ty: p.nodes[n][1], boss: true }));
    return { map: grid.map((r) => r.join('')).join('\n'), vents, foes, nodes: pts, gates, secrets, biomes: p.biomes || [] };
  }

  const made = {};
  // the biome a tile column belongs to (`jitter`: a ragged seam, for painting)
  const biomeAt = (id, tx, ty = 0, jitter = 0) => {
    const b = PLANS[id]?.biomes;
    if (!b) return id;
    const x = tx + (jitter ? (RR.Terrain.hash(Math.floor(tx), Math.floor(ty), 77) - 0.5) * jitter : 0);
    let out = b[0][0];
    b.forEach(([bid, x0]) => { if (x >= x0) out = bid; });
    return out;
  };
  return { PLANS, biomeAt, get: (id) => (made[id] = made[id] || grow(id)), node(id, name) { const [tx, ty] = PLANS[id].nodes[name]; return { tx, ty }; } };
})();
