// RR.FX: combat "juice" (hit-stop, shake, flashes, damage numbers, particle bursts, afterimages, decals).
// Every function is safe to call with a missing texture or a scene that is shutting down.
RR.FX = {
  lowFx: () => !!(RR.LOW_FX || RR.Settings?.get?.().lowFx),
  alive: (scene) => !!(scene && scene.sys && scene.sys.isActive() && scene.add),
  key: (scene, key, fallback = 'fx/ember') => (scene.textures.exists(key) ? key : fallback),
  css: (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c),

  // Freeze physics + sprite animations of ONE scene for ms (the UI keeps running). Overlapping calls extend it.
  hitstop(scene, ms) {
    if (!this.alive(scene) || !scene.physics || !(ms > 0)) return;
    const end = scene.time.now + ms;
    if (scene._hitstop) { scene._hitstop.end = Math.max(scene._hitstop.end, end); return; }
    const world = scene.physics.world;
    const anims = scene.children.list.filter((o) => o.anims && o.anims.isPlaying);
    const hs = scene._hitstop = { end, anims, physics: !world.isPaused };
    if (hs.physics) world.pause();
    anims.forEach((o) => o.anims.pause());
    const check = () => {
      if (scene._hitstop !== hs) return;
      const left = hs.end - scene.time.now;
      if (left > 1 && scene.sys.isActive()) { scene.time.delayedCall(left, check); return; }
      scene._hitstop = null;
      if (hs.physics && scene.physics.world.isPaused) scene.physics.world.resume();
      hs.anims.forEach((o) => o.active && o.anims && o.anims.resume());
    };
    scene.time.delayedCall(ms, check);
  },
  frozen: (scene) => !!(scene && scene._hitstop),

  shake(scene, intensity = 0.003, ms = 120) {
    if (!this.alive(scene) || RR.Settings?.get?.().shake === false) return;
    scene.cameras.main.shake(ms, intensity);
  },

  // White silhouette flash (WebGL); Canvas cannot tint, so it blinks alpha instead.
  flash(sprite, ms = 60) {
    if (!sprite || !sprite.active || !sprite.scene) return;
    const scene = sprite.scene;
    if (scene.game.renderer.type === Phaser.WEBGL) sprite.setTintFill(0xffffff);
    else sprite.setAlpha(0.35);
    sprite._flashT?.remove(false);
    sprite._flashT = scene.time.delayedCall(ms, () => {
      if (!sprite.active) return;
      if (scene.game.renderer.type !== Phaser.WEBGL) sprite.setAlpha(sprite.baseAlpha ?? 1);
      if (sprite.refreshTint) sprite.refreshTint(); else sprite.clearTint();
    });
  },

  // Full-screen colour wash (crit flash, hurt vignette, bonfire warmth).
  screenFlash(scene, color = 0xffffff, alpha = 0.1, ms = 80) {
    if (!this.alive(scene)) return;
    const r = scene.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, color, alpha).setOrigin(0).setScrollFactor(0).setDepth(899000);
    scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
    return r;
  },

  // Red edge pulse when the player is hurt (a thick stroked frame, cheap on Canvas too).
  vignette(scene, color = 0x8a1a1a, alpha = 0.55, ms = 350) {
    if (!this.alive(scene)) return;
    const g = scene.add.graphics().setScrollFactor(0).setDepth(899001);
    for (let i = 0; i < 6; i++) { g.lineStyle(4, color, alpha * (1 - i / 6)); g.strokeRect(i * 4 + 2, i * 4 + 2, RR.VIEW_W - i * 8 - 4, RR.VIEW_H - i * 8 - 4); }
    scene.tweens.add({ targets: g, alpha: 0, duration: ms, ease: 'Quad.in', onComplete: () => g.destroy() });
  },

  damageNumber(scene, x, y, value, opts = {}) {
    if (!this.alive(scene) || RR.Settings?.get?.().damageNumbers === false) return;
    scene._dmgNums = (scene._dmgNums || []).filter((t) => t.active);
    if (scene._dmgNums.length > 24) scene._dmgNums.shift().destroy();
    const color = this.css(opts.color ?? (opts.crit ? 0xffd34a : 0xece6d8));
    const str = typeof value === 'number' ? String(Math.round(value)) : String(value);
    let t = null;
    try { t = RR.UIKit?.text?.(scene, Math.round(x), Math.round(y), str, { font: opts.crit ? 'body' : 'small', color, align: 'center' }); } catch (e) { t = null; }
    if (!t || !t.setPosition) {
      t = scene.add.text(Math.round(x), Math.round(y), str, {
        fontFamily: 'monospace', fontSize: opts.crit ? '11px' : '8px', fontStyle: 'bold', color, stroke: '#0a070c', strokeThickness: 2, resolution: 2,
      });
    }
    t.setOrigin?.(0.5, 1);
    t.setDepth(y + 400);
    scene._dmgNums.push(t);
    const dx = Phaser.Math.Between(-8, 8);
    if (opts.crit) { t.setScale(1.8); scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.out' }); }
    scene.tweens.add({ targets: t, x: x + dx, duration: 650, ease: 'Sine.out' });
    scene.tweens.add({ targets: t, y: y - (opts.crit ? 20 : 14), duration: 650, ease: 'Quad.out' });
    scene.tweens.add({ targets: t, alpha: 0, delay: 420, duration: 260, onComplete: () => t.destroy() });
    return t;
  },

  // One-shot particle explosion. opts: {count, speed, life, tint, angle:[min,max] deg, gravity, scale, depth, blend}
  burst(scene, x, y, key, opts = {}) {
    if (!this.alive(scene)) return null;
    let count = opts.count ?? 8;
    if (this.lowFx()) count = Math.ceil(count / 2);
    scene._burstAlive = scene._burstAlive || 0;
    if (count <= 0 || scene._burstAlive > 300) return null;
    const life = opts.life ?? 400, speed = opts.speed ?? 60;
    const cfg = {
      speed: { min: speed * 0.4, max: speed }, lifespan: { min: life * 0.6, max: life },
      angle: opts.angle ? { min: opts.angle[0], max: opts.angle[1] } : { min: 0, max: 360 },
      alpha: { start: 1, end: 0 }, scale: { start: opts.scale ?? 1, end: (opts.scale ?? 1) * (opts.shrink ?? 0.5) },
      gravityY: opts.gravity ?? 0, emitting: false, maxAliveParticles: count,
    };
    if (opts.tint !== undefined) cfg.tint = opts.tint;
    if (opts.blend) cfg.blendMode = opts.blend;
    const em = scene.add.particles(0, 0, this.key(scene, key), cfg).setDepth(opts.depth ?? y + 30);
    em.explode(count, x, y);
    scene._burstAlive += count;
    scene.time.delayedCall(life + 60, () => { scene._burstAlive -= count; em.destroy(); });
    return em;
  },

  // A fading copy of a sprite (dodge trails, blade trails).
  afterimage(sprite, opts = {}) {
    if (!sprite || !sprite.active || this.lowFx()) return null;
    const scene = sprite.scene;
    const img = scene.add.image(sprite.x, sprite.y, sprite.texture.key, sprite.frame.name)
      .setOrigin(sprite.originX, sprite.originY).setFlipX(sprite.flipX).setRotation(sprite.rotation)
      .setScale(sprite.scaleX, sprite.scaleY).setDepth(sprite.depth - 1).setAlpha(opts.alpha ?? 0.4);
    if (opts.tint !== undefined) img.setTintFill?.(opts.tint);
    if (opts.blend) img.setBlendMode(opts.blend);
    scene.tweens.add({ targets: img, alpha: 0, duration: opts.life ?? 220, onComplete: () => img.destroy() });
    return img;
  },

  // Ground decal (blood, scorch), capped at 30 per scene; oldest removed first. Fades after opts.life ms.
  decal(scene, x, y, key, opts = {}) {
    if (!this.alive(scene) || !scene.textures.exists(key)) return null;
    scene._decals = (scene._decals || []).filter((d) => d.active);
    const cap = this.lowFx() ? 12 : 30;
    while (scene._decals.length >= cap) scene._decals.shift().destroy();
    const n = RR.frameCount(scene.textures.get(key));
    const d = scene.add.image(Math.round(x), Math.round(y), key, n > 1 ? (opts.frame ?? Phaser.Math.Between(0, n - 1)) : undefined)
      .setDepth(opts.depth ?? 3).setAlpha(opts.alpha ?? 0.9).setRotation(opts.rotation ?? 0).setScale(opts.scale ?? 1);
    if (opts.tint !== undefined) d.setTint(opts.tint);
    scene._decals.push(d);
    scene.tweens.add({ targets: d, alpha: 0, delay: opts.life ?? 20000, duration: 2000, onComplete: () => d.destroy() });
    return d;
  },

  // Swing crescent at the aim angle (fx/slash_arc's crescent faces up-right, i.e. -45 deg).
  slash(scene, x, y, angle, opts = {}) {
    if (!this.alive(scene)) return null;
    const s = RR.playOnce(scene, 'fx/slash_arc', x + Math.cos(angle) * (opts.offset ?? 8), y + Math.sin(angle) * (opts.offset ?? 8), {
      fps: opts.fps ?? 26, tint: opts.tint, scale: opts.scale ?? 1, rotation: angle + Math.PI / 4, depth: opts.depth ?? y + 20,
      blend: this.lowFx() ? undefined : Phaser.BlendModes.ADD,
    });
    if (s && opts.flip) s.setFlipY(true).setRotation(angle - Math.PI / 4); // mirrored: sweeps the other way
    return s;
  },

  // Recipes ------------------------------------------------------------------
  sparks(scene, x, y, angle, opts = {}) {
    const deg = Phaser.Math.RadToDeg(angle);
    this.burst(scene, x, y, 'fx/spark', { count: opts.count ?? 8, speed: 110, life: 260, angle: [deg - 50, deg + 50], tint: opts.tint ?? 0xffe0a0, scale: 1, blend: Phaser.BlendModes.ADD });
    if (scene.textures.exists('fx/hit_spark')) RR.playOnce(scene, 'fx/hit_spark', x, y, { fps: 24, depth: y + 40, tint: opts.tint, blend: Phaser.BlendModes.ADD });
  },
  blood(scene, x, y, angle, opts = {}) {
    const deg = Phaser.Math.RadToDeg(angle ?? Math.random() * 6.28);
    this.burst(scene, x, y, 'fx/blood', { count: opts.count ?? 7, speed: 70, life: 380, angle: [deg - 40, deg + 40], gravity: 160, tint: opts.tint, shrink: 1 });
  },
  dust(scene, x, y, opts = {}) {
    this.burst(scene, x, y, 'fx/dust', { count: opts.count ?? 4, speed: opts.speed ?? 18, life: 420, angle: opts.angle, scale: 1, shrink: 1.4, depth: y - 1 });
  },
  boneChips(scene, x, y, opts = {}) {
    this.burst(scene, x, y, 'fx/bone_chip', { count: opts.count ?? 10, speed: 80, life: 600, gravity: 180, shrink: 1, angle: [180, 360] });
  },

  // Slow motion for ms of REAL time (perfect dodge, boss deaths, the player's death). Actors scale their
  // own delta by RR.FX.timeScale(scene); timers, tweens and physics are scaled here. The newest call wins.
  slowmo(scene, scale = 0.35, ms = 350) {
    if (!this.alive(scene)) return;
    const tok = {};
    scene._slowmo = tok; scene._slowScale = scale;
    scene.time.timeScale = scale; scene.tweens.timeScale = scale;
    if (scene.physics?.world) scene.physics.world.timeScale = 1 / scale;
    setTimeout(() => {
      if (scene._slowmo !== tok) return;
      this.endSlowmo(scene);
    }, ms);
  },
  endSlowmo(scene) {
    if (!scene) return;
    scene._slowmo = null; scene._slowScale = 1;
    if (!scene.sys || !scene.sys.settings.active) return;
    scene.time.timeScale = 1; scene.tweens.timeScale = 1;
    if (scene.physics?.world) scene.physics.world.timeScale = 1;
  },
  timeScale: (scene) => (scene && scene._slowScale) || 1,

  // Expanding floor ring (charge ready, perfect dodge, shockwaves). Cheap Graphics, no texture.
  ring(scene, x, y, opts = {}) {
    if (!this.alive(scene)) return null;
    const g = scene.add.graphics().setDepth(opts.depth ?? y + 30);
    if (opts.blend && !this.lowFx()) g.setBlendMode(opts.blend);
    const o = { r: opts.r0 ?? 2 };
    const color = opts.color ?? 0xffffff, w = opts.width ?? 2, sq = opts.squash ?? 0.7;
    const draw = () => { g.clear(); g.lineStyle(w, color, 1); g.strokeEllipse(x, y, o.r * 2, o.r * 2 * sq); };
    draw();
    scene.tweens.add({ targets: o, r: opts.r1 ?? 24, duration: opts.ms ?? 260, ease: 'Quad.out', onUpdate: draw });
    scene.tweens.add({ targets: g, alpha: 0, duration: opts.ms ?? 260, ease: 'Quad.in', onComplete: () => g.destroy() });
    return g;
  },

  // A short word over a sprite ("PERFECT", "STAGGER", "BLOCKED").
  callout(scene, x, y, str, color = 0xffffff) {
    const t = this.damageNumber(scene, x, y, str, { color, crit: false });
    if (t) t.setDepth(y + 450);
    return t;
  },
};
