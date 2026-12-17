// Secrets (REALM): hidden rooms and stashes in the overworld, dungeons and interiors.
//   G  fake wall: drawn as the wall around it, but walkable; it thins to half alpha while the player stands in it.
//   Q  cracked wall: solid until a heavy attack lands next to it, then it crumbles for good.
//   !  hidden cache: a faint glint, only noticed up close; E searches it and drops its loot.
// Map defs (RR.regions / RR.dungeons / RR.interiors) may list `secrets: [{id, name, kind, tx, ty, loot, gold}]`
// (tx, ty: the cache, in that map's own tiles; loot: an item id or a list). Each G/Q/! tile belongs to the nearest
// entry within MATCH tiles; otherwise its id is `<map>:<tx>:<ty>` and its loot is a rare, tier-matched roll.
// Finding any part of a secret emits `secret:found` {id, region} once (region: the map id).
// State: RR.ns('secrets') = {found: {id: true}, broken: {tileKey: true}, looted: {id: [{id, key}]}}.
// API: RR.Secrets.count() (found so far), RR.Secrets.total() (all secrets in every map).
Object.assign(RR.LEGEND, {
  G: { tile: 'rock', spawn: 'fake_wall', ownTile: true },
  Q: { tile: 'rock', solid: true, spawn: 'cracked_wall', ownTile: true },
  '!': { tile: 'grass', spawn: 'secret_cache', ownTile: true },
});
Object.assign(RR.SPAWN_SPRITES, { fake_wall: 'tiles/rock', cracked_wall: 'props/wall_cracks', secret_cache: 'props/secret_cache' });

RR.Secrets = {
  MATCH: 24,     // tiles (Manhattan): how far a G/Q/! may sit from its secrets entry
  BREAK_R: 32,   // px from the player's chest to the cracked tile's centre for a heavy attack to break it
  RARE: { rolls: 2, chance: 1, rarityBonus: 3, entries: [['@gear', 6], ['@set', 1], ['potion_soul', 2], ['rune_stone', 1]] },
  state() { return RR.ns('secrets', { found: {}, broken: {}, looted: {} }); },
  count() { return Object.keys(this.state().found).length; },

  // Every secret id in every map: the declared entries plus unmatched G/Q/! tiles.
  total() {
    if (this._total) return this._total;
    const ids = new Set();
    const scan = (all) => Object.entries(all || {}).forEach(([where, def]) => {
      (def.secrets || []).forEach((s) => ids.add(s.id));
      if (typeof def.map !== 'string') return;
      def.map.replace(/\r/g, '').split('\n').filter((l) => l.length).forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === 'G' || ch === 'Q' || ch === '!') ids.add(this.match(def, where, x, y).id);
      }));
    });
    scan(RR.regions); scan(RR.dungeons); scan(RR.interiors);
    return (this._total = ids.size);
  },

  // The secrets entry for a tile at (lx, ly) of map `def`.
  match(def, where, lx, ly) {
    let best = null, bd = this.MATCH + 1;
    (def.secrets || []).forEach((sec) => { const d = Math.abs(sec.tx - lx) + Math.abs(sec.ty - ly); if (d < bd) { bd = d; best = sec; } });
    return best || { id: `${where}:${lx}:${ly}` };
  },

  // {def, where, ox, oy}: the map a spawn sits in and that map's tile origin in the scene.
  mapOf(scene, s) {
    const key = scene.scene?.key;
    if (key === 'Dungeon') return { def: RR.dungeons[scene.dungeonId] || {}, where: scene.dungeonId, ox: 0, oy: 0 };
    if (key !== 'World') {
      const id = scene.interiorId || scene.sceneData?.id || key;
      return { def: RR.interiors?.[id] || {}, where: id, ox: 0, oy: 0 };
    }
    const where = RR.regionAt(s.x, s.y), { regionW: W, regionH: H, layout } = RR.WORLD;
    const cy = layout.findIndex((row) => row.includes(where)), cx = cy >= 0 ? layout[cy].indexOf(where) : 0;
    return { def: RR.regions[where] || {}, where, ox: cx * W, oy: Math.max(0, cy) * H };
  },
  secretOf(scene, s) {
    const m = this.mapOf(scene, s), lx = s.tx - m.ox, ly = s.ty - m.oy;
    return { sec: this.match(m.def, m.where, lx, ly), where: m.where, key: `${m.where}:${lx},${ly}` };
  },

  reveal(scene, s) {
    const { sec, where } = this.secretOf(scene, s), st = this.state();
    if (st.found[sec.id]) return;
    st.found[sec.id] = true;
    RR.bus.emit('secret:found', { id: sec.id, region: where, name: sec.name });
    RR.bus.emit('toast', { text: sec.name ? `A secret is revealed: ${sec.name}` : 'A secret is revealed…', color: RR.UIKit?.colors?.goldHi });
    if (!RR.lowFx() && scene.textures.exists('fx/blue_ember')) {
      const p = scene.add.particles(s.x, s.y, 'fx/blue_ember', {
        speed: { min: 20, max: 60 }, lifespan: 700, emitting: false, tint: 0xffe070, alpha: { start: 1, end: 0 }, maxAliveParticles: 14,
      }).setDepth(s.y + 30);
      p.explode(14);
      scene.time.delayedCall(900, () => p.destroy());
    }
  },

  // The most common plain (spawn-free) neighbour tile that is solid / walkable, as a map character.
  neighbour(scene, s, solid) {
    const rows = scene.world.rows, n = {};
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const ch = (rows[s.ty + dy] || '')[s.tx + dx], d = ch && RR.LEGEND[ch];
      if (!d || d.spawn || !!d.solid !== solid) continue;
      n[ch] = (n[ch] || 0) + (dx && dy ? 1 : 2);
    }
    const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    if (best) return best[0];
    const key = scene.scene?.key;
    return key === 'Dungeon' ? (solid ? '&' : '@') : key === 'World' ? (solid ? 'R' : '.') : (solid ? '#' : '_');
  },
  paint(scene, s, ch, solid) {
    const t = scene.world.layer.putTileAt(RR.charInfo(ch).index, s.tx, s.ty);
    t.setCollision(solid, solid, solid, solid, false);
    scene.world.layer.calculateFacesAt?.(s.tx, s.ty);
  },

  // Cache loot: the entry's items (when ITEMS defines them) and gold, else a rare roll for the place's tier.
  drop(scene, x, y, sec) {
    const st = this.state(), out = [], loot = [].concat(sec.loot || []);
    let given = 0;
    loot.forEach((id, i) => {
      if (!RR.ITEMS?.[id]) return;
      const key = `secret:${sec.id}:${i}`;
      RR.Loot?.drop(scene, x, y, id, { persistKey: key, delay: i * 90 });
      out.push({ id, key });
      given++;
    });
    if (!given) RR.Loot?.drop(scene, x, y, this.RARE);
    if (sec.gold) RR.Loot?.drop(scene, x, y, 'gold', { qty: sec.gold, delay: 200 });
    st.looted[sec.id] = out;
    RR.bus.emit('secret:looted', { id: sec.id, x, y });
  },
  // Gear from an opened cache that was never picked up waits where it fell.
  restock(scene, s, sec) {
    const taken = RR.ns('world', { pickupsTaken: {} }).pickupsTaken;
    (this.state().looted[sec.id] || []).forEach((it) => {
      if (!taken[it.key] && RR.ITEMS?.[it.id]) RR.Loot?.spawn?.(scene, s.x + Phaser.Math.Between(-8, 8), s.y + Phaser.Math.Between(-6, 6), it.id, { persistKey: it.key, still: true });
    });
  },

  crumble(scene, w) {
    w.broken = true;
    this.state().broken[w.key] = true;
    this.paint(scene, w.s, w.floor, false);
    w.cracks.destroy();
    scene.add.image(w.s.x, w.s.y, 'props/rubble').setDepth(3);
    RR.FX?.shake?.(scene, 0.006, 220);
    RR.FX?.hitstop?.(scene, 40);
    const low = RR.lowFx();
    if (scene.textures.exists('props/rubble_chunk')) {
      const p = scene.add.particles(w.s.x, w.s.y, 'props/rubble_chunk', {
        speed: { min: 30, max: 110 }, gravityY: 260, lifespan: { min: 400, max: 800 }, rotate: { min: 0, max: 360 },
        emitting: false, maxAliveParticles: low ? 8 : 24,
      }).setDepth(w.s.y + 20);
      p.explode(low ? 8 : 20);
      scene.time.delayedCall(1000, () => p.destroy());
    }
    if (scene.textures.exists('secrets/dust_puff')) RR.playOnce(scene, 'secrets/dust_puff', w.s.x, w.s.y, { fps: 12, depth: w.s.y + 21 });
    RR.bus.emit('secret:wall_broken', { x: w.s.x, y: w.s.y });
    this.reveal(scene, w.s);
  },

  open(scene, c) {
    if (c.opened) return;
    c.opened = true;
    c.img.setTint(0x807870);
    RR.Interact.remove(c.img);
    this.reveal(scene, c.s);
    this.drop(scene, c.s.x, c.s.y, c.sec);
  },
};

// G: fake wall.
RR.spawners.fake_wall = (scene, s) => {
  const wall = RR.Secrets.neighbour(scene, s, true);
  RR.Secrets.paint(scene, s, RR.Secrets.neighbour(scene, s, false), false);
  const img = scene.add.image(s.x, s.y, 'tiles/' + RR.charInfo(wall).def.tile).setDepth(s.y + 8); // covers the player while inside
  (scene._fakeWalls = scene._fakeWalls || []).push({ s, img });
  return img;
};

// Q: cracked wall (heavy attacks break it).
RR.spawners.cracked_wall = (scene, s) => {
  const S = RR.Secrets, { key } = S.secretOf(scene, s), floor = S.neighbour(scene, s, false);
  const w = { s, key, floor, broken: !!S.state().broken[key] };
  if (w.broken) {
    S.paint(scene, s, floor, false);
    return scene.add.image(s.x, s.y, 'props/rubble').setDepth(3);
  }
  S.paint(scene, s, S.neighbour(scene, s, true), true);
  w.cracks = scene.add.image(s.x, s.y, 'props/wall_cracks').setDepth(4);
  (scene._crackedWalls = scene._crackedWalls || []).push(w);
  return w.cracks;
};

// !: hidden cache (E to search).
RR.spawners.secret_cache = (scene, s) => {
  const S = RR.Secrets, { sec } = S.secretOf(scene, s);
  S.paint(scene, s, S.neighbour(scene, s, false), false);
  const img = scene.add.image(s.x, s.y, 'props/secret_cache').setDepth(s.y - 6).setAlpha(0);
  if (S.state().looted[sec.id]) { img.setAlpha(0.5).setTint(0x807870); S.restock(scene, s, sec); return img; }
  const c = { s, img, sec };
  (scene._caches = scene._caches || []).push(c);
  RR.Interact?.add(scene, img, { label: 'Search', range: 20, enabled: () => !c.opened, onUse: () => S.open(scene, c) });
  return img;
};

RR.addWorldPlugin({
  name: 'secrets',
  create(scene) {
    const onSwing = ({ heavy } = {}) => {
      if (!heavy || !scene._crackedWalls?.length || !scene.sys?.isActive()) return;
      // check once the heavy blade is out (the swing's active window)
      scene.time.delayedCall(150, () => {
        const p = scene.player;
        if (!p?.active || !scene._crackedWalls) return;
        scene._crackedWalls.forEach((w) => {
          if (w.broken) return;
          const d = Phaser.Math.Distance.Between(p.x, p.y - 4, w.s.x, w.s.y);
          const off = Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(p.x, p.y - 4, w.s.x, w.s.y) - (p.aimAngle || 0)));
          if (d < RR.Secrets.BREAK_R && (off < 1.75 || d < 14)) RR.Secrets.crumble(scene, w);
        });
      });
    };
    RR.bus.on('player:swing', onSwing);
    scene.events.once('shutdown', () => RR.bus.off('player:swing', onSwing));
  },
  update(scene, time) {
    const p = scene.player;
    if (!p) return;
    (scene._fakeWalls || []).forEach((f) => {
      const dx = Math.abs(p.x - f.s.x), dy = Math.abs(p.y - 4 - f.s.y);
      const target = dx < 14 && dy < 14 ? 0.5 : 1;
      const a = f.img.alpha + (target - f.img.alpha) * 0.2;
      f.img.setAlpha(Math.abs(a - target) < 0.02 ? target : a);
      if (dx < 9 && dy < 9) RR.Secrets.reveal(scene, f.s);
    });
    (scene._caches || []).forEach((c) => {
      if (c.opened) return;
      const d = Phaser.Math.Distance.Between(p.x, p.y, c.s.x, c.s.y);
      c.img.setAlpha(Phaser.Math.Clamp(1 - (d - 24) / 40, 0.12, 0.9));
      if (d < 80 && time > (c.glintAt || 0) && !RR.lowFx()) {
        c.glintAt = time + 1800 + Math.random() * 1500;
        RR.playOnce(scene, 'secrets/glint', c.s.x + Phaser.Math.Between(-4, 4), c.s.y - Phaser.Math.Between(1, 5), { fps: 8, depth: c.s.y + 2 });
      }
    });
  },
  shutdown(scene) { scene._fakeWalls = null; scene._crackedWalls = null; scene._caches = null; },
});
