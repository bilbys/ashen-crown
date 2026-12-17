// Corrupted Isildur, the Hollow King (boss_isildur, legend 'I', throne room of Blackspire Keep).
// Phase 1: sword combos, crown-shard throws, a royal thrust.
// Phase 2 (66%): summons ash wraiths and sweeps the floor with fire.
// Phase 3 (33%): the crown blazes; teleport slashes and radial shockwaves with safe gaps.
// Intro: letterboxed name card (plus the HUD bar from boss:start). Death: slow motion, the crown shatters,
// then Andúril and the crown shard drop (first kill, guarded by RR.ITEMS) and boss:end fires.
{ // block scope
const T = RR.Telegraph;
const angTo = (e, t) => (t ? Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) : e.atkAngle || 0);
const EMBER = 0xff8a2a;
const TEX = { idle: 'enemies/boss_isildur_idle', walk: 'enemies/boss_isildur_walk', attack: 'enemies/boss_isildur_attack' };
const CROWN_Y = -38; // crown height above the feet (px, unscaled)

// -------------------------------------------------------------- phase 1
const combo = {
  name: 'combo', range: 34, windup: 620, recover: 800, weight: 3,
  tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(60), 40); e.pose = 1; },
  start(e) { e.comboN = 0; e.comboAt = 0; e.comboEnd = 1e9; e.nextAng = e.atkAngle; },
  update(e, t) {
    const n = e.phase >= 3 ? 4 : 3;
    if (e.comboN < n && t >= e.comboAt) {
      e.atkAngle = e.nextAng;
      const last = e.comboN === n - 1;
      RR.FX.slash(e.scene, e.x, e.y - 14, e.atkAngle, { tint: EMBER, scale: last ? 2.1 : 1.7, flip: e.comboN % 2 === 1, offset: 16 });
      e.arcHit(40, 60, e.dmg * (last ? 1.3 : 0.85), { knock: last ? 260 : 150, status: e.phase >= 2 ? { kind: 'burn', dps: 4, duration: 2000 } : undefined });
      e.setVelocity(Math.cos(e.atkAngle) * 80, Math.sin(e.atkAngle) * 80);
      e.pose = e.comboN % 2 ? 3 : 2;
      if (last) RR.FX.shake(e.scene, 0.004, 140);
      e.comboN++;
      if (e.comboN < n) {
        e.comboAt = t + (e.phase >= 3 ? 300 : 360);
        e.nextAng = angTo(e, e.target);
        T.arc(e.scene, e.x, e.y, e.nextAng, Phaser.Math.DegToRad(60), 40, e.comboAt - t);
      } else e.comboEnd = t + 260;
    }
    e.body.velocity.scale(0.88);
    return e.comboN >= n && t >= e.comboEnd;
  },
};
const shards = {
  name: 'shards', range: 170, minRange: 44, windup: 700, recover: 900, cooldown: 3200, weight: 2,
  tell(e) {
    const n = e.phase >= 2 ? 5 : 3;
    for (let i = 0; i < n; i++) e.tele('line', e.x, e.y - 8, e.atkAngle + (i - (n - 1) / 2) * 0.22, 150, 6);
    e.crownBurst(6);
    e.pose = 1;
  },
  start(e) {
    const n = e.phase >= 2 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      e.shoot(e.atkAngle + (i - (n - 1) / 2) * 0.22, { key: 'fx/crown_shard', speed: 150, mult: 0.7, life: 1400, radius: 4, knock: 120, status: { kind: 'burn', dps: 3, duration: 1500 }, burstKey: 'fx/ember', burstTint: EMBER }, e.x, e.y - 8);
    }
    e.pose = 2;
  },
  update: (e, t) => t > 200,
};
const thrust = RR.Attacks.charge({ name: 'royal_thrust', range: 110, minRange: 36, speed: 280, time: 300, width: 14, hitR: 14, windup: 650, recover: 850, cooldown: 3800, mult: 1.15, knock: 260, tint: EMBER, weight: 1.5 });

// -------------------------------------------------------------- phase 2
const summon = (() => {
  const s = RR.Attacks.summon({ name: 'ash_wraiths', type: 'ash_wraith', count: 2, max: 3, windup: 900, cooldown: 12000, weight: 2, portalTint: EMBER });
  const can = s.can;
  return { ...s, can: (e, d) => e.phase >= 2 && can(e, d) };
})();
const fireSweep = {
  name: 'fire_sweep', range: 90, windup: 950, recover: 1000, cooldown: 7000, weight: 1.6, lock: true, can: (e) => e.phase >= 2,
  tell(e) {
    e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(100), 80);
    RR.FX.burst(e.scene, e.x, e.y - 14, 'fx/ember', { count: 14, speed: 30, life: e.curAttack.windupMs, gravity: -30 });
    e.pose = 1;
  },
  start(e) {
    const steps = RR.FX.lowFx() ? 6 : 9, span = Phaser.Math.DegToRad(200), a0 = e.atkAngle - span / 2;
    const x0 = e.x, y0 = e.y;
    RR.FX.slash(e.scene, e.x, e.y - 12, e.atkAngle, { tint: EMBER, scale: 2.4, offset: 14 });
    for (let k = 0; k <= steps; k++) {
      e.scene.time.delayedCall(k * 55, () => {
        if (!e.active || e.dead || !RR.FX.alive(e.scene)) return;
        const a = a0 + (k / steps) * span;
        [20, 38, 56, 74].forEach((d) => {
          const x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d * 0.85;
          if (RR.openAt(e.scene, x, y)) RR.Combat.hazard(e.scene, x, y, { r: 8, life: 2600, dmg: e.dmg * 0.22, tick: 450, owner: e, scorch: k % 2 === 0, status: { kind: 'burn', dps: 4, duration: 2000 } });
        });
      });
    }
    e.areaHit(e.x, e.y, 26, e.dmg, { knock: 220 });
    RR.FX.shake(e.scene, 0.005, 300);
    e.pose = 2;
  },
  update: (e, t) => t > 600,
};

// -------------------------------------------------------------- phase 3
const blinkSlash = {
  name: 'blink_slash', range: 220, windup: 450, recover: 900, cooldown: 4800, weight: 2.2, can: (e) => e.phase >= 3,
  tell(e) {
    e.scene.tweens.add({ targets: e, alpha: 0.25, duration: e.curAttack.windupMs });
    RR.FX.burst(e.scene, e.x, e.y - 16, 'fx/ember', { count: 12, speed: 40, life: 500, blend: Phaser.BlendModes.ADD });
  },
  start(e) {
    const scene = e.scene, t = e.target || scene.player;
    const dir = angTo(e, t);
    // Appear behind the target (else beside it), then dash back through.
    const spots = [0, Math.PI / 2, -Math.PI / 2, Math.PI].map((o) => ({ x: t.x + Math.cos(dir + o) * 46, y: t.y + Math.sin(dir + o) * 46 }));
    e.blinkTo = spots.find((p) => RR.openAt(scene, p.x, p.y)) || { x: e.x, y: e.y };
    e.blinkAng = Phaser.Math.Angle.Between(e.blinkTo.x, e.blinkTo.y, t.x, t.y);
    RR.playOnce(scene, 'fx/death_smoke', e.x, e.y - 14, { fps: 16, depth: e.y + 2, scale: 1.2 });
    RR.playOnce(scene, 'fx/shadow_portal', e.blinkTo.x, e.blinkTo.y - 6, { fps: 14, depth: e.blinkTo.y, tint: EMBER });
    T.line(scene, e.blinkTo.x, e.blinkTo.y, e.blinkAng, 110, 18, 480);
    e.invuln = true;
    e.setAlpha(0);
    e.blinked = false;
    e.hitOnce = new Set();
  },
  update(e, t) {
    if (t < 480) { e.setVelocity(0, 0); return false; }
    if (!e.blinked) {
      e.blinked = true;
      e.body.reset(e.blinkTo.x, e.blinkTo.y);
      e.setAlpha(1);
      e.invuln = false;
      e.atkAngle = e.blinkAng;
      e.pose = 2;
      RR.FX.flash(e, 80);
      RR.FX.slash(e.scene, e.x, e.y - 14, e.atkAngle, { tint: EMBER, scale: 2, offset: 18 });
    }
    const sp = t < 740 ? 320 : 40;
    e.setVelocity(Math.cos(e.atkAngle) * sp, Math.sin(e.atkAngle) * sp);
    if (Math.floor(t / 40) !== e._ai) { e._ai = Math.floor(t / 40); RR.FX.afterimage(e, { alpha: 0.4, tint: EMBER }); }
    e.contactHit(16, e.dmg * 1.3, { knock: 260, status: { kind: 'burn', dps: 5, duration: 2500 } });
    return t >= 840;
  },
};
// Radial shockwave: a ring of ash bolts with two safe gaps (marked pale). Phase 3 fires a second, rotated ring.
const N_RAYS = 24;
const makeGaps = () => {
  const g0 = Phaser.Math.Between(0, N_RAYS - 1), g1 = (g0 + 8 + Phaser.Math.Between(0, 8)) % N_RAYS, gaps = new Set();
  [g0, g1].forEach((g) => [-1, 0, 1].forEach((o) => gaps.add((g + o + N_RAYS) % N_RAYS)));
  return gaps;
};
const ringTele = (e, gaps, ms) => {
  const step = (Math.PI * 2) / N_RAYS;
  for (let i = 0; i < N_RAYS; i++) {
    const safe = gaps.has(i);
    // one slice per ray keeps it simple; safe slices are pale
    if (safe || i % 2 === 0) T.arc(e.scene, e.x, e.y, i * step + (safe ? 0 : step / 2), safe ? step / 2 : step, 120, ms, safe ? { color: 0xe8e0c0, edge: 0xffffff } : undefined);
  }
};
const fireRing = (e, gaps) => {
  const step = (Math.PI * 2) / N_RAYS, scene = e.scene;
  RR.playOnce(scene, 'fx/shockwave', e.x, e.y, { fps: 14, scale: 2.6, depth: 5 });
  RR.FX.ring(scene, e.x, e.y, { r0: 8, r1: 60, color: EMBER, ms: 400, width: 3 });
  RR.FX.shake(scene, 0.008, 300);
  for (let i = 0; i < N_RAYS; i++) {
    if (gaps.has(i)) continue;
    e.shoot(i * step, { key: 'fx/ash_wave', speed: 95, mult: 0.9, life: 1700, radius: 6, knock: 170, burstKey: 'fx/ember', burstTint: EMBER }, e.x + Math.cos(i * step) * 10, e.y - 4 + Math.sin(i * step) * 8);
  }
  RR.bus.emit('boss:shockwave', { enemy: e });
};
const shockwave = {
  name: 'shockwave', range: 400, windup: 1100, recover: 1200, cooldown: 8000, weight: 1.6, lock: true, can: (e) => e.phase >= 3,
  tell(e) {
    e.waves = [makeGaps(), makeGaps()];
    ringTele(e, e.waves[0], e.curAttack.windupMs);
    e.crownBurst(14);
    e.pose = 1;
  },
  start(e) {
    fireRing(e, e.waves[0]);
    e.pose = 3;
    e.scene.time.delayedCall(650, () => {
      if (!e.active || e.dead || e.phase < 3) return;
      ringTele(e, e.waves[1], 650);
      e.scene.time.delayedCall(650, () => { if (e.active && !e.dead) fireRing(e, e.waves[1]); });
    });
  },
  update: (e, t) => t > 300,
};

RR.Isildur = class extends RR.Boss {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.introSeen = false;
  }

  update(time, delta) {
    if (this.dead || !this.active) return;
    if (this.intro || this.dying) { this.setVelocity(0, 0); this.syncAttachments(); this.animate(); return; }
    const was = this.engaged;
    super.update(time, delta);
    if (!was && this.engaged) this.playIntro();
    if (this.crownFx) this.crownFx.setDepth(this.y + 5);
  }

  // -------------------------------------------------------------- look
  animate() {
    const st = this.state;
    let frame = null;
    if (st === 'windup' || this.intro) frame = this.pose ?? 1;
    else if (st === 'attack') frame = this.pose ?? (this.stateT < 140 ? 2 : 3);
    else if (st === 'hurt' || this.dying) frame = 3;
    if (frame != null) {
      if (this.texture.key !== TEX.attack || this.frame.name !== frame) { this.anims.stop(); this.setTexture(TEX.attack, frame); }
    } else {
      this.pose = null;
      const key = this.body.velocity.lengthSq() > 16 ? TEX.walk : TEX.idle;
      if (this.anims.currentAnim?.key !== key || !this.anims.isPlaying) { if (this.scene.anims.exists(key)) this.play(key, true); }
    }
    if (st === 'chase' || st === 'attack' || st === 'windup') {
      const fx = st === 'chase' && this.target ? this.target.x - this.x : Math.cos(this.atkAngle || 0);
      if (Math.abs(fx) > 1 || st !== 'chase') this.facing = fx < 0 ? -1 : 1;
    }
    this.setFlipX(this.facing < 0);
  }

  refreshTint() {
    RR.Enemy.prototype.refreshTint.call(this);
    if (this.phase >= 2 && this.active && !this.windupTint && !Object.keys(this.statuses || {}).length) this.setTint(this.phase >= 3 ? 0xffd0a8 : 0xffe4d0);
  }

  crownPos() { return { x: this.x, y: this.y + CROWN_Y * this.baseScale }; }
  crownBurst(n) {
    const c = this.crownPos();
    RR.FX.burst(this.scene, c.x, c.y, 'fx/ember', { count: n, speed: 40, life: 500, gravity: -40, blend: Phaser.BlendModes.ADD });
  }

  // -------------------------------------------------------------- intro
  playIntro() {
    if (this.introSeen) { this.roar(); return; } // a retry after the player fled: just the roar
    this.introSeen = true;
    this.intro = true;
    this.invuln = true;
    this.endWindup();
    this.setVelocity(0, 0);
    this.pose = 1;
    const scene = this.scene, W = RR.VIEW_W, H = RR.VIEW_H || 270;
    const ui = [];
    const top = scene.add.rectangle(0, -24, W, 24, 0x000000, 1).setOrigin(0).setScrollFactor(0).setDepth(899300);
    const bot = scene.add.rectangle(0, H, W, 24, 0x000000, 1).setOrigin(0).setScrollFactor(0).setDepth(899300);
    scene.tweens.add({ targets: top, y: 0, duration: 400, ease: 'Quad.out' });
    scene.tweens.add({ targets: bot, y: H - 24, duration: 400, ease: 'Quad.out' });
    ui.push(top, bot);
    const mk = (y, str, font, color) => {
      let t = null;
      try { t = RR.UIKit?.text?.(scene, W / 2, y, str, { font, color, align: 'center', fx: 'outline' }); } catch (err) { t = null; }
      if (!t) t = scene.add.text(W / 2, y, str, { fontFamily: 'serif', fontSize: font === 'title' ? '20px' : '10px', color: RR.FX.css(color), stroke: '#0a070c', strokeThickness: 3 }).setOrigin(0.5, 0);
      t.setScrollFactor(0).setDepth(899310).setAlpha(0);
      ui.push(t);
      return t;
    };
    const name = mk(H * 0.3, 'CORRUPTED ISILDUR', 'title', 0xffb060);
    const sub = mk(H * 0.3 + 22, 'The Hollow King, Bearer of the Ashen Crown', 'body', 0xc8b8a8);
    scene.tweens.add({ targets: name, alpha: 1, delay: 500, duration: 500 });
    scene.tweens.add({ targets: sub, alpha: 1, delay: 900, duration: 500 });
    scene.time.delayedCall(700, () => { if (this.active && !this.dead) this.roar(); });
    scene.cameras.main.zoomTo?.(1.15, 600, 'Sine.easeInOut');
    RR.bus.emit('boss:intro', { enemy: this, name: this.def.name });
    scene.time.delayedCall(2400, () => {
      scene.cameras.main.zoomTo?.(1, 500, 'Sine.easeInOut');
      scene.tweens.add({ targets: ui, alpha: 0, duration: 400, onComplete: () => ui.forEach((o) => o.destroy()) });
      scene.tweens.add({ targets: top, y: -24, duration: 400 });
      scene.tweens.add({ targets: bot, y: H, duration: 400 });
      if (!this.active || this.dead) return;
      this.intro = false;
      this.invuln = false;
      this.pose = null;
      this.setState('chase');
    });
  }

  roar() {
    const scene = this.scene, c = this.crownPos();
    RR.FX.shake(scene, 0.008, 500);
    RR.FX.screenFlash(scene, EMBER, 0.12, 400);
    RR.FX.ring(scene, this.x, this.y, { r0: 10, r1: 90, color: EMBER, ms: 600, width: 3 });
    RR.playOnce(scene, 'fx/fire_burst', c.x, c.y, { fps: 12, scale: 1.4, depth: this.y + 6, blend: Phaser.BlendModes.ADD });
    this.crownBurst(16);
    RR.bus.emit('boss:roar', { enemy: this });
  }

  // -------------------------------------------------------------- phases
  onDamaged(dmg, ctx) {
    super.onDamaged(dmg, ctx);
    if (this.hp <= 0 || this.dying) return;
    if (this.phase === 1 && this.hp <= this.maxHp * 0.66) this.enterPhase(2);
    else if (this.phase === 2 && this.hp <= this.maxHp * 0.33) this.enterPhase(3);
  }

  enterPhase(n) {
    this.phase = n;
    this.windupMul = n >= 3 ? 0.72 : 0.85;
    this.speed = this.def.speed * (n >= 3 ? 1.35 : 1.15);
    this.endWindup();
    this.setAlpha(1);
    this.setState('recover');
    this.curAttack = { recover: 1300 };
    this.staggered = false;
    this.invuln = true;
    this.scene.time.delayedCall(1100, () => { if (this.active && !this.dying) this.invuln = false; });
    this.roar();
    if (n === 2) {
      const sm = this.attacks.find((a) => a.name === 'ash_wraiths');
      if (sm) sm.readyAt = 0;
      RR.playOnce(this.scene, 'fx/fire_burst', this.x, this.y - 12, { fps: 12, scale: 2, depth: this.y + 5, blend: Phaser.BlendModes.ADD });
    }
    if (n === 3) this.blazeCrown();
    this.refreshTint();
    RR.bus.emit('boss:phase', { enemy: this, phase: n });
  }

  // Phase 3: the crown burns white-hot (light + ember plume).
  blazeCrown() {
    const scene = this.scene;
    RR.FX.screenFlash(scene, 0xffd06a, 0.2, 500);
    if (RR.Lights?.add) this.crownLight = RR.Lights.add(scene, this, { radius: 90, color: EMBER, intensity: 1, flicker: 'fire', oy: CROWN_Y * this.baseScale });
    if (!RR.FX.lowFx()) {
      this.crownFx = scene.add.particles(0, 0, RR.FX.key(scene, 'fx/ember'), {
        follow: this, followOffset: { x: 0, y: CROWN_Y * this.baseScale }, x: { min: -5, max: 5 }, speedY: { min: -40, max: -14 }, speedX: { min: -8, max: 8 },
        lifespan: { min: 300, max: 700 }, frequency: 40, maxAliveParticles: 18, alpha: { start: 1, end: 0 }, scale: { start: 1.4, end: 0.4 }, blendMode: 'ADD',
      }).setDepth(this.y + 5);
    }
  }

  dropCrownFx() {
    this.crownLight?.destroy(); this.crownLight = null;
    this.crownFx?.destroy(); this.crownFx = null;
  }

  reset() {
    super.reset();
    this.setAlpha(this.baseAlpha);
    this.intro = false;
    this.pose = null;
    this.dropCrownFx();
    this.liveSummons().forEach((s) => s.destroy());
    this.refreshTint();
  }

  // -------------------------------------------------------------- death: slow motion, the crown shatters, then the real death
  die(byPlayer) {
    if (this.dead || this.dying) return;
    this.dying = true;
    this.invuln = true;
    this.hp = 0;
    this.endWindup();
    this.setAlpha(1);
    this.setVelocity(0, 0);
    this.liveSummons().forEach((s) => s.die(false));
    const scene = this.scene, c = this.crownPos();
    RR.FX.slowmo(scene, 0.25, 1600);
    RR.FX.shake(scene, 0.006, 900);
    RR.FX.screenFlash(scene, 0xffffff, 0.3, 500);
    RR.bus.emit('boss:dying', { enemy: this });
    scene.time.delayedCall(350, () => {
      if (!RR.FX.alive(scene)) return;
      this.dropCrownFx();
      RR.playOnce(scene, 'fx/parry_flash', c.x, c.y, { fps: 14, scale: 1.6, depth: this.y + 60, blend: Phaser.BlendModes.ADD, tint: 0xffd06a });
      RR.FX.burst(scene, c.x, c.y, 'fx/crown_fragment', { count: 18, speed: 90, life: 900, gravity: 220, shrink: 1, angle: [190, 350] });
      RR.FX.burst(scene, c.x, c.y, 'fx/ember', { count: 30, speed: 70, life: 900, gravity: -20, blend: Phaser.BlendModes.ADD });
      RR.FX.ring(scene, c.x, this.y, { r0: 6, r1: 70, color: 0xffd06a, ms: 700, width: 3 });
      RR.FX.callout(scene, c.x, c.y - 8, 'THE CROWN SHATTERS', 0xffd06a);
      RR.bus.emit('isildur:crown_shatter', { x: c.x, y: c.y });
    });
    scene.time.delayedCall(900, () => {
      if (!this.active) return;
      this.dying = false;
      RR.Boss.prototype.die.call(this, byPlayer);
    });
  }

  preDestroy() { this.dropCrownFx(); super.preDestroy(); }
};

Object.assign(RR.ENEMY_TYPES, {
  boss_isildur: {
    name: 'Corrupted Isildur', boss: true, phases: true, cls: () => RR.Isildur, tex: TEX.idle,
    hp: 500, speed: 40, dmg: 18, armor: 8, poise: 160, staggerMs: 1200,
    body: [16, 8, 16, 38], originY: 0.95, hitRadius: 12, knockMul: 0.05, aggro: 240, leash: 360, engage: 120, shadow: true,
    hitFx: 'spark', deathFx: 'smoke', immune: ['burn', 'poison'], eye: [0, -35], phaseColor: EMBER,
    drops: ['anduril', 'crown_shard'],
    attacks: [combo, shards, thrust, summon, fireSweep, blinkSlash, shockwave],
  },
});
}

Object.assign(RR.ANIM_FPS, { 'enemies/boss_isildur_idle': 4, 'enemies/boss_isildur_walk': 6, 'enemies/boss_isildur_attack': 8 });
Object.assign(RR.LEGEND, { I: { tile: 'floor', spawn: 'boss_isildur' } });
RR.spawners.boss_isildur = RR.mapSpawner('boss_isildur');
RR.SPAWN_SPRITES.boss_isildur = 'enemies/boss_isildur_idle';
