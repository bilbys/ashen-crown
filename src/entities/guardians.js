// Guardians of the legendary blades (LEGENDS): mini-bosses called up by the trials in src/world/trials.js,
// plus the frost sigil, a breakable "enemy" that stands still and never attacks.
// They are RR.Boss types (poise bar, boss bar, phase 2 at half health); every attack has a floor telegraph.
// Numbers are tier-1 values: RR.TIER_SCALE raises them where the guardian stands (tier 3: hp x2.5, dmg x1.8).
RR.TrialSigil = class extends RR.Enemy {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.body.setImmovable(true);
    this.body.moves = false;
  }
  update() { if (!this.dead && this.active && this.body) this.syncAttachments(); }
  canStagger() { return false; }
  knockback() {}
};

{ // block scope: top-level consts would collide across <script>s
const A = RR.Attacks;
const BLUE = 0x5aa8ff, ICE = 0xa8dcff, SOUL = 0x40e0c8, STORM = 0xa8c0ff;
const burn = { kind: 'burn', dps: 3, duration: 2000, color: BLUE };
const chill = { kind: 'chill', dps: 2, duration: 2500 };
const readyNow = (e, name) => { const a = e.attacks.find((x) => x.name === name); if (a) a.readyAt = 0; };

// Lightning falls on marked spots: the first on the target, the rest scattered around it.
const strikes = {
  name: 'strikes', range: 190, windup: 850, recover: 900, cooldown: 3800, weight: 2, lock: true,
  tell(e) {
    const t = e.target || e, n = e.phase === 2 ? 6 : 4;
    e.strikeAt = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = i ? 24 + Math.random() * 32 : 0;
      const p = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d * 0.8 };
      if (!RR.openAt(e.scene, p.x, p.y)) continue;
      e.strikeAt.push(p);
      e.tele('circle', p.x, p.y, 15, e.curAttack.windupMs, { edge: 0xe0ecff });
    }
  },
  start(e) {
    (e.strikeAt || []).forEach((p) => {
      RR.playOnce(e.scene, 'fx/lightning_strike', p.x, p.y - 14, { fps: 18, depth: p.y + 30 });
      RR.FX.burst(e.scene, p.x, p.y - 2, 'fx/spark', { count: 6, speed: 60, tint: STORM });
      e.areaHit(p.x, p.y, 15, e.dmg, { knock: 120 });
    });
    RR.FX.shake(e.scene, 0.006, 200);
  },
  update: (e, t) => t > 160,
};

// Vanishes and lands as a thunderclap on the marked circle.
const stormStep = {
  name: 'storm_step', range: 200, minRange: 44, windup: 750, recover: 950, cooldown: 4500, weight: 1.6, lock: true,
  tell(e) {
    const t = e.target || e;
    e.stepAt = { x: t.x, y: t.y };
    e.tele('circle', t.x, t.y, 28, e.curAttack.windupMs);
    RR.FX.burst(e.scene, e.x, e.y - 10, 'fx/spark', { count: 10, speed: 20, life: 600, tint: STORM });
  },
  start(e) {
    const { x, y } = e.stepAt;
    RR.FX.afterimage(e, { alpha: 0.6, tint: STORM, life: 400 });
    e.body.reset(x, y);
    RR.playOnce(e.scene, 'fx/lightning_strike', x, y - 14, { fps: 18, depth: y + 30 });
    RR.FX.ring(e.scene, x, y, { r0: 4, r1: 30, color: STORM, ms: 260 });
    RR.FX.shake(e.scene, 0.005, 160);
    e.areaHit(x, y, 28, e.dmg * 1.1, { knock: 200 });
  },
  update: (e, t) => t > 160,
};

// Shared by every guardian: it engages from anywhere in the arena (the trial itself watches for the player fleeing).
const G = {
  boss: true, guardian: true, cls: () => RR.Boss, originY: 0.9, body: [14, 8, 9, 23], hitRadius: 10, knockMul: 0.08,
  aggro: 260, leash: 340, engage: 300, shadow: true, staggerMs: 1300, eye: [0, -22],
};

Object.assign(RR.ENEMY_TYPES, {
  trial_sigil: {
    name: 'Frost Sigil', cls: () => RR.TrialSigil, bestiary: false, tex: 'guardians/frost_sigil', hp: 28, speed: 0, dmg: 0, poise: 1e6, big: true,
    originY: 0.92, body: [16, 8, 8, 22], hitRadius: 9, knockMul: 0, hitFx: 'spark', deathFx: 'frost',
    immune: ['burn', 'freeze', 'bleed', 'poison', 'slow', 'chill'], attacks: [],
  },

  // Brisingr (tier 1). Slow and readable: the first real duel of the game.
  guardian_flame: {
    ...G, name: 'The Cinder Warden', tex: 'guardians/cinder_warden', hp: 260, speed: 38, dmg: 14, armor: 3, poise: 70,
    hitFx: 'spark', deathFx: 'smoke', immune: ['burn'], phaseColor: BLUE, phase2Tint: 0xb8d8ff,
    attacks: [
      A.sweep({ name: 'maul_sweep', range: 34, reach: 38, arc: 170, windup: 720, recover: 850, cooldown: 1200, mult: 1, fxScale: 1.9, tint: BLUE, status: burn, weight: 3 }),
      A.leap({ name: 'pyre_fall', range: 130, minRange: 44, maxDist: 110, time: 420, hitR: 24, windup: 750, recover: 900, cooldown: 4500, mult: 1.2, slam: true, status: burn, weight: 2 }),
      A.zone({ name: 'kindle', range: 130, count: 3, r: 12, windup: 900, recover: 800, cooldown: 7000, life: 3200, mult: 0.35, key: 'fx/floor_fire_blue', status: burn, weight: 1.5 }),
      A.cast({ name: 'cinders', range: 150, minRange: 40, count: 3, spread: 0.32, windup: 700, recover: 900, cooldown: 4000, speed: 90, mult: 0.7, key: 'guardians/cinder_bolt', tint: BLUE, status: burn, weight: 1.5 }),
    ],
    onPhase2(e) { RR.playOnce(e.scene, 'fx/fire_burst', e.x, e.y - 12, { fps: 12, scale: 2, depth: e.y + 5, tint: BLUE }); readyNow(e, 'kindle'); },
  },

  // Rimeheart (tier 3). Heavy, wide and slow; punishes standing close for too long.
  guardian_ice: {
    ...G, name: 'The Rime Sentinel', tex: 'guardians/rime_sentinel', hp: 310, speed: 30, dmg: 14, armor: 7, poise: 100,
    hitFx: 'spark', deathFx: 'frost', immune: ['freeze', 'chill'], phaseColor: ICE, phase2Tint: 0xd0ecff,
    attacks: [
      A.slam({ name: 'glacier_fist', range: 36, r: 30, offset: 16, windup: 780, recover: 900, cooldown: 1500, mult: 1.3, shards: 6, shardKey: 'guardians/ice_lance', status: chill, weight: 3 }),
      A.cast({ name: 'ice_lances', range: 170, minRange: 44, count: 3, spread: 0.26, windup: 720, recover: 900, cooldown: 2800, speed: 130, mult: 0.8, key: 'guardians/ice_lance', tint: ICE, status: chill, weight: 2 }),
      A.nova({ name: 'whiteout', range: 46, r: 50, windup: 1000, recover: 950, cooldown: 7000, mult: 1.1, tint: ICE, knock: 220, status: { kind: 'freeze', duration: 800 }, teleColor: 0x2a5a80, weight: 1.5 }),
      A.charge({ name: 'avalanche', range: 170, minRange: 60, speed: 230, time: 480, width: 20, hitR: 15, windup: 800, recover: 1000, cooldown: 5000, mult: 1.2, tint: ICE, weight: 1.5 }),
    ],
    onPhase2(e) { RR.FX.ring(e.scene, e.x, e.y, { r0: 6, r1: 60, color: ICE, ms: 500 }); readyNow(e, 'whiteout'); },
  },

  // Grave Oath (tier 3). A duellist that keeps the dead at its side.
  guardian_oath: {
    ...G, name: 'The Oathbound Champion', tex: 'guardians/oathbound_champion', hp: 320, speed: 40, dmg: 14, armor: 6, poise: 95, undead: true,
    hitFx: 'bone', deathFx: 'bones', immune: ['bleed', 'poison'], phaseColor: SOUL, phase2Tint: 0xb8f0e0,
    attacks: [
      A.sweep({ name: 'oath_cleave', range: 34, reach: 38, arc: 160, windup: 640, recover: 750, cooldown: 1000, mult: 1.1, fxScale: 1.8, tint: SOUL, weight: 3 }),
      A.charge({ name: 'shield_rush', range: 170, minRange: 50, speed: 240, time: 460, width: 18, hitR: 14, windup: 700, recover: 950, cooldown: 4200, mult: 1.1, knock: 300, tint: SOUL, weight: 2 }),
      A.slam({ name: 'grave_call', range: 60, r: 34, offset: 0, windup: 850, recover: 900, cooldown: 5000, mult: 1.2, shards: 8, weight: 1.5 }),
      A.summon({ name: 'muster', type: 'skeleton', count: 2, max: 2, windup: 1000, cooldown: 15000, portalTint: SOUL, weight: 1 }),
    ],
    onPhase2(e) { RR.FX.boneChips(e.scene, e.x, e.y - 8, { count: 18 }); readyNow(e, 'grave_call'); },
  },

  // Stormbrand (tier 3). Frail but everywhere at once. Drops the Storm Heart.
  guardian_storm: {
    ...G, name: 'The Tempest Warden', tex: 'guardians/tempest_warden', hp: 300, speed: 44, dmg: 14, armor: 3, poise: 80, float: true, alwaysAnimate: true, undead: true,
    hitFx: 'ghost', deathFx: 'smoke', immune: ['poison', 'bleed'], phaseColor: STORM, phase2Tint: 0xd0d8ff,
    attacks: [
      strikes,
      stormStep,
      A.volley({ name: 'sparks', range: 170, minRange: 34, count: 3, gap: 240, windup: 650, recover: 900, cooldown: 3000, speed: 125, mult: 0.65, key: 'guardians/storm_bolt', tint: STORM, weight: 1.8 }),
      A.nova({ name: 'thunderclap', range: 34, r: 40, windup: 800, recover: 900, cooldown: 3500, mult: 1.1, tint: STORM, particle: 'fx/spark', knock: 240, weight: 2 }),
    ],
    // Circles at casting distance.
    chase(e, t, d, spd) {
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) + (d < 70 ? 1.4 : 0);
      e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
    },
    onPhase2(e) { readyNow(e, 'strikes'); },
  },
});

// Guardian hoards: richer than an elite, poorer than a dungeon boss. The Storm Heart drops until the player has one.
if (RR.Loot?.TABLES) {
  const T = (gold, guaranteed, entries) => ({ rolls: 2, chance: 1, gold, goldChance: 1, rarityBonus: 2, guaranteed, entries });
  Object.assign(RR.Loot.TABLES, {
    guardian_flame: T([60, 90], ['potion_health', 'ember_shard'], [['@gear', 5], ['@potion', 2]]),
    guardian_ice: T([80, 120], ['potion_soul', 'frost_shard'], [['@gear', 5], ['@set', 1], ['rune_stone', 1]]),
    guardian_oath: T([80, 120], ['potion_soul', 'soul_essence'], [['@gear', 5], ['@set', 1], ['rune_stone', 1]]),
    guardian_storm: T([80, 120], ['@once:storm_heart', 'potion_soul'], [['@gear', 5], ['@set', 1]]),
  });
}

Object.assign(RR.ANIM_FPS, {
  'guardians/cinder_warden': 5, 'guardians/rime_sentinel': 4, 'guardians/oathbound_champion': 6, 'guardians/tempest_warden': 7,
  'guardians/frost_sigil': 5, 'guardians/storm_spear': 9, 'guardians/ward': 5, 'guardians/vesper_lit': 8, 'guardians/chalice': 4,
  'guardians/cinder_bolt': 12, 'guardians/storm_bolt': 14,
});
}
