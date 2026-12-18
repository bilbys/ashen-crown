// The two bosses of the Empyrean (part three, Act VI). Loads before bosses.js, so the classes are built on first use.
//   sky_tempest  Caelis, the Gale Warden (Storm Citadel): the spear, lightning called down round you, and (from 60%)
//                gales that push you toward the edge. Brace with a shield or keep your back to stone. The citadel's
//                rods strike faster while he fights.
//   sky_king     Solenne, the Sun-Crowned King (Sun Throne): the last boss of the game. The sword, sunspots that pools and
//                burns, a lance of sunlight along a lane; from 66% he calls harpies, from 33% noon falls in rings round you.
// Beating Solenne sets flags.sky_done and plays the last ending cards (RR.Act4.pages('sky')).
{ // block scope
const TG = RR.Telegraph, STORM = 0x8ab0ff, TIDE = 0xffd060; // TIDE: the king's sunlight (v0.33; the name stays for the code)
const SHOCK = { kind: 'shock', dps: 3, duration: 1800 }, CHILL = { kind: 'burn', dps: 4, duration: 2200 }; // CHILL: sunburn now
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
const strike = (e, x, y, r, mult, status, color) => {
  RR.playOnce(e.scene, color === TIDE ? 'fx/shockwave' : 'sky/bolt', x, y + 6, { fps: 14, depth: y + 40, tint: color === TIDE ? TIDE : undefined, scale: color === TIDE ? r / 24 : 1, blend: Phaser.BlendModes.ADD })?.setOrigin(0.5, color === TIDE ? 0.5 : 1);
  RR.FX.shake(e.scene, 0.005, 160);
  e.areaHit(x, y, r, e.dmg * mult, { knock: 180, status });
};

const base = () => class SkyBoss extends RR.Boss {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.tok = 0; this.props = [];
    const [dx, dy, radius, color] = this.def.glow;
    const l = RR.Lights.add(scene, { x: x + dx, y: y + dy }, { radius, color, intensity: 1, flicker: 'magic' });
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


// ================================================================ Caelis, the Gale Warden
const callBolts = {
  name: 'call_lightning', range: 260, windup: 650, recover: 800, cooldown: 4200, weight: 2.4, lock: true,
  tell(e) { RR.FX.callout(e.scene, e.x, e.y - 60, 'STORM', 0x8ab0ff); },
  start(e) {
    const n = e.phase >= 3 ? 5 : e.phase >= 2 ? 4 : 3;
    for (let i = 0; i < n; i++) later(e, i * 330, () => {
      const t = prey(e), x = t.x + (i ? (Math.random() - 0.5) * 50 : 0), y = t.y + (i ? (Math.random() - 0.5) * 36 : 0);
      mark(e, TG.circle(e.scene, x, y, 24, 850));
      later(e, 850, () => strike(e, x, y, 24, 0.9, SHOCK, STORM));
    });
  },
  update: (e, t) => t > 1900,
};
const gale = {
  name: 'gale', range: 200, windup: 900, recover: 900, cooldown: 7500, weight: 1.6, lock: true, can: (e) => e.phase >= 2,
  tell(e) { RR.FX.callout(e.scene, e.x, e.y - 60, 'GALE', 0xdce6f2); RR.FX.ring(e.scene, e.x, e.y - 10, { r0: 10, r1: 60, color: 0xdce6f2, ms: 800 }); },
  start(e) { e.galeT = 1600; },
  update(e, t, dt) {
    const p = e.scene.player;
    if (p && !p.falling && p.state !== 'dead' && p.state !== 'roll') {
      const a = angTo(e, p), f = 100 * (p.state === 'block' ? 0.2 : 1);
      p.body.velocity.x += Math.cos(a) * f; p.body.velocity.y += Math.sin(a) * f;
      if (Math.random() < 0.3) RR.FX.burst(e.scene, p.x, p.y - 8, 'fx/dust', { count: 1, speed: 60 });
    }
    return t > 1600;
  },
};

// ================================================================ Solenne, the Sun-Crowned King
const tide = {
  name: 'sunlance', range: 190, minRange: 40, windup: 760, recover: 900, cooldown: 3600, weight: 2.2, lock: true,
  tell(e) { e.tele('line', e.x, e.y, e.atkAngle, 190, 26); },
  start(e) {
    const x = e.x, y = e.y, a = e.atkAngle;
    for (let i = 1; i <= 6; i++) later(e, i * 45, () => RR.playOnce(e.scene, 'fx/shockwave', x + Math.cos(a) * i * 30, y + Math.sin(a) * i * 30, { fps: 18, scale: 0.8, tint: TIDE, depth: y + 2 }));
    laneHit(e, x, y, a, 190, 26, 1, { knock: 240, status: CHILL });
  },
  update: (e, t) => t > 320,
};
const flood = {
  name: 'noonfall', range: 260, windup: 800, recover: 1000, cooldown: 8000, weight: 1.8, lock: true, can: (e) => e.phase >= 3,
  tell(e) { RR.FX.callout(e.scene, e.x, e.y - 70, 'NOON', TIDE); },
  start(e) {
    for (let i = 0; i < 4; i++) later(e, i * 400, () => { const t = prey(e), x = t.x, y = t.y; mark(e, TG.circle(e.scene, x, y, 34, 800)); later(e, 800, () => strike(e, x, y, 34, 0.95, CHILL, TIDE)); });
  },
  update: (e, t) => t > 2300,
};

let Tempest = null, King = null;
Object.assign(RR.ENEMY_TYPES, {
  sky_tempest: {
    name: 'Caelis, the Gale Warden', boss: true, phases: [0.6, 0.3], opens: { 2: 'gale', 3: 'call_lightning' }, cls: () => (Tempest = Tempest || base()), art: 'sky/tempest', tex: 'sky/tempest_idle',
    hp: 820, speed: 46, dmg: 21, armor: 10, poise: 170, staggerMs: 1500, body: [24, 12, 36, 72], originY: 0.95, hitRadius: 15, knockMul: 0.04, aggro: 260, leash: 400, engage: 130, shadow: true,
    hitFx: 'spark', deathFx: 'smoke', immune: ['freeze', 'shock'], glow: [0, -30, 100, STORM], eye: [0, -50], phaseColor: STORM,
    attacks: [
      RR.Attacks.sweep({ name: 'spear_sweep', range: 46, windup: 680, recover: 780, reach: 56, arc: 200, weight: 3, tint: 0xd8e4ff, fxScale: 2, cooldown: 1200 }),
      RR.Attacks.charge({ name: 'storm_charge', range: 180, minRange: 50, windup: 760, recover: 1100, cooldown: 4600, speed: 250, time: 520, width: 22, weight: 2 }),
      callBolts, gale,
    ],
    bestiary: { group: 'The Empyrean', lore: 'The king set him at the door and told him to let nothing up. He has let nothing up for a thousand years, including the morning.', weak: ['After a charge he must turn round.'], counters: { gale: 'Hold a shield up, or keep stone behind you.', call_lightning: 'Keep walking. Each bolt falls where you stood.' } },
  },
  sky_king: {
    name: 'Solenne, the Sun-Crowned King', boss: true, phases: [0.66, 0.33], opens: { 2: 'heralds', 3: 'noonfall' }, cls: () => (King = King || base()), art: 'sky/king', tex: 'sky/king_idle',
    hp: 1700, speed: 40, dmg: 24, armor: 11, poise: 260, staggerMs: 1800, body: [26, 12, 36, 76], originY: 0.95, hitRadius: 16, knockMul: 0.03, aggro: 300, leash: 440, engage: 150, shadow: true,
    hitFx: 'spark', deathFx: 'smoke', immune: ['freeze', 'chill', 'burn'], glow: [0, -36, 110, TIDE], eye: [0, -60], phaseColor: TIDE, drops: ['crown_of_the_first_king'],
    attacks: [
      RR.Attacks.sweep({ name: 'sun_blade', range: 50, windup: 700, recover: 760, reach: 60, arc: 210, weight: 3, tint: 0xffe8a0, fxScale: 2.2, cooldown: 1100 }),
      RR.Attacks.zone({ name: 'sunspots', range: 220, windup: 800, recover: 800, count: 5, r: 15, life: 5000, cooldown: 6500, weight: 1.8, key: 'fx/floor_fire', status: CHILL }),
      RR.Attacks.summon({ name: 'heralds', type: 'sky_harpy', count: 2, max: 2, windup: 900, cooldown: 14000, weight: 1.5, portalTint: STORM }),
      tide, flood,
    ],
    bestiary: { group: 'The Empyrean', lore: 'The first king asked the dark for a light that would never go out. He got it, and carried it up here where nobody could take it from him. Up here it is always noon, and he has not closed his eyes in a thousand years.', weak: ['After the sunlance he is slow to lift the sword.'], counters: { sunlance: 'A long lane of light. Step off it.', noonfall: 'Each ring falls where you stood. Keep moving.' } },
  },
});
RR.ENEMY_TYPES.sky_king.attacks.find((a) => a.name === 'heralds').can = (e) => e.phase >= 2 && e.liveSummons().length < 2;
['sky_tempest', 'sky_king'].forEach((t) => { RR.SPAWN_SPRITES[t] = RR.ENEMY_TYPES[t].tex; });
Object.assign(RR.ANIM_FPS, { 'sky/tempest_idle': 3, 'sky/tempest_walk': 5, 'sky/tempest_attack': 8, 'sky/king_idle': 3, 'sky/king_walk': 4, 'sky/king_attack': 8 });
Object.assign(RR.STRIPS, { 'sky/tempest_idle': 2, 'sky/tempest_walk': 4, 'sky/tempest_attack': 4, 'sky/king_idle': 2, 'sky/king_walk': 4, 'sky/king_attack': 4 });

// The first king's crown: the last reward of the game.
if (RR.ITEMS && !RR.ITEMS.crown_of_the_first_king) RR.ITEMS.crown_of_the_first_king = {
  id: 'crown_of_the_first_king', name: 'Crown of the First King', type: 'helm', rarity: 'legendary', icon: 'sky/crown_of_the_first_king', stack: 1,
  stats: { armor: 16, damage: 12, maxHp: 55, crit: 0.1, spellPower: 16, moveSpeed: 0.05 }, price: 6000, noSell: true,
  lore: 'Nothing was ever set in it. That was the point.',
};

RR.bus.on('boss:end', (e = {}) => {
  if (!e.killed || e.enemy?.type !== 'sky_king') return;
  const f = RR.Cond.flags();
  f.sky_done = true;
  f.act4_epilogue = 'sky'; // the last ending cards (RR.Act4.playOwed)
  RR.Quests?.evaluateAll?.();
});
}
