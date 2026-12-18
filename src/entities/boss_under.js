// The two bosses of the Underworld. This file loads before bosses.js, so the classes are built on first use.
//   uw_gaoler  Maur, the Gaoler (Bone Orchard): the weaker one. Hooks, a lantern that burns, cages to step out of.
//   uw_vael    Vael, the Black Sun: the last boss of the game, five times the size of a man. Four phases:
//     1 (100%)  palm (a falling hand), rake (a wide sweep), embers (rings of fire with gaps)
//     2 (75%)   + lances (crossing beams), + brood (hounds and imps)
//     3 (50%)   + eclipse: the sky goes dark, only the pale circles are safe
//     4 (25%)   + collapse (rings that close in), everything faster
// Fairness as everywhere: red marks show where and when it lands, pale marks are safe, and he is open after the big ones.
// Beating Vael sets flags.under_done and plays the ending cards.
{ // block scope
const TG = RR.Telegraph, FIRE = 0xff5a1f, GOLD = 0xffd08a, PALE = { color: 0xf0e8c0, edge: 0xffffff };
const BURN = { kind: 'burn', dps: 6, duration: 2000 };
const prey = (e) => e.target || e.scene.player || e;
const angTo = (e, t) => Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);
// Runs fn later, unless the boss has died, reeled, changed phase or reset since (each of those bumps e.tok).
const later = (e, ms, fn) => { const tok = e.tok; e.scene.time.delayedCall(ms, () => { if (e.active && !e.dead && !e.dying && e.tok === tok && RR.FX.alive(e.scene)) fn(); }); };
const mark = (e, g) => { e.props.push(g); return g; };
const laneHit = (e, x, y, ang, len, w, mult, opts) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  e.foes(x + (c * len) / 2, y + (s * len) / 2, len / 2 + w).forEach((f) => {
    const dx = f.x - x, dy = f.y - y, along = dx * c + dy * s, off = Math.abs(dy * c - dx * s);
    if (along > -6 && along < len + 6 && off < w / 2 + 3) RR.Combat.hit(e, f, { dmg: e.dmg * mult, ...opts });
  });
};
const boom = (e, x, y, r, mult) => {
  RR.playOnce(e.scene, 'fx/shockwave', x, y, { fps: 16, scale: r / 24, depth: 5, tint: FIRE });
  RR.FX.burst(e.scene, x, y, 'fx/ember', { count: RR.FX.lowFx() ? 5 : 12, speed: 80, life: 600, blend: Phaser.BlendModes.ADD });
  RR.FX.shake(e.scene, 0.006, 180);
  e.areaHit(x, y, r, e.dmg * mult, { knock: 200, status: BURN });
};

// ================================================================ shared: phases, a clean stop, poses from one strip
const base = () => class UnderBoss extends RR.Boss {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.tok = 0; this.props = [];
    const [dx, dy, radius, color] = this.def.glow;
    const l = RR.Lights.add(scene, { x: x + dx, y: y + dy }, { radius, color, intensity: 1, flicker: 'fire' });
    this.glow = { l, dx, dy };
  }
  halt() { this.tok++; this.props.splice(0).forEach((p) => (p?.kill ? p.active && p.kill() : p?.destroy?.())); this.setAlpha(1); }
  animate() {
    const n = this.def.art, st = this.state, f = st === 'windup' ? 1 : st === 'attack' ? 2 : st === 'hurt' || this.dying ? 3 : null;
    if (f != null) { if (this.texture.key !== `${n}_attack` || +this.frame.name !== f) { this.anims.stop(); this.setTexture(`${n}_attack`, f); } } else {
      const key = this.def.still || this.body.velocity.lengthSq() <= 16 ? `${n}_idle` : `${n}_walk`;
      if ((this.anims.currentAnim?.key !== key || !this.anims.isPlaying) && this.scene.anims.exists(key)) this.play(key, true);
    }
    if (this.def.still) return; // faces the hall, whatever he does
    if (this.target && st === 'chase') this.facing = this.target.x < this.x ? -1 : 1;
    this.setFlipX(this.facing < 0);
  }
  refreshTint() { RR.Enemy.prototype.refreshTint.call(this); }
  stagger(ctx) { this.halt(); super.stagger(ctx); }
  onDamaged(dmg, ctx) {
    super.onDamaged(dmg, ctx);
    const at = this.def.phases[this.phase - 1];
    if (this.hp > 0 && at != null && this.hp <= this.maxHp * at) this.enterPhase(this.phase + 1);
  }
  enterPhase(n) {
    this.halt();
    this.phase = n;
    this.windupMul = 1 - (n - 1) * 0.08;
    this.speed = this.def.speed * (1 + (n - 1) * 0.12);
    this.endWindup();
    this.staggered = false;
    this.setState('recover');
    this.curAttack = { recover: 1300 };
    this.invuln = true;
    this.scene.time.delayedCall(1100, () => { if (this.active && !this.dying) this.invuln = false; });
    this.scene._hazards?.forEach((h) => { if (h.hz?.owner === this) h.hz.die = 0; });
    RR.FX.shake(this.scene, 0.009, 600);
    RR.FX.screenFlash(this.scene, this.def.phaseColor, 0.16, 450);
    RR.FX.ring(this.scene, this.x, this.y - 10, { r0: 12, r1: 130, color: this.def.phaseColor, ms: 700, width: 3 });
    const first = this.attacks.find((a) => a.name === this.def.opens?.[n]);
    if (first) first.readyAt = 0;
    RR.bus.emit('boss:phase', { enemy: this, phase: n });
  }
  reset() { this.halt(); super.reset(); this.dying = false; }
  preDestroy() { this.halt(); this.glow.l?.destroy?.(); super.preDestroy?.(); }
};

// ================================================================ Maur, the Gaoler
// Hook: a long lane; whoever it catches is dragged to him.
const hook = {
  name: 'hook', range: 170, minRange: 50, windup: 760, recover: 900, cooldown: 4200, weight: 2, lock: true,
  tell(e) { e.tele('line', e.x, e.y, e.atkAngle, 170, 14); },
  start(e) {
    const x = e.x, y = e.y, a = e.atkAngle, line = mark(e, e.scene.add.graphics().setDepth(e.y + 2));
    line.lineStyle(2, 0xc8b8a8, 1).lineBetween(x, y - 12, x + Math.cos(a) * 170, y - 6 + Math.sin(a) * 170);
    later(e, 220, () => line.destroy());
    e.foes(x, y, 180).forEach((f) => {
      const dx = f.x - x, dy = f.y - y, along = dx * Math.cos(a) + dy * Math.sin(a), off = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
      if (along < 0 || along > 176 || off > 11 || !RR.Combat.hit(e, f, { dmg: e.dmg * 0.7, knock: 0 }) || !f.isPlayer) return;
      const to = { x: x + Math.cos(a) * 30, y: y + Math.sin(a) * 30 };
      if (RR.openAt(e.scene, to.x, to.y)) e.scene.tweens.add({ targets: f, x: to.x, y: to.y, duration: 180, onComplete: () => f.body?.reset(f.x, f.y) });
    });
  },
  update: (e, t) => t > 260,
};
// Cages: three rings round the prey; the one it stands in closes first.
const cages = {
  name: 'cages', range: 240, windup: 700, recover: 900, cooldown: 8000, weight: 1.8, lock: true, can: (e) => e.phase >= 2,
  tell(e) { RR.FX.callout(e.scene, e.x, e.y - 44, 'KNEEL', 0xd04030); },
  start(e) {
    for (let i = 0; i < 3 + (e.phase > 2 ? 1 : 0); i++) later(e, i * 420, () => { const t = prey(e), x = t.x, y = t.y; mark(e, TG.circle(e.scene, x, y, 30, 780)); later(e, 780, () => boom(e, x, y, 30, 0.9)); });
  },
  update: (e, t) => t > 2100,
};

// ================================================================ Vael, the Black Sun. He does not walk: the hall is his reach.
const palm = {
  name: 'palm', range: 400, windup: 500, recover: 700, cooldown: 1500, weight: 3, lock: true,
  tell() {},
  start(e) {
    const n = e.phase >= 3 ? 3 : 2;
    e.until = n * 620 + 500;
    for (let i = 0; i < n; i++) later(e, i * 620, () => {
      const t = prey(e), x = t.x, y = t.y, r = 42;
      mark(e, TG.circle(e.scene, x, y, r, 900));
      const h = mark(e, e.scene.add.image(x, y - 190, 'under/vael_hand').setOrigin(0.5, 0.85).setDepth(y + 60).setAlpha(0).setFlipX(i % 2 === 1));
      e.scene.tweens.add({ targets: h, alpha: 1, duration: 300 });
      e.scene.tweens.add({ targets: h, y, delay: 640, duration: 260, ease: 'Quad.in' });
      later(e, 900, () => { boom(e, x, y, r, 1.1); e.scene.tweens.add({ targets: h, alpha: 0, delay: 350, duration: 250, onComplete: () => h.destroy() }); });
    });
  },
  update: (e, t) => t > e.until,
};
const rake = {
  name: 'rake', range: 130, windup: 900, recover: 1000, cooldown: 3200, weight: 3, lock: true,
  tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(70), 128); },
  start(e) {
    RR.FX.slash(e.scene, e.x, e.y - 10, e.atkAngle, { tint: FIRE, scale: 5, offset: 40 });
    RR.FX.shake(e.scene, 0.007, 220);
    e.arcHit(128, 70, e.dmg * 1.1, { knock: 240, status: BURN });
  },
  update: (e, t) => t > 220,
};
// Rings of fire; every ring has two gaps, marked pale.
const embers = {
  name: 'embers', range: 400, windup: 900, recover: 900, cooldown: 7000, weight: 2, lock: true,
  gaps() { const g = Phaser.Math.Between(0, 27), s = new Set(); [g, g + 12 + Phaser.Math.Between(0, 4)].forEach((c) => [-2, -1, 0, 1, 2].forEach((o) => s.add((c + o + 28) % 28))); return s; },
  show(e, gaps, ms) { const st = (Math.PI * 2) / 28; gaps.forEach((i) => mark(e, TG.arc(e.scene, e.x, e.y, i * st, st / 2, 150, ms, PALE))); },
  tell(e) { e.gaps = embers.gaps(); embers.show(e, e.gaps, e.curAttack.windupMs); },
  ring(e, gaps) { for (let i = 0; i < 28; i++) if (!gaps.has(i)) e.shoot((i / 28) * Math.PI * 2, { key: 'fx/ember', tint: 0xff8a4a, scale: 2, speed: 92, mult: 0.7, life: 3200, radius: 6, status: BURN, burstTint: FIRE }); RR.FX.shake(e.scene, 0.005, 200); },
  start(e) {
    const n = e.phase >= 4 ? 3 : 2;
    e.until = n * 1250;
    embers.ring(e, e.gaps);
    for (let i = 1; i < n; i++) { const g = embers.gaps(); later(e, i * 1250 - 800, () => embers.show(e, g, 800)); later(e, i * 1250, () => embers.ring(e, g)); }
  },
  update: (e, t) => t > e.until,
};
const lances = {
  name: 'lances', range: 400, windup: 500, recover: 900, cooldown: 8000, weight: 2, lock: true, can: (e) => e.phase >= 2,
  tell() {},
  start(e) {
    const n = e.phase >= 4 ? 7 : 5, L = 420, W = 18;
    e.until = n * 330 + 1000;
    for (let i = 0; i < n; i++) later(e, i * 330, () => {
      const t = prey(e), a = (i % 2 ? 0.6 : -0.6) + Math.random() * 0.5 + (i % 3 === 2 ? Math.PI / 2 : 0), x = t.x - Math.cos(a) * L / 2, y = t.y - Math.sin(a) * L / 2;
      mark(e, TG.line(e.scene, x, y, a, L, W, 850));
      later(e, 850, () => {
        const b = mark(e, e.scene.add.rectangle(x, y, L, W * 0.7, GOLD, 0.9).setOrigin(0, 0.5).setRotation(a).setDepth(y + 400).setBlendMode(Phaser.BlendModes.ADD));
        e.scene.tweens.add({ targets: b, scaleY: 0, alpha: 0, duration: 240, onComplete: () => b.destroy() });
        laneHit(e, x, y, a, L, W, 0.85, { knock: 120, status: BURN });
      });
    });
  },
  update: (e, t) => t > e.until,
};
const brood = RR.Attacks.summon({ name: 'brood', range: 400, windup: 1000, recover: 900, cooldown: 16000, weight: 1.4, count: 2, max: 2, type: 'uw_hound', small: true, portalTint: FIRE });
brood.can = (e) => e.phase >= 2 && e.liveSummons().length < 2;
// The eclipse: everything burns except the pale circles.
const eclipse = {
  name: 'eclipse', range: 400, windup: 700, recover: 2200, cooldown: 19000, weight: 2.4, lock: true, can: (e) => e.phase >= 3,
  tell(e) { RR.FX.callout(e.scene, e.x, e.y - 90, 'THE BLACK SUN RISES', FIRE); },
  start(e) {
    const scene = e.scene, t = prey(e), HOLD = e.phase >= 4 ? 2400 : 2900, R = 30, safe = [];
    for (let i = 0; i < 80 && safe.length < 2; i++) {
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 50, p = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d * 0.8 };
      if (Math.abs(p.x - e.x) < 108 && p.y < e.y + 26 && p.y > e.y - 170) continue; // he would hide it
      if ([[0, 0], [20, 0], [-20, 0], [0, 14], [0, -14]].every(([ox, oy]) => RR.openAt(scene, p.x + ox, p.y + oy)) && safe.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 80)) safe.push(p);
    }
    if (!safe.length) safe.push({ x: t.x, y: t.y });
    const dark = mark(e, scene.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x0a0204, 1).setOrigin(0).setScrollFactor(0).setDepth(3.5).setAlpha(0));
    scene.tweens.add({ targets: dark, alpha: 0.74, duration: HOLD });
    safe.forEach((p) => { mark(e, TG.circle(scene, p.x, p.y, R, HOLD, PALE)); mark(e, RR.Lights.add(scene, p, { radius: 64, color: 0xfff0c0, intensity: 1 })); });
    e.until = HOLD + 100;
    later(e, HOLD, () => {
      dark.destroy();
      RR.FX.screenFlash(scene, FIRE, 0.5, 450);
      RR.FX.shake(scene, 0.012, 500);
      e.foes(e.x, e.y, 900).forEach((f) => { if (!safe.some((p) => Math.hypot(f.x - p.x, (f.y - p.y) / 0.7) < R + 4)) RR.Combat.hit(e, f, { dmg: e.dmg * 1.7, knock: 100, status: BURN }); });
    });
  },
  update: (e, t) => t > e.until,
};
// Collapse: three rings, from the rim inward. Cross each one after it has fallen.
const collapse = {
  name: 'collapse', range: 400, windup: 600, recover: 1600, cooldown: 14000, weight: 2, lock: true, can: (e) => e.phase >= 4,
  tell(e) { RR.FX.callout(e.scene, e.x, e.y - 90, 'COME CLOSER', FIRE); },
  start(e) {
    const bands = [[150, 260], [90, 150], [0, 90]], cx = e.x, cy = e.y + 8;
    e.until = 3 * 1000 + 300;
    bands.forEach(([r0, r1], i) => later(e, i * 1000, () => {
      const g = mark(e, e.scene.add.graphics({ x: cx, y: cy }).setDepth(4));
      g.fillStyle(0xa01414, 0.26); // a band of quads: a thick stroke would leave gaps
      for (let k = 0; k < 48; k++) { const [p, q] = [k, k + 1].map((n) => (n / 48) * Math.PI * 2), at = (a, r) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.7 }); g.fillPoints([at(p, r0), at(p, r1), at(q, r1), at(q, r0)], true); }
      g.lineStyle(1, 0xff3020, 0.8).strokeEllipse(0, 0, r1 * 2, r1 * 1.4);
      if (r0) g.strokeEllipse(0, 0, r0 * 2, r0 * 1.4);
      later(e, 920, () => {
        g.destroy();
        RR.FX.ring(e.scene, cx, cy, { r0: r0 + 4, r1, color: FIRE, ms: 350, width: 4 });
        RR.FX.shake(e.scene, 0.007, 220);
        e.foes(cx, cy, r1 + 10).forEach((f) => { const d = Math.hypot(f.x - cx, (f.y - cy) / 0.7); if (d >= r0 && d <= r1) RR.Combat.hit(e, f, { dmg: e.dmg * 1.2, knock: 120, status: BURN }); });
      });
    }));
  },
  update: (e, t) => t > e.until,
};

const buildVael = () => class Vael extends base() {
  // Pim's secret (v0.38): carry Wren's name into his fire and he is only a borrowed light, a quarter weaker
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    if (RR.Inventory?.count?.('wrens_name') > 0) { this.named = true; this.maxHp = Math.round(this.maxHp * 0.75); this.hp = this.maxHp; this.maxPoise *= 0.75; this.poise = this.maxPoise; }
  }
  update(time, delta) {
    if (this.named && this.engaged && !this.saidName) {
      this.saidName = true;
      RR.FX.callout(this.scene, this.x, this.y - 140, 'WREN', 0xa8d0ff);
      RR.worldMessage?.(this.scene, this.x, this.y - 120, 'You say her name. The Black Sun flinches.', '#a8d0ff');
      RR.FX.ring(this.scene, this.x, this.y - 60, { r0: 10, r1: 120, color: 0x6ab8ff, ms: 900 });
    }
    return this.updateVael(time, delta);
  }
  moveToward() { this.setVelocity(0, 0); }
  chaseMove() { this.setVelocity(0, 0); }
  knockback() {}
  updateVael(time, delta) { if (this.dying) { this.setVelocity(0, 0); return; } super.update(time, delta); if (this.body) this.setVelocity(0, 0); this.frameHim(); }
  // The camera leans up while he fights, so that all of him is in the picture.
  frameHim(off) {
    const c = this.scene?.cameras?.main, p = this.scene?.player;
    if (!c || !p) return;
    const want = off || !this.engaged || p.state === 'dead' ? 0 : Phaser.Math.Clamp((p.y - this.y) * 0.4 + 20, 0, 46);
    c.setFollowOffset(0, off ? 0 : Phaser.Math.Linear(c.followOffset.y, want, 0.06));
  }
  preDestroy() { this.frameHim(true); super.preDestroy(); }
  // He goes out slowly: the ring breaks, then the light.
  die(byPlayer) {
    if (this.dead || this.dying) return;
    this.halt();
    this.dying = this.invuln = true;
    this.hp = 0;
    this.endWindup();
    const scene = this.scene;
    scene._projectiles?.forEach((s) => { if (s.proj?.owner === this) s.destroy(); });
    this.liveSummons().forEach((s) => s.die(false));
    scene.tweens.add({ targets: scene.cameras.main.followOffset, y: 0, duration: 500, ease: 'Sine.inOut' });
    RR.FX.slowmo(scene, 0.25, 1600);
    RR.bus.emit('boss:dying', { enemy: this });
    for (let i = 0; i < 6; i++) scene.time.delayedCall(i * 260, () => { if (this.active) { RR.FX.ring(scene, this.x + Phaser.Math.Between(-40, 40), this.y - Phaser.Math.Between(10, 80), { r0: 4, r1: 60, color: i % 2 ? GOLD : FIRE, ms: 500, width: 3 }); RR.FX.shake(scene, 0.008, 200); } });
    scene.time.delayedCall(1700, () => {
      if (!this.active) return;
      this.dying = false;
      RR.FX.screenFlash(scene, 0xfff6d8, 0.7, 1200);
      RR.Boss.prototype.die.call(this, byPlayer);
    });
  }
};

let Gaoler = null, Vael = null;
Object.assign(RR.ENEMY_TYPES, {
  uw_gaoler: {
    name: 'Maur, the Gaoler', boss: true, phases: [0.6, 0.3], opens: { 2: 'cages', 3: 'cages' }, cls: () => (Gaoler = Gaoler || base()), art: 'under/gaoler', tex: 'under/gaoler_idle',
    hp: 620, speed: 40, dmg: 19, armor: 8, poise: 150, staggerMs: 1500, body: [26, 12, 33, 74], originY: 0.95, hitRadius: 15, knockMul: 0.04, aggro: 260, leash: 380, engage: 120, shadow: true,
    hitFx: 'spark', deathFx: 'smoke', immune: ['burn', 'freeze'], glow: [0, -24, 96, 0xffa050], eye: [0, -44], phaseColor: 0xd04030,
    attacks: [
      RR.Attacks.sweep({ name: 'chain_sweep', range: 44, windup: 700, recover: 800, reach: 54, arc: 200, weight: 3, tint: 0xd8a080, fxScale: 2, cooldown: 1200 }),
      RR.Attacks.slam({ name: 'lantern_slam', range: 48, windup: 860, recover: 1000, r: 42, offset: 22, cooldown: 2600, weight: 2.4, status: BURN, shards: 6, shardKey: 'fx/ember', shardTint: 0xff8a4a }),
      RR.Attacks.zone({ name: 'lantern_oil', range: 200, windup: 800, recover: 800, count: 5, r: 14, life: 5000, cooldown: 7500, weight: 1.6, status: BURN }),
      hook, cages,
    ],
    bestiary: { group: 'Underworld', lore: 'He was given every key but one. He has been looking for it since.', weak: ['After the lantern slam he is slow to rise.'], counters: { hook: 'Step off the line, or be pulled in.', cages: 'Keep walking. Each ring falls where you stood.' } },
  },
  uw_vael: {
    name: 'Vael, the Black Sun', boss: true, phases: [0.75, 0.5, 0.25], opens: { 2: 'lances', 3: 'eclipse', 4: 'collapse' }, still: true, glow: [0, -70, 190, 0xff9050], cls: () => (Vael = Vael || buildVael()), art: 'under/vael', tex: 'under/vael_idle',
    hp: 1500, speed: 1, dmg: 23, armor: 10, poise: 320, staggerMs: 2200, body: [70, 26, 45, 128], originY: 0.95, hitRadius: 38, knockMul: 0, aggro: 400, leash: 460, engage: 190, shadow: true,
    hitFx: 'spark', deathFx: 'smoke', immune: ['burn', 'poison', 'bleed', 'freeze'], eye: [0, -110], phaseColor: FIRE, drops: ['crown_of_the_black_sun'],
    attacks: [palm, rake, embers, lances, brood, eclipse, collapse],
    bestiary: { group: 'Underworld', lore: 'The first king asked the dark for a light that would never go out. This is what answered.', weak: ['He cannot leave his place. After the eclipse he is spent: strike then.'], counters: { palm: 'The hand falls where you stood.', eclipse: 'Stand in the pale circle.', collapse: 'Rim first, centre last. Wait, then cross.' } },
  },
});
['uw_gaoler', 'uw_vael'].forEach((t) => { RR.SPAWN_SPRITES[t] = RR.ENEMY_TYPES[t].tex; });
Object.assign(RR.ANIM_FPS, { 'under/gaoler_idle': 3, 'under/gaoler_walk': 5, 'under/gaoler_attack': 8, 'under/vael_idle': 4, 'under/vael_attack': 8 });
Object.assign(RR.STRIPS, { 'under/gaoler_idle': 2, 'under/gaoler_walk': 4, 'under/gaoler_attack': 4, 'under/vael_idle': 4, 'under/vael_attack': 4 });

RR.bus.on('boss:end', (e = {}) => {
  if (!e.killed || e.enemy?.type !== 'uw_vael') return;
  const f = RR.Cond.flags();
  f.under_done = true;
  f.act4_epilogue = 'underworld'; // the ending cards, as soon as the loot is on the ground (RR.Act4.playOwed)
  RR.Quests?.evaluateAll?.();
});
}
