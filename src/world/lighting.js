// Lighting, day/night and weather (WORLD team).
//   RR.Lights.add(scene, targetOrXY, {radius, color, intensity, flicker: 'fire'|'magic'|null}) -> {destroy(), set(opts)}
//   RR.Lights.flash(scene, ms)  briefly lifts the darkness (lightning, big explosions)
//   RR.TimeOfDay.phase ('dawn'|'day'|'dusk'|'night'), .t (0..1 of a 12 min day), .set(t)
// Darkness = one half-resolution RenderTexture over the screen; every light erases a soft hole in it
// with assets/fx/light_mask.png (edit it to change the light shape). Works in WebGL and Canvas.
// Regions may set `darkness` (extra alpha) and `weather: 'fog'|'rain'|'storm'|'blizzard'`.
RR.lowFx = () => RR.LOW_FX || !!RR.Settings?.get?.().lowFx;

// ---------------------------------------------------------------- time of day
RR.TimeOfDay = {
  DAY_MS: 12 * 60 * 1000,
  phase: 'day',
  // keyframes: t, darkness alpha, darkness colour
  KEYS: [
    [0.0, 0.8, 0x070a1c], [0.2, 0.8, 0x070a1c], [0.27, 0.5, 0x2a1a2e], [0.34, 0.24, 0x0c0a14],
    [0.66, 0.24, 0x0c0a14], [0.74, 0.52, 0x2e140e], [0.82, 0.8, 0x070a1c], [1.0, 0.8, 0x070a1c],
  ],
  get t() { return RR.ns('world', { time: 0.3 }).time; },
  set(t) { RR.ns('world', { time: 0.3 }).time = ((t % 1) + 1) % 1; this.refresh(); },
  phaseAt(t) { return t < 0.2 ? 'night' : t < 0.3 ? 'dawn' : t < 0.7 ? 'day' : t < 0.8 ? 'dusk' : 'night'; },
  refresh() {
    const p = this.phaseAt(this.t);
    if (p !== this.phase) { this.phase = p; RR.bus.emit('time:phase', { phase: p }); }
  },
  // {alpha, color} of the outdoor darkness right now
  sample() {
    const t = this.t, K = this.KEYS;
    let i = 0;
    while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const [t0, a0, c0] = K[i], [t1, a1, c1] = K[i + 1];
    const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(c0), Phaser.Display.Color.ValueToColor(c1), 100, f * 100);
    return { alpha: a0 + (a1 - a0) * f, color: Phaser.Display.Color.GetColor(c.r, c.g, c.b) };
  },
};
RR.TimeOfDay.phase = RR.TimeOfDay.phaseAt(0.3);

// ---------------------------------------------------------------- lights
const FLICKER = {
  fire: (l, t) => 1 + Math.sin(t * 0.021 + l.seed) * 0.035 + Math.sin(t * 0.057 + l.seed * 3) * 0.025 + (Math.random() - 0.5) * 0.02,
  magic: (l, t) => 1 + Math.sin(t * 0.0028 + l.seed) * 0.07,
};
RR.Lights = {
  MAX: 16,
  list(scene) { return scene._lights || (scene._lights = []); },
  add(scene, target, opts = {}) {
    const l = { target, radius: 48, color: null, intensity: 1, flicker: null, seed: Math.random() * 100, dead: false, ...opts };
    l.set = (o) => { Object.assign(l, o); if (l.glow && o.color != null) l.glow.color.setTo((o.color >> 16) & 255, (o.color >> 8) & 255, o.color & 255); return l; };
    l.destroy = () => { l.dead = true; if (l.glow) { l.glow.destroy(); l.glow = null; } };
    if (l.color != null && scene.game.renderer.type === Phaser.WEBGL && !RR.lowFx() && !opts.noGlow) {
      l.glow = scene.add.pointlight(0, 0, l.color, l.radius * 0.8, 0.1 * l.intensity, 0.06).setDepth(899000);
    }
    if (target && target.once && target.scene) target.once('destroy', () => l.destroy());
    this.list(scene).push(l);
    return l;
  },
  flash(scene, ms = 120) { scene._flashUntil = scene.time.now + ms; },
};

RR.addWorldPlugin({
  name: 'lighting',
  create(scene) {
    const W = RR.VIEW_W / 2, H = RR.VIEW_H / 2;
    scene.darkness = scene.add.renderTexture(0, 0, W, H).setOrigin(0).setScrollFactor(0).setScale(2).setDepth(900000);
    scene._flashUntil = 0;
    scene.playerLight = RR.Lights.add(scene, scene.player, { radius: 70, color: 0xffa060, intensity: 0.5, flicker: 'fire', noGlow: true });
    // bonfires are spawned by COMBAT (or the default spawner): light them by scanning the map spawns
    scene.world.spawns.filter((s) => s.type === 'bonfire').forEach((s) =>
      RR.Lights.add(scene, { x: s.x, y: s.y - 4 }, { radius: 92, color: 0xff7a2a, intensity: 1, flicker: 'fire', noGlow: true }));
    RR.TimeOfDay.refresh();
  },
  update(scene, time, delta) {
    if (scene.scene.key === 'World') { // time only passes outdoors
      const w = RR.ns('world', { time: 0.3 });
      w.time = (w.time + delta / RR.TimeOfDay.DAY_MS) % 1;
      RR.TimeOfDay.refresh();
    }
    const rt = scene.darkness;
    if (!rt) return;
    const region = RR.regions[scene.currentRegion] || RR.dungeons[scene.currentRegion] || {};
    let { alpha, color } = scene.isDungeon ? { alpha: region.darkness ?? 0.86, color: 0x05040a } : RR.TimeOfDay.sample();
    if (!scene.isDungeon) alpha = Math.min(0.92, alpha + (region.darkness || 0));
    if (time < scene._flashUntil) alpha *= 0.15;
    // player torch: wider at night, barely needed by day
    if (scene.playerLight) scene.playerLight.radius = 58 + alpha * 40;

    rt.clear();
    rt.fill(color, alpha);
    const cam = scene.cameras.main;
    const vx = cam.scrollX, vy = cam.scrollY, cx = vx + RR.VIEW_W / 2, cy = vy + RR.VIEW_H / 2;
    const lights = RR.Lights.list(scene);
    for (let i = lights.length - 1; i >= 0; i--) if (lights[i].dead) lights.splice(i, 1);
    const vis = [];
    for (const l of lights) {
      const t = l.target;
      if (!t || (t.active === false)) { if (l.glow) l.glow.setVisible(false); continue; }
      const r = l.radius * (l.flicker ? FLICKER[l.flicker](l, time) : 1);
      const x = t.x + (l.ox || 0), y = t.y + (l.oy || 0);
      if (l.glow) { l.glow.setPosition(x, y).setVisible(true); l.glow.radius = r * 0.8; }
      if (x + r < vx || x - r > vx + RR.VIEW_W || y + r < vy || y - r > vy + RR.VIEW_H) continue;
      l._r = r; l._x = x; l._y = y; l._d = Math.abs(x - cx) + Math.abs(y - cy);
      vis.push(l);
    }
    if (vis.length > RR.Lights.MAX) vis.sort((a, b) => a._d - b._d).length = RR.Lights.MAX;
    for (const l of vis) {
      rt.stamp('fx/light_mask', undefined, (l._x - vx) / 2, (l._y - vy) / 2, { scale: l._r / 64, alpha: Math.min(1, l.intensity), erase: true });
    }
  },
  shutdown(scene) { scene._lights = null; scene.darkness = null; },
});

// ---------------------------------------------------------------- weather + water shimmer
RR.addWorldPlugin({
  name: 'weather',
  create(scene) {
    const W = RR.VIEW_W, H = RR.VIEW_H, low = RR.lowFx();
    const fogLayer = (alpha, speed, scale) => {
      const f = scene.add.tileSprite(0, 0, W, H, 'fx/fog').setOrigin(0).setScrollFactor(0).setDepth(899500).setAlpha(0);
      f.setTileScale(scale); f.maxAlpha = alpha; f.speed = speed;
      return f;
    };
    const wx = scene.weather = { fog: [], rain: null, lightning: false, nextBolt: 0, kind: null, glintAt: 0 };
    if (!low) {
      wx.fog = [fogLayer(0.3, 0.004, 2), fogLayer(0.2, 0.009, 3)];
      wx.rain = scene.add.particles(0, 0, 'fx/rain', {
        x: { min: -60, max: W + 20 }, y: -8, speedY: { min: 300, max: 380 }, speedX: { min: -70, max: -50 },
        lifespan: 900, frequency: 10, quantity: 2, maxAliveParticles: 160, alpha: { start: 0.45, end: 0.15 }, emitting: false,
      }).setScrollFactor(0).setDepth(1e6);
    }
    // water-ish tiles for the shimmer
    const wet = new Set(['~', 'w', ';', 'E', 'e']);
    scene._wet = (tx, ty) => wet.has((scene.world.rows[ty] || '')[tx]);

    const apply = (region) => {
      const k = region.weather || null;
      wx.kind = k;
      const fogOn = k === 'fog' || k === 'blizzard';
      wx.fog.forEach((f) => {
        f.setTint(k === 'blizzard' ? 0xe8f0ff : 0x9aa8a0);
        scene.tweens.add({ targets: f, alpha: fogOn ? f.maxAlpha * (k === 'blizzard' ? 1.3 : 1) : 0, duration: 2000 });
      });
      if (wx.rain) { if (k === 'rain' || k === 'storm') wx.rain.start(); else wx.rain.stop(); }
      wx.lightning = k === 'storm';
      wx.nextBolt = scene.time.now + Phaser.Math.Between(4000, 9000);
    };
    const onRegion = ({ region, scene: s }) => { if (s === scene) apply(region); };
    RR.bus.on('region:enter', onRegion);
    scene.events.once('shutdown', () => RR.bus.off('region:enter', onRegion));
  },
  update(scene, time) {
    const wx = scene.weather;
    if (!wx) return;
    const cam = scene.cameras.main;
    wx.fog.forEach((f, i) => {
      if (!f.alpha) return;
      const drift = wx.kind === 'blizzard' ? 6 : 1;
      f.tilePositionX = cam.scrollX * (0.6 + i * 0.3) / f.tileScaleX + time * f.speed * drift;
      f.tilePositionY = cam.scrollY * (0.6 + i * 0.3) / f.tileScaleY + time * f.speed * 0.3 * drift;
    });
    if (wx.lightning && time > wx.nextBolt) {
      wx.nextBolt = time + Phaser.Math.Between(8000, 20000);
      RR.Lights.flash(scene, 90);
      scene.time.delayedCall(180, () => RR.Lights.flash(scene, 60));
      if (!RR.lowFx()) {
        const x = cam.scrollX + Phaser.Math.Between(40, RR.VIEW_W - 40), y = cam.scrollY + Phaser.Math.Between(40, RR.VIEW_H - 60);
        RR.playOnce(scene, 'fx/lightning_strike', x, y, { scale: 2, depth: 1e6 - 1, fps: 16 });
      }
      RR.bus.emit('weather:thunder', { scene });
    }
    // water shimmer: occasional glints on visible water tiles
    if (time > wx.glintAt && !RR.lowFx()) {
      wx.glintAt = time + 140;
      const T = RR.TILE;
      for (let tries = 0; tries < 6; tries++) {
        const tx = Math.floor((cam.scrollX + Math.random() * RR.VIEW_W) / T), ty = Math.floor((cam.scrollY + Math.random() * RR.VIEW_H) / T);
        if (!scene._wet(tx, ty)) continue;
        const g = RR.playOnce(scene, 'fx/water_glint', tx * T + 2 + Math.random() * 12, ty * T + 2 + Math.random() * 12, { fps: 8, depth: 2, blend: Phaser.BlendModes.ADD });
        if (g) g.setAlpha(0.7);
        break;
      }
    }
  },
});
