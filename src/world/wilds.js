// RR.Wilds (v1.4): where things stand in the wild ground. Every feature that places something out there books its spots here, so
// nothing stands on top of anything else, and the same realm always gives the same spots.
//   RR.Wilds.BOOK  in order: {key, n (per land), room (open tiles around), road: [min, max] steps from the road, skip: [lands]}
//                  A new entry goes at the END: spots are given out in this order, so earlier ones stay where they are.
//   RR.Wilds.off = true   nothing out there wakes on its own
//   RR.Wilds.spots(key) -> [{id: 'ambush:frostfang:0', region, tx, ty, x, y}]   (x, y in pixels)
// A spot is open ground outside the hand-made cores, walked to from its land's own road, away from borders, passes and the camp.
RR.Wilds = (() => {
  const T = RR.TILE || 16, GAP = 11;
  const LANDS = ['elder_downs', 'ashen_wood', 'weeping_fen', 'sunken_coast', 'bone_fields', 'frostfang', 'blackspire', 'pale_wood', 'hollow_sea', 'wyrmspine'];
  const BOOK = [
    { key: 'stronghold', n: 1, room: 4, road: [5, 12] },
    { key: 'hero', n: 2, room: 2, road: [9, 40] },
    { key: 'ambush', n: 2, room: 3, road: [4, 14] },
    { key: 'cursed', n: 2, room: 3, road: [8, 40] },
    { key: 'shard', n: 3, room: 2, road: [6, 40], skip: ['weeping_fen'] }, // the Fen keeps its look and its fog
    { key: 'sight', n: 2, room: 2, road: [4, 18] },
  ];
  let made = null, of = null;
  function plan(R) {
    const S = RR.Realm.SIZE, N = S * S, IDS = RR.Realm.IDS, out = {}, solid = {}, wet = {};
    const ch = (i) => R.rows[(i / S) | 0][i % S];
    const shut = (i) => { const c = ch(i); return (solid[c] ??= c === 'G' || c === 'Q' || !!RR.LEGEND[c]?.solid); };
    const dry = (i) => { const c = ch(i); return (wet[c] ??= !shut(i) && c !== 'e' && c !== '=' && !/water|surf|ice/.test(RR.LEGEND[c]?.tile || '')); };
    // steps on foot from the land's road, never leaving the land
    const d = new Int16Array(N).fill(-1), q = [];
    for (let i = 0; i < N; i++) if (R.road[i] && !shut(i)) { d[i] = 0; q.push(i); }
    for (let n = 0; n < q.length; n++) { const i = q[n], x = i % S; if (x < 1 || x > S - 2 || i < S || i >= N - S) continue; for (const s of [1, -1, S, -S]) { const j = i + s; if (d[j] < 0 && R.owner[j] === R.owner[i] && !shut(j)) { d[j] = d[i] + 1; q.push(j); } } }
    const camp = RR.Camp?.SITE, taken = [];
    const byLand = {};
    q.forEach((i) => { const id = IDS[R.owner[i]]; if (d[i] >= 4 && !R.core[i]) (byLand[id] ??= []).push(i); });
    const near = R.passes.filter((p, k) => k % 2 === 0);
    BOOK.forEach((b, bn) => LANDS.forEach((id) => {
      out[b.key] ??= [];
      if (b.skip?.includes(id)) return;
      const cand = (byLand[id] || []).filter((i) => d[i] >= b.road[0] && d[i] <= b.road[1]).sort((a, c) => RR.Realm.hash(a % S, (a / S) | 0, 90 + bn) - RR.Realm.hash(c % S, (c / S) | 0, 90 + bn));
      let n = 0;
      for (const [room, gap] of [[b.room, GAP], [b.room - 1, GAP], [1, GAP], [1, 6]]) for (const i of cand) { // a tight land gets a tighter spot rather than none
        if (n >= b.n) break;
        const x = i % S, y = (i / S) | 0;
        if (x < 6 || y < 6 || x > S - 7 || y > S - 7 || taken.some((t) => Math.hypot(t[0] - x, t[1] - y) < gap)) continue;
        let ok = true;
        for (let j = -room; j <= room && ok; j++) for (let k = -room; k <= room && ok; k++) { const o = i + j * S + k; ok = Math.hypot(j, k) > room + 0.4 || (d[o] >= 0 && !R.core[o] && dry(o) && R.owner[o] === R.owner[i]); }
        if (!ok || near.some((p) => Math.abs(p.tx - x) < 8 && Math.abs(p.ty - y) < 8) || (camp && Math.hypot(camp.tx - x, camp.ty - y) < 16)) continue;
        taken.push([x, y]);
        out[b.key].push({ id: `${b.key}:${id}:${n++}`, region: id, tx: x, ty: y, x: x * T + T / 2, y: y * T + T / 2 });
      }
    }));
    return out;
  }
  return {
    LANDS, BOOK,
    off: false, // true: nothing out there wakes on its own (console and tests): ambushes, named foes, shards, guards, the hunter
    spots(key) { const R = RR.Realm.get(RR.USE_DRAFTS); if (R !== of) { made = plan(R); of = R; } return made[key] || []; },
    // enemy types that roam a land, e.g. ['wolf', 'wolf', 'bat'], and one of them by number
    foes(region) { const f = [...(RR.Realm.WILD[region]?.foes || '')].map((c) => RR.LEGEND[c]?.spawn).map((t) => (RR.ENEMY_TYPES[t] ? t : null)).filter(Boolean); return f.length ? f : ['skeleton']; },
  };
})();
