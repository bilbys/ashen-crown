// The Empyrean: the three lands of part three. Each is a Dungeon scene, grown from a short plan like the Underworld:
//   sky_isles    the Hanging Isles     floating isles joined by narrow bridges, wind, three beacons (src/world/sky.js)
//   sky_citadel  the Storm Citadel     lightning rods; Caelis, the Gale Warden
//   sky_throne   the Sun Throne        Solenne, the Sun-Crowned King, the last boss of the game
// A plan lists isles (nodes: [x, y, r]) and the bridges between them (ways). Everything else is open sky ('ѵ'):
// foes cannot cross it, you can, and you fall. Bridges ('ѫ') are two tiles wide. Same plan, same map.
RR.LEGEND['ѵ'] = { tile: 'crypt_floor', solid: true, skyVoid: true };
RR.LEGEND['ѫ'] = { tile: 'crypt_floor', skyBridge: true };
RR.SkyMaps = (() => {
  const PLANS = {
    sky_isles: {
      w: 112, h: 92, seed: 51,
      nodes: {
        start: [56, 82, 7], a: [30, 66, 6], b: [82, 66, 6], west: [13, 44, 6], mid: [56, 48, 9], east: [98, 42, 6],
        north: [32, 21, 6], hub: [62, 24, 7], gate: [90, 12, 5], cache: [100, 78, 4],
      },
      ways: [['start', 'a'], ['start', 'b'], ['a', 'west'], ['a', 'mid'], ['b', 'mid'], ['b', 'east'], ['b', 'cache'], ['west', 'north'], ['mid', 'hub'], ['north', 'hub'], ['east', 'gate'], ['hub', 'gate']],
      stairs: 'start', fire: 'start', beacons: ['west', 'east', 'north'],
      packs: [['a', ['sky_harpy', 'sky_harpy']], ['b', ['sky_warden', 'sky_harpy']], ['mid', ['sky_warden', 'sky_warden', 'sky_harpy']], ['hub', ['sky_golem', 'sky_harpy', 'sky_harpy']], ['cache', ['sky_golem']]],
      chests: ['cache', 'mid'],
    },
    sky_citadel: {
      w: 100, h: 98, seed: 63,
      nodes: { start: [50, 88, 6], court: [50, 68, 11], wl: [22, 54, 8], wr: [78, 54, 8], keep: [50, 34, 14], gate: [50, 9, 5], cache: [86, 26, 4] },
      ways: [['start', 'court'], ['court', 'wl'], ['court', 'wr'], ['wl', 'keep'], ['wr', 'keep'], ['wr', 'cache'], ['keep', 'gate']],
      stairs: 'start', fire: 'start', boss: ['keep', 'sky_tempest'], rods: 22,
      packs: [['court', ['sky_warden', 'sky_golem', 'sky_harpy']], ['wl', ['sky_golem', 'sky_harpy', 'sky_harpy']], ['wr', ['sky_warden', 'sky_warden', 'sky_golem']], ['cache', ['sky_golem', 'sky_harpy']]],
      chests: ['cache', 'wl'],
    },
    sky_throne: {
      w: 84, h: 104, seed: 77,
      nodes: { start: [42, 94, 6], stair: [42, 70, 6], throne: [42, 28, 18] },
      ways: [['start', 'stair'], ['stair', 'throne']],
      stairs: 'start', fire: 'stair', boss: ['throne', 'sky_king'],
      packs: [['stair', ['sky_warden', 'sky_harpy', 'sky_harpy']]],
      chests: ['stair'],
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
    const grid = [];
    for (let y = 0; y < h; y++) {
      const row = [];
      for (let x = 0; x < w; x++) {
        let d = 99;
        Object.values(p.nodes).forEach(([nx, ny, r]) => { d = Math.min(d, Math.hypot(x - nx, (y - ny) * 1.15) - r); });
        const wob = (smooth(x, y, 5, seed) - 0.5) * 4 + (hash(x, y, seed + 1) - 0.5) * 0.6;
        const edge = x < 3 || y < 3 || x > w - 4 || y > h - 4;
        row.push(!edge && d + wob < 0 ? '@' : 'ѵ');
      }
      grid.push(row);
    }
    const put = (x, y, ch) => { if (grid[y]?.[x] !== undefined) grid[y][x] = ch; };
    // every isle keeps a solid middle, so bosses, beacons, gates and fires always stand on stone
    Object.values(p.nodes).forEach(([nx, ny, r]) => { const q = Math.min(4, r - 1); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) if (i * i + j * j <= q * q) put(nx + i, ny + j, '@'); });
    // bridges: straight, two tiles wide, laid over the sky between two isles
    p.ways.forEach(([a, b]) => {
      const [ax, ay] = p.nodes[a], [bx, by] = p.nodes[b], len = Math.hypot(bx - ax, by - ay);
      for (let s = 0; s <= len * 3; s++) {
        const t = s / (len * 3), cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const x = Math.round(cx + i * 0.5), y = Math.round(cy + j * 0.5);
          if (grid[y]?.[x] === 'ѵ' && Math.hypot(x - cx, y - cy) < 1.05) put(x, y, 'ѫ');
        }
      }
    });
    const [sx, sy] = p.nodes[p.stairs];
    put(sx, sy + 3, '<');
    const [fx, fy] = p.nodes[p.fire];
    put(fx - 3, fy, 'B');
    // stone no one can reach falls away
    const seen = new Set([`${sx},${sy}`]), q = [[sx, sy]];
    while (q.length) { const [x, y] = q.pop(); N4.forEach(([dx, dy]) => { const k = `${x + dx},${y + dy}`; if (!seen.has(k) && '@<ѫB'.includes(grid[y + dy]?.[x + dx] || ' ')) { seen.add(k); q.push([x + dx, y + dy]); } }); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ('@ѫ'.includes(grid[y][x]) && !seen.has(`${x},${y}`)) put(x, y, 'ѵ');
    p.chests.forEach((n) => { const [x, y] = p.nodes[n]; put(x + 2, y - 2, 'N'); });
    const solidAround = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (grid[y + j]?.[x + i] !== '@') return false; return true; };
    // lightning rods: on firm stone, spread out, away from the stairs, the fire and the middle of the boss's isle
    const rods = [], clear = [[sx, sy, 8], [fx, fy, 6]].concat(p.boss ? [[p.nodes[p.boss[0]][0], p.nodes[p.boss[0]][1], 6]] : []);
    for (let i = 0; i < 5000 && rods.length < (p.rods || 0); i++) {
      const x = 4 + Math.floor(hash(i, 1, seed + 31) * (w - 8)), y = 4 + Math.floor(hash(i, 2, seed + 31) * (h - 8));
      if (!solidAround(x, y, 1) || rods.some((v) => Math.hypot(v[0] - x, v[1] - y) < 9) || clear.some(([cx, cy, r]) => Math.hypot(cx - x, cy - y) < r)) continue;
      rods.push([x, y]);
    }
    const foes = [];
    p.packs.forEach(([at, types], n) => types.forEach((type, i) => {
      const [nx, ny, r] = p.nodes[at], a = (i / types.length) * Math.PI * 2 + n;
      for (let k = 1; k > 0.1; k -= 0.15) {
        const x = Math.round(nx + Math.cos(a) * r * 0.55 * k), y = Math.round(ny + Math.sin(a) * r * 0.45 * k);
        if (grid[y]?.[x] === '@') { foes.push({ type, tx: x, ty: y }); break; }
      }
    }));
    if (p.boss) foes.push({ type: p.boss[1], tx: p.nodes[p.boss[0]][0], ty: p.nodes[p.boss[0]][1], boss: true });
    return { map: grid.map((r) => r.join('')).join('\n'), rods, foes, nodes: p.nodes, beacons: p.beacons || [] };
  }

  const made = {};
  return { PLANS, get: (id) => (made[id] = made[id] || grow(id)), node(id, name) { const [tx, ty] = PLANS[id].nodes[name]; return { tx, ty }; } };
})();
