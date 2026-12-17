// The Drowned Queen (DROWNED), in the sanctuary of the Drowned Cathedral. She calls the hours.
// Phase 1: sceptre (wide sweep), bridal train (a fan of waves), the hour (rings that grow outward; roll through them),
//          springs (geysers where you stand), undertow (a whirlpool that drags you in, then bursts)
// Phase 2 (half health): the sea comes through the windows: high tide (whole lanes of the hall, with a gap to stand in),
//          the choir (calls two of her drowned), and everything is faster; the hour strikes twice.
// Openings: after the undertow and after the high tide she stands still.
// This file loads before bosses.js and enemies_pale.js, so the class is built on first use. Rings and geysers: enemies_drowned.js.
{
const A = RR.Attacks, SEA = 0x40e0c8, FOAM = 0xc8f4f0, GOLD = 0xe0c070;
const soaked = { kind: 'slow', duration: 1500 };
const prey = (e) => e.target || e.scene.player || e;
// Runs fn later, unless she died, reset or changed phase since.
const later = (e, ms, fn) => { const tok = e.tok, scene = e.scene; scene.time.delayedCall(ms, () => { if (e.active && !e.dead && e.engaged && e.tok === tok && RR.FX.alive(scene)) fn(); }); };

const sceptre = A.sweep({ name: 'sceptre', range: 36, reach: 42, arc: 170, windup: 620, recover: 700, cooldown: 1600, weight: 3, mult: 1.1, fxScale: 1.6, tint: FOAM });
const train = {
  name: 'bridal_train', range: 190, minRange: 30, windup: 780, recover: 800, cooldown: 3600, weight: 2.6,
  N: (e) => (e.phase === 2 ? 7 : 5),
  tell(e) { const n = this.N(e); for (let i = 0; i < n; i++) e.tele('line', e.x, e.y - 4, e.atkAngle + (i - (n - 1) / 2) * 0.27, 120, 9); },
  start(e) { const n = this.N(e); for (let i = 0; i < n; i++) e.shoot(e.atkAngle + (i - (n - 1) / 2) * 0.27, { key: 'drowned/wave', speed: 130, mult: 0.75, life: 1800, radius: 8, status: soaked, burstTint: FOAM }); },
  update: (e, t) => t > 180,
};
const hour = {
  name: 'the_hour', range: 130, windup: 900, recover: 800, cooldown: 5600, weight: 2.4, lock: true,
  tell(e) { e.tele('circle', e.x, e.y, 16, e.curAttack.windupMs, { color: 0x6a5020, edge: GOLD }); RR.Audio?.play?.('bell', { vol: 0.5, pitch: 0.5 }); },
  start(e) { e.strikes = 0; },
  update(e, t) {
    e.setVelocity(0, 0);
    const n = e.phase === 2 ? 3 : 2;
    if (e.strikes < n && t >= e.strikes * 560) { RR.tollRing(e, e.x, e.y, { r: 150, ms: 1250, mult: 0.8, pitch: 0.7 + e.strikes * 0.15 }); RR.FX.shake(e.scene, 0.003, 150); e.strikes++; }
    return t > n * 560;
  },
};
const springs = {
  name: 'springs', range: 220, windup: 560, recover: 700, cooldown: 4800, weight: 2.2, lock: true,
  tell(e) { RR.FX.burst(e.scene, e.x, e.y - 30, 'fx/wisp', { count: 8, speed: 24, life: 700, tint: SEA }); },
  start(e) { e.springN = 0; },
  update(e, t) {
    e.setVelocity(0, 0);
    const n = e.phase === 2 ? 7 : 5;
    if (e.springN < n && t >= e.springN * 240) {
      const f = prey(e), side = e.springN % 2 ? 1 : -1;
      RR.geyser(e, f.x, f.y, { r: 18, ms: 760, mult: 0.8 });
      if (e.phase === 2) RR.geyser(e, f.x + side * 40, f.y + 14, { r: 15, ms: 760, mult: 0.7 });
      e.springN++;
    }
    return t >= n * 240;
  },
};
const undertow = {
  name: 'undertow', range: 220, minRange: 20, windup: 700, recover: 1500, cooldown: 11000, weight: 2, lock: true,
  tell(e) {
    const f = prey(e), spots = [[0, 0], [24, 0], [-24, 0], [0, 20], [0, -20]].map(([x, y]) => ({ x: f.x + x, y: f.y + y }));
    e.whirlAt = spots.find((p) => RR.openAt(e.scene, p.x, p.y)) || { x: e.x, y: e.y };
    RR.Telegraph.circle(e.scene, e.whirlAt.x, e.whirlAt.y, 34, e.curAttack.windupMs + 1900, { color: 0x1a6a70, edge: SEA });
  },
  start(e) {
    const s = e.scene.add.sprite(e.whirlAt.x, e.whirlAt.y, 'drowned/whirl', 0).setDepth(3).setScale(2.1).setAlpha(0);
    if (e.scene.anims.exists('drowned/whirl')) s.play('drowned/whirl');
    e.scene.tweens.add({ targets: s, alpha: 0.95, duration: 250 });
    e.whirl = s;
  },
  update(e, t, dt) {
    e.setVelocity(0, 0);
    const w = e.whirlAt, step = Math.min(dt || 16, 50) / 1000;
    if (t < 1900) { // walking out is slow but possible; rolling is sure
      e.foes(w.x, w.y, 110).forEach((f) => {
        const a = Math.atan2(w.y - f.y, w.x - f.x), v = 46 * step, nx = f.x + Math.cos(a) * v, ny = f.y + Math.sin(a) * v;
        if (Math.hypot(f.x - w.x, f.y - w.y) > 6 && f.state !== 'roll' && RR.openAt(e.scene, nx, ny)) { f.x = nx; f.y = ny; }
      });
      return false;
    }
    e.endWhirl();
    RR.playOnce(e.scene, 'drowned/geyser', w.x, w.y - 20, { fps: 12, depth: w.y + 2, scale: 2.4 });
    RR.FX.ring(e.scene, w.x, w.y, { r0: 8, r1: 40, color: SEA, ms: 300, width: 3 });
    RR.FX.shake(e.scene, 0.008, 300);
    e.areaHit(w.x, w.y, 36, e.dmg * 1.4, { knock: 260, kind: 'spell', status: soaked });
    return true;
  },
};
const highTide = { // the hall is cut into lanes; one of them stays dry
  name: 'high_tide', range: 400, windup: 1300, recover: 1500, cooldown: 13000, weight: 3.4, lock: true, can: (e) => e.phase === 2,
  tell(e) {
    const H = e.home, W = 56, left = H.x - 176, dry = Phaser.Math.Between(1, 4);
    e.lanes = [0, 1, 2, 3, 4, 5].filter((i) => i !== dry).map((i) => left + (i + 0.5) * W);
    e.laneY = H.y - 70;
    RR.FX.callout(e.scene, e.x, e.y - 50, 'THE TIDE COMES IN', SEA);
    e.lanes.forEach((x) => RR.Telegraph.line(e.scene, x, e.laneY, Math.PI / 2, 176, W - 4, e.curAttack.windupMs, { color: 0x1a6a70, edge: SEA }));
  },
  start(e) {
    e.tideHit = new Set();
    e.lanes.forEach((x) => [-14, 14].forEach((dx) => {
      const s = e.scene.add.sprite(x + dx, e.laneY, 'drowned/wave', 0).setRotation(Math.PI / 2).setScale(1.5).setDepth(e.laneY);
      if (e.scene.anims.exists('drowned/wave')) s.play('drowned/wave');
      e.scene.tweens.add({ targets: s, y: e.laneY + 170, duration: 620, onUpdate: () => s.setDepth(s.y), onComplete: () => s.destroy() });
    }));
    RR.Audio?.play?.('wave_crash', { vol: 0.8, pitch: 0.8 });
    RR.FX.shake(e.scene, 0.008, 600);
  },
  update(e, t) {
    e.setVelocity(0, 0);
    const front = e.laneY + (t / 620) * 170;
    e.foes(e.home.x, e.home.y, 240).forEach((f) => {
      if (e.tideHit.has(f) || Math.abs(f.y - front) > 14 || !e.lanes.some((x) => Math.abs(f.x - x) < 27)) return;
      e.tideHit.add(f);
      RR.Combat.hit(e, f, { dmg: e.dmg * 1.2, knock: 200, kind: 'spell', status: soaked });
    });
    return t > 660;
  },
};
const choir = { ...A.summon({ name: 'the_choir', type: 'chorister', count: 1, max: 2, windup: 900, recover: 700, cooldown: 14000, weight: 1.6, portalTint: SEA }) };
const choirCan = choir.can;
choir.can = (e) => e.phase === 2 && choirCan(e);

let Cls = null;
const build = () => class DrownedQueen extends RR.PaleAnim(RR.Boss) {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.tok = 0;
    this.glow = RR.Lights.add(scene, this, { radius: 84, color: SEA, intensity: 0.85, flicker: 'magic', oy: -24 });
  }
  endWhirl() { this.whirl?.destroy(); this.whirl = null; }
  endWindup() { super.endWindup(); if (this.state !== 'attack') this.endWhirl(); }
  reset() { this.tok++; this.endWhirl(); this.liveSummons().forEach((s) => s.die(false)); super.reset(); }
  enterPhase2() { this.tok++; this.endWhirl(); super.enterPhase2(); }
  setState(s) { if (this.whirl && s !== 'attack') this.endWhirl(); return super.setState(s); }
  die(byPlayer) { this.tok++; this.endWhirl(); this.glow?.destroy?.(); super.die(byPlayer); }
  destroy(f) { this.endWhirl(); this.glow?.destroy?.(); super.destroy(f); }
};

RR.ENEMY_TYPES.drowned_queen = {
  name: 'The Drowned Queen', boss: true, undead: true, cls: () => (Cls = Cls || build()), tex: 'drowned/queen_idle', art: 'drowned/queen',
  hp: 620, speed: 34, dmg: 17, armor: 7, poise: 180, staggerMs: 1500,
  body: [18, 9, 19, 44], originY: 0.95, hitRadius: 13, knockMul: 0, aggro: 260, leash: 330, engage: 120, shadow: true,
  hitFx: 'ghost', deathFx: 'smoke', immune: ['poison', 'bleed', 'freeze'], phaseColor: SEA, phase2Tint: 0xb0fff0, drops: ['undertow_helm'],
  attacks: [sceptre, train, hour, springs, undertow, highTide, choir],
  onPhase2(e) {
    const scene = e.scene;
    RR.FX.callout(scene, e.x, e.y - 54, 'THE NINTH HOUR', SEA);
    RR.Audio?.play?.('bell', { vol: 0.7, pitch: 0.4 });
    RR.tollRing(e, e.x, e.y, { r: 170, ms: 1500, mult: 0.4, color: SEA, pitch: 0.4 });
    later(e, 500, () => [-96, -32, 32, 96].forEach((dx) => RR.geyser(e, e.home.x + dx, e.home.y + 30, { r: 18, ms: 700, mult: 0.6 })));
  },
  bestiary: {
    group: 'The Drowned City', lore: 'The sea came in on her wedding night, through the window behind the altar. She stayed for the vows. Then a splinter of the Crown sank through the same window, and she sat up and called the hours, and every bell under the water answered.',
    weak: ['Fire and lightning.', 'She rests after the undertow and after the high tide.'],
    counters: {
      sceptre: 'Wide, but short. Step back, or get behind her.', bridal_train: 'Stand between two waves.', the_hour: 'Roll through each ring, not away from it.',
      springs: 'Keep walking. The water rises where you were.', undertow: 'Roll out of the circle before it closes.', high_tide: 'One lane stays dry. Find it first, then go.', the_choir: 'Silence her singers before they find the note.',
    },
  },
};
RR.spawners.drowned_queen = RR.mapSpawner('drowned_queen');
RR.SPAWN_SPRITES.drowned_queen = 'drowned/queen_idle';
}
