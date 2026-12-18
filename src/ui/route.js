// RR.Route: the way from the hero to the tracked quest, along the roads. The atlas draws it as a red dashed line.
//   RR.Route.toQuest(x, y) -> [{wx, wy}, ...] world tiles from pixel (x, y), or [] (nothing tracked, or already there)
//   RR.Route.find([tx, ty], [tx, ty]) -> the same between two tiles. Roads are cheap, open land costs more, walls are closed.
// The Drowned City has no road: the way leads to the ferry landing on this side of the water.
RR.Route = {
  PAVED: new Set(['path', 'cobble', 'door', 'dr_plank']),
  last: null,

  costs() {
    const realm = RR.Realm.get(RR.USE_DRAFTS);
    if (this._of === realm) return this._cost;
    const n = RR.Realm.SIZE, cost = new Float32Array(n * n), per = {};
    realm.rows.forEach((row, y) => {
      for (let x = 0; x < n; x++) {
        const ch = row[x];
        // a false wall looks like any other wall: the line must not give it away
        if (per[ch] === undefined) { const d = RR.LEGEND[ch] || {}; per[ch] = d.solid || d.spawn === 'fake_wall' ? Infinity : this.PAVED.has(d.tile) ? 1 : 3; }
        cost[y * n + x] = per[ch];
      }
    });
    this._of = realm;
    return (this._cost = cost);
  },

  // The open tile nearest to (tx, ty); quest givers and doors stand on closed ones.
  open(tx, ty) {
    const n = RR.Realm.SIZE, cost = this.costs();
    for (let r = 0; r < 12; r++) {
      let best = null, bd = Infinity;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const x = tx + i, y = ty + j, d = i * i + j * j - (j > 0 ? 0.5 : 0); // doors open to the south
        if (x >= 0 && y >= 0 && x < n && y < n && cost[y * n + x] < Infinity && d < bd) { bd = d; best = [x, y]; }
      }
      if (best) return best;
    }
    return null;
  },

  find(a, b) {
    const from = this.open(...a), to = this.open(...b);
    if (!from || !to) return [];
    const path = RR.Realm.route(from, to, this.costs(), true);
    return path.map(([x, y], i) => { // take the corners off the tile steps
      let sx = 0, sy = 0, k = 0;
      const w = Math.min(2, i, path.length - 1 - i);
      for (let j = -w; j <= w; j++) { sx += path[i + j][0]; sy += path[i + j][1]; k++; }
      return { wx: sx / k, wy: sy / k };
    });
  },

  toQuest(x, y) {
    const t = RR.Quests?.current?.()?.target, o = t && RR.regionOrigin(t.region);
    if (!o || !Number.isFinite(x)) return [];
    const at = [Math.floor(x / RR.TILE), Math.floor(y / RR.TILE)], here = RR.Realm.ownerAt(...at);
    let to = t.tx == null ? [o.tx + (RR.WORLD.regionW >> 1), o.ty + (RR.WORLD.regionH >> 1)] : [o.tx + Math.floor(t.tx), o.ty + Math.floor(t.ty)];
    const over = (here === 'drowned_city') !== (t.region === 'drowned_city') && RR.Ferry?.DOCKS[here === 'drowned_city' ? 'city' : 'coast'];
    if (over) { const d = RR.regionOrigin(over.region); to = [d.tx + over.land[0], d.ty + over.land[1]]; }
    const key = `${at},${to}`;
    if (this.last?.key !== key || this.last.of !== RR.Realm.get(RR.USE_DRAFTS)) this.last = { key, of: RR.Realm.get(RR.USE_DRAFTS), path: this.find(at, to) };
    return this.last.path;
  },

  // The player's own pin on the atlas (RR.AtlasMap.state().pin = {wx, wy}, world tiles). Reaching it removes it.
  toPin(x, y) {
    const st = RR.AtlasMap?.state(), pin = st?.pin;
    if (!pin || !Number.isFinite(x)) return [];
    const at = [Math.floor(x / RR.TILE), Math.floor(y / RR.TILE)];
    if (Math.hypot(at[0] - pin.wx, at[1] - pin.wy) < 3) { st.pin = null; return []; }
    return this.find(at, [Math.round(pin.wx), Math.round(pin.wy)]);
  },
};
// Walking up to the pin takes it off the map.
RR.addWorldPlugin({
  name: 'atlas-pin',
  update(scene, time) {
    const st = RR.AtlasMap?.state(), p = scene.player;
    if (!st?.pin || scene.scene.key !== 'World' || !p || time < (scene._pinAt || 0)) return;
    scene._pinAt = time + 500;
    if (Math.hypot(p.x / RR.TILE - st.pin.wx, p.y / RR.TILE - st.pin.wy) < 3) { st.pin = null; RR.bus.emit('toast', { text: 'You reached your pin' }); }
  },
});
