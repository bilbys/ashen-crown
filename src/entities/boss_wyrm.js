// The Wyrm of the Blue Fire (WYRM team). Keeper of the Lava Forge, the biggest body in the game.
// The sprite itself is the body; wings, neck, head and tail are loose parts that follow it (syncParts). `alt` is its height
// in the air: the origin moves up while the physics body stays on the ground.
// Phase 1: bite, tail (a full circle), breath (a sweeping cone that leaves pools), bolts, gust (a shove)
// Phase 2 (66%): passes (it leaves the ground and crosses the hall along marked lanes, then crashes down), rain
// Phase 3 (33%): inhale (drags you in, then bursts). Everything is faster, and there are three passes.
// Openings: after the crash, after the inhale, and its head: a swing that reaches the head counts (see headHit).
// What you did before matters:
//   Brisingr in hand: it knows the blade. Swings drink the blue pools, and once, in the last phase, it stops to look.
//   flag wyrm_bones_burned: its dead are at rest, 10% less health. wyrm_bones_carved: 10% more.
//   flag wyrm_horn: woken by the horn, 15% more health and more gold. wyrm_quiet: it starts asleep, and the first blows are free.
// This file loads before bosses.js, so the class is built on first use.
{
const BLUE = 0x5aa8ff, BURN = { kind: 'burn', dps: 5, duration: 2200, color: BLUE }, POOLS = 16;
const rad = Phaser.Math.DegToRad, lerp = Phaser.Math.Linear;
const prey = (e) => e.target || e.scene.player || e;
const angTo = (e, t) => Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);
const hasBrisingr = () => { try { return RR.Stats?.get?.().legendary === 'brisingr'; } catch (err) { return false; } };
// Runs fn later, unless the wyrm has died, reeled, changed phase or reset since (each of those bumps e.tok).
const later = (e, ms, fn) => { const tok = e.tok, scene = e.scene; scene.time.delayedCall(ms, () => { if (e.active && !e.dead && !e.dying && e.tok === tok && RR.FX.alive(scene)) fn(); }); };
const lineHit = (e, x, y, ang, len, w, mult, opts) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  e.foes(x + (c * len) / 2, y + (s * len) / 2, len / 2 + w).forEach((f) => {
    const dx = f.x - x, dy = f.y - y, along = dx * c + dy * s, off = Math.abs(dy * c - dx * s);
    if (along > -6 && along < len + 6 && off < w / 2 + 3) RR.Combat.hit(e, f, { dmg: e.dmg * mult, ...opts });
  });
};
const pool = (e, x, y, life = 4200, r = 13) => {
  const mine = (e.scene._hazards || []).filter((h) => h.active && h.hz?.wyrm);
  if (!RR.openAt(e.scene, x, y) || mine.some((h) => Math.hypot(h.x - x, h.y - y) < 14)) return;
  if (mine.length >= POOLS) mine[0].hz.die = 0;
  RR.Combat.hazard(e.scene, x, y, { key: 'wyrm/pool_blue', r, life, dmg: e.dmg * 0.25, tick: 450, owner: e, scorch: false, status: BURN, wyrm: true });
};
const puff = (e, x, y, n = 8) => RR.FX.burst(e.scene, x, y, 'fx/blue_ember', { count: n, speed: 55, life: 550, blend: Phaser.BlendModes.ADD });

// ================================================================ attacks
const bite = {
  name: 'bite', range: 66, windup: 560, recover: 700, weight: 3,
  tell(e) { e.jaw = 1; e.tele('arc', e.x, e.y, e.atkAngle, rad(40), 72); },
  start(e) {
    e.jaw = 0; e.lungeHead = 1;
    const a = e.atkAngle;
    e.setVelocity(Math.cos(a) * 110, Math.sin(a) * 110);
    e.arcHit(72, 40, e.dmg, { knock: 200 });
    RR.FX.shake(e.scene, 0.003, 120);
  },
  update(e, t) { e.body.velocity.scale(0.86); return t > 260; },
};
const tail = {
  name: 'tail', range: 80, windup: 820, recover: 900, cooldown: 3200, weight: 2.6, lock: true,
  tell(e) { e.tele('circle', e.x, e.y, 82, e.curAttack.windupMs); e.coil = 1; },
  start(e) {
    e.coil = 0; e.spin = 0; e.spinHit = false;
    RR.FX.ring(e.scene, e.x, e.y, { r0: 30, r1: 84, color: 0xc8d4ff, ms: 320, width: 3 });
  },
  update(e, t) {
    e.setVelocity(0, 0);
    e.spin = Math.min(1, t / 380);
    if (!e.spinHit && t > 90) { e.spinHit = true; RR.FX.shake(e.scene, 0.006, 200); e.areaHit(e.x, e.y, 82, e.dmg * 1.15, { knock: 300 }); }
    if (t > 420) { e.spin = null; return true; }
    return false;
  },
};
const breath = {
  name: 'breath', range: 165, minRange: 30, windup: 1050, recover: 1150, cooldown: 5200, weight: 3, lock: true,
  tell(e) {
    e.jaw = 1;
    e.sweepSpan = rad(e.phase >= 2 ? 46 : 34);
    e.tele('arc', e.x, e.y, e.atkAngle, e.sweepSpan, 150);
    RR.FX.burst(e.scene, e.headX ?? e.x, e.headY ?? e.y, 'fx/blue_ember', { count: 16, speed: 18, life: e.curAttack.windupMs, gravity: -20, blend: Phaser.BlendModes.ADD });
  },
  start(e) { e.jaw = 2; e.breathN = 0; e.breathDir = Math.random() < 0.5 ? 1 : -1; e.breathMid = e.atkAngle; RR.bus.emit('wyrm:breath', { enemy: e }); },
  update(e, t) {
    e.setVelocity(0, 0);
    const N = RR.FX.lowFx() ? 7 : 11, step = 80;
    if (e.breathN <= N && t >= e.breathN * step) {
      const a = e.atkAngle = e.breathMid + e.breathDir * (e.breathN / N - 0.5) * 2 * e.sweepSpan;
      lineHit(e, e.x, e.y, a, 150, 24, 0.85, { knock: 130, status: BURN });
      const hx = e.x + Math.cos(a) * 44, hy = e.y - 12 + Math.sin(a) * 40;
      for (let i = 0; i < (RR.FX.lowFx() ? 2 : 4); i++) RR.Combat.projectile(e.scene, hx, hy, { key: 'wyrm/blue_bolt', angle: a + Phaser.Math.FloatBetween(-0.1, 0.1), speed: 250 + i * 40, dmg: 0, life: 380, radius: -4, owner: e, burstKey: 'fx/blue_ember', burstTint: BLUE });
      if (e.breathN % 2 === 0) [72, 118].forEach((d) => pool(e, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d));
      e.breathN++;
    }
    if (t > (N + 2) * step) { e.jaw = 0; return true; }
    return false;
  },
};
const gust = {
  name: 'gust', range: 90, windup: 780, recover: 700, cooldown: 6500, weight: 1.6, can: (e, d) => d < 90,
  tell(e) { e.wing = 2; e.tele('arc', e.x, e.y, e.atkAngle, rad(62), 112); },
  start(e) {
    e.wing = 3;
    const a = e.atkAngle;
    RR.FX.shake(e.scene, 0.005, 260);
    for (let i = 0; i < 5; i++) RR.FX.dust(e.scene, e.x + Math.cos(a + (i - 2) * 0.4) * 50, e.y + Math.sin(a + (i - 2) * 0.4) * 50, { count: 4, speed: 60 });
    e.arcHit(112, 62, e.dmg * 0.45, { knock: 460 });
  },
  update(e, t) { if (t > 260) { e.wing = null; return true; } return false; },
};
const bolts = {
  ...RR.Attacks.volley({ name: 'bolts', range: 190, minRange: 80, windup: 620, recover: 800, cooldown: 4200, count: 3, gap: 240, weight: 2, key: 'wyrm/blue_bolt', speed: 125, mult: 0.65, radius: 6, status: BURN, tint: BLUE, burstKey: 'fx/blue_ember' }),
  start(e) { e.volN = 0; e.jaw = 1; later(e, 900, () => { e.jaw = 0; }); },
};
// Out of reach: the hall goes quiet, then the lanes light up.
const passes = {
  name: 'passes', range: 400, windup: 900, recover: 1900, cooldown: 15000, weight: 4, lock: true, can: (e) => e.phase >= 2,
  tell(e) { e.wing = 2; RR.FX.callout(e.scene, e.x, e.y - 70, 'IT TAKES WING', BLUE); RR.FX.dust(e.scene, e.x, e.y, { count: 12, speed: 70 }); },
  start(e) {
    const scene = e.scene, n = e.phase >= 3 ? 3 : 2, GAP = 1500, H = e.home;
    e.flying = e.invuln = true;
    e.body.checkCollision.none = true;
    scene.tweens.add({ targets: e, alt: 190, duration: 600, ease: 'Quad.in' });
    for (let i = 0; i < n; i++) later(e, 750 + i * GAP, () => {
      const t = prey(e), flat = i % 2 === 0, a = flat ? (Math.random() < 0.5 ? 0 : Math.PI) : (t.x < H.x ? 0.5 : Math.PI - 0.5), len = 420;
      const x = t.x - Math.cos(a) * len / 2, y = t.y - Math.sin(a) * len / 2;
      e.tele('line', x, y, a, len, 46, 850);
      later(e, 850, () => {
        e.facing = Math.cos(a) < 0 ? -1 : 1;
        e.alt = 34; e.jaw = 2; e.gliding = true;
        e.setPosition(x - Math.cos(a) * 60, y - Math.sin(a) * 60);
        scene.tweens.add({ targets: e, x: x + Math.cos(a) * (len + 80), y: y + Math.sin(a) * (len + 80), duration: 480, onComplete: () => { if (e.active && e.flying) { e.alt = 190; e.gliding = false; e.jaw = 0; } } });
        lineHit(e, x, y, a, len, 46, 1.1, { knock: 240, status: BURN });
        RR.FX.shake(scene, 0.007, 300);
        for (let d = 40; d < len; d += 58) pool(e, x + Math.cos(a) * d, y + Math.sin(a) * d + Phaser.Math.Between(-10, 10), 3400);
      });
    });
    e.landAt = 750 + n * GAP;
    e.landed = false;
    later(e, e.landAt, () => {
      const t = prey(e), x = Phaser.Math.Clamp(t.x, H.x - 130, H.x + 130), y = Phaser.Math.Clamp(t.y, H.y - 50, H.y + 60);
      e.setPosition(x, y);
      e.tele('circle', x, y, 58, 1000);
      later(e, 650, () => { e.alt = 190; scene.tweens.add({ targets: e, alt: 0, duration: 350, ease: 'Quad.in' }); });
      later(e, 1000, () => {
        e.alt = 0;
        e.flying = e.invuln = false;
        e.wing = null;
        e.body.checkCollision.none = false;
        e.landed = true;
        RR.playOnce(scene, 'fx/shockwave', x, y, { fps: 16, scale: 2.6, depth: 5 });
        RR.FX.shake(scene, 0.012, 420);
        RR.bus.emit('boss:shockwave', { enemy: e });
        e.areaHit(x, y, 58, e.dmg * 1.3, { knock: 320 });
      });
    });
  },
  update(e) { e.setVelocity(0, 0); return e.landed; },
};
const rain = {
  name: 'rain', range: 260, windup: 800, recover: 900, cooldown: 9000, weight: 2.2, lock: true, can: (e) => e.phase >= 2,
  tell(e) { e.jaw = 2; e.headUp = true; puff(e, e.headX ?? e.x, (e.headY ?? e.y) - 8, 20); },
  start(e) {
    const n = RR.FX.lowFx() ? 6 : e.phase >= 3 ? 11 : 8;
    for (let i = 0; i < n; i++) later(e, i * 170, () => {
      const t = prey(e), a = Math.random() * Math.PI * 2, d = i % 3 === 0 ? 0 : 20 + Math.random() * 70, x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d * 0.8;
      if (!RR.openAt(e.scene, x, y)) return;
      e.tele('circle', x, y, 18, 780);
      const s = e.scene.add.sprite(x, y - 150, 'wyrm/blue_bolt', 0).setRotation(Math.PI / 2).setDepth(y + 60).setAlpha(0);
      s.noShadow = true;
      e.scene.tweens.add({ targets: s, y: y - 4, alpha: { from: 0.4, to: 1 }, delay: 380, duration: 400, ease: 'Quad.in', onComplete: () => s.destroy() });
      later(e, 780, () => { puff(e, x, y); e.areaHit(x, y, 18, e.dmg * 0.8, { knock: 120, status: BURN }); if (i % 2 === 0) pool(e, x, y, 3600, 12); });
    });
    e.rainEnd = n * 170 + 300;
  },
  update(e, t) { e.setVelocity(0, 0); if (t > e.rainEnd) { e.headUp = false; e.jaw = 0; return true; } return false; },
};
const inhale = {
  name: 'inhale', range: 200, windup: 1700, recover: 1700, cooldown: 13000, weight: 2.6, lock: true, can: (e) => e.phase >= 3,
  tell(e) { e.jaw = 1; e.pulling = true; e.tele('circle', e.x, e.y, 112, e.curAttack.windupMs); RR.FX.callout(e.scene, e.x, e.y - 70, 'IT BREATHES IN', BLUE); },
  start(e) {
    e.pulling = false; e.jaw = 2;
    RR.FX.ring(e.scene, e.x, e.y, { r0: 12, r1: 116, color: BLUE, ms: 420, width: 4 });
    RR.FX.screenFlash(e.scene, BLUE, 0.16, 350);
    RR.FX.shake(e.scene, 0.012, 420);
    RR.bus.emit('boss:shockwave', { enemy: e });
    puff(e, e.x, e.y - 10, 24);
    e.areaHit(e.x, e.y, 112, e.dmg * 1.45, { knock: 340, status: BURN });
    for (let i = 0; i < 6; i++) pool(e, e.x + Math.cos(i * 1.05) * 88, e.y + Math.sin(i * 1.05) * 70, 3200);
  },
  update(e, t) { e.setVelocity(0, 0); if (t > 420) { e.jaw = 0; return true; } return false; },
};

// ================================================================ the wyrm
const NECK = 5, TAIL = 8;
const build = () => class BlueWyrm extends RR.Boss {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.tok = 0; this.alt = 0; this.jaw = 0; this.facing = -1;
    this.introSeen = this.looked = false;
    const F = (k) => !!RR.Cond.flags()[k];
    const k = (F('wyrm_bones_burned') ? 0.9 : F('wyrm_bones_carved') ? 1.1 : 1) * (F('wyrm_horn') ? 1.15 : 1);
    this.maxHp = this.hp = Math.round(this.maxHp * k);
    this.asleep = !F('wyrm_horn');
    this.offY = this.body.offset.y;
    const img = (key, f, ox, oy) => { const s = scene.add.image(x, y, key, f).setOrigin(ox, oy); s.noShadow = true; return s; };
    this.parts = {
      farWing: img('wyrm/boss_wing', 0, 0.729, 0.6875), wing: img('wyrm/boss_wing', 0, 0.729, 0.6875), head: img('wyrm/boss_head', 3, 0.22, 0.61),
      neck: [1, 2, 2, 3, 3].map((f) => img('wyrm/boss_spine', f, 0.5, 0.54)), tail: [0, 1, 2, 3, 4, 5, 6, 7].map((f) => img('wyrm/boss_spine', f, 0.5, 0.54)),
    };
    this.glow = RR.Lights.add(scene, this, { radius: 90, color: BLUE, intensity: 0.8, flicker: 'magic', oy: -30 });
    this.onSwing = (c) => this.playerSwing(c);
    RR.bus.on('player:swing', this.onSwing);
    this.syncParts();
  }

  all() { const p = this.parts; return p ? [p.farWing, p.wing, p.head, ...p.neck, ...p.tail] : []; }
  halt() {
    this.tok++;
    this.scene?.tweens.killTweensOf(this);
    this.alt = 0; this.jaw = 0; this.wing = null; this.spin = null; this.coil = 0; this.headUp = this.pulling = this.gliding = false;
    if (this.flying) {
      this.flying = this.invuln = false;
      if (this.body) this.body.checkCollision.none = false;
      if (!RR.openAt(this.scene, this.x, this.y)) this.setPosition(this.home.x, this.home.y);
    }
    this.setScale(this.baseScale);
  }

  // ------------------------------------------------------------ the look
  syncParts() {
    const P = this.parts;
    if (!P || !this.body) return;
    const now = this.scene.time.now, f = this.facing < 0 ? -1 : 1, sleep = this.asleep && !this.engaged || this.waking, air = this.alt > 20;
    this.setOrigin(0.5, 0.965 + this.alt / 112);
    this.body.setOffset(this.body.offset.x, this.offY + this.alt);
    const breathe = Math.sin(now / (sleep ? 900 : 420)), low = sleep ? 8 : 0, base = this.y - this.alt;
    const X = (dx) => this.x + dx * f, Y = (dy) => base + dy + low + (sleep ? 0 : breathe * 0.6);
    const shown = this.alt < 185, d0 = this.y;
    this.setVisible(shown);
    // head: rests on the ground, rides ahead of the body, or points along the aim
    const sh = { x: X(28), y: Y(-48) }, aim = this.state === 'windup' || this.state === 'attack' ? this.atkAngle : this.target ? angTo(this, this.target) : f > 0 ? 0 : Math.PI;
    let tx, ty;
    if (sleep) { tx = X(58); ty = base - 12 + breathe; } else if (this.headUp) { tx = X(40); ty = base - 92; } else {
      const reach = 38 + (this.lungeHead || 0) * 26 - (this.jaw === 1 ? 10 : 0);
      tx = sh.x + Math.max(0.25, Math.abs(Math.cos(aim))) * f * reach; ty = sh.y - 4 + Math.sin(aim) * 34 + breathe * 2 - (this.phase >= 2 ? 4 : 0);
    }
    this.lungeHead = Math.max(0, (this.lungeHead || 0) - 0.05);
    const snap = this.headX == null || air || Math.abs(this.headX - tx) > 150 ? 1 : 0.22;
    this.headX = lerp(this.headX ?? tx, tx, snap); this.headY = lerp(this.headY ?? ty, ty, snap);
    const mid = { x: (sh.x + this.headX) / 2 - 6 * f, y: Math.min(sh.y, this.headY) - (sleep ? -10 : 14) };
    P.neck.forEach((n, i) => {
      const t = (i + 0.4) / NECK, u = 1 - t;
      n.setPosition(u * u * sh.x + 2 * u * t * mid.x + t * t * this.headX, u * u * sh.y + 2 * u * t * mid.y + t * t * this.headY).setFlipX(f < 0).setDepth(d0 + 1 + i * 0.1);
    });
    const tilt = sleep ? 0.12 * f : Phaser.Math.Clamp(Math.sin(aim) * 0.7, -0.6, 0.6) * f + (this.headUp ? -0.8 * f : 0);
    P.head.setOrigin(f < 0 ? 0.78 : 0.22, 0.61).setFlipX(f < 0).setPosition(this.headX, this.headY).setRotation(tilt).setDepth(d0 + 2).setFrame(sleep ? 3 : this.jaw || 0);
    // tail: sways behind, coils before a sweep, goes round the whole body during one
    const root = { x: X(-40), y: Y(-30) }, back = f > 0 ? Math.PI : 0;
    P.tail.forEach((s, i) => {
      const t = (i + 1) / TAIL;
      let x, y;
      if (this.spin != null) {
        const a = back + (this.spin * 2 - 0.25) * Math.PI * f - t * 0.7 * f, r = 24 + t * 62;
        x = this.x + Math.cos(a) * r; y = base - 8 + Math.sin(a) * r * 0.8;
      } else {
        const len = this.coil ? 46 : 74, sway = Math.sin(now / 520 - t * 2.6) * (sleep ? 2 : 9) * t;
        x = root.x - f * t * len; y = root.y + t * (air ? 6 : 24) + sway - (this.coil ? t * 26 : 0);
      }
      s.setPosition(x, y).setDepth((this.spin != null ? y + 10 : d0 - 1 - i * 0.05));
    });
    const tip = P.tail[TAIL - 1], prev = P.tail[TAIL - 2];
    tip.setRotation(Math.atan2(tip.y - prev.y, tip.x - prev.x) + Math.PI);
    // wings
    const flap = air ? (this.gliding ? 1 : Math.sin(now / 90) > 0 ? 2 : 3) : this.wing ?? (this.phase >= 2 && !sleep ? 1 : 0);
    const of = f < 0 ? 0.271 : 0.729;
    P.wing.setOrigin(of, 0.6875).setFlipX(f < 0).setFrame(flap).setPosition(X(20), Y(-46)).setDepth(d0 + 0.5);
    P.farWing.setOrigin(of, 0.6875).setFlipX(f < 0).setFrame(flap).setPosition(X(30), Y(-49)).setDepth(d0 - 2);
    // the parts wear the body's colours
    const fill = this.tintFill, tint = this.isTinted || fill ? this.tintTopLeft : 0xffffff;
    this.all().forEach((s) => { s.setVisible(shown).setAlpha(this.alpha); if (fill) s.setTintFill(tint); else if (s === P.farWing) s.setTint(0x7078a0); else if (tint !== 0xffffff) s.setTint(tint); else s.clearTint(); });
    if (this.shadow) this.shadow.setAlpha(shown ? 0.5 : 0.2);
  }

  animate() {
    const sleep = this.asleep && !this.engaged || this.waking;
    this.anims.stop();
    const f = sleep ? 3 : this.body.velocity.lengthSq() > 16 ? (Math.floor(this.scene.time.now / 190) % 2 ? 2 : 0) : Math.floor(this.scene.time.now / 420) % 2;
    if (+this.frame.name !== f) this.setFrame(f);
    if (!this.flying && !sleep) {
      const st = this.state, fx = st === 'windup' || st === 'attack' ? Math.cos(this.breathMid != null && this.curAttack?.name === 'breath' ? this.breathMid : this.atkAngle || 0) : this.target ? (this.target.x - this.x) / 30 : 0;
      if (Math.abs(fx) > 0.25) this.facing = fx < 0 ? -1 : 1;
    }
    this.setFlipX(this.facing < 0);
    this.syncParts();
  }

  refreshTint() {
    RR.Enemy.prototype.refreshTint.call(this);
    if (this.active && this.phase >= 3 && !this.windupTint && !Object.keys(this.statuses || {}).length) this.setTint(0xc8dcff);
  }

  // ------------------------------------------------------------ the fight
  update(time, delta) {
    if (this.dead || !this.active) return;
    if (this.intro || this.dying || this.looking) { this.setVelocity(0, 0); this.syncAttachments(); this.animate(); return; }
    const was = this.engaged;
    super.update(time, delta);
    if (!was && this.engaged) this.playIntro();
    if (this.pulling) { // the air goes in
      this.foes(this.x, this.y, 190).forEach((f) => {
        const a = angTo(f, this), v = 34 * delta / 1000, nx = f.x + Math.cos(a) * v, ny = f.y + Math.sin(a) * v;
        if (Math.hypot(f.x - this.x, f.y - this.y) > 34 && RR.openAt(this.scene, nx, ny)) { f.x = nx; f.y = ny; }
      });
    }
  }

  roar() {
    RR.FX.shake(this.scene, 0.01, 650);
    RR.FX.screenFlash(this.scene, BLUE, 0.14, 450);
    RR.FX.ring(this.scene, this.x, this.y, { r0: 20, r1: 150, color: BLUE, ms: 700, width: 3 });
    puff(this, this.headX ?? this.x, this.headY ?? this.y, 20);
    RR.bus.emit('boss:roar', { enemy: this });
  }

  playIntro() {
    if (this.introSeen) { this.asleep = false; this.roar(); return; }
    this.introSeen = true;
    this.intro = true;
    this.waking = this.asleep; // asleep: it can be struck from the first moment
    this.invuln = !this.asleep;
    this.endWindup();
    const scene = this.scene, W = RR.VIEW_W, H = RR.VIEW_H, sword = hasBrisingr();
    const bars = [scene.add.rectangle(0, -24, W, 24, 0), scene.add.rectangle(0, H, W, 24, 0)].map((b) => b.setOrigin(0).setScrollFactor(0).setDepth(899300));
    scene.tweens.add({ targets: bars[0], y: 0, duration: 400 });
    scene.tweens.add({ targets: bars[1], y: H - 24, duration: 400 });
    const text = [[H * 0.22, 'THE WYRM OF THE BLUE FIRE', 'title', BLUE], [H * 0.22 + 22, sword ? 'it knows that blade' : 'whose fire was stolen to make a sword', 'body', 0xc8d0e0]].map(([y, s, font, color], i) => {
      const t = RR.UIKit.text(scene, W / 2, y, s, { font, color, align: 'center', fx: 'outline' }).setScrollFactor(0).setDepth(899310).setAlpha(0);
      scene.tweens.add({ targets: t, alpha: 1, delay: 400 + i * 500, duration: 500 });
      return t;
    });
    RR.bus.emit('boss:intro', { enemy: this, name: this.def.name });
    const wake = this.asleep ? 2400 : 900;
    scene.time.delayedCall(wake, () => { if (this.active && !this.dead) { this.waking = this.asleep = false; this.jaw = 2; this.wing = 2; this.roar(); } });
    scene.time.delayedCall(wake + 1300, () => {
      scene.tweens.add({ targets: [...text, ...bars], alpha: 0, duration: 400, onComplete: () => [...text, ...bars].forEach((o) => o.destroy()) });
      if (!this.active || this.dead || this.dying) return;
      this.intro = this.invuln = false;
      this.jaw = 0; this.wing = null;
      this.setState('chase');
    });
  }

  // The head is far in front of the body's centre: a swing that reaches it counts as a hit on the wyrm.
  headHit(heavy) {
    const p = this.scene.player, U = RR.LegendaryCore?.util;
    if (!p?.active || this.dead || this.dying || this.alt > 20 || this.hp <= 0 || p.hitSet?.has(this)) return;
    const s = RR.Combat.playerStats(), hx = this.headX + this.facing * 18, hy = this.headY + 26, reach = s.reach + 20, a = U ? U.aim(p) : 0;
    if (Math.hypot(hx - p.x, hy - p.y) > reach || Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(p.x, p.y, hx, hy) - a)) > 1.1) return;
    p.hitSet?.add(this);
    RR.Combat.hit(p, this, { dmg: s.damage * (heavy ? 2 : 1), heavy, weapon: s.weapon?.id ?? null });
  }
  playerSwing({ heavy } = {}) {
    const scene = this.scene, p = scene?.player;
    if (!p?.active || !RR.FX.alive(scene)) return;
    scene.time.delayedCall(130, () => { if (this.active) this.headHit(heavy); });
    if (!hasBrisingr()) return;
    (scene._hazards || []).forEach((h) => { // the blade takes its own fire back
      if (!h.active || !h.hz?.wyrm || Math.hypot(h.x - p.x, h.y - p.y) > 42 || h.hz.die <= scene.time.now) return;
      h.hz.die = 0;
      RR.FX.burst(scene, h.x, h.y - 4, 'fx/blue_ember', { count: 10, speed: 45, life: 500, blend: Phaser.BlendModes.ADD });
      p.restoreStamina?.(8);
    });
  }

  stagger(ctx) { this.halt(); super.stagger(ctx); }

  onDamaged(dmg, ctx) {
    super.onDamaged(dmg, ctx);
    if (this.hp <= 0 || this.dying) return;
    if (this.phase === 1 && this.hp <= this.maxHp * 0.66) this.enterPhase(2);
    else if (this.phase === 2 && this.hp <= this.maxHp * 0.33) this.enterPhase(3);
  }

  enterPhase(n) {
    this.halt();
    this.waking = this.asleep = false;
    this.phase = n;
    this.windupMul = n === 3 ? 0.82 : 0.92;
    this.speed = this.def.speed * (n === 3 ? 1.35 : 1.15);
    this.endWindup();
    this.staggered = false;
    this.setState('recover');
    this.curAttack = { recover: 1400 };
    this.invuln = true;
    const scene = this.scene;
    scene.time.delayedCall(1200, () => { if (this.active && !this.dying && !this.flying) this.invuln = false; });
    scene._hazards?.forEach((h) => { if (h.hz?.owner === this) h.hz.die = 0; }); // a clean floor between phases
    const first = this.attacks.find((a) => a.name === (n === 2 ? 'passes' : 'inhale'));
    this.attacks.forEach((a) => { if (a !== first && a.cooldown > 7000) a.readyAt = scene.time.now + 5000; });
    if (first) first.readyAt = 0;
    this.glow?.set?.({ radius: 90 + n * 14, intensity: 0.8 + n * 0.08 });
    this.refreshTint();
    this.roar();
    RR.bus.emit('boss:phase', { enemy: this, phase: n });
    if (n === 3 && !this.looked && hasBrisingr()) { // once, it stops: that is its own fire, in somebody else's hand
      this.looked = this.looking = true;
      later(this, 1200, () => { this.invuln = false; RR.worldMessage(scene, this.x, this.y - 84, 'It looks at the sword. It does not move.', '#a8dcff'); });
      later(this, 4000, () => { this.looking = false; });
      scene.time.delayedCall(4100, () => { this.looking = false; });
    }
  }

  reset() {
    this.halt();
    super.reset();
    this.intro = this.looking = this.waking = this.invuln = false;
    this.refreshTint();
  }

  die(byPlayer) {
    if (this.dead || this.dying) return;
    this.halt();
    this.dying = this.invuln = true;
    this.looking = this.waking = false;
    this.hp = 0;
    this.endWindup();
    this.setVelocity(0, 0);
    this.jaw = 1;
    const scene = this.scene;
    scene._hazards?.forEach((h) => { if (h.hz?.owner === this) h.hz.die = 0; });
    scene._projectiles?.forEach((s) => { if (s.proj?.owner === this) s.destroy(); });
    RR.FX.slowmo(scene, 0.3, 1700);
    RR.FX.screenFlash(scene, 0xd8ecff, 0.3, 700);
    RR.bus.emit('boss:dying', { enemy: this });
    for (let i = 0; i < 6; i++) scene.time.delayedCall(i * 170, () => { if (this.active) puff(this, this.x + Phaser.Math.Between(-46, 46), this.y - Phaser.Math.Between(4, 50), 10); });
    scene.time.delayedCall(1200, () => {
      if (!this.active) return;
      this.dying = false;
      const gone = this.all();
      scene.tweens.add({ targets: gone, alpha: 0, y: '+=10', duration: 900, onComplete: () => gone.forEach((s) => s.destroy()) });
      this.parts = null;
      this.glow?.destroy(); this.glow = null;
      if (RR.Cond.flags().wyrm_horn) RR.Loot?.drop?.(scene, this.x, this.y + 10, 'gold', { qty: 300, delay: 600 });
      RR.Boss.prototype.die.call(this, byPlayer);
    });
  }

  preDestroy() {
    this.tok++;
    RR.bus.off('player:swing', this.onSwing);
    this.all().forEach((s) => s.destroy());
    this.parts = null;
    this.glow?.destroy();
    super.preDestroy?.();
  }
};
let Cls = null;

RR.ENEMY_TYPES.wyrm_blue_fire = {
  name: 'The Wyrm of the Blue Fire', boss: true, phases: true, cls: () => (Cls = Cls || build()), tex: 'wyrm/boss_body',
  hp: 640, speed: 30, dmg: 18, armor: 8, poise: 210, staggerMs: 1500,
  body: [46, 18, 33, 90], originY: 0.965, hitRadius: 30, knockMul: 0, aggro: 300, leash: 420, engage: 125, shadow: true,
  hitFx: 'spark', deathFx: 'smoke', immune: ['burn', 'poison', 'freeze'], phaseColor: BLUE, drops: [],
  attacks: [bite, tail, breath, gust, bolts, passes, rain, inhale],
  bestiary: {
    group: 'Wyrmspine', lore: 'The smiths of Arnhollow took the blue out of its fire to make one sword. What was left burned red for four hundred years. Now the blue has come back, and it hurts.',
    weak: ['Frost and lightning. Never fire.', 'It is open after it crashes down and after the great breath.', 'Brisingr drinks its pools.'],
    counters: {
      bite: 'Be beside it, not before it.', tail: 'A full circle. Walk out of the ring or roll through the tail.', breath: 'It sweeps from one side to the other. Run round behind.',
      gust: 'It hardly hurts, but look at what is behind you.', bolts: 'Three, each aimed afresh. Keep moving one way.', passes: 'Leave the lanes. When it lands, it rests: hit it then.',
      rain: 'Keep walking. The marks fall where you were.', inhale: 'Run at once. The ring is larger than it looks.',
    },
  },
};
RR.spawners.wyrm_blue_fire = RR.mapSpawner('wyrm_blue_fire');
RR.SPAWN_SPRITES.wyrm_blue_fire = 'wyrm/boss_body';
Object.assign(RR.ANIM_FPS, { 'wyrm/boss_body': 2, 'wyrm/blue_bolt': 12 });
}
