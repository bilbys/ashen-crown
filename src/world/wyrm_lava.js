// Lava of the Wyrmspine and the Lava Forge (WYRM team). Map characters (RR.LEGEND in src/world/regions/wyrmspine.js):
//   л  lava        solid and always molten
//   т  tide A      crust you can walk on at low tide. It glows and cracks for CYCLE.warn ms before the fire comes up
//   у  tide B      the same, half a cycle later
//   к  з  sluices  molten and solid until their bellows are worked (RR.WyrmLava.open), then cold stone for good
//   ю  bars        solid until the Wyrm of the Blue Fire is dead
// The map tiles only carry the collision. What you see is drawn here: a still layer (depth 0.58) and moving layers (0.6)
// with ragged edges, built from assets/wyrm/lava_flow.png (a 64x64 pattern, 6 frames). One light covers a block of tiles.
RR.Wyrm = {
  // Saved choices and machines of this region. bellows: {west, east}, lift: the chain lift in the forge runs.
  S() { const s = RR.ns('wyrm', { bellows: {}, lift: false }); s.bellows = s.bellows || {}; return s; },
  flag(k, v) { const f = RR.Cond.flags(); if (v !== undefined) f[k] = v; return f[k]; },
  wyrmDead: () => !!RR.state.world?.bossesKilled?.wyrm_blue_fire,
};
RR.WyrmLava = {
  CYCLE: { low: 5200, warn: 1300, high: 2600 },
  DMG: 15,        // per burn, every TICK ms, before the Wyrmscale bonus
  TICK: 550,
  BLOCK: [7, 6],  // tiles covered by one light
  MOLTEN: 'лтукз',
  BASE: ['lava', 'lava_crust', 'lava_sluice', 'forge_bars'],
  BASE_OF: { л: 0, т: 1, у: 1, к: 2, з: 2, ю: 3 },

  // 0 = safe, 0..1 = warning, 2 = high. group: 'т' | 'у'
  tide(scene, group) {
    const { low, warn, high } = this.CYCLE, all = low + warn + high;
    const t = (scene.time.now + (group === 'у' ? all / 2 : 0)) % all;
    return t < low ? 0 : t < low + warn ? Math.max(0.01, (t - low) / warn) : 2;
  },
  isOpen(ch) {
    const b = RR.Wyrm.S().bellows;
    return ch === 'к' ? !!b.west : ch === 'з' ? !!b.east : ch === 'ю' ? RR.Wyrm.wyrmDead() : false;
  },

  // Tilesets: 16 columns (cells of the 4x4 pattern) x 16 rows (open sides: N1 E2 S4 W8), one canvas per frame.
  textures(scene) {
    const T = scene.textures, keys = [0, 1, 2, 3, 4, 5].map((f) => `wyrm_lava_${f}`);
    if (!T.exists('wyrm/lava_flow')) return null;
    if (!T.exists('wyrm_lava_base')) {
      const c = T.createCanvas('wyrm_lava_base', 64, 16), g = c.getContext();
      this.BASE.forEach((n, i) => { if (T.exists(`wyrm/${n}`)) g.drawImage(T.get(`wyrm/${n}`).getSourceImage(), i * 16, 0); });
      c.refresh();
    }
    if (T.exists(keys[5])) return keys;
    const src = T.get('wyrm/lava_flow').getSourceImage(), h = (x, s) => RR.Terrain.hash(x, s, 71);
    keys.forEach((key, f) => {
      const c = T.createCanvas(key, 256, 256), g = c.getContext();
      for (let m = 0; m < 16; m++) for (let k = 0; k < 16; k++) {
        const x = k * 16, y = m * 16;
        g.drawImage(src, f * 64 + (k % 4) * 16, (k >> 2) * 16, 16, 16, x, y, 16, 16);
        // the bank: a ragged rim of black rock, then a line of white heat
        const px = (i, d, col) => { g.fillStyle = col; return (side) => (side === 1 ? g.fillRect(x + i, y + d, 1, 1) : side === 2 ? g.fillRect(x + 15 - d, y + i, 1, 1) : side === 4 ? g.fillRect(x + i, y + 15 - d, 1, 1) : g.fillRect(x + d, y + i, 1, 1)); };
        [4, 8, 2, 1].forEach((side) => {
          if (!(m & side)) return;
          for (let i = 0; i < 16; i++) {
            const w = (side === 1 ? 3 : 1) + (h((i >> 1) + k * 8, side) < 0.45 ? 1 : 0);
            for (let d = 0; d < w; d++) px(i, d, d === w - 1 ? '#3a1410' : '#120e14')(side);
            px(i, w, (i + f) % 5 ? '#ffa52e' : '#ffe07a')(side);
          }
        });
      }
      c.refresh();
    });
    return keys;
  },

  create(scene) {
    scene._wyrmLava = null;
    if (!scene.world?.rows || !scene.player) return;
    const T = RR.TILE, inForge = scene.isDungeon;
    if (inForge ? scene.dungeonId !== 'lava_forge' && !RR.dungeons[scene.dungeonId]?.lava : scene.scene.key !== 'World') return; // lava: true on a dungeon gives it molten ground (л)
    const o = inForge ? { tx: 0, ty: 0 } : RR.regionOrigin('wyrmspine');
    if (!o) return;
    const W = inForge ? scene.world.width : RR.WORLD.regionW, H = inForge ? scene.world.height : RR.WORLD.regionH;
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '' : (scene.world.rows[o.ty + y] || '')[o.tx + x] || '');
    const keys = this.textures(scene);
    if (!keys) return;
    const L = scene._wyrmLava = { o, W, H, at, keys, frame: 0, layers: {}, lights: {}, hot: [], nextFrame: 0, nextTick: 0, nextBubble: 0, bubbles: [] };
    const blank = () => Array.from({ length: H }, () => Array(W).fill(-1));
    const add = (data, set, size, depth) => {
      const map = scene.make.tilemap({ data, tileWidth: T, tileHeight: T }), ts = map.addTilesetImage(set, set, T, T, 0, 0);
      return { map, ts, layer: map.createLayer(0, ts, o.tx * T, o.ty * T).setDepth(depth) };
    };
    const base = blank(), chars = {};
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = at(x, y);
      if (this.BASE_OF[ch] === undefined) continue;
      if (!(ch === 'ю' && this.isOpen(ch))) base[y][x] = this.BASE_OF[ch];
      if (!this.MOLTEN.includes(ch)) continue;
      const data = chars[ch] = chars[ch] || blank();
      const open = (dx, dy) => { const n = at(x + dx, y + dy); return n && !this.MOLTEN.includes(n); };
      data[y][x] = ((open(0, -1) ? 1 : 0) + (open(1, 0) ? 2 : 0) + (open(0, 1) ? 4 : 0) + (open(-1, 0) ? 8 : 0)) * 16 + (y % 4) * 4 + (x % 4);
      if (ch === 'л') L.hot.push([x, y]);
    }
    L.base = add(base, 'wyrm_lava_base', 64, 0.58);
    Object.entries(chars).forEach(([ch, data]) => {
      const l = L.layers[ch] = add(data, keys[0], 256, 0.6);
      if (ch !== 'л') l.layer.setAlpha(0);
      this.light(scene, L, ch, data);
    });
    'кзю'.split('').forEach((ch) => { if (this.isOpen(ch)) this.setSolid(scene, ch, false); else L.layers[ch]?.layer.setAlpha(1); });
    for (let i = 0; i < (RR.lowFx() ? 2 : 6); i++) L.bubbles.push(scene.add.sprite(0, 0, 'wyrm/lava_bubble', 0).setDepth(0.62).setVisible(false));
    const onEnd = ({ enemy, killed } = {}) => { if (killed && enemy?.type === 'wyrm_blue_fire') scene.time.delayedCall(2500, () => this.open(scene, 'ю')); };
    RR.bus.on('boss:end', onEnd);
    scene.events.once('shutdown', () => { RR.bus.off('boss:end', onEnd); scene._wyrmLava = null; });
  },

  // One light in the middle of each block of tiles.
  light(scene, L, ch, data) {
    const [bw, bh] = this.BLOCK, T = RR.TILE, blocks = {};
    data.forEach((row, y) => row.forEach((v, x) => {
      if (v < 0) return;
      const b = blocks[`${Math.floor(x / bw)},${Math.floor(y / bh)}`] = blocks[`${Math.floor(x / bw)},${Math.floor(y / bh)}`] || { x: 0, y: 0, n: 0 };
      b.x += x; b.y += y; b.n++;
    }));
    L.lights[ch] = Object.values(blocks).filter((b) => b.n > 2).map((b) => RR.Lights.add(scene, { x: (L.o.tx + b.x / b.n + 0.5) * T, y: (L.o.ty + b.y / b.n + 0.5) * T }, {
      radius: 46 + Math.min(30, b.n * 1.4), color: 0xff7a2a, intensity: ch === 'л' ? 0.75 : 0, flicker: 'magic', noGlow: true,
    }));
  },

  setSolid(scene, ch, solid) {
    const L = scene._wyrmLava, layer = scene.world.layer;
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      if (L.at(x, y) !== ch) continue;
      const t = layer.getTileAt(L.o.tx + x, L.o.ty + y);
      t?.setCollision(solid, solid, solid, solid, false);
      if (ch === 'ю' && !solid) L.base.layer.removeTileAt(x, y);
    }
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) if (L.at(x, y) === ch) layer.calculateFacesAt?.(L.o.tx + x, L.o.ty + y);
  },
  // Cools a sluice or lifts the bars, with a little ceremony. The state itself is saved by whoever calls this.
  open(scene, ch) {
    const L = scene._wyrmLava;
    if (!L || !RR.FX.alive(scene)) return;
    this.setSolid(scene, ch, false);
    const l = L.layers[ch];
    if (l) scene.tweens.add({ targets: l.layer, alpha: 0, duration: 1600 });
    (L.lights[ch] || []).forEach((li) => scene.tweens.add({ targets: li, intensity: 0, duration: 1600 }));
    RR.FX.shake(scene, 0.006, 700);
    RR.bus.emit('wyrm:opened', { what: ch === 'к' ? 'west' : ch === 'з' ? 'east' : 'bars' });
  },

  update(scene, time, delta) {
    const L = scene._wyrmLava, p = scene.player, T = RR.TILE;
    if (!L || !p) return;
    const v = scene.cameras.main.worldView, x0 = L.o.tx * T, y0 = L.o.ty * T;
    if (v.right < x0 || v.x > x0 + L.W * T || v.bottom < y0 || v.y > y0 + L.H * T) return;
    if (time >= L.nextFrame) {
      L.nextFrame = time + 190;
      L.frame = (L.frame + 1) % L.keys.length;
      const tex = scene.textures.get(L.keys[L.frame]);
      Object.values(L.layers).forEach((l) => l.ts.setImage(tex));
    }
    ['т', 'у'].forEach((g) => {
      const l = L.layers[g];
      if (!l) return;
      const s = this.tide(scene, g);
      const want = s === 2 ? 1 : s > 0 ? 0.15 + s * 0.3 + Math.sin(time / 60) * 0.12 : 0;
      l.layer.setAlpha(Phaser.Math.Linear(l.layer.alpha, want, Math.min(1, delta / 110)));
      (L.lights[g] || []).forEach((li) => { li.intensity = l.layer.alpha * 0.75; });
    });
    // standing in it
    const tx = Math.floor(p.x / T) - L.o.tx, ty = Math.floor((p.y + 1) / T) - L.o.ty, ch = L.at(tx, ty);
    if ((ch === 'т' || ch === 'у') && this.tide(scene, ch) === 2 && time >= L.nextTick && p.state !== 'dead' && !p.isInvulnerable()) {
      L.nextTick = time + this.TICK;
      const ctx = { dmg: this.DMG, player: p };
      RR.bus.emit('wyrm:lava_burn', ctx); // the Wyrmscale bonus lowers ctx.dmg
      p.hurt(ctx.dmg, null, { knock: 0 });
      if (p.state !== 'dead') RR.Combat.applyStatus(p, 'burn', { dps: ctx.dmg * 0.25, duration: 1500 });
      RR.FX.burst(scene, p.x, p.y, 'fx/ember', { count: 8, speed: 50, life: 500, blend: Phaser.BlendModes.ADD });
    }
    if (time >= L.nextBubble && L.hot.length) {
      L.nextBubble = time + (RR.lowFx() ? 900 : 260);
      const b = L.bubbles.find((q) => !q.visible);
      for (let i = 0; b && i < 8; i++) {
        const [x, y] = L.hot[Math.floor(Math.random() * L.hot.length)], X = x0 + x * T + 8, Y = y0 + y * T + 8;
        if (!v.contains(X, Y)) continue;
        b.setPosition(X + Phaser.Math.Between(-4, 4), Y + Phaser.Math.Between(-3, 3)).setVisible(true);
        if (scene.anims.exists('wyrm/lava_bubble')) b.play({ key: 'wyrm/lava_bubble', repeat: 0 }).once('animationcomplete', () => b.setVisible(false));
        else b.setVisible(false);
        break;
      }
    }
  },
};
RR.ANIM_FPS['wyrm/lava_bubble'] = 7;
RR.ANIM_FPS['wyrm/pool_blue'] = 8;

// The art of the new ground tiles lives with the region: the shared tile set needs a plain copy of each name.
if (RR.ASSETS) {
  const own = { basalt: 'tiles/wyrmspine/basalt', lava: 'wyrm/lava', lava_crust: 'wyrm/lava_crust', lava_sluice: 'wyrm/lava_sluice', forge_bars: 'wyrm/forge_bars' };
  Object.entries(own).forEach(([t, k]) => { if (!RR.ASSETS[`tiles/${t}`] && RR.ASSETS[k]) RR.ASSETS[`tiles/${t}`] = RR.ASSETS[k]; });
}
if (RR.Terrain?.GROUND) {
  ['basalt', 'lava', 'lava_crust', 'lava_sluice'].forEach((t) => { RR.Terrain.GROUND[t] = 'basalt'; });
  if (RR.Terrain.ORDER && !RR.Terrain.ORDER.includes('basalt')) RR.Terrain.ORDER.push('basalt');
}

RR.addWorldPlugin({ name: 'wyrm_lava', create: (s) => RR.WyrmLava.create(s), update: (s, t, d) => RR.WyrmLava.update(s, t, d) });
