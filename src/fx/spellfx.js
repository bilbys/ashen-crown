// RR.SpellFX: the look of magic (MAGIC team). Purely visual: spells work without it (every call is guarded).
// Textures come from tools/make-magic-art.js (assets/spells/fx/*). They are prebaked in each school's colours,
// so nothing relies on tinting (Canvas cannot tint). ADD blending glows in WebGL and in Canvas ('lighter').
// Particle counts are capped and halved (or skipped) under RR.LOW_FX / the lowFx setting.
RR.SpellFX = {
  low: () => !!(RR.FX?.lowFx?.() || RR.lowFx?.()),
  alive: (scene) => !!(scene && scene.sys && scene.sys.isActive() && scene.add),
  tex(scene, key, fallback = 'fx/spark') { return scene.textures.exists(key) ? key : scene.textures.exists(fallback) ? fallback : '__WHITE'; },
  color(school) { return RR.SPELL_SCHOOLS?.[school]?.color ?? 0xffffff; },
  ADD: () => Phaser.BlendModes.ADD,

  // Additive halo. opts: {scale, alpha, life (ms; 0 = stays), follow (sprite), depth, grow}
  glow(scene, x, y, school, opts = {}) {
    if (!this.alive(scene)) return null;
    const g = scene.add.image(x, y, this.tex(scene, `spells/fx/glow_${school}`)).setBlendMode(this.ADD())
      .setScale(opts.scale ?? 1).setAlpha(opts.alpha ?? 0.9).setDepth(opts.depth ?? y + 25);
    if (opts.follow) {
      const f = opts.follow, oy = opts.oy ?? 0;
      const sync = () => { if (!f.active || !g.active) return; g.setPosition(f.x, f.y + oy); if (opts.depth == null) g.setDepth(f.depth + 1); };
      scene.events.on('postupdate', sync);
      g.once('destroy', () => scene.events.off('postupdate', sync));
    }
    if (opts.life) scene.tweens.add({ targets: g, alpha: 0, scale: (opts.scale ?? 1) * (opts.grow ?? 1.4), duration: opts.life, ease: 'Quad.out', onComplete: () => g.destroy() });
    return g;
  },

  // Dynamic light in the darkness layer (WORLD's RR.Lights). Returns a handle with destroy(), or null.
  light(scene, target, school, radius = 40, intensity = 0.9, ms = 0) {
    if (!RR.Lights?.add || !this.alive(scene)) return null;
    let l = null;
    try { l = RR.Lights.add(scene, target, { radius, color: this.color(school), intensity, flicker: 'magic' }); } catch (e) { return null; }
    if (ms && l) scene.time.delayedCall(ms, () => l.destroy());
    return l;
  },

  // Particle puff of school motes. opts like RR.FX.burst: {count, speed, life, angle:[a,b], gravity, scale}
  motes(scene, x, y, school, opts = {}) {
    if (!RR.FX?.burst) return null;
    return RR.FX.burst(scene, x, y, this.tex(scene, `spells/fx/mote_${school}`), { count: 8, speed: 50, life: 420, blend: this.ADD(), shrink: 0.2, ...opts });
  },

  // A capped emitter that follows a sprite (projectile trails, auras). Skipped in low FX.
  trail(scene, target, school, cfg = {}) {
    if (this.low() || !this.alive(scene)) return null;
    const em = scene.add.particles(0, 0, this.tex(scene, `spells/fx/mote_${school}`), {
      follow: target, lifespan: 320, frequency: 28, speed: { min: 4, max: 18 }, scale: { start: 1, end: 0.2 },
      alpha: { start: 0.9, end: 0 }, maxAliveParticles: 14, blendMode: this.ADD(), ...cfg,
    });
    em.setDepth(target.depth - 1);
    return em;
  },

  // Rune circle on the ground under a cast.
  sigil(scene, x, y, school, opts = {}) {
    const key = `spells/fx/sigil_${school}`;
    if (!this.alive(scene) || !scene.textures.exists(key)) return null;
    const s = scene.add.sprite(x, y, key, 0).setDepth(opts.depth ?? 4).setBlendMode(this.ADD()).setScale(opts.scale ?? 1).setAlpha(0);
    if (scene.anims.exists(key)) s.play({ key, frameRate: 12 });
    const life = opts.life ?? 420;
    scene.tweens.add({ targets: s, alpha: opts.alpha ?? 0.9, duration: 80 });
    scene.tweens.add({ targets: s, alpha: 0, scale: (opts.scale ?? 1) * 1.15, delay: life - 180, duration: 180, onComplete: () => s.destroy() });
    return s;
  },

  // Cast tell: hand flash, sigil under the feet, motes, a brief light.
  cast(scene, p, school, angle) {
    if (!this.alive(scene) || !p) return;
    const hx = p.x + Math.cos(angle) * 7, hy = p.y - 5 + Math.sin(angle) * 7;
    this.sigil(scene, p.x, p.y + 1, school, { life: 380 });
    this.glow(scene, hx, hy, school, { scale: 0.7, life: 220, depth: p.y + 40 });
    this.motes(scene, hx, hy, school, { count: 6, speed: 40, life: 260 });
    RR.FX?.afterimage?.(p, { tint: this.color(school), alpha: 0.35, life: 160, blend: this.ADD() });
    this.light(scene, { x: hx, y: hy }, school, 34, 0.8, 200);
  },

  // Impact: school starburst + motes + flash of light.
  impact(scene, x, y, school, opts = {}) {
    if (!this.alive(scene)) return;
    RR.playOnce(scene, `spells/fx/burst_${school}`, x, y, { fps: 22, depth: y + 40, scale: opts.scale ?? 1, blend: this.ADD() });
    this.motes(scene, x, y, school, { count: opts.count ?? 8, speed: opts.speed ?? 70, life: 380 });
    this.glow(scene, x, y, school, { scale: (opts.scale ?? 1) * 0.9, life: 260 });
    if (opts.light !== false) this.light(scene, { x, y }, school, 30 * (opts.scale ?? 1), 0.9, 180);
  },

  // Play a prebaked strip once (rings, tendrils, bursts). Returns the sprite.
  play(scene, key, x, y, opts = {}) {
    if (!this.alive(scene) || !scene.textures.exists(key)) return null;
    return RR.playOnce(scene, key, x, y, { fps: 16, blend: this.low() ? undefined : this.ADD(), ...opts });
  },

  // Expanding ellipse shockwave drawn with Graphics (works everywhere).
  ring(scene, x, y, school, r, opts = {}) {
    if (!this.alive(scene)) return null;
    const g = scene.add.graphics().setDepth(opts.depth ?? 5).setBlendMode(this.ADD());
    const col = this.color(school), ms = opts.ms ?? 320, sq = opts.squash ?? 0.6;
    const st = { t: 0 };
    scene.tweens.add({
      targets: st, t: 1, duration: ms, ease: 'Quad.out',
      onUpdate: () => {
        const rr = r * (0.15 + 0.85 * st.t);
        g.clear();
        g.lineStyle(3, col, 0.55 * (1 - st.t)); g.strokeEllipse(x, y, rr * 2, rr * 2 * sq);
        g.lineStyle(1, 0xffffff, 0.8 * (1 - st.t)); g.strokeEllipse(x, y, rr * 2 - 2, (rr * 2 - 2) * sq);
      },
      onComplete: () => g.destroy(),
    });
    return g;
  },

  // Jagged lightning between two points: a wide dim stroke under a thin white core, flickering out.
  bolt(scene, x0, y0, x1, y1, school = 'storm', opts = {}) {
    if (!this.alive(scene)) return null;
    const g = scene.add.graphics().setDepth(opts.depth ?? Math.max(y0, y1) + 45).setBlendMode(this.ADD());
    const col = this.color(school);
    const pts = [];
    const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9));
    const nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny) || 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, j = i === 0 || i === n ? 0 : (Math.random() - 0.5) * (opts.jag ?? 9);
      pts.push(new Phaser.Math.Vector2(Math.round(x0 + (x1 - x0) * t + (nx / nl) * j), Math.round(y0 + (y1 - y0) * t + (ny / nl) * j)));
    }
    // one or two short forks branching off the main bolt
    const forks = [];
    for (let f = 0; f < (this.low() ? 0 : 2); f++) {
      const i = 1 + Math.floor(Math.random() * (pts.length - 2)), b = pts[i];
      if (!b) continue;
      const a = Math.atan2(y1 - y0, x1 - x0) + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6), len = 6 + Math.random() * 8;
      const m = new Phaser.Math.Vector2(b.x + Math.cos(a) * len * 0.5 + (Math.random() - 0.5) * 3, b.y + Math.sin(a) * len * 0.5);
      forks.push([b, m, new Phaser.Math.Vector2(b.x + Math.cos(a) * len, b.y + Math.sin(a) * len)]);
    }
    const w = opts.width ?? 4;
    const draw = (a) => {
      g.clear();
      g.lineStyle(w + 3, col, 0.22 * a); g.strokePoints(pts);
      g.lineStyle(w - 1, col, 0.75 * a); g.strokePoints(pts);
      g.lineStyle(1.5, 0xffffff, a); g.strokePoints(pts);
      forks.forEach((fk) => { g.lineStyle(2, col, 0.6 * a); g.strokePoints(fk); g.lineStyle(1, 0xffffff, 0.8 * a); g.strokePoints(fk); });
    };
    draw(1);
    scene.time.delayedCall(50, () => g.active && draw(0.5));
    scene.time.delayedCall(90, () => g.active && draw(1));
    scene.tweens.add({ targets: g, alpha: 0, delay: 110, duration: opts.ms ?? 160, onComplete: () => g.destroy() });
    return g;
  },

  // A wavering tether (Soul Siphon). Returns {update(x0,y0,x1,y1,time), destroy()}.
  tether(scene, school, core = 0xffffff) {
    const g = scene.add.graphics().setBlendMode(this.ADD());
    const col = this.color(school);
    return {
      update(x0, y0, x1, y1, time) {
        g.clear().setDepth(Math.max(y0, y1) + 30);
        const pts = [], n = 10, len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
        for (let i = 0; i <= n; i++) {
          const t = i / n, w = Math.sin(t * Math.PI) * Math.sin(time / 70 + t * 9) * 3;
          pts.push(new Phaser.Math.Vector2(x0 + (x1 - x0) * t + nx * w, y0 + (y1 - y0) * t + ny * w));
        }
        g.lineStyle(4, col, 0.35); g.strokePoints(pts);
        g.lineStyle(1, core, 0.9); g.strokePoints(pts);
      },
      destroy() { g.destroy(); },
    };
  },

  // WebGL-only bloom on a sprite (preFX glow). Canvas / low FX: nothing (the additive halo is the fallback).
  bloom(sprite, school, strength = 2) {
    if (this.low() || !sprite?.preFX || sprite.scene?.game.renderer.type !== Phaser.WEBGL) return;
    try { sprite.preFX.setPadding(4); sprite.preFX.addGlow(this.color(school), strength, 0, false, 0.1, 8); } catch (e) { /* no FX pipeline */ }
  },
};
