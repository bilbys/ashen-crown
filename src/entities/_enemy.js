// RR.Enemy: base class for every enemy, ally and boss.
// FSM: idle -> wander -> chase -> windup (readable tell) -> attack -> recover, plus hurt, return (leash) and dead.
// Types live in RR.ENEMY_TYPES (entities/enemies.js, entities/bosses.js); spawn with RR.spawnEnemy(scene, type, x, y, opts).
// opts: {elite, ally, small, noLoot, summoned, spawn (map spawn record)}
RR.ENEMY_TYPES = RR.ENEMY_TYPES || {};

// Telegraph shapes drawn on the floor during windups (blood-red, low alpha).
RR.Telegraph = {
  circle(scene, x, y, r, ms) {
    const key = scene.textures.exists('fx/telegraph_ring') ? 'fx/telegraph_ring' : null;
    const o = key ? scene.add.image(x, y, key).setScale((r * 2) / 32, (r * 2) / 32 * 0.7) : scene.add.ellipse(x, y, r * 2, r * 1.4, 0xa01414, 0.25);
    o.setDepth(4).setAlpha(0);
    scene.tweens.add({ targets: o, alpha: 0.9, duration: Math.min(250, ms * 0.4) });
    scene.time.delayedCall(ms, () => o.destroy());
    return o;
  },
  arc(scene, x, y, angle, half, r, ms) {
    const g = scene.add.graphics().setDepth(4);
    g.fillStyle(0xa01414, 0.22);
    g.slice(x, y, r, angle - half, angle + half, false).fillPath();
    g.lineStyle(1, 0xff3020, 0.6);
    g.beginPath(); g.arc(x, y, r, angle - half, angle + half, false); g.strokePath();
    g.setAlpha(0);
    scene.tweens.add({ targets: g, alpha: 1, duration: Math.min(220, ms * 0.4) });
    scene.time.delayedCall(ms, () => g.destroy());
    return g;
  },
  line(scene, x, y, angle, len, w, ms) {
    const g = scene.add.graphics().setDepth(4);
    g.fillStyle(0xa01414, 0.22);
    g.lineStyle(1, 0xff3020, 0.55);
    const nx = -Math.sin(angle) * w / 2, ny = Math.cos(angle) * w / 2, ex = Math.cos(angle) * len, ey = Math.sin(angle) * len;
    const pts = [{ x: x + nx, y: y + ny }, { x: x + nx + ex, y: y + ny + ey }, { x: x - nx + ex, y: y - ny + ey }, { x: x - nx, y: y - ny }];
    g.fillPoints(pts, true); g.strokePoints(pts, true);
    g.setAlpha(0);
    scene.tweens.add({ targets: g, alpha: 1, duration: Math.min(220, ms * 0.4) });
    scene.time.delayedCall(ms, () => g.destroy());
    return g;
  },
};

// Attack builders: each returns {range, minRange, windup, recover, cooldown, weight, tell(e), start(e), update(e, t, dt) -> done}
RR.Attacks = {
  // Dash along the locked angle, hitting anything touched once.
  lunge: (o) => ({
    range: o.range ?? 22, windup: o.windup, recover: o.recover ?? 600,
    start(e) { e.hitOnce = new Set(); RR.FX.dust(e.scene, e.x, e.y + 1, { count: 3 }); if (o.slash) RR.FX.slash(e.scene, e.x, e.y - 4, e.atkAngle, { tint: o.slashTint ?? 0xc8c0b0, scale: 0.7, offset: 6 }); },
    update(e, t) {
      const sp = (o.speed ?? 160) * (t < (o.time ?? 200) * 0.7 ? 1 : 0.4);
      e.setVelocity(Math.cos(e.atkAngle) * sp, Math.sin(e.atkAngle) * sp);
      e.contactHit(o.hitR ?? 10, e.dmg * (o.mult ?? 1), { knock: o.knock ?? 140, status: o.status });
      return t >= (o.time ?? 200);
    },
  }),
  // Several quick claw swipes in front.
  swipes: (o) => ({
    range: o.range ?? 18, windup: o.windup, recover: o.recover ?? 550,
    start(e) { e.swipeN = 0; },
    update(e, t) {
      const gap = o.gap ?? 200;
      e.setVelocity(Math.cos(e.atkAngle) * 40, Math.sin(e.atkAngle) * 40);
      if (e.swipeN < (o.count ?? 2) && t >= e.swipeN * gap) {
        e.atkAngle = e.target ? Phaser.Math.Angle.Between(e.x, e.y, e.target.x, e.target.y) : e.atkAngle;
        RR.FX.slash(e.scene, e.x, e.y - 4, e.atkAngle, { tint: o.tint ?? 0xb04040, scale: 0.65, flip: e.swipeN % 2 === 1, offset: 6 });
        e.arcHit(o.reach ?? 20, 60, e.dmg, { knock: 90, status: o.status });
        e.swipeN++;
      }
      return t >= (o.count ?? 2) * gap;
    },
  }),
  // Jump onto the target's position; hurts on landing.
  leap: (o) => ({
    range: o.range ?? 50, minRange: o.minRange ?? 0, windup: o.windup, recover: o.recover ?? 700,
    start(e) {
      const d = e.target ? Math.min(o.maxDist ?? 70, Phaser.Math.Distance.Between(e.x, e.y, e.target.x, e.target.y)) : 30;
      e.leapSpeed = d / ((o.time ?? 320) / 1000);
      e.scene.tweens.add({ targets: e, scaleX: e.baseScale * 1.35, scaleY: e.baseScale * 1.35, duration: (o.time ?? 320) / 2, yoyo: true, ease: 'Sine.out' });
      e.landed = false;
    },
    update(e, t) {
      const T = o.time ?? 320;
      if (t < T) e.setVelocity(Math.cos(e.atkAngle) * e.leapSpeed, Math.sin(e.atkAngle) * e.leapSpeed);
      else if (!e.landed) {
        e.landed = true;
        e.setVelocity(0, 0);
        e.setScale(e.baseScale);
        RR.FX.dust(e.scene, e.x, e.y + 1, { count: 5, speed: 26 });
        e.areaHit(e.x, e.y, o.hitR ?? 13, e.dmg, { knock: 150, status: o.status });
      }
      return t >= T + 60;
    },
  }),
  // Fire a projectile at the target (optionally a spread).
  cast: (o) => ({
    range: o.range ?? 120, windup: o.windup, recover: o.recover ?? 900,
    tell(e) { e.castFx = RR.FX.burst(e.scene, e.x, e.y - 8, 'fx/spark', { count: 8, speed: 16, life: 500, tint: o.tint ?? 0xa860e0, blend: Phaser.BlendModes.ADD }); },
    start(e) {
      const n = (o.count ?? 1) + (e.elite ? 2 : 0);
      for (let i = 0; i < n; i++) {
        const a = e.atkAngle + (i - (n - 1) / 2) * 0.28;
        RR.Combat.projectile(e.scene, e.x + Math.cos(a) * 6, e.y - 6 + Math.sin(a) * 6, {
          key: o.key ?? 'fx/shadow_bolt', angle: a, speed: o.speed ?? 75, dmg: e.dmg, life: o.life ?? 2600, radius: 5, owner: e, status: o.status,
          burstTint: o.tint ?? 0xa860e0,
        });
      }
    },
    update: () => true,
  }),
};

RR.Enemy = class extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, type, opts = {}) {
    const def = RR.ENEMY_TYPES[type];
    super(scene, x, y, scene.textures.exists(def.tex) ? def.tex : 'enemies/skeleton_walk', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.enemies?.add(this);
    this.def = def;
    this.type = type;
    this.opts = opts;
    this.ally = !!opts.ally;
    this.elite = !!opts.elite && !def.boss;
    this.boss = !!def.boss;
    this.small = !!opts.small;
    this.statuses = {};
    this.dead = false;
    this.home = { x, y };
    const em = this.elite ? def.eliteMul ?? 1 : 1;
    this.maxHp = Math.round((def.hp * (this.elite ? 2.2 : 1) * (this.small ? 0.35 : 1)) * em);
    this.hp = this.maxHp;
    this.dmg = def.dmg * (this.elite ? 1.35 : 1) * (this.small ? 0.6 : 1);
    this.armor = def.armor || 0;
    this.speed = def.speed * (this.elite ? 1.1 : 1) * (this.small ? 1.2 : 1);
    this.poise = def.poise ?? 10;
    this.hitRadius = def.hitRadius ?? 5;
    this.baseScale = (def.scale ?? 1) * (this.elite ? 1.25 : 1) * (this.small ? 0.65 : 1);
    this.setScale(this.baseScale);
    this.baseAlpha = def.baseAlpha ?? 1;
    this.setAlpha(this.baseAlpha);
    this.setOrigin(0.5, def.originY ?? 0.75);
    const [bw, bh, bx, by] = def.body || [8, 5, 4, 11];
    this.body.setSize(bw, bh).setOffset(bx, by);
    this.setCollideWorldBounds(true);
    this.attacks = def.attacks.map((a) => ({ ...a, readyAt: 0 }));
    this.state = 'idle';
    this.stateT = 0;
    this.thinkAt = 0;
    this.kbUntil = 0;
    this.facing = 1;
    if (def.shadow) this.shadow = scene.add.image(x, y, RR.FX.key(scene, 'fx/shadow_blob', 'fx/ash')).setDepth(4).setScale(def.boss ? 2 : 1);
    if (scene.anims.exists(this.texture.key)) this.play({ key: this.texture.key, startFrame: Phaser.Math.Between(0, RR.frameCount(this.texture) - 1) });
    this.refreshTint();
  }

  // ---------------------------------------------------------------- look
  refreshTint() {
    if (!this.active) return;
    const s = this.statuses || {};
    let t = null;
    if (s.freeze) t = RR.STATUS.freeze.tint;
    else if (s.poison) t = RR.STATUS.poison.tint;
    else if (s.burn) t = s.burn.color === RR.STATUS.burn.color ? RR.STATUS.burn.tint : 0xa0c4ff;
    else if (s.bleed) t = RR.STATUS.bleed.tint;
    else if (this.windupTint) t = 0xff7070;
    else if (this.ally) t = 0x8ee08e;
    else if (this.elite) t = this.def.eliteTint ?? 0xe09a9a;
    else if (this.def.tint) t = this.def.tint;
    if (t === null) this.clearTint(); else this.setTint(t);
  }

  isInvulnerable() { return this.dead || this.state === 'return' || !!this.invuln; }

  // ---------------------------------------------------------------- damage
  damage(n) { return RR.Combat.hit(null, this, { dmg: n, crit: false }); }

  onDamaged(dmg, ctx) {
    if (ctx.attacker && ctx.attacker.active && RR.Combat.isHostilePair(this, ctx.attacker)) this.target = ctx.attacker;
    if (this.state === 'idle' || this.state === 'wander') this.setState('chase');
    this.poise -= dmg * (ctx.heavy ? 2 : 1);
    if (this.poise <= 0 && !this.boss && this.state !== 'attack') {
      this.poise = this.def.poise ?? 10;
      this.endWindup();
      this.setState('hurt');
    }
  }

  knockback(ang, force) {
    const f = force * (this.def.knockMul ?? 1) * (this.elite ? 0.6 : 1);
    if (f < 10 || !this.body) return;
    this.kbVel = { x: Math.cos(ang) * f, y: Math.sin(ang) * f };
    this.kbUntil = this.scene.time.now + 130;
  }

  die(byPlayer) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    const scene = this.scene, x = this.x, y = this.y;
    this.endWindup();
    this.setState('dead');
    this.setVelocity(0, 0);
    this.body.enable = false;
    RR.Combat.clearAllStatuses(this);
    this.anims.stop();
    const fx = this.def.deathFx || 'bones';
    if (fx === 'bones') RR.FX.boneChips(scene, x, y - 5, { count: this.boss ? 30 : 12 });
    if (fx === 'blood') { RR.FX.blood(scene, x, y - 4, -Math.PI / 2, { count: 12 }); RR.FX.decal(scene, x, y + 1, 'fx/blood_splat', { tint: this.def.bloodTint, alpha: 0.8 }); }
    if (fx === 'slime') { RR.FX.burst(scene, x, y - 3, 'fx/blood', { count: 12, speed: 70, gravity: 120, tint: 0x6a9a3a }); RR.FX.decal(scene, x, y + 1, 'fx/blood_splat', { tint: 0x6a9a3a, alpha: 0.7 }); }
    if (fx === 'smoke' || this.boss) RR.playOnce(scene, 'fx/death_smoke', x, y - 6, { fps: 14, depth: y + 2, scale: this.boss ? 1.6 : 0.8 });
    RR.bus.emit('enemy:killed', { enemy: this, type: this.type, x, y, scene, byPlayer: !!byPlayer, elite: this.elite, noLoot: !!(this.opts.noLoot || this.ally) });
    // Loot is dropped by ITEMS from enemy:killed (do not call RR.Loot.drop here).
    this.def.onDeath?.(this);
    // Collapse, then dissolve.
    this.shadow?.destroy();
    scene.tweens.add({ targets: this, scaleY: this.baseScale * 0.3, duration: 220, ease: 'Quad.in' });
    scene.tweens.add({ targets: this, alpha: 0, delay: 260, duration: 420, onComplete: () => this.destroy() });
  }

  // ---------------------------------------------------------------- hit helpers
  foes(x, y, r) { return RR.Combat.foesOf(this, x, y, r); }

  contactHit(r, dmg, opts) {
    const cx = this.x + Math.cos(this.atkAngle) * 5, cy = this.y + Math.sin(this.atkAngle) * 5;
    for (const f of this.foes(cx, cy, r)) {
      if (this.hitOnce?.has(f)) continue;
      this.hitOnce?.add(f);
      RR.Combat.hit(this, f, { dmg, ...opts });
    }
  }

  arcHit(reach, arcDeg, dmg, opts) {
    const list = RR.Combat.inArc(this.foes(this.x, this.y, reach + 12), this.x, this.y, this.atkAngle, Phaser.Math.DegToRad(arcDeg), reach);
    list.forEach((f) => RR.Combat.hit(this, f, { dmg, ...opts }));
    return list.length;
  }

  areaHit(x, y, r, dmg, opts) { this.foes(x, y, r).forEach((f) => RR.Combat.hit(this, f, { dmg, ...opts })); }

  // ---------------------------------------------------------------- AI
  setState(s) { this.state = s; this.stateT = 0; }

  validTarget(t) {
    if (!t || !t.active) return false;
    if (t.isPlayer) return t.state !== 'dead' && !this.ally;
    return !t.dead && RR.Combat.isHostilePair(this, t);
  }

  // Nearest foe within aggro radius (player + allies for hostiles; hostiles for allies).
  findTarget() {
    const aggro = this.def.aggro ?? 90;
    const from = this.ally && this.scene.player ? this.scene.player : this;
    let best = null, bestD = this.ally ? aggro * 1.4 : aggro;
    const consider = (t) => {
      if (!this.validTarget(t)) return;
      const d = Phaser.Math.Distance.Between(from.x, from.y, t.x, t.y);
      if (d < bestD) { best = t; bestD = d; }
    };
    if (!this.ally) consider(this.scene.player);
    this.scene.enemies.getChildren().forEach(consider);
    return best;
  }

  moveToward(x, y, speed) {
    const a = Phaser.Math.Angle.Between(this.x, this.y, x, y);
    this.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
    return a;
  }

  update(time, delta) {
    if (this.dead || !this.active || !this.body) return;
    const scene = this.scene;
    this.syncAttachments();
    if (RR.FX.frozen(scene)) return;
    this.stateT += delta;
    const now = scene.time.now;
    if (now < this.kbUntil) {
      this.setVelocity(this.kbVel.x, this.kbVel.y);
      return;
    }
    const slow = RR.Combat.slowOf(this);
    if (this.statuses.freeze && this.state !== 'attack') { this.setVelocity(0, 0); return; }
    this.think(now, delta, slow);
    this.animate();
  }

  think(now, delta, slow) {
    const def = this.def;
    const p = this.scene.player;
    // Re-pick targets a few times per second (cheap).
    if (now >= this.thinkAt) {
      this.thinkAt = now + 220;
      if (!this.validTarget(this.target)) this.target = null;
      const leashFrom = this.ally && p ? p : this.home;
      if (this.target && !this.ally && Phaser.Math.Distance.Between(leashFrom.x, leashFrom.y, this.x, this.y) > (def.leash ?? 180) && ['chase', 'recover'].includes(this.state)) {
        this.target = null;
        this.setState('return');
      } else if (this.target && Phaser.Math.Distance.Between(this.x, this.y, this.target.x, this.target.y) > (def.aggro ?? 90) * 2.2) this.target = null;
      if (!this.target && this.state !== 'return') this.target = this.findTarget();
      if (this.target && (this.state === 'idle' || this.state === 'wander' || this.state === 'follow')) this.onAggro();
    }
    const spd = this.speed * slow;
    const t = this.target;
    switch (this.state) {
      case 'idle':
        this.setVelocity(0, 0);
        if (this.ally && p && Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) > 28) { this.setState('follow'); break; }
        if (this.stateT > (this.idleFor ??= Phaser.Math.Between(700, 2200))) { this.idleFor = null; this.setState('wander'); this.pickWander(); }
        break;
      case 'wander':
        this.setVelocity(this.wanderV.x * slow, this.wanderV.y * slow);
        if (this.stateT > this.wanderFor) this.setState('idle');
        break;
      case 'follow': // allies trail the player
        if (!p || Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) < 20) { this.setState('idle'); break; }
        this.moveToward(p.x, p.y, Math.max(spd, 70));
        break;
      case 'return': {
        const d = Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y);
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5 * (delta / 1000));
        if (d < 6 || this.stateT > 6000) { this.setVelocity(0, 0); this.setState('idle'); if (this.stateT > 6000) this.setPosition(this.home.x, this.home.y); }
        else this.moveToward(this.home.x, this.home.y, spd * 1.3);
        break;
      }
      case 'chase': {
        if (!t) { this.setState(this.ally ? 'follow' : 'idle'); break; }
        const d = Phaser.Math.Distance.Between(this.x, this.y, t.x, t.y);
        const atk = this.pickAttack(d, now);
        if (atk) { this.startWindup(atk); break; }
        this.chaseMove(t, d, spd, now);
        break;
      }
      case 'windup': {
        this.setVelocity(0, 0);
        const a = this.curAttack;
        // Track the target until the last 120 ms, then lock (fair to dodge).
        if (t && this.stateT < a.windupMs - 120) this.atkAngle = Phaser.Math.Angle.Between(this.x, this.y, t.x, t.y);
        this.facing = Math.cos(this.atkAngle) < 0 ? -1 : 1;
        if (this.stateT >= a.windupMs) {
          this.endWindup();
          this.setState('attack');
          a.start?.(this);
        }
        break;
      }
      case 'attack': {
        const a = this.curAttack;
        if (a.update(this, this.stateT, delta)) {
          this.setVelocity(0, 0);
          a.readyAt = now + (a.cooldown ?? 0);
          this.setState('recover');
        }
        break;
      }
      case 'recover':
        this.body.velocity.scale(0.8);
        if (this.stateT >= (this.curAttack?.recover ?? 600)) this.setState('chase');
        break;
      case 'hurt':
        this.body.velocity.scale(0.8);
        if (this.stateT >= 200) this.setState('chase');
        break;
    }
  }

  onAggro() {
    this.setState('chase');
    if (!this.ally) RR.FX.burst(this.scene, this.x, this.y - 14, 'fx/spark', { count: 3, speed: 12, life: 300, tint: 0xff4030 });
  }

  pickWander() {
    const a = Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y) > 40
      ? Phaser.Math.Angle.Between(this.x, this.y, this.home.x, this.home.y) + Phaser.Math.FloatBetween(-0.5, 0.5)
      : Math.random() * Math.PI * 2;
    const s = this.speed * 0.45;
    this.wanderV = { x: Math.cos(a) * s, y: Math.sin(a) * s };
    this.wanderFor = Phaser.Math.Between(600, 1600);
  }

  // Default chase: straight at the target. Types may override with def.chase(e, t, d, spd, now).
  chaseMove(t, d, spd, now) {
    if (this.def.chase) { this.def.chase(this, t, d, spd, now); return; }
    if (d > 8) this.moveToward(t.x, t.y, spd); else this.setVelocity(0, 0);
  }

  pickAttack(d, now) {
    const ok = this.attacks.filter((a) => now >= a.readyAt && d <= a.range && d >= (a.minRange ?? 0) && (!a.can || a.can(this, d)));
    if (!ok.length) return null;
    const total = ok.reduce((s, a) => s + (a.weight ?? 1), 0);
    let r = Math.random() * total;
    return ok.find((a) => (r -= a.weight ?? 1) <= 0) || ok[0];
  }

  // The readable tell: freeze, squash, red eyes, red tint, enemy:windup.
  startWindup(a) {
    this.curAttack = a;
    a.windupMs = (a.windup ?? this.def.windup ?? 450) * (this.windupMul ?? 1);
    this.atkAngle = this.target ? Phaser.Math.Angle.Between(this.x, this.y, this.target.x, this.target.y) : 0;
    this.setState('windup');
    this.setVelocity(0, 0);
    this.anims.pause();
    this.windupTint = true;
    this.refreshTint();
    const scene = this.scene;
    if (scene.textures.exists('fx/eye_flash')) {
      const [ex, ey] = this.def.eye || [0, -9];
      this.eye = scene.add.image(this.x + ex * this.facing * this.baseScale, this.y + ey * this.baseScale, 'fx/eye_flash').setDepth(this.y + 2).setBlendMode(Phaser.BlendModes.ADD);
      this.eyeOff = [ex, ey];
      scene.tweens.add({ targets: this.eye, alpha: { from: 1, to: 0.3 }, duration: 110, yoyo: true, repeat: -1 });
    }
    this.squashTw = scene.tweens.add({
      targets: this, scaleX: this.baseScale * 1.14, scaleY: this.baseScale * 0.84, duration: Math.min(260, a.windupMs * 0.6), ease: 'Quad.out',
    });
    a.tell?.(this);
    RR.bus.emit('enemy:windup', { enemy: this });
  }

  endWindup() {
    if (this.squashTw) { this.squashTw.stop(); this.squashTw = null; if (!this.dead) this.setScale(this.baseScale); }
    this.eye?.destroy(); this.eye = null;
    this.castFx = null;
    if (this.windupTint) { this.windupTint = false; this.refreshTint(); }
    if (this.anims?.isPaused && !this.statuses?.freeze) this.anims.resume();
  }

  animate() {
    const v = this.body.velocity;
    const moving = v.lengthSq() > 16;
    const key = this.texture.key;
    if (this.state === 'windup' || this.statuses.freeze) { /* hold pose */ } else if (moving || this.def.alwaysAnimate) { if (!this.anims.isPlaying && this.scene.anims.exists(key)) this.play(key, true); } else this.anims.stop();
    if (this.state === 'chase' || this.state === 'attack' || this.state === 'windup') {
      const fx = this.state === 'chase' && this.target ? this.target.x - this.x : Math.cos(this.atkAngle || 0);
      if (Math.abs(fx) > 1 || this.state !== 'chase') this.facing = fx < 0 ? -1 : 1;
    } else if (Math.abs(v.x) > 2) this.facing = v.x < 0 ? -1 : 1;
    this.setFlipX(this.def.faceLeft ? this.facing > 0 : this.facing < 0);
  }

  syncAttachments() {
    const bob = this.def.float ? Math.sin(this.scene.time.now / 260 + this.home.x) * 2 : 0;
    this.shadow?.setPosition(Math.round(this.x), Math.round(this.y + 2 + (this.def.float ? 4 : 0)));
    if (this.def.float && this._bob !== Math.round(bob)) {
      // Raise the sprite without moving the physics body (shift origin and body offset together).
      const d = Math.round(bob) - (this._bob || 0);
      this._bob = Math.round(bob);
      this.setDisplayOrigin(this.displayOriginX, this.displayOriginY + d);
      this.body.setOffset(this.body.offset.x, this.body.offset.y + d);
    }
    if (this.eye) this.eye.setPosition(Math.round(this.x + this.eyeOff[0] * this.facing * this.baseScale), Math.round(this.y + this.eyeOff[1] * this.baseScale));
    this.setDepth(this.y);
  }

  preDestroy() {
    this.dead = true;
    this.shadow?.destroy();
    this.eye?.destroy();
    this.squashTw?.stop();
    Object.values(this.statuses || {}).forEach((s) => s.emitter?.destroy());
    this.onRemoved?.();
    super.preDestroy?.();
  }
};

RR.spawnEnemy = (scene, type, x, y, opts = {}) => {
  const def = RR.ENEMY_TYPES[type];
  if (!def) { console.warn('unknown enemy type', type); return null; }
  const Cls = def.cls ? def.cls() : RR.Enemy;
  return new Cls(scene, x, y, type, opts);
};

// Map spawners remember what they spawned so bonfires/death can respawn the world.
RR.mapSpawner = (type) => (scene, s) => {
  scene._enemySpawns = scene._enemySpawns || [];
  scene._enemySpawns.push({ type, s });
  return RR.spawnFromRecord(scene, { type, s });
};
RR.spawnFromRecord = (scene, rec) => {
  const def = RR.ENEMY_TYPES[rec.type];
  if (!def) return null;
  if (def.boss && RR.ns('world', { bossesKilled: {} }).bossesKilled?.[rec.type]) return null;
  const elite = !def.boss && Math.random() < (RR.ELITE_CHANCE ?? 0.08);
  return RR.spawnEnemy(scene, rec.type, rec.s.x, rec.s.y, { spawn: rec.s, elite, mapSpawn: true });
};
