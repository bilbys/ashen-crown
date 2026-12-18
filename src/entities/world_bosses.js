// World bosses (v0.22): three great foes that walk the wild land between regions on a set route (gate to gate,
// never through a town), back and forth.
// While you are far away each one is only a point that moves along its road with the clock; within NEAR px it takes
// shape as a real foe (its base type's art and attacks, far more health), fights you like a boss (HUD bar, leash) and
// goes back to walking when you get away. Killed, it stays dead for RESPAWN_MS, drops gold, gear and a trophy
// (items trophy_*, hung at your camp later), and counts for bounties (event worldboss:killed {id}).
//   RR.WorldBosses.all() -> [{id, name, x, y, alive, live}]   .near(x, y, r) -> the alive ones within r (the Atlas)
//   State: RR.ns('worldBosses', {dead: {id: time of death}}).
RR.WORLD_BOSSES = {
  wb_marshal: { base: 'blight_knight', name: 'The Blight Marshal', route: [['hollowmere', 'E'], ['bone_fields', 'W'], ['bone_fields', 'N'], ['wyrmspine', 'S']], hp: 7, dmg: 1.25, scale: 1.75, trophy: 'trophy_marshal', gold: [160, 240], tint: 0xc8e0a0 },
  wb_colossus: { base: 'slag_golem', name: 'The Cinder Colossus', route: [['elder_downs', 'N'], ['frostfang', 'S'], ['frostfang', 'E'], ['blackspire', 'W'], ['blackspire', 'S']], hp: 7, dmg: 1.3, scale: 1.5, trophy: 'trophy_colossus', gold: [220, 320], tint: 0xffc8a0 },
  wb_penitent: { base: 'uw_brute', name: 'The Penitent in Chains', route: [['sunken_coast', 'N'], ['sunken_coast', 'E'], ['weeping_fen', 'W'], ['weeping_fen', 'S']], hp: 5, dmg: 1.2, scale: 1.25, trophy: 'trophy_chains', gold: [200, 300], tint: 0xd8c8e0 },
};

Object.assign(RR.ITEMS, {
  trophy_marshal: { id: 'trophy_marshal', name: 'Horned Helm of the Marshal', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_marshal', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Still warm from the rot inside it. Hang it somewhere it can watch the road it used to walk.' },
  trophy_colossus: { id: 'trophy_colossus', name: 'Heart of the Cinder Colossus', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_colossus', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'It beats once a minute. Smiths would give a great deal to work beside it.' },
  trophy_chains: { id: 'trophy_chains', name: 'The Penitent\'s Shackle', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_chains', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Broken at last. Whatever he was sorry for, he has stopped being sorry.' },
});

// The boss behaviour on top of whatever class its base type uses (some have their own animation code).
RR.worldBossClass = (Base) => class extends Base {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.engaged = false;
    this.wb = opts.wb;
    this.pathI = opts.pathI || 0; this.pathDir = opts.pathDir || 1;
    this.onRemoved = () => { if (this.engaged && !this.killedFlag) RR.bus.emit('boss:end', { enemy: this, name: this.def.name, killed: false }); };
  }

  update(time, delta) {
    if (this.dead || !this.active) return;
    const p = this.scene.player, alive = p && p.state !== 'dead';
    const pd = p ? Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) : 1e9;
    if (!this.engaged && alive && pd < 120 && this.state !== 'return') {
      this.engaged = true; this.target = p; this.home = { x: this.x, y: this.y };
      this.setState('chase');
      RR.bus.emit('boss:start', { enemy: this, name: this.def.name });
      RR.FX.shake(this.scene, 0.005, 300);
    } else if (this.engaged && (!alive || Phaser.Math.Distance.Between(p.x, p.y, this.home.x, this.home.y) > 360)) {
      this.engaged = false; this.endWindup(); this.target = null; this.poise = this.maxPoise;
      this.setState('return');
      RR.bus.emit('boss:end', { enemy: this, name: this.def.name, killed: false });
    }
    if (!this.engaged && this.state !== 'return') { this.walk(); this.syncAttachments(); this.animate(); return; }
    super.update(time, delta);
  }

  // Not fighting: follow the road, turning at either end.
  walk() {
    const path = RR.WorldBosses.path(this.wb);
    if (!path.length) { this.setVelocity(0, 0); return; }
    let n = path[this.pathI];
    if (Phaser.Math.Distance.Between(this.x, this.y, n.x, n.y) < 6) {
      if (this.pathI + this.pathDir < 0 || this.pathI + this.pathDir >= path.length) this.pathDir *= -1;
      this.pathI += this.pathDir; n = path[this.pathI];
    }
    this.moveToward(n.x, n.y, RR.WorldBosses.SPEED);
    this.home = { x: this.x, y: this.y };
    if (this.state !== 'walk' && this.state !== 'idle') this.setState('idle');
  }

  findTarget() { return this.engaged ? super.findTarget() || this.scene.player : null; }
};

RR.WorldBosses = {
  NEAR: 300, FAR: 560, RESPAWN_MS: 30 * 60 * 1000, SPEED: 22, // px/s while walking (the simulation uses the same)
  _paths: {},
  S: () => RR.ns('worldBosses', { dead: {} }),
  alive(id) { const t = this.S().dead[id]; return !t || Date.now() - t > this.RESPAWN_MS; },

  // The route from gate to gate through open wild land (no town, nothing solid), as px points every 2 tiles.
  path(id) {
    if (this._paths[id]) return this._paths[id];
    const def = RR.WORLD_BOSSES[id], R = RR.Realm, made = R.get(RR.USE_DRAFTS), N = R.SIZE, T = RR.TILE;
    const GATE = { N: [23, 0, 0, -1], S: [23, 31, 0, 1], W: [0, 15, -1, 0], E: [47, 15, 1, 0] };
    const open = (i) => made.land[i] && !made.core[i] && !RR.LEGEND[made.rows[(i / N) | 0][i % N]]?.solid;
    const end = (region, side) => {
      const o = RR.regionOrigin(region), [gx, gy, dx, dy] = GATE[side];
      const x0 = o.tx + gx + dx * 3, y0 = o.ty + gy + dy * 3;
      for (let r = 0; r < 10; r++) for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) if (x >= 0 && y >= 0 && x < N && y < N && open(y * N + x)) return y * N + x;
      return -1;
    };
    const leg = (a, b) => { // breadth-first, four ways (no cutting past the corners of trees)
      const prev = new Int32Array(N * N).fill(-1), q = [a];
      prev[a] = a;
      for (let h = 0; h < q.length && prev[b] < 0; h++) {
        const i = q[h], x = i % N, y = (i / N) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, j = ny * N + nx;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N || prev[j] >= 0 || !open(j)) continue;
          prev[j] = i; q.push(j);
        }
      }
      if (prev[b] < 0) return [];
      const tiles = [];
      for (let i = b; i !== a; i = prev[i]) tiles.push(i);
      return tiles.reverse();
    };
    const ends = def.route.map(([r, s]) => end(r, s)).filter((i) => i >= 0);
    let tiles = ends.length ? [ends[0]] : [];
    for (let k = 1; k < ends.length; k++) tiles = tiles.concat(leg(ends[k - 1], ends[k]));
    const out = [];
    tiles.forEach((i, k) => { if (k % 2 === 0 || k === tiles.length - 1) out.push({ x: (i % N) * T + 8, y: ((i / N) | 0) * T + 8 }); });
    return (this._paths[id] = out);
  },

  // Where the walker is now when nobody watches: back and forth along the road at SPEED, by the clock.
  simAt(id, now = Date.now()) {
    const path = this.path(id);
    if (path.length < 2) return path[0] ? { x: path[0].x, y: path[0].y, i: 0, dir: 1 } : null;
    const seg = path.map((p, i) => (i ? Phaser.Math.Distance.Between(path[i - 1].x, path[i - 1].y, p.x, p.y) : 0));
    const len = seg.reduce((s, v) => s + v, 0), offset = (id.length * 7919) % 1000 / 1000; // each boss starts somewhere else
    let d = ((now / 1000) * this.SPEED + offset * len * 2) % (len * 2);
    const dir = d > len ? -1 : 1;
    if (d > len) d = len * 2 - d;
    for (let i = 1; i < path.length; i++) {
      if (d <= seg[i]) { const k = seg[i] ? d / seg[i] : 0, a = path[i - 1], b = path[i]; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, i: dir > 0 ? i : i - 1, dir }; }
      d -= seg[i];
    }
    const l = path[path.length - 1];
    return { x: l.x, y: l.y, i: path.length - 1, dir: -1 };
  },

  all(scene = RR.UIKit?.gameScene?.()) {
    return Object.entries(RR.WORLD_BOSSES).map(([id, d]) => {
      const live = scene?.worldBosses?.[id];
      const at = live?.active && !live.dead ? live : this.simAt(id);
      return { id, name: d.name, x: at?.x, y: at?.y, alive: this.alive(id), live: !!(live?.active && !live.dead) };
    }).filter((b) => b.x != null);
  },
  near(x, y, r = 900) { return this.all().filter((b) => b.alive && Phaser.Math.Distance.Between(x, y, b.x, b.y) < r); },

  spawn(scene, id, at) {
    const e = RR.spawnEnemy(scene, id, at.x, at.y, { wb: id, pathI: at.i, pathDir: at.dir, tier: Math.max(2, RR.tierAt(scene, at.x, at.y)) });
    if (!e) return null;
    e.setTint?.(RR.WORLD_BOSSES[id].tint);
    scene.worldBosses[id] = e;
    return e;
  },

  // Killed by anyone: mark it, pay out, and tell the bounties.
  killed(e, scene) {
    const id = e.type, def = RR.WORLD_BOSSES[id];
    if (!def) return;
    this.S().dead[id] = Date.now();
    e.killedFlag = true;
    RR.bus.emit('boss:end', { enemy: e, name: def.name, killed: true });
    RR.Loot.dropGold(scene, e.x, e.y, Phaser.Math.Between(...def.gold));
    RR.Loot.drop(scene, e.x, e.y, { entries: [['@gear', 1]], rolls: 2, rarityBonus: 2 });
    if (RR.ITEMS[def.trophy] && !RR.Inventory.has?.(def.trophy)) RR.Loot.spawn(scene, e.x, e.y, def.trophy, { delay: 300 });
    RR.bus.emit('toast', { text: `${def.name} has fallen`, color: 0xffd34a, icon: 'ui/icon_quest' });
    RR.bus.emit('worldboss:killed', { id, name: def.name });
  },
};

// Each world boss is its base foe made bigger and far tougher.
Object.entries(RR.WORLD_BOSSES).forEach(([id, w]) => {
  const base = RR.ENEMY_TYPES[w.base];
  if (!base) { console.warn('world boss without its base type', id, w.base); delete RR.WORLD_BOSSES[id]; return; }
  let Cls = null;
  RR.ENEMY_TYPES[id] = {
    ...base, name: w.name, boss: true, alwaysElite: false, bestiary: false, hidden: true,
    hp: Math.round(base.hp * w.hp), dmg: base.dmg * w.dmg, poise: (base.poise ?? 20) * 3, scale: (base.scale ?? 1) * w.scale,
    aggro: 140, leash: 360, staggerMs: 900,
    cls: () => Cls || (Cls = RR.worldBossClass(base.cls ? base.cls() : RR.Enemy)),
  };
});

RR.bus.on('enemy:killed', ({ enemy, scene }) => { if (enemy && RR.WORLD_BOSSES[enemy.type]) RR.WorldBosses.killed(enemy, scene); });

// Out in the open world only: take shape when near, fade back into the road when far.
RR.addWorldPlugin({
  name: 'world-bosses',
  create(scene) { scene.worldBosses = {}; scene._wbAt = 0; },
  update(scene, time) {
    if (scene.scene.key !== 'World' || time < scene._wbAt || !scene.player) return;
    scene._wbAt = time + 500;
    const p = scene.player, W = RR.WorldBosses;
    Object.keys(RR.WORLD_BOSSES).forEach((id) => {
      const live = scene.worldBosses[id];
      if (live && (!live.active || live.dead)) delete scene.worldBosses[id];
      if (scene.worldBosses[id]) {
        if (!live.engaged && Phaser.Math.Distance.Between(p.x, p.y, live.x, live.y) > W.FAR) { live.destroy(); delete scene.worldBosses[id]; }
        return;
      }
      if (!W.alive(id)) return;
      const at = W.simAt(id);
      if (at && Phaser.Math.Distance.Between(p.x, p.y, at.x, at.y) < W.NEAR) W.spawn(scene, id, at);
    });
  },
  shutdown(scene) { scene.worldBosses = {}; },
});
