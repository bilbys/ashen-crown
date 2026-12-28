// The Empyrean at work (part three, Act VI): the way up, the gates between the three lands, and what is new up there.
// v0.33: the lands are in daylight. Their sheets come from assets/empyrean/ (tools/make-empyrean-art.js); the old dark
// sheets in assets/dungeon/sky_* and sky/backdrop, sky/underside are left on disk but no longer used.
//   the way up   after Vael a column of light stands in Lantern Square (and where he fell): "Climb the light"
//   open sky     foes cannot cross it; you can, and you fall: health lost, and you wake on the last firm stone
//                you stood on. A dodge roll carries you over a gap of one or two tiles.
//   wind         on the isles and the throne: streaks warn you, then a gust pushes you for a few seconds.
//                Brace with a shield (hold block) and it barely moves you.
//   lightning    in the citadel it goes to tall metal: a ring marks the rod, then the bolt falls. It burns foes as well.
//   beacons      three on the isles hold the citadel gate shut. Light one and the storm sends its keepers.
// Saved in RR.ns('sky') = {beacons: {west, east, north}}. Maps: src/world/_sky_maps.js. Foes: src/entities/*_sky.js.
// Flags: sky_seen_<land>, sky_beacon_<id>, sky_beacons, sky_done (Solenne is dead). Events: sky:beacon {id, left}, sky:fall {}
(() => {
const T = RR.TILE, MAPS = RR.SkyMaps, flags = () => RR.Cond.flags();
const GOLD = 0xffe08a, STORM = 0x8ab0ff, PALE = '#e8ecf2', RED = '#d04030';
const dead = (type) => !!RR.state.world?.bossesKilled?.[type];

const K = RR.Sky = {
  BEAM: { region: 'hollowmere', tx: 28, ty: 19 },
  FALL: { pct: 0.14, flat: 6 },
  WIND: { calm: [5200, 8200], warn: 1300, blow: 2400, push: 58, brace: 0.2 },
  BOLT: { every: 2600, boss: 1500, warn: 1100, r: 30, dmg: 20, range: 230 },
  KEEPERS: { west: ['sky_harpy', 'sky_harpy', 'sky_warden'], east: ['sky_warden', 'sky_golem', 'sky_harpy'], north: ['sky_golem', 'sky_harpy', 'sky_warden'] },
  WINDY: { sky_isles: 1, sky_throne: 0.7 },
  GATES: {
    sky_isles: { node: 'gate', to: 'sky_citadel', shut: () => { const n = K.beaconsLeft(); return n ? `${n} beacon${n > 1 ? 's' : ''} still dark` : null; } },
    sky_citadel: { node: 'gate', to: 'sky_throne', shut: () => (dead('sky_tempest') ? null : 'The Tempest Warden holds it') },
  },

  S() { const s = RR.ns('sky', { beacons: {} }); s.beacons = s.beacons || {}; return s; },
  open: () => !!flags().under_done,
  beaconsLeft() { const b = this.S().beacons; return ['west', 'east', 'north'].filter((k) => !b[k]).length; },
  isLand: (id) => !!MAPS.PLANS[id],
  voidAt(scene, x, y) { return (scene.world.rows[Math.floor(y / T)] || '')[Math.floor(x / T)] === 'ѵ'; },

  // ---------------------------------------------------------------- the way up
  beam(scene, x, y) {
    const s = scene.add.sprite(x, y + 6, 'sky/beam').setOrigin(0.5, 1).setDepth(y + 6).setBlendMode(Phaser.BlendModes.ADD);
    s.noShadow = true;
    if (scene.anims.exists('sky/beam')) s.play('sky/beam');
    RR.Lights.add(scene, { x, y: y - 20 }, { radius: 80, color: GOLD, intensity: 0.9, flicker: 'magic' });
    const at = scene.add.zone(x, y, 16, 16);
    at.active = true;
    RR.Interact.add(scene, at, { label: 'Climb the light', range: 28, onUse: () => RR.enterDungeon(scene, 'sky_isles', K.beamPoint()) });
    return s;
  },
  beamPoint() { const o = RR.regionOrigin(this.BEAM.region); return o && { x: (o.tx + this.BEAM.tx) * T + 8, y: (o.ty + this.BEAM.ty + 1) * T + 8 }; },
  above(scene) {
    if (scene._skyBeam || !this.open()) return;
    if (scene.scene.key === 'World') {
      const o = RR.regionOrigin(this.BEAM.region);
      if (!o) return;
      scene._skyBeam = this.beam(scene, (o.tx + this.BEAM.tx) * T + 8, (o.ty + this.BEAM.ty) * T + 8);
    } else if (scene.dungeonId === 'uw_deep' && RR.state.world?.bossesKilled?.uw_vael) { // where Vael fell
      const n = RR.UnderMaps.node('uw_deep', 'sun');
      scene._skyBeam = this.beam(scene, n.tx * T + 8, (n.ty + 3) * T + 8);
    }
  },

  // ---------------------------------------------------------------- up there
  create(scene) {
    scene._sky = null; scene._skyBeam = null;
    if (!scene.isDungeon || !this.isLand(scene.dungeonId)) { this.above(scene); return; }
    const id = scene.dungeonId, m = MAPS.get(id), rows = scene.world.rows, at = ([tx, ty]) => ({ x: tx * T + 8, y: ty * T + 8 });
    const p = scene.player;
    const L = scene._sky = { id, safe: { x: p.x, y: p.y }, safeAt: 0, keepers: null, gate: null, rods: [], wind: { state: 0, t: 0, len: 3000, dir: 0 }, bolt: 1200 };
    this.paintSky(scene, rows);
    // you may step off; foes may not
    const col = scene.physics.world.colliders.getActive().find((c) => c.object1 === p && c.object2 === scene.world.layer);
    if (col) col.processCallback = (pl, tile) => rows[tile.y]?.[tile.x] !== 'ѵ';
    scene._foePlaces = m.foes.map((f) => ({ ...f, ...at([f.tx, f.ty]) })); // all of them first: groups form where a foe stands alone (RR.Packs)
    scene._foePlaces.forEach((f) => RR.mapSpawner(f.type)(scene, f));
    m.rods.forEach(([tx, ty]) => {
      const q = at([tx, ty]), s = scene.add.sprite(q.x, q.y + 6, 'sky/rod', 0).setOrigin(0.5, 1).setDepth(q.y + 6);
      L.rods.push({ ...q, s });
    });
    m.beacons.forEach((k) => this.beacon(scene, L, k, at(m.nodes[k])));
    const G = this.GATES[id];
    if (G) this.gate(scene, L, G, at(m.nodes[G.node]));
    const on = (ev, f) => { RR.bus.on(ev, f); scene.events.once('shutdown', () => RR.bus.off(ev, f)); };
    on('enemy:killed', ({ enemy } = {}) => { if (enemy?.scene === scene) enemy.slain = true; });
    on('boss:end', ({ killed, enemy } = {}) => { if (killed && enemy?.scene === scene) L.gate?.refresh(); });
    L.streaks = scene.add.graphics().setScrollFactor(0).setDepth(1e6 + 2);
    if (!flags()[`sky_seen_${id}`]) { flags()[`sky_seen_${id}`] = true; RR.Quests?.evaluateAll?.(); }
  },

  // The sky under everything, the rock under the isles' edges, and the bridges.
  paintSky(scene, rows) {
    const cam = scene.cameras.main, W = rows[0].length, H = rows.length;
    cam.setBackgroundColor(0x86c4f2);
    const back = scene.add.tileSprite(0, 0, RR.VIEW_W + 2, RR.VIEW_H + 2, 'sky/backdrop').setOrigin(0).setScrollFactor(0).setDepth(-5);
    scene.events.on('update', (time) => back.setTilePosition(cam.scrollX * 0.35 + time * 0.004, cam.scrollY * 0.35));
    const layer = scene.world.layer;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rows[y][x] === 'ѵ') { const t = layer.getTileAt(x, y); if (t) t.visible = false; }
    const key = `sky_paint_${scene.dungeonId}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, W * T, H * T), g = tex.getContext(), under = scene.textures.get('sky/underside').getSourceImage();
    const firm = (x, y) => '@<BNѫ'.includes((rows[y] || '')[x] || 'ѵ');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = rows[y][x];
      if (ch === 'ѫ') { // planks across, a chain on each side
        g.fillStyle = '#3a2a20'; g.fillRect(x * T, y * T, T, T);
        for (let i = 0; i < 4; i++) { g.fillStyle = (x + y + i) % 3 ? '#7a5a40' : '#6a4a34'; g.fillRect(x * T + 1, y * T + i * 4 + 1, T - 2, 3); }
        if (!firm(x, y - 1)) { g.fillStyle = '#8a90a8'; g.fillRect(x * T, y * T, T, 1); }
        if (!firm(x, y + 1)) { g.fillStyle = '#8a90a8'; g.fillRect(x * T, y * T + T - 1, T, 1); }
        if (!firm(x - 1, y)) { g.fillStyle = '#8a90a8'; g.fillRect(x * T, y * T, 1, T); }
        if (!firm(x + 1, y)) { g.fillStyle = '#8a90a8'; g.fillRect(x * T + T - 1, y * T, 1, T); }
      } else if (ch === 'ѵ' && firm(x, y - 1) && rows[y - 1][x] !== 'ѫ') { // rock hangs under the edge
        g.drawImage(under, ((x * 7 + y * 3) % 4) * 16, 0, 16, 32, x * T, y * T, 16, 32);
      }
    }
    tex.refresh();
    scene.add.image(0, 0, key).setOrigin(0).setDepth(0.56);
  },

  gate(scene, L, G, p) {
    const s = scene.add.image(p.x, p.y + 8, 'sky/gate').setOrigin(0.5, 1).setDepth(p.y + 8);
    const l = RR.Lights.add(scene, { x: p.x, y: p.y - 22 }, { radius: 70, color: STORM, intensity: 0.3, flicker: 'magic' });
    const zone = scene.add.zone(p.x, p.y, 16, 16);
    zone.active = true;
    L.gate = { refresh: () => { const a = G.shut() ? 0.35 : 1; s.setAlpha(a); l.intensity = a; } };
    L.gate.refresh();
    RR.Interact.add(scene, zone, {
      label: () => G.shut() || 'Go on', range: 30,
      onUse: () => {
        const why = G.shut();
        if (why) { RR.worldMessage(scene, p.x, p.y - 50, why, RED); return; }
        RR.enterDungeon(scene, G.to, scene.returnTo);
      },
    });
  },

  beacon(scene, L, k, p) {
    const s = scene.add.sprite(p.x, p.y + 8, 'sky/beacon', 0).setOrigin(0.5, 1).setDepth(p.y + 8);
    const lit = () => { s.setFrame(1); RR.Lights.add(scene, { x: p.x, y: p.y - 24 }, { radius: 90, color: GOLD, intensity: 1, flicker: 'fire' }); };
    if (this.S().beacons[k]) { lit(); return; }
    RR.Interact.add(scene, s, {
      label: 'Light the beacon', range: 30, enabled: () => !this.S().beacons[k] && !L.keepers,
      onUse: () => {
        RR.FX.shake(scene, 0.004, 300);
        RR.worldMessage(scene, p.x, p.y - 44, 'The storm sends its keepers', RED);
        const types = this.KEEPERS[k], list = types.map((type, i) => {
          const a = (i / types.length) * Math.PI * 2 + 0.4, q = { x: p.x + Math.cos(a) * 44, y: p.y + Math.sin(a) * 34 };
          const spot = RR.openAt(scene, q.x, q.y) && !this.voidAt(scene, q.x, q.y) ? q : RR.Respawn.openTileNear(scene, p.x, p.y) || p;
          RR.playOnce(scene, 'fx/shadow_portal', spot.x, spot.y - 4, { fps: 10, tint: STORM });
          const e = RR.spawnEnemy(scene, type, spot.x, spot.y, { elite: i === 0 });
          if (e) { e.target = scene.player; e.setState('chase'); }
          return e;
        }).filter(Boolean);
        L.keepers = { list, done: () => {
          this.S().beacons[k] = true;
          lit();
          const left = this.beaconsLeft();
          RR.FX.ring(scene, p.x, p.y - 16, { r0: 6, r1: 90, color: GOLD, ms: 700 });
          RR.worldMessage(scene, p.x, p.y - 44, left ? `The beacon burns. ${left} still dark` : 'The last beacon burns. The citadel gate is open', PALE);
          flags()[`sky_beacon_${k}`] = true;
          if (!left) { flags().sky_beacons = true; L.gate?.refresh(); }
          RR.Quests?.evaluateAll?.();
          RR.bus.emit('sky:beacon', { id: k, left });
          RR.Save?.requestSave?.();
        } };
      },
    });
  },

  // Over the edge: a short fall, then you wake on the last firm stone.
  fall(scene, L) {
    const p = scene.player;
    p.falling = true;
    p.cancelAction?.();
    p.setVelocity(0, 0);
    RR.bus.emit('sky:fall', {});
    const sx = p.scaleX, sy = p.scaleY;
    scene.tweens.add({
      targets: p, scaleX: sx * 0.25, scaleY: sy * 0.25, alpha: 0, y: p.y + 20, duration: 520, ease: 'Quad.easeIn',
      onComplete: () => {
        if (!p.active) return;
        p.setScale(sx, sy).setAlpha(1);
        p.body.reset(L.safe.x, L.safe.y);
        p.falling = false;
        scene.cameras.main.flash(260, 220, 230, 255);
        p.hurt(Math.round(p.maxHp * this.FALL.pct) + this.FALL.flat, null, { dot: true, kind: 'hazard' });
        if (p.state !== 'dead') { p.iframesUntil = scene.time.now + 900; RR.worldMessage(scene, p.x, p.y - 30, 'The wind throws you back', PALE); }
      },
    });
  },

  update(scene, time, delta) {
    const L = scene._sky;
    if (!L) { if (!scene._skyBeam && this.open()) this.above(scene); return; }
    const p = scene.player;
    if (!p?.active || p.state === 'dead') return;
    if (L.keepers && L.keepers.list.every((e) => !e.active || e.dead)) { const k = L.keepers; L.keepers = null; if (k.list.every((e) => e.slain)) k.done(); }
    if (p.falling) return;
    const fx = p.body.center.x, fy = p.body.bottom - 2;
    if (this.voidAt(scene, fx, fy) && p.state !== 'roll') { this.fall(scene, L); return; }
    if (time > L.safeAt) { // remember firm stone with stone all round it
      L.safeAt = time + 250;
      const tx = Math.floor(fx / T), ty = Math.floor(fy / T), rows = scene.world.rows;
      let ok = true;
      for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if (!'@BN'.includes(rows[ty + j]?.[tx + i] || 'ѵ')) { ok = false; break; }
      if (ok) L.safe = { x: tx * T + 8, y: ty * T + 8 };
    }
    this.wind(scene, L, delta);
    if (L.rods.length) this.lightning(scene, L, delta);
  },

  wind(scene, L, delta) {
    const k = this.WINDY[L.id], W = L.wind, p = scene.player, g = L.streaks;
    if (!k) return;
    W.t += delta;
    if (W.t >= W.len) {
      W.t = 0;
      W.state = (W.state + 1) % 3;
      if (W.state === 0) W.len = Phaser.Math.Between(...this.WIND.calm);
      if (W.state === 1) { W.len = this.WIND.warn; W.dir = Math.round(Math.random() * 8) * (Math.PI / 4); }
      if (W.state === 2) W.len = this.WIND.blow;
    }
    g.clear();
    if (!W.state) return;
    const c = Math.cos(W.dir), s = Math.sin(W.dir), n = RR.FX.lowFx?.() ? 8 : 16, sp = W.state === 2 ? 0.45 : 0.25;
    g.lineStyle(1, 0xdce6f2, W.state === 2 ? 0.5 : 0.25);
    for (let i = 0; i < n; i++) {
      const r = (i * 97) % RR.VIEW_H, q = ((W.t * sp + i * 131) % (RR.VIEW_W + 80)) - 40, l = W.state === 2 ? 22 : 12;
      const x = RR.VIEW_W / 2 + c * (q - RR.VIEW_W / 2) - s * (r - RR.VIEW_H / 2), y = RR.VIEW_H / 2 + s * (q - RR.VIEW_W / 2) + c * (r - RR.VIEW_H / 2);
      g.lineBetween(x, y, x + c * l, y + s * l);
    }
    if (W.state === 2 && p.state !== 'roll') {
      const f = this.WIND.push * k * (p.state === 'block' ? this.WIND.brace : 1);
      p.body.velocity.x += c * f; p.body.velocity.y += s * f;
    }
  },

  lightning(scene, L, delta) {
    const B = this.BOLT, p = scene.player, bossUp = !!RR.Travel?.inBossFight?.(scene);
    L.bolt -= delta;
    if (L.bolt > 0) return;
    L.bolt = bossUp ? B.boss : B.every;
    const near = L.rods.filter((r) => !r.busy && Math.hypot(r.x - p.x, r.y - p.y) < B.range);
    if (!near.length) return;
    const r = near[Math.floor(Math.random() * near.length)];
    r.busy = true; r.s.setFrame(1);
    RR.Telegraph.circle(scene, r.x, r.y, B.r, B.warn);
    scene.time.delayedCall(B.warn, () => {
      if (!RR.FX.alive(scene)) return;
      r.busy = false; r.s.setFrame(0);
      RR.playOnce(scene, 'sky/bolt', r.x, r.y + 8, { fps: 14, depth: r.y + 40, blend: Phaser.BlendModes.ADD })?.setOrigin(0.5, 1);
      RR.FX.screenFlash?.(scene, 0xe0ecff, 0.15, 160);
      RR.FX.shake(scene, 0.004, 160);
      const inside = (o) => Math.hypot(o.x - r.x, (o.y - r.y) / 0.75) < B.r;
      if (p.state !== 'dead' && !p.falling && inside(p) && !p.isInvulnerable()) p.hurt(B.dmg, null, { knock: 140, angle: Math.atan2(p.y - r.y, p.x - r.x), kind: 'hazard' });
      RR.Combat.enemiesNear(scene, r.x, r.y, B.r).forEach((e) => {
        if (e.boss || !inside(e)) return;
        e.hp = Math.max(0, e.hp - B.dmg * 2);
        RR.FX.damageNumber(scene, e.x, e.y - 14, B.dmg * 2, { color: STORM });
        if (e.hp <= 0) e.die(true);
      });
    });
  },
};

// The three lands as dungeons. They are left by the stairs at the start, back to the light in Lantern Square.
const land = (id, o) => {
  RR.dungeons[id] = { tier: 4, packs: { chance: 0.45, max: 4, lone: 4 }, exit: { region: K.BEAM.region, x: K.BEAM.tx, y: K.BEAM.ty + 1 }, get map() { return MAPS.get(id).map; }, ...o };
};
land('sky_isles', { name: 'The Hanging Isles', danger: 5, ambient: 'snow', darkness: 0.02, grade: { gain: [1.04, 1.03, 1], sat: 1.05 } });
land('sky_citadel', { name: 'The Storm Citadel', danger: 5.5, ambient: 'snow', darkness: 0.1, grade: { gain: [1, 1, 1.04], sat: 1 } });
land('sky_throne', { name: 'The Sun Throne', danger: 6, ambient: 'snow', darkness: 0.03, grade: { gain: [1.06, 1.03, 0.97], sat: 1.05 } });
// the daylight sheets stand in for the old ones
(() => {
  const A = RR.ASSETS || {}, use = (to, from) => { if (A[from]) A[to] = A[from]; };
  [['isles', 'sky_isles'], ['citadel', 'sky_citadel'], ['throne', 'sky_throne']].forEach(([a, d]) => ['walls', 'floor', 'pillar'].forEach((n) => use(`dungeon/${d}/${n}`, `empyrean/${a}/${n}`)));
  use('sky/backdrop', 'empyrean/backdrop'); use('sky/underside', 'empyrean/underside');
})();
Object.assign(RR.ANIM_FPS, { 'sky/beam': 6, 'sky/bolt': 14 });
Object.assign(RR.STRIPS, { 'sky/beam': 4, 'sky/rod': 2, 'sky/beacon': 2, 'sky/bolt': 4 });

RR.addWorldPlugin({ name: 'sky', create: (s) => K.create(s), update: (s, t, d) => K.update(s, t, d) });
})();
