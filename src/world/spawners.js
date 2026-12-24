// Default spawners. Later files (entities/, items/, npcs/...) may replace any of these.
RR.spawners.bonfire = (scene, s) => {
  const fire = scene.add.sprite(s.x, s.y, 'props/bonfire').setOrigin(0.5, 0.75).play('props/bonfire');
  fire.setDepth(s.y);
  scene.add.particles(s.x, s.y - 6, 'fx/ember', {
    speedY: { min: -30, max: -12 }, speedX: { min: -6, max: 6 },
    lifespan: { min: 600, max: 1400 }, frequency: 90, maxAliveParticles: 20,
    alpha: { start: 1, end: 0 }, scale: { start: 1, end: 0.5 },
  }).setDepth(s.y + 1);
  return fire; // its light and the pool on the ground come from lighting.js / atmosphere.js
};

RR.spawners.skeleton = (scene, s) => {
  const e = new RR.Skeleton(scene, s.x, s.y);
  scene.enemies.add(e);
  return e;
};

// ---------------------------------------------------------------- weather (ATMOS team)
// Each region has a climate: a weighted list of weathers that follow each other every minute or two.
//   RR.Weather.kind / .cur    the weather now, and its blended strengths (rain, snow, ash, ember, spore, fog, gloom, wind: 0..1)
//   RR.Weather.wind           -1..1 sideways wind with gusts (negative blows left); foliage may sway with it
//   RR.Weather.set(kind, ms)  force a weather (testing, story moments)
//   events: 'weather:change' {kind, region, scene}, 'weather:thunder' {scene}
// A region file may set `climate: [[kind, weight], ...]` to replace its entry below.
RR.Weather = {
  KINDS: {
    clear: { wind: 0.15 },
    overcast: { gloom: 0.1, wind: 0.35 },
    mist: { fog: 0.45, wind: 0.1 },
    fog: { fog: 1, gloom: 0.03, wind: 0.12 },
    drizzle: { rain: 0.35, fog: 0.15, gloom: 0.06, wind: 0.25 },
    rain: { rain: 0.75, fog: 0.2, gloom: 0.12, wind: 0.4 },
    storm: { rain: 1, fog: 0.15, gloom: 0.2, wind: 0.9, bolts: 1 },
    flurry: { snow: 0.35, wind: 0.2 },
    snow: { snow: 0.7, fog: 0.15, gloom: 0.04, wind: 0.4 },
    blizzard: { snow: 1, fog: 0.8, gloom: 0.08, wind: 1 },
    ashfall: { ash: 0.6, wind: 0.2 },
    ashgust: { ash: 1, ember: 0.5, fog: 0.15, gloom: 0.08, wind: 0.9 },
    embers: { ember: 0.6, ash: 0.2, wind: 0.25 },
    emberstorm: { ember: 1, ash: 0.6, gloom: 0.1, wind: 1, bolts: 0.5 },
  },
  CLIMATES: { // the first entry is the region's usual weather, seen on the first visit
    hollowmere: [['ashfall', 3], ['clear', 3], ['mist', 2], ['drizzle', 2]],
    ashen_wood: [['embers', 3], ['ashfall', 2], ['ashgust', 2], ['mist', 1]],
    weeping_fen: [['fog', 3], ['mist', 2], ['drizzle', 2], ['rain', 1]],
    bone_fields: [['storm', 2], ['overcast', 2], ['rain', 2], ['ashfall', 1]],
    frostfang: [['blizzard', 2], ['snow', 3], ['flurry', 2]],
    blackspire: [['storm', 2], ['emberstorm', 3], ['embers', 2]],
    sunken_coast: [['rain', 3], ['drizzle', 2], ['mist', 2], ['storm', 1]],
    elder_downs: [['fog', 2], ['mist', 2], ['clear', 2], ['ashfall', 1]],
  },
  HEAVY: new Set(['storm', 'rain', 'blizzard', 'ashgust', 'emberstorm', 'overcast']),
  KEYS: ['rain', 'snow', 'ash', 'ember', 'spore', 'firefly', 'fog', 'gloom', 'wind', 'bolts'],
  kind: 'clear', cur: { rain: 0, snow: 0, ash: 0, ember: 0, spore: 0, firefly: 0, fog: 0, gloom: 0, wind: 0, bolts: 0 }, wind: 0,
  now: {}, // region id -> {kind, until}: a short visit indoors does not change the weather
  climate(id, region) {
    const list = region.climate || this.CLIMATES[id] || [[this.KINDS[region.weather] ? region.weather : 'clear', 1]];
    return RR.Shards ? RR.Shards.climate(id, list) : list; // clear skies once its crown-shards are broken
  },
  pick(id, region, avoid) {
    let list = this.climate(id, region).filter(([k]) => k !== avoid && this.KINDS[k]);
    if (!list.length) return avoid || 'clear';
    if (RR.Atmos.dawnReturned()) list = list.map(([k, w]) => [k, this.HEAVY.has(k) ? w * 0.3 : w]).concat(avoid === 'clear' ? [] : [['clear', 3]]);
    let r = Math.random() * list.reduce((a, [, w]) => a + w, 0);
    return (list.find(([, w]) => (r -= w) <= 0) || list[0])[0];
  },
  span: () => Phaser.Math.Between(60000, 140000),
  set(kind, ms = 120000) { if (this.KINDS[kind] && this.region) this.now[this.region] = { kind, until: Date.now() + ms }; },
};

// Falling things are Blitter bobs on a wrapping field in front of the camera: a fixed number, no emitters, and they
// slide past as you walk (par = how closely they follow the ground).
RR.WEATHER_LAYERS = [
  { of: 'rain', key: 'atmos/rain_far', n: 70, par: 0.8, vx: -45, vy: 310, a: 0.8 },
  { of: 'rain', key: 'atmos/rain_near', n: 50, par: 1.1, vx: -100, vy: 400, a: 0.75 },
  { of: 'rain', key: 'atmos/rain_storm', n: 44, par: 1.3, vx: -240, vy: 450, a: 0.7, from: 0.8 }, // only in the heaviest rain
  { of: 'snow', key: 'fx/snow', n: 90, par: 0.8, vx: 0, vy: 24, a: 0.75, sway: 7, gust: 110 },
  { of: 'snow', key: 'atmos/snow_big', n: 46, par: 1.15, vx: 0, vy: 40, a: 0.85, sway: 11, gust: 190 },
  { of: 'ash', key: 'fx/ash', n: 60, par: 0.85, vx: -3, vy: 11, a: 0.7, sway: 8, gust: 90 },
  { of: 'ash', key: 'atmos/ash_big', n: 24, par: 1.15, vx: -5, vy: 18, a: 0.75, sway: 14, gust: 160 },
  { of: 'ember', key: 'fx/ember', n: 46, par: 0.9, vx: 0, vy: -13, a: 0.9, sway: 6, gust: 100, glow: true },
  { of: 'ember', key: 'atmos/ember_big', n: 16, par: 1.15, vx: 0, vy: -22, a: 0.9, sway: 10, gust: 180, glow: true },
  { of: 'spore', key: 'fx/spore', n: 40, par: 1, vx: 0, vy: -2, a: 0.7, sway: 12, gust: 20, glow: true },
  { of: 'firefly', key: 'fx/firefly', n: 26, par: 1, vx: 3, vy: -1.5, a: 0.9, sway: 18, gust: 12, glow: true }, // v1.3: the green lands at dusk
];

RR.addWorldPlugin({
  name: 'weather',
  create(scene) {
    const W = RR.VIEW_W, H = RR.VIEW_H;
    const wx = scene.weather = { kind: null, layers: [], fog: [], splashes: [], puddles: [], wet: 0, calm: 1, boltAt: Infinity, glintAt: 0, splashAt: 0, first: true };
    if (scene.isInterior) return;
    RR.WEATHER_LAYERS.forEach((def) => {
      const blit = scene.add.blitter(0, 0, def.key).setScrollFactor(0).setDepth(1e6).setVisible(false);
      const bobs = [];
      for (let i = 0; i < def.n; i++) {
        const b = blit.create(0, 0);
        b.px = Math.random() * (W + 48); b.py = Math.random() * (H + 48); b.seed = Math.random() * 6.28; b.k = 0.8 + Math.random() * 0.4;
        bobs.push(b);
      }
      wx.layers.push({ def, blit, bobs });
    });
    const fog = (key, alpha, speed, par) => {
      const f = scene.add.tileSprite(0, 0, W, H, key).setOrigin(0).setScrollFactor(0).setDepth(899500).setTileScale(2).setAlpha(0).setVisible(false);
      wx.fog.push(Object.assign(f, { maxA: alpha, speed, par, ox: Math.random() * 256 }));
    };
    fog('fx/fog', 0.2, 0.006, 1);
    fog('atmos/fog_bank', 0.34, 0.011, 1.15); // the rolling bank: comes and goes
    wx.flash = scene.add.rectangle(0, 0, W, H, 0xb8ccff, 1).setOrigin(0).setScrollFactor(0).setDepth(899600).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setVisible(false);
    if (scene.scene.key === 'World') {
      for (let i = 0; i < 24; i++) wx.splashes.push(scene.add.sprite(0, 0, 'atmos/rain_splash', 0).setDepth(5.6).setVisible(false).on('animationcomplete', function () { this.setVisible(false); }));
      for (let i = 0; i < 12; i++) wx.puddles.push(scene.add.image(0, 0, 'atmos/puddle_a').setDepth(5).setVisible(false));
    }
    const wet = new Set(['~', 'w', ';', 'E', 'e']);
    scene._wet = (tx, ty) => wet.has((scene.world.rows[ty] || '')[tx]);
    const onRegion = ({ id, region, scene: s }) => { if (s === scene) { wx.id = id; wx.region = region || {}; RR.Weather.region = id; } };
    RR.bus.on('region:enter', onRegion);
    scene.events.once('shutdown', () => RR.bus.off('region:enter', onRegion));
  },

  update(scene, time, delta) {
    const wx = scene.weather, WX = RR.Weather, cur = WX.cur;
    if (!wx || !wx.region || scene.isInterior) return;
    const W = RR.VIEW_W, H = RR.VIEW_H, low = RR.lowFx(), dt = Math.min(delta, 100), cam = scene.cameras.main;
    const outdoors = scene.scene.key === 'World';

    // ---- which weather, and the blend towards it
    let now = WX.now[wx.id];
    if (!now || (outdoors && Date.now() > now.until)) {
      const kind = now ? WX.pick(wx.id, wx.region, now.kind) : RR.Atmos.dawnReturned() ? WX.pick(wx.id, wx.region) : WX.climate(wx.id, wx.region)[0][0];
      now = WX.now[wx.id] = { kind, until: Date.now() + WX.span() };
    }
    if (wx.kind !== now.kind || wx.kindFor !== wx.id) {
      wx.kind = WX.kind = now.kind; wx.kindFor = wx.id;
      RR.bus.emit('weather:change', { kind: now.kind, region: wx.id, scene });
    }
    const want = WX.KINDS[now.kind], amb = wx.region.ambient, ease = wx.first ? 1 : 1 - Math.exp(-dt / 2600);
    wx.first = false;
    WX.KEYS.forEach((k) => {
      let v = want[k] || 0;
      if ((k === amb || (Array.isArray(amb) && amb.includes(k))) && cur.rain < 0.5) v = Math.max(v, 0.35); // the region's own drifting motes never quite stop
      cur[k] += (v - cur[k]) * ease;
    });
    const gust = Math.max(0, Math.sin(time * 0.00045) + 0.7 * Math.sin(time * 0.00113 + 1) + 0.25 * Math.sin(time * 0.0031));
    WX.wind = -cur.wind * Math.min(1, 0.35 + 0.55 * gust);

    // thinner weather while something hunts the player nearby, so attacks stay easy to read
    const p = scene.player;
    const fight = scene.enemies.getChildren().some((e) => e.active && !e.dead && !e.ally && !['idle', 'wander', 'return'].includes(e.state) && Math.abs(e.x - p.x) < 170 && Math.abs(e.y - p.y) < 120);
    wx.calm += ((fight ? 0.5 : 1) - wx.calm) * (1 - Math.exp(-dt / 500));

    // ---- falling things
    const FW = W + 48, FH = H + 48, s = dt / 1000;
    wx.layers.forEach(({ def, blit, bobs }) => {
      let v = cur[def.of];
      if (def.from) v = (v - def.from) / (1 - def.from);
      const count = v < 0.02 ? 0 : Math.ceil(bobs.length * Math.min(1, v) * (low ? 0.5 : 1));
      blit.setVisible(count > 0);
      if (!count) return;
      const dx = (def.vx + (def.gust || 0) * WX.wind) * s, dy = def.vy * s, a = def.a * wx.calm;
      for (let i = 0; i < bobs.length; i++) {
        const b = bobs[i];
        if (i >= count) { b.visible = false; continue; }
        b.px += dx * b.k; b.py += dy * b.k;
        const sway = def.sway ? Math.sin(time * 0.0011 + b.seed) * def.sway : 0;
        b.x = Math.round(Phaser.Math.Wrap(b.px + sway - cam.scrollX * def.par, 0, FW) - 24);
        b.y = Math.round(Phaser.Math.Wrap(b.py - cam.scrollY * def.par, 0, FH) - 24);
        b.alpha = def.glow ? a * (0.55 + 0.45 * Math.sin(time * 0.005 + b.seed * 5)) : a;
        b.visible = true;
      }
    });

    // ---- fog: a thin veil, and banks that roll through
    wx.fog.forEach((f, i) => {
      const roll = i ? 0.45 + 0.55 * Math.sin(time * 0.00016 + 1.2) : 1;
      const a = low && i ? 0 : f.maxA * cur.fog * Math.max(0, roll) * (0.4 + 0.6 * wx.calm) * (low ? 0.7 : 1);
      f.setVisible(a > 0.01);
      if (a <= 0.01) return;
      f.setAlpha(a).setTint(cur.snow > 0.3 ? 0xe4eeff : cur.ash > 0.5 ? 0x8a7468 : 0x9aa8a0);
      f.ox += dt * f.speed * (1 + cur.wind * 5);
      f.tilePositionX = Math.round(f.ox + cam.scrollX * f.par / 2);
      f.tilePositionY = Math.round(cam.scrollY * f.par / 2 + Math.sin(time * 0.0001 + i) * 10);
    });

    if (outdoors) this.ground(scene, wx, time, dt, low);
    this.lightning(scene, wx, time, low);

    // ---- glints on open water
    if (time > wx.glintAt && !low) {
      wx.glintAt = time + 140;
      const T = RR.TILE;
      for (let tries = 0; tries < 6; tries++) {
        const tx = Math.floor((cam.scrollX + Math.random() * W) / T), ty = Math.floor((cam.scrollY + Math.random() * H) / T);
        if (!scene._wet(tx, ty)) continue;
        const g = RR.playOnce(scene, 'fx/water_glint', tx * T + 2 + Math.random() * 12, ty * T + 2 + Math.random() * 12, { fps: 8, depth: 2, blend: Phaser.BlendModes.ADD });
        if (g) g.setAlpha(0.7);
        break;
      }
    }
  },

  // Puddles fill while it rains and dry up after; drops splash on the ground and ring on water.
  ground(scene, wx, time, dt, low) {
    const rain = RR.Weather.cur.rain, cam = scene.cameras.main, T = RR.TILE, H = RR.Atmos.hash;
    wx.wet = Phaser.Math.Clamp(wx.wet + dt * (rain > 0.2 ? rain / 14000 : -1 / 30000), 0, 1);
    const open = (tx, ty) => { const d = RR.LEGEND[(scene.world.rows[ty] || '')[tx]]; return !!d && !d.solid && !d.spawn; };
    let n = 0;
    if (wx.wet > 0.03) {
      const C = 5, cx1 = Math.floor((cam.scrollX + RR.VIEW_W) / T / C), cy1 = Math.floor((cam.scrollY + RR.VIEW_H) / T / C); // at most one puddle per 5x5 tiles
      for (let cy = Math.floor(cam.scrollY / T / C); cy <= cy1; cy++) for (let cx = Math.floor(cam.scrollX / T / C); cx <= cx1; cx++) {
        if (n >= wx.puddles.length || H(cx, cy, 21) > 0.4) continue;
        const tx = cx * C + 1 + Math.floor(H(cx, cy, 22) * 3), ty = cy * C + 1 + Math.floor(H(cx, cy, 23) * 3);
        if (!open(tx, ty) || !open(tx - 1, ty) || !open(tx + 1, ty) || scene._wet(tx, ty)) continue;
        const key = H(cx, cy, 24) < 0.5 ? 'atmos/puddle_a' : 'atmos/puddle_b', img = wx.puddles[n++];
        if (img.texture.key !== key) img.setTexture(key);
        img.setPosition(tx * T + 8, ty * T + 8).setAlpha(wx.wet * 0.85).setVisible(true);
      }
    }
    const shown = n;
    for (; n < wx.puddles.length; n++) if (wx.puddles[n].visible) wx.puddles[n].setVisible(false);
    if (rain < 0.1 || time < wx.splashAt) return;
    wx.splashAt = time + (low ? 90 : 45) / rain;
    const spr = wx.splashes.find((o) => !o.visible);
    if (!spr) return;
    let x = cam.scrollX + Math.random() * RR.VIEW_W, y = cam.scrollY + Math.random() * RR.VIEW_H, ring = false;
    if (shown && Math.random() < 0.3) {
      const q = wx.puddles[Math.floor(Math.random() * shown)];
      x = q.x + (Math.random() - 0.5) * 10; y = q.y + (Math.random() - 0.5) * 3; ring = true;
    } else {
      const tx = Math.floor(x / T), ty = Math.floor(y / T);
      ring = scene._wet(tx, ty);
      if (!ring && !open(tx, ty)) return;
    }
    spr.setPosition(Math.round(x), Math.round(y)).setAlpha(0.8).setVisible(true).play({ key: ring ? 'atmos/puddle_ring' : 'atmos/rain_splash', repeat: 0 });
  },

  // A bolt: the strike itself, a light at its foot, a cold wash over the picture, the darkness lifted for a moment.
  lightning(scene, wx, time, low) {
    const bolts = RR.Weather.cur.bolts;
    if (bolts < 0.3) wx.boltAt = Infinity;
    else if (wx.boltAt === Infinity) wx.boltAt = time + Phaser.Math.Between(4000, 9000);
    if (wx.flash.visible) {
      wx.flash.alpha -= 0.0016 * Math.min(50, scene.game.loop.delta);
      if (wx.flash.alpha <= 0.01) wx.flash.setAlpha(0).setVisible(false);
    }
    if (time < wx.boltAt) return;
    wx.boltAt = time + Phaser.Math.Between(8000, 18000) / bolts;
    const cam = scene.cameras.main;
    RR.Lights.flash(scene, 90);
    wx.flash.setAlpha(low ? 0.1 : 0.2).setVisible(true);
    if (!low) {
      const x = cam.scrollX + Phaser.Math.Between(40, RR.VIEW_W - 40), y = cam.scrollY + Phaser.Math.Between(40, RR.VIEW_H - 60);
      RR.playOnce(scene, 'fx/lightning_strike', x, y, { scale: 2, depth: 1e6 - 1, fps: 16 });
      const l = RR.Lights.add(scene, { x, y: y + 28 }, { radius: 130, color: 0x9ab8ff, intensity: 1 });
      scene.time.delayedCall(260, () => l.destroy());
    }
    RR.bus.emit('weather:thunder', { scene });
  },
  shutdown(scene) { scene.weather = null; },
});
Object.assign(RR.ANIM_FPS, { 'atmos/rain_splash': 16, 'atmos/puddle_ring': 11 });
