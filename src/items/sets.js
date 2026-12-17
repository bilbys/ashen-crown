// Armor-set runtime (ITEMS team). Data: src/data/sets.js.
//   RR.Sets.active() -> {setId: equipped piece count}      RR.Sets.count(setId)
//   RR.Sets.bonusStats() -> summed stats of every active bonus (folded into RR.Stats.get())
//   RR.Sets.effects() -> {effectId: true} of active 4-piece effects   RR.Sets.info(itemId) -> tooltip data
// Emits `set:changed` {id, count} whenever a set's equipped count changes.
// Effects: 'lightning_trail' (Speedster 4pc), 'hollow_feast' (Hollow King 4pc).
RR.Sets = {
  _sig: null, _active: {}, _stats: {}, _effects: {},
  last: {}, // counts at the last set:changed check

  signature() { const eq = RR.Inventory?.equipment || {}; return RR.EQUIP_SLOTS.map((k) => eq[k]?.id || '').join('|'); },
  // Recompute (cached by the equipped ids, so calling it every frame is cheap).
  calc() {
    const sig = this.signature();
    if (sig === this._sig) return;
    this._sig = sig;
    const eq = RR.Inventory?.equipment || {}, act = {}, stats = {}, fx = {};
    RR.EQUIP_SLOTS.forEach((k) => { const set = RR.ITEMS[eq[k]?.id]?.set; if (set && RR.SETS[set]) act[set] = (act[set] || 0) + 1; });
    Object.entries(act).forEach(([id, n]) => {
      Object.entries(RR.SETS[id].bonuses).forEach(([need, b]) => {
        if (n < +need) return;
        Object.entries(b.stats || {}).forEach(([s, v]) => { stats[s] = (stats[s] || 0) + v; });
        if (b.effect) fx[b.effect] = true;
      });
    });
    this._active = act; this._stats = stats; this._effects = fx;
  },
  active() { this.calc(); return { ...this._active }; },
  count(id) { this.calc(); return this._active[id] || 0; },
  bonusStats() { this.calc(); return this._stats; },
  effects() { this.calc(); return this._effects; },
  has(effect) { this.calc(); return !!this._effects[effect]; },

  // Tooltip data for an item of a set: {set, count, pieces: [{id, name, slot, equipped, owned}], bonuses: [{need, text, active}]}
  info(itemId) {
    const set = RR.SETS?.[RR.ITEMS[itemId]?.set];
    if (!set) return null;
    const inv = RR.Inventory, n = this.count(set.id);
    const equipped = (id) => RR.EQUIP_SLOTS.some((k) => inv?.equipment[k]?.id === id);
    return {
      set, count: n,
      pieces: set.pieces.map((id) => ({ id, name: RR.ITEMS[id].name, slot: RR.ITEMS[id].type, equipped: equipped(id), owned: !!inv?.has?.(id) })),
      bonuses: Object.entries(set.bonuses).map(([need, b]) => ({ need: +need, text: b.text, active: n >= +need })),
    };
  },

  // Fire set:changed for every set whose equipped count moved.
  check() {
    const now = this.active();
    const ids = new Set([...Object.keys(now), ...Object.keys(this.last)]);
    ids.forEach((id) => { if ((now[id] || 0) !== (this.last[id] || 0)) RR.bus.emit('set:changed', { id, count: now[id] || 0 }); });
    this.last = now;
  },
};
['equip:changed', 'game:loaded', 'game:new'].forEach((e) => RR.bus.on(e, () => RR.Sets.check()));

// ---------------------------------------------------------------- Hollow King 4pc: kills feed you
RR.bus.on('enemy:killed', ({ scene, byPlayer, enemy }) => {
  if (!byPlayer || enemy?.ally || !RR.Sets.has('hollow_feast')) return;
  const p = scene?.player;
  if (!p || p.state === 'dead' || !(p.hp < p.maxHp) || typeof p.heal !== 'function') return;
  p.heal(5);
  RR.FX?.burst?.(scene, p.x, p.y - 6, 'fx/blood', { count: 4, speed: 30, life: 380, tint: 0xd04040 });
});

// ---------------------------------------------------------------- Speedster 4pc: lightning trail
// While moving, the player leaves jagged blue-white segments that crackle, fade and shock enemies who touch them.
RR.LightningTrail = {
  LIFE: 700,        // ms a segment lives
  STEP: 9,          // px moved per new segment
  MAX: 22,          // segments alive (halved with low FX)
  HIT_CD: 550,      // ms between shocks on the same enemy
  RADIUS: 9,        // px from a segment that counts as touching it

  damage() {
    const st = RR.Stats.get();
    return Math.round(4 + (st.damage || 10) * 0.35 + (st.spellPower || 0) * 0.08);
  },

  state(scene) {
    if (scene._ltrail) return scene._ltrail;
    const g = scene.add.graphics().setDepth(6).setBlendMode(Phaser.BlendModes.ADD);
    scene._ltrail = { g, segs: [], zaps: [], last: null, cd: new Map(), jitterAt: 0, sparkAt: 0, light: null, seed: 1 };
    return scene._ltrail;
  },

  // Jagged polyline between two points; `amp` px of perpendicular jitter, deterministic per seed.
  path(x1, y1, x2, y2, seed, amp = 3, parts = 3) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const pts = [[x1, y1]];
    let s = seed;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
    for (let i = 1; i < parts; i++) { const t = i / parts, j = rnd() * 2 * amp; pts.push([x1 + dx * t + nx * j, y1 + dy * t + ny * j]); }
    pts.push([x2, y2]);
    return pts;
  },
  stroke(g, pts, width, color, alpha) {
    g.lineStyle(width, color, alpha);
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.strokePath();
  },

  update(scene, time) {
    const p = scene.player;
    const on = RR.Sets.has('lightning_trail') && p && p.active && p.state !== 'dead';
    if (!on && !scene._ltrail) return;
    const T = this.state(scene), low = RR.FX?.lowFx?.() || RR.LOW_FX || RR.Settings?.get?.().lowFx;
    // lay new segments
    if (on) {
      if (!T.light && RR.Lights) T.light = RR.Lights.add(scene, p, { radius: 42, color: 0x8ec8ff, intensity: 0.45, flicker: 'magic', noGlow: true });
      const fx = p.x, fy = p.y - 1; // at the feet
      if (!T.last) T.last = { x: fx, y: fy };
      const d = Math.hypot(fx - T.last.x, fy - T.last.y);
      if (d > 60) T.last = { x: fx, y: fy }; // teleport / scene jump: no giant bolt
      else if (d >= this.STEP) {
        T.segs.push({ x1: T.last.x, y1: T.last.y, x2: fx, y2: fy, born: time, seed: (T.seed = (T.seed * 48271) % 2147483647) });
        T.last = { x: fx, y: fy };
        const max = low ? this.MAX >> 1 : this.MAX;
        while (T.segs.length > max) T.segs.shift();
        if (!low && time > T.sparkAt) {
          T.sparkAt = time + 140;
          RR.FX?.burst?.(scene, fx, fy, 'fx/spark', { count: 2, speed: 45, life: 260, tint: 0xbfe2ff, blend: Phaser.BlendModes.ADD, depth: fy + 2 });
        }
      }
    } else if (T.light) { T.light.destroy(); T.light = null; T.last = null; }
    T.segs = T.segs.filter((s) => time - s.born < this.LIFE);
    T.zaps = T.zaps.filter((z) => time - z.born < 140);
    if (on) this.shock(scene, T, time);
    this.draw(T, time, low);
  },

  // Enemies touching a fresh segment take a shock (per-enemy cooldown).
  shock(scene, T, time) {
    if (!T.segs.length || !RR.Combat?.enemiesNear) return;
    const p = scene.player;
    const near = RR.Combat.enemiesNear(scene, p.x, p.y, 200);
    if (!near.length) return;
    const R2 = this.RADIUS * this.RADIUS;
    for (const e of near) {
      if ((T.cd.get(e) || 0) > time) continue;
      const ex = e.x, ey = e.y - 2;
      const seg = T.segs.find((s) => {
        if (time - s.born > this.LIFE * 0.85) return false;
        const vx = s.x2 - s.x1, vy = s.y2 - s.y1, l2 = vx * vx + vy * vy || 1;
        const t = Phaser.Math.Clamp(((ex - s.x1) * vx + (ey - s.y1) * vy) / l2, 0, 1);
        const qx = s.x1 + vx * t - ex, qy = s.y1 + vy * t - ey;
        return qx * qx + qy * qy <= R2;
      });
      if (!seg) continue;
      T.cd.set(e, time + this.HIT_CD);
      const dmg = RR.Combat.hit(p, e, { dmg: this.damage(), knock: 40, kind: 'lightning', silent: true });
      if (!dmg) continue;
      RR.FX?.flash?.(e, 70);
      RR.FX?.burst?.(scene, ex, ey - 2, 'fx/spark', { count: 7, speed: 80, life: 300, tint: 0xcfe8ff, blend: Phaser.BlendModes.ADD });
      RR.FX?.damageNumber?.(scene, ex, ey - (e.displayHeight || 16) * 0.75, dmg, { color: 0xa8d8ff });
      T.zaps.push({ x1: (seg.x1 + seg.x2) / 2, y1: (seg.y1 + seg.y2) / 2, x2: ex, y2: ey - 4, born: time, seed: seg.seed + 7 });
      RR.bus.emit('set:proc', { id: 'speedster', kind: 'lightning_trail', x: ex, y: ey });
    }
    if (T.cd.size > 40) T.cd.forEach((v, k) => { if (v < time || !k.active) T.cd.delete(k); });
  },

  draw(T, time, low) {
    const g = T.g;
    g.clear();
    if (!T.segs.length && !T.zaps.length) return;
    const epoch = Math.floor(time / 55); // re-jitter ~18 times a second: the crackle
    for (const s of T.segs) {
      const age = (time - s.born) / this.LIFE, a = 1 - age;
      const pts = this.path(s.x1, s.y1, s.x2, s.y2, (s.seed + epoch * 977) % 2147483646 + 1, 3 + age * 2.5, 4);
      if (!low) this.stroke(g, pts, 8, 0x2040d0, 0.13 * a);
      this.stroke(g, pts, 4, 0x5a98ff, 0.42 * a);
      this.stroke(g, pts, 2, 0xa8d4ff, 0.7 * a);
      this.stroke(g, pts, 1, age < 0.35 ? 0xffffff : 0xe0f0ff, Math.min(1, a * 1.4));
      // fresh segments throw short forks
      if (!low && age < 0.45 && (s.seed + epoch) % 2 === 0) {
        const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2, ang = ((s.seed + epoch * 31) % 628) / 100;
        const fork = this.path(mx, my, mx + Math.cos(ang) * 8, my + Math.sin(ang) * 8, s.seed + epoch, 2, 3);
        this.stroke(g, fork, 3, 0x5a98ff, 0.35 * a);
        this.stroke(g, fork, 1, 0xd8ecff, 0.9 * a);
      }
    }
    for (const z of T.zaps) {
      const pts = this.path(z.x1, z.y1, z.x2, z.y2, (z.seed + epoch * 131) % 2147483646 + 1, 3, 4);
      this.stroke(g, pts, 3, 0x6aa8ff, 0.55);
      this.stroke(g, pts, 1, 0xffffff, 1);
    }
  },

  shutdown(scene) {
    const T = scene._ltrail;
    if (!T) return;
    T.light?.destroy();
    if (T.g.scene) T.g.destroy();
    scene._ltrail = null;
  },
};

RR.addWorldPlugin({
  name: 'sets',
  create(scene) { scene._ltrail = null; RR.Sets.check(); },
  update(scene, time) { RR.LightningTrail.update(scene, time); },
  shutdown(scene) { RR.LightningTrail.shutdown(scene); },
});
