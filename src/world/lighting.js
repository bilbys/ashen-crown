// Lighting and the day/night clock (ATMOS team). Weather is in spawners.js, the colour grade and light pools in atmosphere.js.
//   RR.Lights.add(scene, targetOrXY, {radius, color, intensity, flicker: 'fire'|'magic'|null}) -> {destroy(), set(opts)}
//   RR.Lights.flash(scene, ms)  briefly lifts the darkness (lightning, big explosions)
//   RR.TimeOfDay.phase ('dawn'|'day'|'dusk'|'night'), .t (0..1 of a 12 min day), .set(t)
// Darkness = one half-resolution RenderTexture over the screen; every light erases a soft hole in it
// shaped by assets/fx/light_mask.png (edit it to change the light shape; RR.Atmos.maskKey dithers it). Works in WebGL and Canvas.
// Enemies (more so while winding up an attack), NPCs and pickups get a faint hole of their own so they stay readable at night.
// Regions may set `darkness` (extra alpha).
RR.lowFx = () => RR.LOW_FX || !!RR.Settings?.get?.().lowFx;

// ---------------------------------------------------------------- time of day
RR.TimeOfDay = {
  DAY_MS: 12 * 60 * 1000,
  phase: 'day',
  // keyframes: t, darkness alpha, darkness colour
  KEYS: [
    [0.0, 0.74, 0x070c24], [0.2, 0.74, 0x070c24], [0.27, 0.42, 0x2a1a34], [0.34, 0.13, 0x0c0a14],
    [0.66, 0.13, 0x0c0a14], [0.74, 0.42, 0x32140e], [0.82, 0.74, 0x070c24], [1.0, 0.74, 0x070c24],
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
    // a light that moves with something glows; a fixed one paints a pool on the ground instead (atmosphere.js)
    if (l.color != null && target && target.scene && scene.game.renderer.type === Phaser.WEBGL && !RR.lowFx() && !opts.noGlow) {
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
    scene._flashUntil = -1e9;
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
    const A = RR.Atmos;
    const region = RR.regions[scene.currentRegion] || RR.dungeons[scene.currentRegion] || {};
    let { alpha, color } = scene.isDungeon ? { alpha: region.darkness ?? 0.86, color: 0x05040a } : RR.TimeOfDay.sample();
    if (!scene.isDungeon) {
      alpha += (region.darkness || 0) + (RR.Weather?.cur.gloom || 0) * (1 - alpha);
      if (A.dawnReturned()) alpha *= 0.82;
      // ease over region borders and weather changes
      scene._dark = scene._dark == null ? alpha : scene._dark + (alpha - scene._dark) * Math.min(1, delta / 900);
      alpha = Math.min(0.84, scene._dark);
    } else if (RR.dungeons[scene.dungeonId]?.biomeAt) { // a land of biomes: ease over their seams too
      scene._dark = scene._dark == null ? alpha : scene._dark + (alpha - scene._dark) * Math.min(1, delta / 900);
      alpha = scene._dark;
    }
    scene._darkA = alpha;
    const lit = time - scene._flashUntil; // a flash lifts the dark at once and lets it settle back
    if (lit < 260) alpha *= lit < 0 ? 0.15 : 0.15 + 0.85 * (lit / 260);
    // player torch: wider at night, barely needed by day; a lantern in the off hand (playerLight.lantern, set by the player) widens it
    if (scene.playerLight) { const L = scene.playerLight.lantern || 0; scene.playerLight.radius = (58 + alpha * 40) * (1 + 0.45 * L); scene.playerLight.intensity = 0.5 + alpha * 0.3 + 0.12 * L; }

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
      rt.stamp(A.maskKey(scene, l._r), undefined, Math.round((l._x - vx) / 2), Math.round((l._y - vy) / 2), { alpha: Math.min(1, l.intensity), erase: true });
    }
    if (alpha < 0.3) return;
    let left = 14;
    const reveal = (o, r, a) => {
      if (left <= 0 || o.x < vx - r || o.x > vx + RR.VIEW_W + r || o.y < vy - r || o.y > vy + RR.VIEW_H + r) return;
      left--;
      rt.stamp(A.maskKey(scene, r), undefined, Math.round((o.x - vx) / 2), Math.round((o.y - 4 - vy) / 2), { alpha: a, erase: true });
    };
    (scene.enemies?.getChildren() || []).forEach((e) => {
      if (!e.active || e.dead || !e.visible || e.alpha < 0.3) return;
      const tell = e.teles && e.teles.length;
      reveal(e, tell ? 76 : e.boss ? 60 : 34, tell ? 0.75 : 0.42);
    });
    (scene.loot || []).forEach((pk) => { if (pk.spr?.active) reveal(pk.spr, 28, 0.5); });
    (scene.npcs || []).forEach((c) => { if (c.active) reveal(c, 34, 0.35); });
  },
  shutdown(scene) { scene._lights = null; scene.darkness = null; scene._dark = null; },
});
