// RR.Depth (v1.4): how deep in a land a spot lies, and so how strong its foes are. Danger is lowest where the roads come in from
// the lands before it and rises, step by step along the way in, to the land's heart (its dungeon door, blade or boss).
//   RR.Depth.dangerAt(px, py) -> danger, or null where the land has no band (then its tier counts, see RR.dangerAt in _enemy.js)
//   RR.Depth.info(px, py) -> { region, zone: 'edge'|'middle'|'heart'|'even', danger, hp (foe health multiplier), t (0 edge .. 1 heart) }
//   RR.Depth.BANDS[region] = { rank (order in the story), at: [edge, middle, heart] danger, heart: [place ids], from: place id of the
//     landing (only for a land no road reaches), name: how the banner calls it }
// The start of the game (Hollowmere, the Elder Downs, the Ashen Wood) has no band: danger 1 everywhere, as before.
// The numbers follow RR.TIER_SCALE: foe health never rises more than 25% from one zone to the next, nor from the heart of one stage of
// the story to the edge of the next. Everything is worked out once per realm, from walking distances (a few ms).
RR.Depth = (() => {
  const T = RR.TILE || 16, EDGE = 4, HEART = 5; // tiles of even ground right behind the border, and around the heart
  const BANDS = {
    weeping_fen: { rank: 1, at: [1.4, 1.85, 2.2], heart: ['drowned_crypt_gate'], name: 'the Fen' },
    sunken_coast: { rank: 1, at: [1.4, 1.85, 2.2], heart: ['tidecaller_ring'], name: 'the Coast' },
    bone_fields: { rank: 2, at: [2.6, 3, 3.3], heart: ['duskhold_gate'], name: 'the Bone Fields' },
    frostfang: { rank: 2, at: [2.6, 3, 3.3], heart: ['rimeheart_summit'], name: 'the Peaks' },
    blackspire: { rank: 3, at: [3.5, 4, 4.3], heart: ['blackspire_keep'], name: 'Blackspire' },
    pale_wood: { rank: 4, at: [2.6, 3, 3.3], heart: ['white_mother'], name: 'the Pale Wood' },
    hollow_sea: { rank: 4, at: [2.6, 3, 3.3], heart: ['endless_crypt'], name: 'the Hollow Sea' },
    wyrmspine: { rank: 5, at: [3.5, 4, 4.3], heart: ['lava_forge'], name: 'the Wyrmspine' },
    drowned_city: { rank: 5, at: [3.5, 4, 4.3], heart: ['drowned_cathedral'], from: 'lantern_quay', name: 'the Drowned City' },
  };
  // The Ice Palace stands beside the road in from Frostfang, so the Pale Wood's heart is the White Mother on its far side.
  const rank = (id) => BANDS[id]?.rank ?? 0;
  let made = null, of = null;

  // The least danger whose foes have at least 1/1.2 of the health of foes at danger `next`.
  const stepTo = (next) => { let d = next; const want = RR.tierScale('hp', next) / 1.2; while (d > 1 && RR.tierScale('hp', d - 0.05) >= want) d -= 0.05; return d; };

  function grow(R) {
    const S = RR.Realm.SIZE, N = S * S, IDS = RR.Realm.IDS, N4 = [1, -1, S, -S], solid = {};
    const shut = (i) => { const c = R.rows[(i / S) | 0][i % S]; return (solid[c] ??= c === 'G' || c === 'Q' || !!RR.LEGEND[c]?.solid); };
    const inside = (i) => i >= S && i < N - S && i % S > 0 && i % S < S - 1;
    // steps on foot from the seeds, never leaving their land
    const walk = (seeds) => {
      const d = new Int16Array(N).fill(-1), q = [];
      seeds.forEach((i) => { if (d[i] < 0) { d[i] = 0; q.push(i); } });
      for (let n = 0; n < q.length; n++) { const i = q[n]; if (inside(i)) for (const s of N4) { const j = i + s; if (d[j] < 0 && R.owner[j] === R.owner[i] && !shut(j)) { d[j] = d[i] + 1; q.push(j); } } }
      return d;
    };
    const placeTile = (id, pid) => { const o = RR.Realm.origin(id), p = RR.regions[id]?.places?.find((x) => x.id === pid); return o && p ? (o.ty + p.ty) * S + o.tx + p.tx : -1; };
    // a place may be named by a tile of wall or water: start from the open tiles around it
    const around = (i, id) => { const out = []; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const o = i + j * S + k; if (o >= 0 && o < N && IDS[R.owner[o]] === id && !shut(o)) out.push(o); } return out.length ? out : [i]; };
    const heart = walk(Object.keys(BANDS).flatMap((id) => BANDS[id].heart.map((p) => placeTile(id, p)).filter((i) => i >= 0).flatMap((i) => around(i, id))));
    // where the roads come in from an earlier land, and where they go on into a harder one
    const reach = {}, wayIn = {}, out = {};
    const enter = (id, i) => { const d = heart[i]; if (d < 0) return; if (reach[id] == null || d < reach[id]) { reach[id] = d; wayIn[id] = i; } };
    R.passes.forEach((p) => {
      const i = p.ty * S + p.tx, a = BANDS[p.a], b = BANDS[p.b];
      if (!a) return;
      if (rank(p.b) < a.rank) enter(p.a, i);
      else if (b && b.rank > a.rank && b.at[0] > a.at[0]) (out[p.a] ??= { seeds: [], v: stepTo(b.at[0]) }).seeds.push(i);
    });
    Object.keys(BANDS).forEach((id) => { if (BANDS[id].from) around(placeTile(id, BANDS[id].from), id).forEach((i) => enter(id, i)); });
    const exit = walk(Object.values(out).flatMap((o) => o.seeds));
    const danger = new Float32Array(N), deep = new Float32Array(N), q = [];
    const curve = ([lo, mid, hi], t) => (t < 0.5 ? lo + (mid - lo) * 2 * t : mid + (hi - mid) * (2 * t - 1));
    for (let i = 0; i < N; i++) {
      const id = IDS[R.owner[i]], b = BANDS[id];
      if (!b || heart[i] < 0 || !(reach[id] > EDGE + HEART)) continue;
      const span = reach[id] - EDGE - HEART, t = Math.max(0, Math.min(1, (span + HEART - heart[i]) / span));
      let v = curve(b.at, t);
      if (out[id] && exit[i] >= 0) v = Math.max(v, out[id].v - Math.max(0, exit[i] - EDGE) * (b.at[2] - b.at[0]) / span);
      danger[i] = v; deep[i] = t; q.push(i);
    }
    // sealed pockets, walls and water take the danger of the ground beside them
    for (let n = 0; n < q.length; n++) { const i = q[n]; if (inside(i)) for (const s of N4) { const j = i + s; if (!danger[j] && R.owner[j] === R.owner[i]) { danger[j] = danger[i]; deep[j] = deep[i]; q.push(j); } } }
    return { danger, deep, heart, wayIn, reach };
  }
  const get = () => { const R = RR.Realm.get(RR.USE_DRAFTS); if (R !== of) { made = grow(R); of = R; } return made; };
  const tile = (px, py) => { const S = RR.Realm.SIZE, x = Math.floor(px / T), y = Math.floor(py / T); return x < 0 || y < 0 || x >= S || y >= S ? -1 : y * S + x; };

  const D = {
    BANDS, get,
    dangerAt(px, py) { if (RR.EDITOR) return null; const i = tile(px, py); return (i >= 0 && get().danger[i]) || null; },
    zoneOf: (t) => (t < 0.3 ? 'edge' : t < 0.8 ? 'middle' : 'heart'),
    info(px, py) {
      const region = RR.regionAt(px, py), i = tile(px, py), own = D.dangerAt(px, py), t = own ? get().deep[i] : 0;
      const danger = own || Math.max(1, RR.regions[region]?.danger ?? RR.regions[region]?.tier ?? 1);
      return { region, zone: own ? D.zoneOf(t) : 'even', danger, hp: RR.tierScale('hp', danger), t };
    },
  };

  // The first time you come to the heart of a land, the region banner says so.
  RR.addWorldPlugin({
    name: 'depth',
    create(scene) { scene._depth = { at: 0, region: null }; },
    update(scene, time) {
      const st = scene._depth, p = scene.player;
      if (!st || scene.scene.key !== 'World' || RR.EDITOR || !p?.active || time < st.at) return;
      st.at = time + 500;
      if (st.region !== scene.currentRegion) { st.region = scene.currentRegion; st.at = time + 4500; return; } // the land's own name first
      const b = BANDS[st.region], seen = RR.ns('depth', { hearts: {} }).hearts;
      if (!b || seen[st.region] || D.info(p.x, p.y).zone !== 'heart') return;
      const ui = scene.scene.get('UI');
      if (!ui?.sys.isActive() || !ui.showBanner) return;
      seen[st.region] = true;
      ui.showBanner(`The heart of ${b.name}`);
      ui.regionText?.setText(String(RR.regions[st.region]?.name || st.region).toUpperCase()); // the standing label keeps the land's name
    },
    shutdown(scene) { scene._depth = null; },
  });
  return D;
})();
