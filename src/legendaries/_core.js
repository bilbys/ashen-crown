// Legendary sword effects (WORLD team).
// Each sword file registers RR.Legendaries[id] = {name, color, skin?, onEquip(scene, player), onUnequip(scene, player),
//   update?(scene, player, time, delta), onSwing?(ctx), onHit(ctx), onKill(ctx), onHeavy(ctx)}.
// This file wires them to the game: the active sword is RR.Stats.get().legendary (ITEMS), re-checked on
// equip:changed / world:ready; hits, kills and swings by the player are forwarded with {scene, player} added.
RR.Legendaries = RR.Legendaries || {};

RR.LegendaryCore = {
  activeId: null,
  scene: null,
  forced: null, // used only when there is no inventory system (standalone builds / testing)

  currentId() {
    const s = RR.Stats?.get?.();
    const w = s?.weapon;
    const id = s?.legendary || (w?.legendary && (w.effect || w.id)) || this.forced || null;
    return RR.Legendaries[id] ? id : null;
  },

  sync(scene) {
    if (!scene || !scene.player) return;
    const id = this.currentId();
    if (id === this.activeId && scene === this.scene) return;
    const old = RR.Legendaries[this.activeId];
    if (old && this.scene === scene && this.alive(scene)) {
      old.onUnequip?.(scene, scene.player);
      if (old.skin) scene.player.setSkin?.('characters/player');
    }
    this.activeId = id;
    this.scene = scene;
    const def = RR.Legendaries[id];
    if (!def) return;
    def.onEquip?.(scene, scene.player);
    if (def.skin) scene.player.setSkin?.(def.skin);
  },

  // scene still has its objects (running, paused or being created), not shut down
  alive(scene) { const st = scene?.sys?.settings.status; return st >= Phaser.Scenes.CREATING && st < Phaser.Scenes.SHUTDOWN; },
  active() { return this.alive(this.scene) ? RR.Legendaries[this.activeId] : null; },

  ctx(c) { return { ...c, scene: this.scene, player: this.scene.player, id: this.activeId }; },
};

// ---- shared helpers for the sword files
RR.LegendaryCore.util = {
  aim(p) { return p.aimAngle ?? (p.flipX ? Math.PI : 0); },
  tip(p, d = 12) { const a = this.aim(p); return { x: p.x + Math.cos(a) * d, y: p.y - 4 + Math.sin(a) * d, a }; },
  proc(id, kind, x, y) { RR.bus.emit('legendary:proc', { id, kind, x, y }); },
  hit(p, target, dmg, opts = {}) {
    if (!target || !target.active) return 0;
    if (RR.Combat?.hit) return RR.Combat.hit(p, target, { dmg, knock: 40, ...opts });
    target.damage?.(dmg);
    return dmg;
  },
  status(target, kind, opts) { if (target && target.active) RR.Combat?.applyStatus?.(target, kind, opts); },
  near(scene, x, y, r) {
    if (RR.Combat?.enemiesNear) return RR.Combat.enemiesNear(scene, x, y, r).filter((e) => !e.ally);
    return scene.enemies.getChildren().filter((e) => e.active && !e.ally && Phaser.Math.Distance.Between(x, y, e.x, e.y) < r);
  },
  // one-shot particle burst (uses RR.FX.burst when COMBAT provides it)
  burst(scene, x, y, key, { count = 10, speed = 60, life = 500, tint, depth } = {}) {
    if (RR.lowFx()) count = Math.ceil(count / 3);
    if (RR.FX?.burst) return RR.FX.burst(scene, x, y, key, { count, speed, life, tint });
    const e = scene.add.particles(x, y, key, {
      speed: { min: speed * 0.3, max: speed }, lifespan: { min: life * 0.5, max: life }, alpha: { start: 1, end: 0 },
      tint: tint ?? 0xffffff, emitting: false, blendMode: 'ADD',
    }).setDepth(depth ?? y + 20);
    e.explode(count);
    scene.time.delayedCall(life + 50, () => e.destroy());
    return e;
  },
  // tinted weapon arc at the blade
  arc(scene, p, tint, { blend = Phaser.BlendModes.ADD, scale = 1, d = 12, alpha = 1 } = {}) {
    const t = this.tip(p, d);
    const s = RR.playOnce(scene, 'fx/slash_arc', t.x, t.y, { tint, rotation: t.a, blend, scale, fps: 20, depth: p.y + 30 });
    if (s) s.setAlpha(alpha);
    return s;
  },
  // follow-the-player particle emitter, capped and skipped in low FX
  aura(scene, p, key, cfg) {
    if (RR.lowFx()) return null;
    const e = scene.add.particles(0, 0, key, { maxAliveParticles: 20, alpha: { start: 1, end: 0 }, ...cfg });
    e.startFollow(p);
    return e;
  },
};

// ---- wiring
(() => {
  const core = RR.LegendaryCore;
  RR.bus.on('world:ready', (scene) => { core.activeId = null; core.scene = null; core.sync(scene); });
  RR.bus.on('equip:changed', () => core.sync(core.scene));
  RR.bus.on('combat:hit', (c) => { const d = core.active(); if (d && c.byPlayer && c.target && c.target !== core.scene.player) d.onHit?.(core.ctx(c)); });
  RR.bus.on('enemy:killed', (c) => { const d = core.active(); if (d && c.byPlayer) d.onKill?.(core.ctx(c)); });
  RR.bus.on('player:swing', (c) => {
    const d = core.active();
    if (!d) return;
    const ctx = core.ctx({ ...c, fullStamina: core.prevStamina == null || core.prevStamina >= core.prevMax - 1 });
    d.onSwing?.(ctx);
    if (c.heavy) d.onHeavy?.(ctx);
  });

  RR.addWorldPlugin({
    name: 'legendaries',
    update(scene, time, delta) {
      if (core.scene !== scene) return;
      if ((core.nextSync = (core.nextSync || 0) - delta) <= 0) { core.nextSync = 300; core.sync(scene); }
      const p = scene.player, d = core.active();
      if (d && p) d.update?.(scene, p, time, delta);
      // stamina before this frame's actions (Ignite needs a full bar)
      core.prevStamina = p?.stamina; core.prevMax = p?.maxStamina ?? 100;
    },
  });
})();
