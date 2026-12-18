// RR.Combat: the single place where damage happens (player <-> enemies, enemies <-> allies),
// plus status effects (burn/freeze/bleed/poison), knockback, projectiles and ground hazards.
RR.DEATH_SCREEN_MS = RR.DEATH_SCREEN_MS || 3500;

RR.STATUS = {
  burn: { dps: 4, duration: 3000, color: 0xff6a1f, tint: 0xffb088, particle: 'fx/ember' },
  freeze: { dps: 0, duration: 2200, color: 0xa8dcff, tint: 0x9cc8ff, particle: 'fx/snow', slow: 0.35 },
  bleed: { dps: 5, duration: 3000, color: 0xb02a26, tint: 0xffa0a0, particle: 'fx/blood' },
  poison: { dps: 3, duration: 5000, color: 0x80c030, tint: 0xb8e090, particle: 'fx/spore' },
  // v0.4: webbed (spider spit) and chilled (barrow wight curse) only slow; chill also stings a little.
  slow: { dps: 0, duration: 2000, color: 0xd8d0c0, tint: 0xc8c0b0, particle: 'fx/dust', slow: 0.5 },
  chill: { dps: 2, duration: 3000, color: 0x88c8ec, tint: 0xb0d8f0, particle: 'fx/snow', slow: 0.55 },
};

// Tier scaling (docs/CONTRACTS.md "Balance targets"): index = tier 1..4.
RR.TIER_SCALE = { hp: [1, 1, 1.6, 2.5, 3.6], dmg: [1, 1, 1.35, 1.8, 2.4] };

RR.Combat = {
  modifiers: [], // fn(ctx) may change ctx.dmg / ctx.crit before damage is applied

  // Defaults used when RR.Stats is missing (or for fields it leaves out).
  playerStats() {
    const d = { damage: 10, speed: 1, reach: 22, armor: 0, maxHp: 100, maxStamina: 100, crit: 0.05, critMult: 1.75, moveSpeed: 92, weapon: null, legendary: null };
    let s = null;
    try { s = RR.Stats?.get?.(); } catch (e) { s = null; }
    if (!s) return d;
    const out = { ...d };
    Object.keys(s).forEach((k) => { if (s[k] !== undefined && s[k] !== null) out[k] = s[k]; });
    // Accept multipliers as well as absolute values.
    if (out.moveSpeed < 5) out.moveSpeed = d.moveSpeed * out.moveSpeed;
    if (out.reach < 5) out.reach = d.reach * out.reach;
    if (out.speed > 5) out.speed = out.speed / 100;
    if (out.crit > 1) out.crit = out.crit / 100;
    if (!(out.damage > 0)) out.damage = d.damage;
    if (!(out.maxHp > 0)) out.maxHp = d.maxHp;
    if (!(out.maxStamina > 0)) out.maxStamina = d.maxStamina;
    return out;
  },

  isHostilePair(a, b) {
    if (!a || !b || a === b) return false;
    const side = (o) => (o.isPlayer || o.ally ? 'good' : 'bad');
    return side(a) !== side(b);
  },

  // Deal damage. opts: {dmg, knock (px/s), crit (bool; rolled for the player when undefined), heavy, weapon, status, kind, silent,
  //   spell, school (MAGIC), finisher, combo, color}
  hit(attacker, target, opts = {}) {
    if (!target || !target.active || target.dead || target.hp <= 0) return 0;
    if (target.isInvulnerable && target.isInvulnerable()) {
      // A dodge roll through a real attack (not a damage-over-time tick): the player may earn a perfect dodge.
      if (target.isPlayer && attacker && opts.kind !== 'hazard') target.onEvade?.(attacker, opts);
      return 0;
    }
    const scene = target.scene;
    const byPlayer = !!(attacker && (attacker.isPlayer || attacker.byPlayer));
    const ps = byPlayer || target.isPlayer ? this.playerStats() : null;
    let crit = opts.crit;
    if (crit === undefined) crit = byPlayer ? Math.random() < ps.crit : false;
    const ctx = {
      attacker, target, scene, dmg: opts.dmg ?? 1, crit, heavy: !!opts.heavy, weapon: opts.weapon ?? null,
      status: opts.status, knock: opts.knock ?? 0, poiseMul: opts.poiseMul, byPlayer, kind: opts.kind || (opts.spell ? 'spell' : 'melee'), combo: opts.combo,
      spell: opts.spell ?? null, school: opts.school ?? null,
    };
    for (const m of this.modifiers) { try { m(ctx); } catch (e) { console.error('combat modifier', e); } }
    let dmg = ctx.dmg * (ctx.crit ? (byPlayer ? ps.critMult : 1.5) : 1);
    const armor = target.isPlayer ? ps.armor : target.armor || 0;
    if (armor > 0) dmg *= 100 / (100 + armor * 4);
    const ang = attacker ? Phaser.Math.Angle.Between(attacker.x, attacker.y, target.x, target.y) : 0;
    // Per-target defence (blight knight shield, staggered bosses take more).
    if (target.modifyIncoming) dmg = target.modifyIncoming(dmg, ctx, ang);
    dmg = Math.max(1, Math.round(dmg));
    ctx.dmg = dmg;

    if (target.isPlayer) {
      dmg = target.hurt(dmg, attacker, { angle: ang, knock: ctx.knock, silent: true, kind: ctx.kind });
      if (!dmg) return 0;
    } else {
      target.hp = Math.max(0, target.hp - dmg);
      target.onDamaged?.(dmg, ctx, ang);
      if (ctx.knock) target.knockback?.(ang, ctx.knock);
    }

    // Juice: heavier for player hits, kills and crits.
    if (!opts.silent) {
      const kill = target.hp <= 0;
      if (byPlayer) {
        RR.FX.hitstop(scene, kill ? 140 : ctx.heavy || ctx.crit ? 90 : 50);
        RR.FX.shake(scene, kill ? 0.006 : ctx.heavy ? 0.004 : 0.002, kill ? 140 : 90);
        if (ctx.crit || opts.finisher) RR.FX.screenFlash(scene, 0xffffff, 0.1, 70);
      }
      if (!ctx.blocked) RR.FX.flash(target, 60);
      const fxOf = target.def?.hitFx || 'spark';
      if (fxOf === 'blood') RR.FX.blood(scene, target.x, target.y - 4, ang);
      else if (fxOf === 'bone') { RR.FX.sparks(scene, target.x, target.y - 4, ang, { count: 5 }); RR.FX.burst(scene, target.x, target.y - 4, 'fx/bone_chip', { count: 3, speed: 70, gravity: 160 }); }
      else if (fxOf === 'slime') RR.FX.burst(scene, target.x, target.y - 3, 'fx/blood', { count: 6, speed: 60, gravity: 140, tint: 0x6a9a3a });
      else if (fxOf === 'ghost') RR.FX.burst(scene, target.x, target.y - 4, 'fx/spark', { count: 6, speed: 50, tint: 0x9ad8e8, blend: Phaser.BlendModes.ADD });
      else RR.FX.sparks(scene, target.x, target.y - 4, ang, { count: 6 });
      if (!target.isPlayer) RR.FX.damageNumber(scene, target.x, target.y - (target.displayHeight || 16) * 0.75, dmg, { crit: ctx.crit, color: ctx.blocked ? 0x9a9aa8 : opts.color });
    }

    if (ctx.status) {
      const st = typeof ctx.status === 'string' ? { kind: ctx.status } : ctx.status;
      this.applyStatus(target, st.kind, { ...st, byPlayer });
    }
    RR.bus.emit('combat:hit', { attacker, target, dmg, crit: ctx.crit, heavy: ctx.heavy, weapon: ctx.weapon, byPlayer, spell: ctx.spell, school: ctx.school, kind: ctx.kind });
    if (!target.isPlayer && target.hp <= 0 && !target.dead) target.die(byPlayer);
    return dmg;
  },

  // opts: {dps, duration, color, byPlayer}
  applyStatus(target, kind, opts = {}) {
    const base = RR.STATUS[kind];
    if (!base || !target || !target.active || target.dead) return;
    if (target.def?.immune?.includes(kind)) return;
    const scene = target.scene;
    target.statuses = target.statuses || {};
    const now = scene.time.now;
    const old = target.statuses[kind];
    const st = {
      kind, dps: opts.dps ?? base.dps, until: now + (opts.duration ?? base.duration), color: opts.color ?? base.color,
      byPlayer: opts.byPlayer ?? old?.byPlayer, nextTick: old?.nextTick ?? now + 500, emitter: old?.emitter,
    };
    if (!st.emitter && !RR.FX.lowFx()) {
      const key = kind === 'burn' && opts.color && opts.color !== base.color && scene.textures.exists('fx/blue_ember') ? 'fx/blue_ember' : base.particle;
      st.emitter = scene.add.particles(0, 0, RR.FX.key(scene, key), {
        follow: target, followOffset: { x: 0, y: -6 }, x: { min: -4, max: 4 }, speedY: kind === 'bleed' ? { min: 10, max: 30 } : { min: -26, max: -8 },
        lifespan: 500, frequency: kind === 'freeze' ? 160 : 90, maxAliveParticles: 8, alpha: { start: 1, end: 0 },
        tint: kind === 'burn' ? undefined : st.color,
      });
    }
    target.statuses[kind] = st;
    if (kind === 'freeze') target.anims?.pause();
    target.refreshTint?.();
  },

  clearStatus(target, kind) {
    const st = target.statuses?.[kind];
    if (!st) return;
    st.emitter?.destroy();
    delete target.statuses[kind];
    if (kind === 'freeze' && target.active) target.anims?.resume();
    if (target.active) target.refreshTint?.();
  },

  clearAllStatuses(target) { Object.keys(target.statuses || {}).forEach((k) => this.clearStatus(target, k)); },

  // Multiplier on movement from statuses (freeze, web and chill slow; the strongest wins).
  slowOf(target) {
    const sts = target.statuses;
    if (!sts) return 1;
    let m = 1;
    for (const k in sts) { const sl = RR.STATUS[k]?.slow; if (sl && sl < m) m = sl; }
    return m;
  },

  tickStatuses(target, now) {
    const sts = target.statuses;
    if (!sts) return;
    for (const kind of Object.keys(sts)) {
      const st = sts[kind];
      if (!target.active || target.dead || (target.isPlayer && target.state === 'dead')) { this.clearStatus(target, kind); continue; }
      if (now >= st.until) { this.clearStatus(target, kind); continue; }
      if (st.dps > 0 && now >= st.nextTick) {
        st.nextTick = now + 500;
        const dmg = Math.max(1, Math.round(st.dps * 0.5));
        if (target.isPlayer) target.hurt(dmg, null, { dot: true, silent: true });
        else {
          target.hp = Math.max(0, target.hp - dmg);
          RR.FX.damageNumber(target.scene, target.x + Phaser.Math.Between(-4, 4), target.y - 12, dmg, { color: st.color });
          if (target.hp <= 0) { target.die(!!st.byPlayer); return; }
        }
      }
    }
  },

  enemiesNear(scene, x, y, radius, opts = {}) {
    if (!scene || !scene.enemies) return [];
    const r2 = radius * radius;
    return scene.enemies.getChildren().filter((e) => e.active && !e.dead && (opts.includeAllies || !e.ally) && (e.x - x) ** 2 + (e.y - y) ** 2 <= r2);
  },

  // Things `owner` may hurt within radius (player + allies for hostiles, hostiles for the good side).
  foesOf(owner, x, y, radius) {
    const scene = owner?.scene;
    const out = [];
    if (!scene) return out; // owner destroyed
    const r2 = radius * radius;
    const p = scene.player;
    if (p && p.active && this.isHostilePair(owner, p) && p.state !== 'dead' && (p.x - x) ** 2 + (p.y - y) ** 2 <= r2) out.push(p);
    scene.enemies?.getChildren().forEach((e) => {
      if (e.active && !e.dead && this.isHostilePair(owner, e) && (e.x - x) ** 2 + (e.y - y) ** 2 <= r2) out.push(e);
    });
    return out;
  },

  // Targets inside an arc (angle +- half, within reach) - used for swings.
  inArc(list, x, y, angle, halfArc, reach) {
    return list.filter((t) => {
      const d = Phaser.Math.Distance.Between(x, y, t.x, t.y - 3);
      if (d > reach + (t.hitRadius || 5)) return false;
      if (d < 7) return true;
      return Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(x, y, t.x, t.y - 3) - angle)) <= halfArc;
    });
  },

  // A straight projectile. opts: {key, angle, speed, dmg, life, radius, owner, status, spin, tint, scale, knock,
  //   pierce (hits each foe once and keeps going), onHit(target, sprite), blend, burstKey, burstTint}
  projectile(scene, x, y, opts) {
    const key = RR.FX.key(scene, opts.key || 'fx/shadow_bolt');
    const s = scene.add.sprite(x, y, key, 0).setDepth(y + 20).setRotation(opts.spin ? 0 : opts.angle);
    if (scene.anims.exists(key)) s.play(key);
    if (opts.tint) s.setTint(opts.tint);
    if (opts.scale) s.setScale(opts.scale);
    if (opts.blend) s.setBlendMode(opts.blend);
    s.proj = { ...opts, hitSet: new Set(), vx: Math.cos(opts.angle) * opts.speed, vy: Math.sin(opts.angle) * opts.speed, die: scene.time.now + (opts.life || 2500), radius: opts.radius || 5 };
    (scene._projectiles = scene._projectiles || []).push(s);
    return s;
  },

  // A damaging ground patch (fire). opts: {r, life, dmg, tick, owner, status, key}
  hazard(scene, x, y, opts) {
    const key = RR.FX.key(scene, opts.key || 'fx/ground_fire');
    const s = scene.add.sprite(x, y, key, 0).setOrigin(0.5, 0.85).setDepth(y).setAlpha(0);
    if (scene.anims.exists(key)) s.play({ key, startFrame: Phaser.Math.Between(0, 3) });
    scene.tweens.add({ targets: s, alpha: 1, duration: 120 });
    s.hz = { ...opts, die: scene.time.now + (opts.life || 2500), next: scene.time.now + 120 };
    if (opts.scorch !== false) RR.FX.decal(scene, x, y + 1, 'fx/scorch', { life: 8000, alpha: 0.75, depth: 2 });
    (scene._hazards = scene._hazards || []).push(s);
    return s;
  },

  updateProjectiles(scene, time, delta) {
    if (RR.FX.frozen(scene)) return;
    const dt = (delta * RR.FX.timeScale(scene)) / 1000;
    scene._projectiles = (scene._projectiles || []).filter((s) => {
      if (!s.active) return false;
      const p = s.proj;
      s.x += p.vx * dt; s.y += p.vy * dt;
      s.setDepth(s.y + 20);
      if (p.spin) s.rotation += dt * 14;
      const tile = scene.solids?.getTileAtWorldXY(s.x, s.y);
      let done = time > p.die || (tile && tile.collides) || !p.owner || !p.owner.scene;
      if (!done) {
        // Each foe is touched once: a dodged projectile flies on through the rolling player.
        const foes = this.foesOf(p.owner, s.x, s.y + 3, p.radius + 4).filter((f) => !p.hitSet.has(f));
        for (const f of foes) {
          p.hitSet.add(f);
          const d = this.hit(p.owner, f, { dmg: p.dmg, knock: p.knock ?? 90, status: p.status, kind: 'projectile', weapon: p.weapon, heavy: p.heavy });
          if (d && p.onHit) p.onHit(f, s);
          if (d && !p.pierce) { done = true; break; }
        }
      }
      if (done) {
        RR.FX.burst(scene, s.x, s.y, p.burstKey || 'fx/spark', { count: 6, speed: 40, life: 300, tint: p.burstTint ?? 0xa860e0 });
        s.destroy();
        return false;
      }
      return true;
    });
    scene._hazards = (scene._hazards || []).filter((s) => {
      if (!s.active) return false;
      const h = s.hz;
      // Expired, or its owner (e.g. a dead boss) is gone: fade out.
      if (time > h.die || (h.owner && !h.owner.scene)) { scene.tweens.add({ targets: s, alpha: 0, duration: 250, onComplete: () => s.destroy() }); return false; }
      if (time >= h.next && h.owner) {
        h.next = time + (h.tick || 400);
        const foes = this.foesOf(h.owner, s.x, s.y, h.r || 8);
        foes.forEach((f) => this.hit(h.owner, f, { dmg: h.dmg || 5, knock: 0, status: h.status, kind: 'hazard' }));
      }
      return true;
    });
  },
};

// Per-frame: statuses on everything + projectiles/hazards.
RR.addWorldPlugin({
  name: 'combat',
  update(scene, time, delta) {
    RR.Combat.updateProjectiles(scene, time, delta);
    const now = scene.time.now;
    if (scene.player?.statuses) RR.Combat.tickStatuses(scene.player, now);
    scene.enemies?.getChildren().forEach((e) => e.statuses && RR.Combat.tickStatuses(e, now));
  },
});
