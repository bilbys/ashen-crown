// Floor generator of the Endless Crypt (SANDS). Pure code: no Phaser, no DOM, so a node script can test it.
//   RR.SandsGen.floor(seed, depth) -> {map, width, height, start, down, leave, wardenAt, seal, spawns: [{type, tx, ty, elite}],
//                                      urns: [{tx, ty}], reliquary: {tx, ty} | null, warden: bool, rooms}
// A floor is a 3x3 grid of cells. A seeded walk picks which cells hold rooms, every room is one of the hand-made TEMPLATES
// (mirrored at random) and corridors join neighbours. finish() flood-fills from the stairs: anything cut off is opened up
// again before the floor is used, so the way down can always be reached.
// Template legend: @ floor, ; shallow water, : carpet, ? pillar, % brazier, & wall, t torch in a wall.
// To add a room: 12 characters by 9 rows; keep the middle of each side open (columns 5-6, rows 3-5).
window.RR = window.RR || {};
RR.SandsGen = (() => {
  const RW = 12, RH = 9, GX = 3, GY = 4, N = 3; // room size, gaps between rooms, rooms per side
  const TEMPLATES = {
    start: [`
@@@@@@@@@@@@
@?@@@@@@@@?@
@@@@::::@@@@
@@@@::::@@@@
@@@@::::@@@@
@@@@::::@@@@
@@@@@@@@@@@@
@?@@@@@@@@?@
@@@@@@@@@@@@`],
    warden: [`
@@@@@@@@@@@@
@%@@@@@@@@%@
@@@::::::@@@
@@@::::::@@@
@@@::::::@@@
@@@::::::@@@
@@@::::::@@@
@%@@@@@@@@%@
@@@@@@@@@@@@`],
    room: [`
&&@@@@@@@@&&
&@@@@@@@@@@&
@@@?@@@@?@@@
@@@@@@@@@@@@
@@@@@@@@@@@@
@@@@@@@@@@@@
@@@?@@@@?@@@
&@@@@@@@@@@&
&&@@@@@@@@&&`, `
@@@@@@@@@@@@
@;;;;@@;;;;@
@;;;;@@;;;;@
@@@@@@@@@@@@
@@@@@@@@@@@@
@@@@@@@@@@@@
@;;;;@@;;;;@
@;;;;@@;;;;@
@@@@@@@@@@@@`, `
@@@@@@@@@@@@
@&&&@@@@&&&@
@&@@@@@@@@&@
@@@@@@@@@@@@
@@@@@??@@@@@
@@@@@@@@@@@@
@&@@@@@@@@&@
@&&&@@@@&&&@
@@@@@@@@@@@@`, `
@?@?@@@@?@?@
@@@@@@@@@@@@
@@@@@@@@@@@@
::::::::::::
::::::::::::
::::::::::::
@@@@@@@@@@@@
@@@@@@@@@@@@
@?@?@@@@?@?@`, `
&&&&@@@@@@@@
&&&&@@@@@@@@
&@@@@@@@@@?@
@@@@@@@@@@@@
@@@@@;;@@@@@
@@@@@@@@@@@@
@?@@@@@@@@@&
@@@@@@@@&&&&
@@@@@@@@&&&&`, `
@@@@@@@@@@@@
@?@@@@@@@@?@
@@@@;;;;@@@@
@@@;;;;;;@@@
@@@;;%%;;@@@
@@@;;;;;;@@@
@@@@;;;;@@@@
@?@@@@@@@@?@
@@@@@@@@@@@@`, `
@@@@@@@@@@@@
@&&@@@@@@&&@
@&&@@@@@@&&@
@@@@@@@@@@@@
@@@@@@@@@@@@
@@@@@@@@@@@@
@&&@@@@@@&&@
@&&@@@@@@&&@
@@@@@@@@@@@@`, `
@@@@@@@@@@@@
@@?@@@@@@@@@
@@@@@@@&&&@@
@@@@@@@@@&@@
@@&@@@@@@&@@
@@&@@@@@@@@@
@@&&&@@@@@@@
@@@@@@@@@?@@
@@@@@@@@@@@@`],
    vault: [`
&&&&@@@@&&&&
&@@@@@@@@@@&
&@%@@@@@@%@&
@@@@::::@@@@
@@@@::::@@@@
@@@@::::@@@@
&@%@@@@@@%@&
&@@@@@@@@@@&
&&&&@@@@&&&&`],
  };
  const parse = (t) => t.trim().split('\n');

  // What walks each band of floors, [type, weight]. Types that do not exist in the game are skipped when the floor loads.
  const FOES = [
    { upto: 2, list: [['skeleton', 5], ['sand_husk', 3], ['bat', 2], ['ghoul', 2]] },
    { upto: 4, list: [['sand_husk', 5], ['skeleton', 3], ['ghoul', 2], ['dune_burrower', 2], ['cultist', 2]] },
    { upto: 7, list: [['sand_husk', 4], ['dune_burrower', 3], ['ash_djinn', 3], ['wraith', 2], ['barrow_wight', 2]] },
    { upto: 1e9, list: [['dune_burrower', 4], ['ash_djinn', 4], ['sand_husk', 3], ['barrow_wight', 2], ['blight_knight', 3], ['wraith', 1]] },
  ];
  const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const OPEN = '@;:<\u00e1\u00e2';
  const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  // Every tile reachable from (x, y), as a Set of "x,y".
  const flood = (g, x, y) => {
    const seen = new Set([`${x},${y}`]), q = [[x, y]];
    while (q.length) {
      const [cx, cy] = q.pop();
      D4.forEach(([dx, dy]) => {
        const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
        if (seen.has(k) || !OPEN.includes((g[ny] || '')[nx] || '&')) return;
        seen.add(k); q.push([nx, ny]);
      });
    }
    return seen;
  };

  const floor = (seed, depth) => {
    const r = rngOf((seed ^ Math.imul(depth, 2654435761)) >>> 0), pick = (l) => l[Math.floor(r() * l.length)];
    const warden = depth % 5 === 0;
    const W = N * RW + (N + 1) * GX, H = N * RH + (N + 1) * GY;
    const g = Array.from({ length: H }, () => Array(W).fill('&'));
    const ox = (c) => GX + c * (RW + GX), oy = (c) => GY + c * (RH + GY);

    // ---- which cells hold rooms: grow a tree from a random cell
    const want = Math.min(9, (warden ? 4 : 5) + Math.floor(depth / 3) + Math.floor(r() * 2));
    const cells = [{ x: Math.floor(r() * N), y: Math.floor(r() * N), d: 0 }], links = [];
    const cellAt = (x, y) => cells.find((c) => c.x === x && c.y === y);
    while (cells.length < want) {
      const from = pick(cells), [dx, dy] = pick(D4), x = from.x + dx, y = from.y + dy;
      if (x < 0 || y < 0 || x >= N || y >= N || cellAt(x, y)) continue;
      const c = { x, y, d: from.d + 1 };
      cells.push(c); links.push([from, c]);
    }
    cells.forEach((a) => cells.forEach((b) => { // a few loops, so a floor is not one long dead end
      const next = (b.x - a.x === 1 && b.y === a.y) || (b.y - a.y === 1 && b.x === a.x);
      if (next && !links.some((l) => l.includes(a) && l.includes(b)) && r() < 0.3) links.push([a, b]);
    }));
    const start = cells[0], end = cells.reduce((a, b) => (b.d > a.d ? b : a));
    const rest = cells.filter((c) => c !== start && c !== end);
    const vault = rest.length ? rest.reduce((a, b) => (links.filter((l) => l.includes(b)).length < links.filter((l) => l.includes(a)).length ? b : a)) : null;

    // ---- rooms
    let last = null;
    cells.forEach((c) => {
      const pool = c === start ? TEMPLATES.start : c === end && warden ? TEMPLATES.warden : c === vault ? TEMPLATES.vault : TEMPLATES.room;
      let t = pick(pool);
      if (pool.length > 1) while (t === last) t = pick(pool);
      last = t;
      let rows = parse(t);
      if (r() < 0.5) rows = rows.map((l) => [...l].reverse().join(''));
      if (r() < 0.5) rows = rows.slice().reverse();
      rows.forEach((l, y) => [...l].forEach((ch, x) => { g[oy(c.y) + y][ox(c.x) + x] = ch; }));
      // torches in the wall above the room
      [2, 9].forEach((x) => { if (g[oy(c.y)][ox(c.x) + x] === '@') g[oy(c.y) - 1][ox(c.x) + x] = 't'; });
    });
    // ---- corridors, two or three tiles wide
    const carve = (x, y) => { if (!'@;:'.includes(g[y][x])) g[y][x] = '@'; };
    links.forEach(([a, b]) => {
      const [p, q] = a.x < b.x || a.y < b.y ? [a, b] : [b, a];
      if (p.y === q.y) { for (let x = ox(p.x) + RW - 1; x <= ox(q.x); x++) for (let k = 3; k <= 5; k++) carve(x, oy(p.y) + k); }
      else for (let y = oy(p.y) + RH - 1; y <= oy(q.y); y++) for (let k = 5; k <= 6; k++) carve(ox(p.x) + k, y);
    });

    // ---- stairs: up in the first room, down (and a way out beside it) in the farthest
    const mid = (c, dx, dy) => ({ tx: ox(c.x) + dx, ty: oy(c.y) + dy });
    const up = mid(start, 3, 1), down = mid(end, 8, 1), leave = mid(end, 3, 1);
    const set = (p, ch) => { g[p.ty][p.tx] = ch; };
    set(up, '<'); set(down, '\u00e1'); set(leave, '\u00e2');
    const at = { tx: up.tx, ty: up.ty + 1 };
    [at, { tx: down.tx, ty: down.ty + 1 }, { tx: leave.tx, ty: leave.ty + 1 }].forEach((p) => set(p, '@'));

    // ---- flood fill: cut a straight passage to any stairs or room that is still closed off
    const centre = (c) => mid(c, 5, 4);
    const goals = [down, leave, ...cells.map(centre)];
    goals.forEach((goal) => {
      if (flood(g, at.tx, at.ty).has(`${goal.tx},${goal.ty}`)) return;
      let { tx, ty } = goal;
      while (tx !== at.tx || ty !== at.ty) {
        if (tx !== at.tx) tx += Math.sign(at.tx - tx); else ty += Math.sign(at.ty - ty);
        if (!OPEN.includes(g[ty][tx])) g[ty][tx] = '@';
      }
    });
    const reach = flood(g, at.tx, at.ty);

    // ---- what is in the rooms. Nothing stands in the first room, in a doorway or beside the stairs.
    const used = new Set([`${at.tx},${at.ty}`]);
    const spot = (c, x0 = 1, x1 = RW - 2, y0 = 1, y1 = RH - 2) => {
      for (let i = 0; i < 60; i++) {
        const p = mid(c, x0 + Math.floor(r() * (x1 - x0 + 1)), y0 + Math.floor(r() * (y1 - y0 + 1))), k = `${p.tx},${p.ty}`;
        if (used.has(k) || !reach.has(k) || !'@:;'.includes(g[p.ty][p.tx])) continue;
        if (Math.abs(p.tx - down.tx) + Math.abs(p.ty - down.ty) < 3 || Math.abs(p.tx - leave.tx) + Math.abs(p.ty - leave.ty) < 3) continue;
        used.add(k);
        return p;
      }
      return null;
    };
    const foes = FOES.find((f) => depth <= f.upto).list, total = foes.reduce((n, f) => n + f[1], 0);
    const foe = () => { let n = r() * total; return (foes.find((f) => (n -= f[1]) < 0) || foes[0])[0]; };
    const fights = cells.filter((c) => c !== start && !(c === end && warden)), spawns = [];
    const count = Math.min(15, 5 + Math.floor(depth * 0.8));
    for (let i = 0; i < count; i++) { const p = spot(fights[i % fights.length]); if (p) spawns.push({ type: foe(), ...p, elite: r() < Math.min(0.35, 0.04 * depth) }); }
    // One elite on every ordinary floor carries a grave seal; it waits in the vault (or the last room).
    const seal = !warden && spot(vault || end);
    if (seal) spawns.push({ type: foe(), ...seal, elite: true, seal: true });

    const urns = [];
    for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) { const p = spot(pick(fights.length ? fights : [end])); if (p) urns.push(p); }
    const reliquary = warden ? mid(end, 5, 2) : vault ? mid(vault, 5, 4) : null;
    return {
      depth, seed, warden, width: W, height: H, map: g.map((l) => l.join('')).join('\n'),
      start: at, up, down, leave, wardenAt: warden ? mid(end, 5, 5) : null, spawns, urns, reliquary, rooms: cells.length,
    };
  };
  return { floor, flood, TEMPLATES, FOES };
})();
