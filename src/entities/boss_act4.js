// The Crownless King (ACT4 team): the secret final boss, in the Hollow Throne (map character: Greek capital omega).
// The Ashen Crown carried everything it ate down to him, so he fights with the memories of the others. Nine attacks, all telegraphed:
//   phase 1         reckoning (axe combo), lost_names (shard fan), calder (the Ash Knight's fire lanes), colossus (falling fists)
//   phase 2 (66%)   huntsman (two volleys of lanes), queen (tide rings with gaps), wyrm (a sweep of blue fire)
//   phase 3 (33%)   isildur (three crossing dashes), unlight (the room goes dark: stand in the pale light)
// Fairness: red marks always show where and when it lands, pale marks are safe, and he kneels, open to attack, during the unlight.
// This file loads before bosses.js, so the class is built on first use.
{ // block scope
const T = RR.Telegraph;
const GOLD = 0xf0d890, PALE = { color: 0xf0e8c0, edge: 0xffffff }, TIDE = 0x40c8b0, BLUE = 0x5aa8ff;
const TEX = { idle: 'act4/crownless_idle', walk: 'act4/crownless_walk', attack: 'act4/crownless_attack' };
const BURN = { kind: 'burn', dps: 4, duration: 2000 }, CHILL = { kind: 'chill' };
const angTo = (e, t) => (t ? Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) : e.atkAngle || 0);
const prey = (e) => e.target || e.scene.player || e;

// Runs fn later, unless he has died, reeled, changed phase or reset since (each of those bumps e.tok).
const later = (e, ms, fn) => {
  const tok = e.tok, scene = e.scene;
  scene.time.delayedCall(ms, () => { if (e.active && !e.dead && !e.dying && e.tok === tok && RR.FX.alive(scene)) fn(); });
};
// Everyone standing in a lane from (x, y) along ang.
const lineHit = (e, x, y, ang, len, w, mult, opts) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  e.foes(x + (c * len) / 2, y + (s * len) / 2, len / 2 + w).forEach((f) => {
    const dx = f.x - x, dy = f.y - y, along = dx * c + dy * s, off = Math.abs(dy * c - dx * s);
    if (along > -6 && along < len + 6 && off < w / 2 + 3) RR.Combat.hit(e, f, { dmg: e.dmg * mult, ...opts });
  });
};
// A pale memory of another boss, for a moment.
const ghost = (e, type, x, y, o = {}) => {
  const scene = e.scene, key = o.tex || RR.ENEMY_TYPES[type]?.tex;
  if (!key || !scene.textures.exists(key)) return null;
  const g = scene.add.sprite(x, y, key, o.frame ?? 0).setOrigin(0.5, 0.88).setDepth(y).setAlpha(0).setTint(o.tint ?? GOLD).setFlipX(!!o.flip);
  g.noShadow = true;
  scene.tweens.add({ targets: g, alpha: 0.65, duration: 220 });
  scene.tweens.add({ targets: g, alpha: 0, delay: o.ms ?? 900, duration: 300, onComplete: () => g.destroy() });
  return g;
};
const flare = (e, n) => RR.FX.burst(e.scene, e.x, e.y - 40, 'fx/white_ember', { count: n, speed: 40, life: 500, gravity: -30, tint: GOLD, blend: Phaser.BlendModes.ADD });

// ================================================================ phase 1
const reckoning = {
  name: 'reckoning', range: 40, windup: 600, recover: 800, weight: 3,
  tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(65), 46); e.pose = 1; },
  start(e) { e.beat = 0; e.beatAt = 0; e.nextAng = e.atkAngle; e.beatEnd = 1e9; },
  update(e, t) {
    const n = e.phase >= 2 ? 4 : 3;
    if (e.beat < n && t >= e.beatAt) {
      const last = e.beat === n - 1;
      e.atkAngle = e.nextAng;
      e.pose = e.beat % 2 ? 3 : 2;
      if (last) { // the last one takes the whole circle
        RR.playOnce(e.scene, 'fx/shockwave', e.x, e.y, { fps: 16, scale: 2.2, depth: 5 });
        RR.FX.shake(e.scene, 0.007, 220);
        e.areaHit(e.x, e.y, 52, e.dmg * 1.2, { knock: 260 });
        e.beatEnd = t + 250;
      } else {
        RR.FX.slash(e.scene, e.x, e.y - 14, e.atkAngle, { tint: GOLD, scale: 2, flip: e.beat % 2 === 1, offset: 18 });
        e.arcHit(46, 65, e.dmg * 0.8, { knock: 140 });
        e.setVelocity(Math.cos(e.atkAngle) * 90, Math.sin(e.atkAngle) * 90);
      }
      e.beat++;
      if (e.beat < n) {
        const gap = e.beat === n - 1 ? 620 : 400;
        e.beatAt = t + gap;
        e.nextAng = angTo(e, e.target);
        later(e, 110, () => (e.beat === n - 1 ? T.circle(e.scene, e.x, e.y, 52, gap - 110) : T.arc(e.scene, e.x, e.y, e.nextAng, Phaser.Math.DegToRad(65), 46, gap - 110)));
      }
    }
    e.body.velocity.scale(0.82);
    return e.beat >= n && t >= e.beatEnd;
  },
};
const names = RR.Attacks.cast({ name: 'lost_names', range: 190, minRange: 60, windup: 620, recover: 800, cooldown: 3200, weight: 1.6, count: 5, spread: 0.24, key: 'fx/crown_shard', speed: 135, mult: 0.6, life: 1700, tint: GOLD, knock: 110 });

// Ser Calder's fire: his shape stands round you, and burns straight through the middle.
const calder = {
  name: 'calder', range: 240, windup: 950, recover: 700, cooldown: 7500, weight: 1.8, lock: true,
  tell(e) {
    const t = prey(e), n = e.phase >= 2 ? 3 : 2, a0 = Math.random() * Math.PI;
    e.pose = 1; flare(e, 8);
    e.lanes = [];
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI, x = t.x - Math.cos(a) * 95, y = t.y - Math.sin(a) * 95;
      e.lanes.push({ a, x, y });
      ghost(e, 'boss_ash_knight', x, y, { tint: 0xffb080, flip: Math.cos(a) < 0, ms: e.curAttack.windupMs + 100 });
      e.tele('line', x, y, a, 190, 18);
    }
  },
  start(e) {
    e.pose = 2;
    RR.FX.shake(e.scene, 0.005, 220);
    e.lanes.forEach(({ a, x, y }) => {
      lineHit(e, x, y, a, 190, 18, 0.9, { knock: 160, status: BURN });
      for (let d = 16; d < 190; d += RR.FX.lowFx() ? 44 : 28) {
        const hx = x + Math.cos(a) * d, hy = y + Math.sin(a) * d;
        if (RR.openAt(e.scene, hx, hy)) RR.Combat.hazard(e.scene, hx, hy, { r: 8, life: 1800, dmg: e.dmg * 0.2, tick: 450, owner: e, scorch: false, status: BURN });
      }
    });
  },
  update: (e, t) => t > 300,
};
// The Colossus: fists fall where you stood. Keep walking.
const colossus = {
  name: 'colossus', range: 240, windup: 450, recover: 700, cooldown: 8500, weight: 1.6, lock: true,
  tell(e) { e.pose = 1; const t = prey(e); ghost(e, 'boss_bone_colossus', t.x, t.y - 34, { tint: 0xe8e0c8, ms: 1500 }); },
  start(e) {
    const n = e.phase >= 3 ? 5 : e.phase === 2 ? 4 : 3;
    e.fistsFor = n * 430 + 450;
    for (let i = 0; i < n; i++) later(e, i * 430, () => {
      const t = prey(e), x = t.x, y = t.y, r = 38;
      T.circle(e.scene, x, y, r, 720);
      later(e, 720, () => {
        RR.playOnce(e.scene, 'fx/shockwave', x, y, { fps: 16, scale: 1.6, depth: 5 });
        RR.FX.boneChips(e.scene, x, y, { count: 10 });
        RR.FX.shake(e.scene, 0.006, 180);
        e.areaHit(x, y, r, e.dmg, { knock: 200 });
      });
    });
  },
  update: (e, t) => t > e.fistsFor,
};

// ================================================================ phase 2
// The Pale Huntsman: straight lines, two volleys. The second falls in the gaps of the first.
const huntsman = {
  name: 'huntsman', range: 260, windup: 1000, recover: 800, cooldown: 11000, weight: 1.7, lock: true, can: (e) => e.phase >= 2,
  tell(e) {
    const t = prey(e), a = Math.random() * Math.PI * 2, px = -Math.sin(a), py = Math.cos(a), L = 320;
    e.pose = 1;
    const volley = (shift) => [-2, -1, 0, 1, 2].map((i) => {
      const o = (i + shift) * 36;
      return { a, x: t.x + px * o - (Math.cos(a) * L) / 2, y: t.y + py * o - (Math.sin(a) * L) / 2 };
    });
    e.volleys = [volley(0), volley(0.5)];
    ghost(e, 'pale_huntsman', t.x - Math.cos(a) * 120, t.y - Math.sin(a) * 120, { tint: 0xc8e8ff, flip: Math.cos(a) < 0, ms: e.curAttack.windupMs + 700 });
    e.volleys[0].forEach((l) => e.tele('line', l.x, l.y, l.a, L, 15));
  },
  start(e) {
    const loose = (v) => {
      RR.FX.shake(e.scene, 0.004, 160);
      v.forEach((l) => {
        lineHit(e, l.x, l.y, l.a, 320, 15, 0.8, { knock: 90, status: CHILL });
        const s = e.scene.add.image(l.x, l.y, RR.FX.key(e.scene, 'fx/ice_shard')).setRotation(l.a).setScale(1.5).setDepth(l.y + 40).setBlendMode(Phaser.BlendModes.ADD);
        e.scene.tweens.add({ targets: s, x: l.x + Math.cos(l.a) * 320, y: l.y + Math.sin(l.a) * 320, duration: 170, onComplete: () => s.destroy() });
      });
    };
    e.pose = 2;
    loose(e.volleys[0]);
    later(e, 180, () => e.volleys[1].forEach((l) => T.line(e.scene, l.x, l.y, l.a, 320, 15, 800)));
    later(e, 980, () => loose(e.volleys[1]));
  },
  update: (e, t) => t > 1050,
};
// The Drowned Queen: rings of tide with two pale gaps.
const RAYS = 24;
const queen = {
  name: 'queen', range: 260, windup: 1050, recover: 900, cooldown: 12000, weight: 1.6, lock: true, can: (e) => e.phase >= 2,
  tell(e) {
    e.pose = 1;
    ghost(e, 'drowned_queen', e.x, e.y - 6, { tint: 0x90f0e0, ms: e.curAttack.windupMs });
    e.gaps = queen.makeGaps();
    queen.mark(e, e.gaps, e.curAttack.windupMs);
  },
  makeGaps() {
    const g = Phaser.Math.Between(0, RAYS - 1), h = g + 9 + Phaser.Math.Between(0, 6), s = new Set();
    [g, h].forEach((c) => [-2, -1, 0, 1].forEach((o) => s.add((c + o + RAYS) % RAYS)));
    return s;
  },
  mark(e, gaps, ms) {
    const st = (Math.PI * 2) / RAYS;
    for (let i = 0; i < RAYS; i++) if (gaps.has(i) || i % 2) T.arc(e.scene, e.x, e.y, i * st, st / 2, 110, ms, gaps.has(i) ? PALE : undefined);
  },
  ring(e, gaps) {
    const st = (Math.PI * 2) / RAYS;
    RR.FX.ring(e.scene, e.x, e.y, { r0: 8, r1: 60, color: TIDE, ms: 400, width: 3 });
    RR.FX.shake(e.scene, 0.006, 240);
    for (let i = 0; i < RAYS; i++) if (!gaps.has(i)) e.shoot(i * st, { key: 'fx/ash_wave', ptint: 0x80f0e0, speed: 100, mult: 0.85, life: 2000, radius: 6, knock: 170, burstTint: TIDE }, e.x + Math.cos(i * st) * 10, e.y - 4 + Math.sin(i * st) * 8);
  },
  start(e) {
    e.pose = 3;
    queen.ring(e, e.gaps);
    const next = queen.makeGaps();
    later(e, 350, () => queen.mark(e, next, 800));
    later(e, 1150, () => queen.ring(e, next));
  },
  update: (e, t) => t > 1250,
};
// The Wyrm: blue fire swept from one side of the cone to the other. Get behind him.
const wyrm = {
  name: 'wyrm', range: 130, windup: 1000, recover: 1000, cooldown: 10000, weight: 1.8, lock: true, can: (e) => e.phase >= 2,
  tell(e) {
    e.pose = 1;
    e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(62), 125);
    ghost(e, 'wyrm_blue_fire', e.x - Math.cos(e.atkAngle) * 18, e.y - Math.sin(e.atkAngle) * 18 - 4, { tint: 0xa0d0ff, flip: Math.cos(e.atkAngle) < 0, ms: e.curAttack.windupMs + 500 });
  },
  start(e) {
    const n = RR.FX.lowFx() ? 6 : 9, span = Phaser.Math.DegToRad(116), dir = Math.random() < 0.5 ? 1 : -1, x0 = e.x, y0 = e.y, mid = e.atkAngle;
    e.pose = 2;
    for (let k = 0; k <= n; k++) later(e, k * 75, () => {
      const a = mid + dir * (k / n - 0.5) * span;
      lineHit(e, x0, y0, a, 125, 22, 1, { knock: 150, status: BURN });
      [30, 60, 90, 118].forEach((d) => {
        const x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d;
        if (RR.openAt(e.scene, x, y)) RR.Combat.hazard(e.scene, x, y, { key: 'fx/floor_fire_blue', r: 9, life: 2200, dmg: e.dmg * 0.2, tick: 450, owner: e, scorch: false, status: BURN });
      });
    });
  },
  update: (e, t) => t > 800,
};

// ================================================================ phase 3
// Isildur: three dashes that cross where you stand, each marked before it comes.
const isildur = {
  name: 'isildur', range: 260, windup: 500, recover: 1000, cooldown: 9000, weight: 2, lock: true, can: (e) => e.phase >= 3,
  tell(e) { e.scene.tweens.add({ targets: e, alpha: 0.3, duration: e.curAttack.windupMs }); flare(e, 12); },
  start(e) {
    e.invuln = true;
    const a0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < 3; i++) later(e, i * 520, () => {
      const t = prey(e), a = a0 + i * 2.1, x = t.x - Math.cos(a) * 85, y = t.y - Math.sin(a) * 85, own = i === 2; // the last is himself
      T.line(e.scene, x, y, a, 170, 20, 640);
      const g = ghost(e, 'boss_isildur', x, y, { tex: own ? TEX.attack : 'enemies/boss_isildur_attack', frame: 1, tint: own ? 0xffffff : 0xffb060, flip: Math.cos(a) < 0, ms: 760 });
      later(e, 640, () => {
        const x1 = x + Math.cos(a) * 170, y1 = y + Math.sin(a) * 170;
        if (g?.active) { g.setFrame(2); e.scene.tweens.add({ targets: g, x: x1, y: y1, duration: 150 }); }
        RR.FX.slash(e.scene, t.x, t.y - 10, a, { tint: own ? GOLD : 0xff8a2a, scale: 2.2, offset: 0 });
        RR.FX.shake(e.scene, 0.005, 140);
        lineHit(e, x, y, a, 170, 20, own ? 1.2 : 0.9, { knock: 200 });
        if (!own) return;
        const spot = [1, 0.75, 0.5, 0.25].map((k) => ({ x: x + (x1 - x) * k, y: y + (y1 - y) * k })).find((p) => RR.openAt(e.scene, p.x, p.y));
        if (spot) e.body.reset(spot.x, spot.y);
        e.setAlpha(1);
        e.invuln = false;
        e.pose = 3;
      });
    });
  },
  update(e, t) { e.setVelocity(0, 0); return t > 1850; },
};
// The unlight: everything goes out except two pools of pale light. He kneels until it is over.
const unlight = {
  name: 'unlight', range: 400, windup: 700, recover: 1500, cooldown: 17000, weight: 2.4, lock: true, can: (e) => e.phase >= 3,
  tell(e) { e.pose = 1; flare(e, 20); RR.FX.callout(e.scene, e.x, e.y - 50, 'THE UNLIGHT', GOLD); },
  start(e) {
    const scene = e.scene, t = prey(e), HOLD = 2600, R = 32, safe = [];
    for (let i = 0; i < 24 && safe.length < 2; i++) {
      const a = Math.random() * Math.PI * 2, d = 55 + Math.random() * 45, p = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d * 0.8 };
      const clear = [[0, 0], [20, 0], [-20, 0], [0, 14], [0, -14]].every(([ox, oy]) => RR.openAt(scene, p.x + ox, p.y + oy));
      if (clear && safe.every((q) => Phaser.Math.Distance.BetweenPoints(p, q) > 80)) safe.push(p);
    }
    if (!safe.length) safe.push({ x: t.x, y: t.y });
    e.pose = 3;
    const dark = scene.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x020104, 1).setOrigin(0).setScrollFactor(0).setDepth(3.5).setAlpha(0);
    e.props.push(dark);
    scene.tweens.add({ targets: dark, alpha: 0.72, duration: HOLD });
    safe.forEach((p) => {
      e.props.push(T.circle(scene, p.x, p.y, R, HOLD, PALE));
      e.props.push(RR.Lights.add(scene, { x: p.x, y: p.y }, { radius: 66, color: 0xfff0c0, intensity: 1 }));
    });
    later(e, HOLD, () => {
      e.clearProps();
      RR.FX.screenFlash(scene, 0x000000, 0.6, 350);
      RR.FX.shake(scene, 0.01, 400);
      RR.bus.emit('boss:shockwave', { enemy: e });
      e.foes(e.x, e.y, 600).forEach((f) => { // the telegraph is an ellipse (height 0.7 of the width)
        if (!safe.some((p) => Math.hypot(f.x - p.x, (f.y - p.y) / 0.7) < R + 4)) RR.Combat.hit(e, f, { dmg: e.dmg * 1.5, knock: 120 });
      });
    });
  },
  update(e, t) { e.setVelocity(0, 0); return t > 2650; },
};

// ================================================================ the king
const build = () => class CrownlessKing extends RR.Boss {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.tok = 0;
    this.props = [];
    this.introSeen = false;
  }

  clearProps() { this.props.splice(0).forEach((p) => (p?.kill ? p.active && p.kill() : p?.destroy?.())); }
  // Cancels everything still scheduled.
  halt() { this.tok++; this.clearProps(); this.setAlpha(1); }

  update(time, delta) {
    if (this.dead || !this.active) return;
    if (this.intro || this.dying) { this.setVelocity(0, 0); this.syncAttachments(); this.animate(); return; }
    const was = this.engaged;
    super.update(time, delta);
    if (!was && this.engaged) this.playIntro();
  }

  animate() {
    const st = this.state;
    const frame = st === 'windup' || this.intro ? this.pose ?? 1 : st === 'attack' ? this.pose ?? 2 : st === 'hurt' || this.dying ? 3 : null;
    if (frame != null) {
      if (this.texture.key !== TEX.attack || +this.frame.name !== frame) { this.anims.stop(); this.setTexture(TEX.attack, frame); }
    } else {
      this.pose = null;
      const key = this.body.velocity.lengthSq() > 16 ? TEX.walk : TEX.idle;
      if ((this.anims.currentAnim?.key !== key || !this.anims.isPlaying) && this.scene.anims.exists(key)) this.play(key, true);
    }
    if (['chase', 'attack', 'windup'].includes(st)) {
      const fx = st === 'chase' && this.target ? this.target.x - this.x : Math.cos(this.atkAngle || 0);
      if (Math.abs(fx) > 1 || st !== 'chase') this.facing = fx < 0 ? -1 : 1;
    }
    this.setFlipX(this.facing < 0);
  }

  refreshTint() {
    RR.Enemy.prototype.refreshTint.call(this);
    if (this.active && this.phase >= 2 && !this.windupTint && !Object.keys(this.statuses || {}).length) this.setTint(this.phase >= 3 ? 0xfff0c0 : 0xffffff);
  }

  roar() {
    RR.FX.shake(this.scene, 0.008, 500);
    RR.FX.screenFlash(this.scene, GOLD, 0.14, 450);
    RR.FX.ring(this.scene, this.x, this.y, { r0: 10, r1: 100, color: GOLD, ms: 650, width: 3 });
    flare(this, 18);
    RR.bus.emit('boss:roar', { enemy: this });
  }

  playIntro() {
    if (this.introSeen) { this.roar(); return; }
    this.introSeen = true;
    this.intro = this.invuln = true;
    this.endWindup();
    this.pose = 0;
    const scene = this.scene, W = RR.VIEW_W, H = RR.VIEW_H;
    const bars = [scene.add.rectangle(0, -24, W, 24, 0), scene.add.rectangle(0, H, W, 24, 0)].map((b) => b.setOrigin(0).setScrollFactor(0).setDepth(899300));
    scene.tweens.add({ targets: bars[0], y: 0, duration: 400 });
    scene.tweens.add({ targets: bars[1], y: H - 24, duration: 400 });
    const text = [[H * 0.3, 'THE CROWNLESS KING', 'title', GOLD], [H * 0.3 + 22, 'who was bright, and was followed', 'body', 0xc8b8a8]].map(([y, s, font, color], i) => {
      const t = RR.UIKit.text(scene, W / 2, y, s, { font, color, align: 'center', fx: 'outline' }).setScrollFactor(0).setDepth(899310).setAlpha(0);
      scene.tweens.add({ targets: t, alpha: 1, delay: 500 + i * 500, duration: 500 });
      return t;
    });
    RR.bus.emit('boss:intro', { enemy: this, name: this.def.name });
    scene.time.delayedCall(900, () => { if (this.active && !this.dead) { this.pose = 1; this.roar(); } });
    scene.time.delayedCall(2600, () => {
      scene.tweens.add({ targets: [...text, ...bars], alpha: 0, duration: 400, onComplete: () => [...text, ...bars].forEach((o) => o.destroy()) });
      if (!this.active || this.dead) return;
      this.intro = this.invuln = false;
      this.pose = null;
      this.setState('chase');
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
    this.phase = n;
    this.windupMul = n === 3 ? 0.8 : 0.9;
    this.speed = this.def.speed * (n === 3 ? 1.35 : 1.15);
    this.endWindup();
    this.staggered = false;
    this.setState('recover');
    this.curAttack = { recover: 1400 };
    this.invuln = true;
    this.scene.time.delayedCall(1200, () => { if (this.active && !this.dying) this.invuln = false; });
    this.scene._hazards?.forEach((h) => { if (h.hz?.owner === this) h.hz.die = 0; }); // a clean floor between phases
    this.roar();
    // the new memories come first; the unlight opens the last phase
    const first = this.attacks.find((a) => a.name === (n === 2 ? 'huntsman' : 'unlight'));
    this.attacks.forEach((a) => { if (a !== first && a.cooldown > 7000) a.readyAt = this.scene.time.now + 4500; });
    if (first) first.readyAt = 0;
    const p = this.crownLight;
    if (!p) this.crownLight = RR.Lights.add(this.scene, this, { radius: 80, color: GOLD, intensity: 0.8, flicker: 'magic', oy: -38 });
    else p.set({ radius: 110, intensity: 1 });
    this.refreshTint();
    RR.bus.emit('boss:phase', { enemy: this, phase: n });
  }

  reset() {
    this.halt();
    super.reset();
    this.intro = false;
    this.pose = null;
    this.crownLight?.destroy(); this.crownLight = null;
    this.refreshTint();
  }

  // He does not break: the light leaves him slowly, then the ordinary boss death runs.
  die(byPlayer) {
    if (this.dead || this.dying) return;
    this.halt();
    this.dying = this.invuln = true;
    this.hp = 0;
    this.endWindup();
    this.setVelocity(0, 0);
    const scene = this.scene;
    scene._projectiles?.forEach((s) => { if (s.proj?.owner === this) s.destroy(); });
    RR.FX.slowmo(scene, 0.25, 1800);
    RR.FX.screenFlash(scene, 0xfff6d8, 0.3, 700);
    RR.bus.emit('boss:dying', { enemy: this });
    ['boss_ash_knight', 'boss_bone_colossus', 'pale_huntsman', 'drowned_queen', 'boss_isildur'].forEach((type, i) => {
      const a = (i / 5) * Math.PI * 2;
      const g = ghost(this, type, this.x + Math.cos(a) * 44, this.y + Math.sin(a) * 30, { tint: 0xfff0c0, ms: 900 });
      if (g) scene.tweens.add({ targets: g, y: g.y - 40, duration: 1300, ease: 'Sine.in' });
    });
    scene.time.delayedCall(1100, () => {
      if (!this.active) return;
      this.dying = false;
      RR.Boss.prototype.die.call(this, byPlayer);
    });
  }

  preDestroy() { this.tok++; this.clearProps(); this.crownLight?.destroy(); super.preDestroy?.(); }
};
let Cls = null;

RR.ENEMY_TYPES.crownless_king = {
  name: 'The Crownless King', boss: true, phases: true, cls: () => (Cls = Cls || build()), tex: TEX.idle,
  hp: 760, speed: 44, dmg: 19, armor: 9, poise: 190, staggerMs: 1300,
  body: [16, 8, 16, 38], originY: 0.95, hitRadius: 12, knockMul: 0.03, aggro: 280, leash: 400, engage: 115, shadow: true,
  hitFx: 'spark', deathFx: 'smoke', immune: ['burn', 'poison', 'bleed', 'freeze'], eye: [0, -36], phaseColor: GOLD,
  drops: ['nameless_circlet'],
  attacks: [reckoning, names, calder, colossus, huntsman, queen, wyrm, isildur, unlight],
};
RR.spawners.crownless_king = (scene, s) => RR.mapSpawner('crownless_king')(scene, s);
RR.SPAWN_SPRITES.crownless_king = TEX.idle;
Object.assign(RR.ANIM_FPS, { [TEX.idle]: 4, [TEX.walk]: 6, [TEX.attack]: 8 });
}
