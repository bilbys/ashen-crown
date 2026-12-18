// Bosses: the Ash Knight (flaming greatsword) and the Bone Colossus (slams + summons).
// Each attack has a floor telegraph during its windup. Phase 2 at 50% HP: a roar, faster windups, extra patterns.
// boss:start when the player comes near, boss:end on death ({killed:true}) or when the fight resets ({killed:false}).
// Bosses have a poise bar too: break it (heavy attacks count double) and they reel, taking +30% damage.
// def.drops: item ids dropped on the FIRST kill only (story items), guarded with RR.ITEMS.
// (The Ash Knight's sigil_crown is dropped by ITEMS' loot code, so it is not listed here.)
RR.Boss = class extends RR.Enemy {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.engaged = false;
    this.phase = 1;
    this.windupMul = 1;
    this.onRemoved = () => { if (this.engaged && !this.killedFlag) RR.bus.emit('boss:end', { enemy: this, name: this.def.name, killed: false }); };
  }

  update(time, delta) {
    if (this.dead || !this.active) return;
    const p = this.scene.player;
    const pd = p ? Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) : 1e9;
    const alive = p && p.state !== 'dead';
    if (!this.engaged && alive && pd < (this.def.engage ?? 130)) {
      this.engaged = true;
      this.target = p;
      this.setState('chase');
      RR.bus.emit('boss:start', { enemy: this, name: this.def.name });
      RR.FX.shake(this.scene, 0.004, 300);
    } else if (this.engaged && (!alive || Phaser.Math.Distance.Between(p.x, p.y, this.home.x, this.home.y) > (this.def.leash ?? 330))) {
      this.reset();
    }
    if (!this.engaged && this.state !== 'return') { this.setVelocity(0, 0); this.syncAttachments(); this.animate(); return; }
    super.update(time, delta);
  }

  // Player fled or died: heal up, walk home, end the boss bar.
  reset() {
    this.engaged = false;
    this.endWindup();
    this.hp = this.maxHp;
    this.poise = this.maxPoise;
    this.phase = 1;
    this.windupMul = 1;
    this.speed = this.def.speed;
    this.invuln = false;
    this.target = null;
    this.setState('return');
    RR.bus.emit('boss:end', { enemy: this, name: this.def.name, killed: false });
  }

  findTarget() { return this.engaged ? super.findTarget() || this.scene.player : null; }
  validTarget(t) { return super.validTarget(t); }

  onDamaged(dmg, ctx) {
    super.onDamaged(dmg, ctx);
    if (this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.5 && !this.def.phases) this.enterPhase2();
  }

  enterPhase2() {
    this.phase = 2;
    this.windupMul = 0.75;
    this.speed = this.def.speed * 1.25;
    this.endWindup();
    this.setState('recover');
    this.curAttack = { recover: 1000 };
    this.invuln = true;
    this.scene.time.delayedCall(900, () => { this.invuln = false; });
    RR.FX.shake(this.scene, 0.008, 500);
    RR.FX.screenFlash(this.scene, this.def.phaseColor ?? 0xff6a1f, 0.12, 400);
    this.def.onPhase2?.(this);
    this.refreshTint();
  }

  refreshTint() {
    super.refreshTint();
    if (this.phase === 2 && !this.windupTint && !Object.keys(this.statuses || {}).length && this.active) this.setTint(this.def.phase2Tint ?? 0xffc8b0);
  }

  isInvulnerable() { return this.dead || !!this.invuln; }

  die(byPlayer) {
    if (this.dead) return;
    this.killedFlag = true;
    const world = RR.ns('world', { bossesKilled: {} });
    world.bossesKilled = world.bossesKilled || {};
    const firstKill = !world.bossesKilled[this.type];
    world.bossesKilled[this.type] = true;
    const scene = this.scene, x = this.x, y = this.y;
    RR.FX.hitstop(scene, 260);
    RR.FX.shake(scene, 0.01, 600);
    RR.FX.screenFlash(scene, 0xffffff, 0.2, 300);
    this.liveSummons().forEach((s) => s.die(false));
    super.die(byPlayer);
    if (firstKill) RR.dropStoryItems(scene, x, y, this.def.drops);
    RR.bus.emit('boss:end', { enemy: this, name: this.def.name, killed: true });
  }
};

// Guaranteed story drops (sigil, Andúril...): each id only if ITEMS defines it.
RR.dropStoryItems = (scene, x, y, ids) => {
  (ids || []).forEach((id, i) => {
    if (!RR.ITEMS?.[id]) { console.warn('story drop missing item def', id); return; }
    scene.time.delayedCall(400 + i * 250, () => { if (RR.FX.alive(scene)) RR.Loot?.drop?.(scene, x + (i - 0.5) * 28, y + 6, id); });
  });
};

{ // block scope for helpers
  const T = RR.Telegraph;
  const angTo = (e, t) => (t ? Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) : e.atkAngle || 0);
  const FIRE = 0xff6a1f;

  // Line of fire patches from (x, y) along angle.
  const fireLine = (e, angle, n, step, delay, life) => {
    for (let i = 1; i <= n; i++) {
      e.scene.time.delayedCall(i * delay, () => {
        if (!e.scene || !e.scene.sys.isActive()) return;
        const x = e.x + Math.cos(angle) * step * i, y = e.y + Math.sin(angle) * step * i;
        const tile = e.scene.solids?.getTileAtWorldXY(x, y);
        if (tile && tile.collides) return;
        RR.Combat.hazard(e.scene, x, y, { r: 8, life, dmg: e.dmg * 0.25, tick: 400, owner: e, status: { kind: 'burn', dps: 4, duration: 2000 } });
      });
    }
  };
  const fireRing = (e, r, n, life) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      RR.Combat.hazard(e.scene, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.8, { r: 8, life, dmg: e.dmg * 0.25, tick: 400, owner: e, status: { kind: 'burn', dps: 4, duration: 2000 } });
    }
  };

  // -------------------------------------------------------------- Ash Knight
  const sweep = {
    name: 'sweep', range: 34, windup: 650, recover: 750, weight: 3,
    tell(e) {
      e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(100), 40, e.curAttack.windupMs);
      e.tellFx = RR.FX.burst(e.scene, e.x + Math.cos(e.atkAngle) * 8, e.y - 10, 'fx/ember', { count: 14, speed: 22, life: e.curAttack.windupMs, gravity: -30 });
    },
    start(e) { e.sweepN = 0; e.sweepAt = 0; },
    update(e, t) {
      const count = e.phase === 2 ? 2 : 1;
      if (e.sweepN < count && t >= e.sweepAt) {
        if (e.sweepN > 0) { e.atkAngle = angTo(e, e.target); T.arc(e.scene, e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(100), 40, 160); }
        RR.FX.slash(e.scene, e.x, e.y - 8, e.atkAngle, { tint: FIRE, scale: 2, flip: e.sweepN % 2 === 1, offset: 14 });
        RR.FX.burst(e.scene, e.x + Math.cos(e.atkAngle) * 22, e.y + Math.sin(e.atkAngle) * 22 - 6, 'fx/ember', { count: 16, speed: 70, life: 500, blend: Phaser.BlendModes.ADD });
        e.arcHit(40, 100, e.dmg, { knock: 240, status: { kind: 'burn', dps: 4, duration: 2500 } });
        RR.FX.shake(e.scene, 0.004, 120);
        e.sweepN++;
        e.sweepAt = t + (e.sweepN === 1 ? 420 : 0);
        if (e.sweepN === 1 && count > 1) e.setVelocity(Math.cos(e.atkAngle) * 60, Math.sin(e.atkAngle) * 60);
      }
      if (t > 140) e.body.velocity.scale(0.85);
      return e.sweepN >= count && t >= e.sweepAt + 200;
    },
  };
  const firewave = {
    name: 'firewave', range: 150, minRange: 36, windup: 700, recover: 850, weight: 2, cooldown: 2500,
    tell(e) {
      const fan = e.phase === 2 ? [-0.45, 0, 0.45] : [0];
      fan.forEach((o) => e.tele('arc', e.x, e.y, e.atkAngle + o, Phaser.Math.DegToRad(12), 118, e.curAttack.windupMs)); // a narrow wedge: he has no projectiles, so no aim line
      RR.playOnce(e.scene, 'fx/fire_burst', e.x, e.y - 14, { fps: 12, depth: e.y + 5, scale: 0.8, blend: Phaser.BlendModes.ADD });
    },
    start(e) {
      const fan = e.phase === 2 ? [-0.45, 0, 0.45] : [0];
      fan.forEach((o) => fireLine(e, e.atkAngle + o, 7, 16, 60, e.phase === 2 ? 3600 : 2600));
      RR.FX.shake(e.scene, 0.003, 200);
    },
    update: (e, t) => t > 300,
  };
  const charge = {
    name: 'charge', range: 160, minRange: 50, windup: 600, recover: 900, weight: 2, cooldown: 3000,
    tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(16), 120, e.curAttack.windupMs); RR.FX.dust(e.scene, e.x, e.y, { count: 5, speed: 20 }); },
    start(e) { e.hitOnce = new Set(); e.lastFire = 0; },
    update(e, t) {
      const sp = t < 420 ? 250 : 60;
      e.setVelocity(Math.cos(e.atkAngle) * sp, Math.sin(e.atkAngle) * sp);
      if (Math.floor(t / 45) !== e._ai) { e._ai = Math.floor(t / 45); RR.FX.afterimage(e, { alpha: 0.35, tint: FIRE }); }
      e.contactHit(15, e.dmg * 0.9, { knock: 280 });
      if (e.phase === 2 && t - e.lastFire > 70 && t < 420) { e.lastFire = t; RR.Combat.hazard(e.scene, e.x, e.y, { r: 8, life: 2200, dmg: e.dmg * 0.25, tick: 400, owner: e, status: { kind: 'burn', dps: 4, duration: 2000 } }); }
      return t >= 500;
    },
  };

  // v0.37: a leap onto you that leaves a ring of fire, and a quick low thrust that catches a roll too early
  const ashLeap = (() => {
    const base = RR.Attacks.leap({ name: 'ash_leap', range: 170, minRange: 70, windup: 650, recover: 950, cooldown: 6500, weight: 2, maxDist: 150, hitR: 26, time: 420, mult: 1.1, slam: true });
    return { ...base, start(e) { base.start(e); RR.FX.burst(e.scene, e.x, e.y - 6, 'fx/ember', { count: 12, speed: 40, life: 500, blend: Phaser.BlendModes.ADD }); },
      update(e, t) { const was = e.landed, done = base.update(e, t); if (!was && e.landed) { fireRing(e, 26, e.phase === 2 ? 10 : 6, e.phase === 2 ? 3200 : 2200); RR.FX.shake(e.scene, 0.007, 220); } return done; } };
  })();
  const thrust = {
    name: 'ember_thrust', range: 60, minRange: 20, windup: 380, recover: 700, weight: 1.5, cooldown: 2600,
    tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(24), 58, e.curAttack.windupMs); },
    start(e) { e.hitOnce = new Set(); RR.FX.slash(e.scene, e.x, e.y - 8, e.atkAngle, { tint: FIRE, scale: 1.4, offset: 18 }); },
    update(e, t) {
      const sp = t < 200 ? 230 : 40;
      e.setVelocity(Math.cos(e.atkAngle) * sp, Math.sin(e.atkAngle) * sp);
      e.contactHit(16, e.dmg * 0.8, { knock: 200, status: { kind: 'burn', dps: 4, duration: 2000 } });
      return t >= 260;
    },
  };

  // -------------------------------------------------------------- Bone Colossus
  // v0.37: a quake in three widening bands (roll through each one), and a wall of bone spikes that fences you in
  const quake = {
    name: 'quake', range: 120, windup: 1000, recover: 1300, weight: 1.5, cooldown: 7500,
    tell(e) { e.tele('circle', e.x, e.y, 30, e.curAttack.windupMs); RR.FX.callout?.(e.scene, e.x, e.y - 50, 'QUAKE', 0xd8cdb4); e.scene.tweens.add({ targets: e, scaleY: e.baseScale * 1.15, duration: e.curAttack.windupMs * 0.8 }); },
    start(e) { e.setScale(e.baseScale); e.qx = e.x; e.qy = e.y; e.qN = 0; RR.FX.shake(e.scene, 0.01, 400); },
    update(e, t) {
      const bands = e.phase === 2 ? 4 : 3;
      while (e.qN < bands && t >= e.qN * 420) {
        const r0 = 6 + e.qN * 30, r1 = r0 + 30;
        RR.FX.ring(e.scene, e.qx, e.qy, { r0, r1, color: 0xd8cdb4, ms: 300, width: 3 });
        RR.FX.dust(e.scene, e.qx + (Math.random() - 0.5) * r1, e.qy + (Math.random() - 0.5) * r1 * 0.6, { count: 6, speed: 40 });
        e.foes(e.qx, e.qy, r1).forEach((f) => { if (Phaser.Math.Distance.Between(e.qx, e.qy, f.x, f.y) >= r0) RR.Combat.hit(e, f, { dmg: e.dmg * 0.7, knock: 120 }); });
        e.qN++;
      }
      return e.qN >= bands && t >= bands * 420;
    },
  };
  const boneWall = {
    name: 'bone_wall', range: 200, minRange: 40, windup: 850, recover: 900, weight: 1.5, cooldown: 9000, lock: true,
    tell(e) {
      const t = e.target || e, n = e.phase === 2 ? 10 : 8;
      e.wallAt = [];
      for (let i = 0; i < n; i++) {
        if (i === Math.floor(n * 0.75)) continue; // one gap to slip through
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.2, p = { x: t.x + Math.cos(a) * 34, y: t.y + Math.sin(a) * 26 };
        if (!RR.openAt(e.scene, p.x, p.y)) continue;
        e.wallAt.push(p);
        e.tele('circle', p.x, p.y, 9, e.curAttack.windupMs);
      }
    },
    start(e) {
      (e.wallAt || []).forEach((p) => {
        RR.FX.boneChips(e.scene, p.x, p.y, { count: 6 });
        e.areaHit(p.x, p.y, 10, e.dmg * 0.6, { knock: 160 });
        RR.Combat.hazard(e.scene, p.x, p.y, { r: 9, life: 2600, dmg: e.dmg * 0.25, tick: 450, owner: e, status: { kind: 'bleed', dps: 3, duration: 2000 } });
      });
      RR.FX.shake(e.scene, 0.005, 200);
    },
    update: (e, t) => t > 140,
  };
  const slam = {
    name: 'slam', range: 46, windup: 800, recover: 900, weight: 3, lock: true,
    tell(e) {
      e.slamAt = { x: e.x + Math.cos(e.atkAngle) * 14, y: e.y + Math.sin(e.atkAngle) * 14 };
      e.tele('circle', e.slamAt.x, e.slamAt.y, 44, e.curAttack.windupMs);
      e.scene.tweens.add({ targets: e, scaleY: e.baseScale * 1.12, duration: e.curAttack.windupMs * 0.8 });
    },
    start(e) { e.slamN = 0; e.slamT = 0; },
    update(e, t) {
      const count = e.phase === 2 ? 2 : 1;
      if (e.slamN < count && t >= e.slamT) {
        if (e.slamN > 0) e.slamAt = { x: e.target ? e.target.x : e.x, y: e.target ? e.target.y : e.y };
        const { x, y } = e.slamAt;
        e.setScale(e.baseScale);
        RR.playOnce(e.scene, 'fx/shockwave', x, y, { fps: 16, scale: 1.9, depth: 5 });
        RR.FX.boneChips(e.scene, x, y, { count: 14 });
        RR.FX.dust(e.scene, x, y, { count: 10, speed: 50 });
        RR.FX.shake(e.scene, 0.008, 260);
        e.areaHit(x, y, 44, e.dmg, { knock: 260 });
        if (e.phase === 2) {
          for (let i = 0; i < 8; i++) {
            RR.Combat.projectile(e.scene, x, y - 4, { key: 'fx/bone_shard', angle: (i / 8) * Math.PI * 2, speed: 95, dmg: e.dmg * 0.4, life: 1600, radius: 4, owner: e, burstKey: 'fx/bone_chip', burstTint: 0xd8cdb4 });
          }
        }
        e.slamN++;
        if (e.slamN < count) {
          e.slamT = t + 650;
          if (e.target) T.circle(e.scene, e.target.x, e.target.y, 44, 650);
        }
      }
      return e.slamN >= count && t >= e.slamT + 250;
    },
  };
  const bash = {
    name: 'bash', range: 28, windup: 550, recover: 600, weight: 2,
    tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(75), 32, e.curAttack.windupMs); },
    start(e) {
      RR.FX.slash(e.scene, e.x, e.y - 8, e.atkAngle, { tint: 0xd8cdb4, scale: 1.6, offset: 12 });
      e.arcHit(32, 75, e.dmg * 0.75, { knock: 220 });
      RR.FX.shake(e.scene, 0.004, 120);
    },
    update: (e, t) => t > 120,
  };
  const summon = {
    name: 'summon', range: 400, windup: 900, recover: 700, weight: 2, cooldown: 9000,
    can: (e) => e.liveSummons().length < (e.phase === 2 ? 4 : 2),
    tell(e) {
      e.summonAt = [0, 1, 2].slice(0, e.phase === 2 ? 3 : 2).map((i) => {
        const a = Math.random() * Math.PI * 2;
        return { x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 22 };
      });
      e.summonAt.forEach((p) => RR.playOnce(e.scene, 'fx/shadow_portal', p.x, p.y - 4, { fps: 192 / 32 / (e.curAttack.windupMs / 1000), depth: p.y - 1 }));
    },
    start(e) {
      e.summons = (e.summons || []).filter((s) => s.active && !s.dead);
      e.summonAt.forEach((p) => {
        const tile = e.scene.solids?.getTileAtWorldXY(p.x, p.y);
        if (tile && tile.collides) return;
        const s = RR.spawnEnemy(e.scene, 'skeleton', p.x, p.y, { noLoot: true, summoned: true, tier: e.tier });
        if (!s) return;
        s.target = e.target; s.setState('chase');
        s.home = { x: e.home.x, y: e.home.y };
        RR.FX.burst(e.scene, p.x, p.y - 4, 'fx/spark', { count: 8, speed: 30, tint: 0x6a2aa0, blend: Phaser.BlendModes.ADD });
        e.summons.push(s);
      });
    },
    update: (e, t) => t > 200,
  };

  Object.assign(RR.ENEMY_TYPES, {
    boss_ash_knight: {
      name: 'The Ash Knight', boss: true, cls: () => RR.Boss, tex: 'enemies/boss_ash_knight', hp: 440, speed: 42, dmg: 18, armor: 6, poise: 110, staggerMs: 1300,
      body: [14, 8, 9, 22], originY: 0.85, hitRadius: 10, knockMul: 0.08, aggro: 200, leash: 330, engage: 130, shadow: true,
      hitFx: 'spark', deathFx: 'smoke', immune: ['burn'], eye: [2, -22], phaseColor: 0xff6a1f, phase2Tint: 0xffc0a0,
      attacks: [sweep, firewave, charge, ashLeap, thrust],
      onPhase2(e) {
        RR.playOnce(e.scene, 'fx/fire_burst', e.x, e.y - 12, { fps: 12, scale: 2, depth: e.y + 5, blend: Phaser.BlendModes.ADD });
        fireRing(e, 30, 10, 3000);
      },
    },
    boss_bone_colossus: {
      name: 'The Bone Colossus', boss: true, cls: () => RR.Boss, tex: 'enemies/boss_bone_colossus', hp: 560, speed: 28, dmg: 20, armor: 10, poise: 140, staggerMs: 1300, undead: true,
      body: [18, 9, 7, 21], originY: 0.85, hitRadius: 11, knockMul: 0.03, aggro: 200, leash: 330, engage: 130, shadow: true,
      hitFx: 'bone', deathFx: 'bones', immune: ['bleed', 'poison'], eye: [0, -22], phaseColor: 0xd8cdb4, phase2Tint: 0xe8c8c8,
      attacks: [slam, bash, summon, quake, boneWall],
      onPhase2(e) {
        const sm = e.attacks.find((a) => a.name === 'summon');
        if (sm) sm.readyAt = 0;
        RR.playOnce(e.scene, 'fx/shockwave', e.x, e.y, { fps: 14, scale: 2.4, depth: 5 });
        RR.FX.boneChips(e.scene, e.x, e.y - 10, { count: 20 });
      },
    },
  });
}

Object.assign(RR.ANIM_FPS, { 'enemies/boss_ash_knight': 6, 'enemies/boss_bone_colossus': 4, 'fx/shockwave': 16 });
