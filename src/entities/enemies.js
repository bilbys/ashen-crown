// Enemy types. Each has distinct stats and one readable attack (built from RR.Attacks in _enemy.js).
// Tweak numbers here: hp, speed (px/s), dmg, aggro/leash radius (px), windup (ms), poise (damage before stagger).
{ // block scope: top-level consts would collide across <script>s
const A = RR.Attacks;

Object.assign(RR.ENEMY_TYPES, {
  skeleton: {
    name: 'Skeleton', tex: 'enemies/skeleton_walk', hp: 30, speed: 35, dmg: 10, armor: 2, poise: 14,
    hitFx: 'bone', deathFx: 'bones', immune: ['bleed'],
    attacks: [A.lunge({ range: 24, speed: 170, time: 200, hitR: 10, recover: 650, slash: true })],
  },
  ghoul: {
    name: 'Ghoul', tex: 'enemies/ghoul_walk', hp: 22, speed: 60, dmg: 6, poise: 8,
    hitFx: 'blood', deathFx: 'blood',
    attacks: [A.swipes({ range: 18, count: 2, gap: 190, reach: 20, recover: 500, status: { kind: 'bleed', dps: 3, duration: 2000 } })],
    // Flees briefly at low HP.
    chase(e, t, d, spd, now) {
      if (e.hp < e.maxHp * 0.3 && !e.fled) { e.fled = true; e.fleeUntil = now + 1200; }
      if (now < (e.fleeUntil || 0)) { const a = Phaser.Math.Angle.Between(t.x, t.y, e.x, e.y); e.setVelocity(Math.cos(a) * spd * 1.1, Math.sin(a) * spd * 1.1); return; }
      e.moveToward(t.x, t.y, spd);
    },
  },
  wolf: {
    name: 'Grave Wolf', tex: 'enemies/wolf_run', hp: 26, speed: 72, dmg: 9, poise: 9, aggro: 110, leash: 220,
    hitFx: 'blood', deathFx: 'blood',
    attacks: [A.lunge({ range: 46, speed: 260, time: 260, hitR: 10, recover: 750, knock: 170 })],
    // Circles in before lunging.
    chase(e, t, d, spd) {
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) + (d < 70 ? 0.9 * (e.home.x % 2 ? 1 : -1) : 0);
      e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
    },
  },
  wraith: {
    name: 'Wraith', tex: 'enemies/wraith_float', hp: 28, speed: 40, dmg: 11, poise: 12, float: true, shadow: true, alwaysAnimate: true,
    hitFx: 'ghost', deathFx: 'smoke', immune: ['bleed', 'poison'], baseAlpha: 0.85,
    attacks: [{
      // Phasing dash: turns translucent and streaks through the target.
      ...A.lunge({ range: 60, speed: 230, time: 320, hitR: 10, recover: 800, knock: 120 }),
      start(e) { e.hitOnce = new Set(); e.setAlpha(0.35); RR.FX.afterimage(e, { alpha: 0.5, tint: 0x9ad8e8 }); },
      update(e, t) {
        const sp = 230 * (t < 240 ? 1 : 0.3);
        e.setVelocity(Math.cos(e.atkAngle) * sp, Math.sin(e.atkAngle) * sp);
        if (Math.floor(t / 50) !== e._ai) { e._ai = Math.floor(t / 50); RR.FX.afterimage(e, { alpha: 0.35, tint: 0x9ad8e8, life: 260 }); }
        e.contactHit(10, e.dmg, { knock: 120, status: { kind: 'freeze', duration: 900 } });
        if (t >= 320) { e.setAlpha(0.85); return true; }
        return false;
      },
    }],
  },
  cultist: {
    name: 'Ash Cultist', tex: 'enemies/cultist_walk', hp: 24, speed: 38, dmg: 9, poise: 8, aggro: 130, leash: 220,
    hitFx: 'blood', deathFx: 'blood',
    attacks: [A.cast({ range: 130, windup: 550, recover: 1000, speed: 75, tint: 0xa860e0 })],
    // Keeps its distance: backs off when close, strafes at mid range.
    chase(e, t, d, spd) {
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);
      if (d < 60) e.setVelocity(-Math.cos(a) * spd, -Math.sin(a) * spd);
      else if (d > 110) e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
      else e.setVelocity(-Math.sin(a) * spd * 0.6, Math.cos(a) * spd * 0.6);
    },
  },
  bat: {
    name: 'Bat', tex: 'enemies/bat_fly', hp: 10, speed: 70, dmg: 5, poise: 3, aggro: 110, float: true, shadow: true, alwaysAnimate: true,
    hitFx: 'blood', deathFx: 'blood', windup: 380,
    attacks: [A.lunge({ range: 34, speed: 210, time: 200, hitR: 8, recover: 500, knock: 80 })],
    // Erratic flight: jittered heading toward the target.
    chase(e, t, d, spd, now) {
      if (now > (e.jitAt || 0)) { e.jitAt = now + 180; e.jit = Phaser.Math.FloatBetween(-1.3, 1.3); }
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) + e.jit;
      e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
    },
  },
  spider: {
    name: 'Fen Spider', tex: 'enemies/spider_walk', hp: 20, speed: 50, dmg: 8, poise: 8, shadow: true,
    hitFx: 'blood', deathFx: 'blood', bloodTint: 0x4a5a3a,
    attacks: [A.leap({ range: 56, minRange: 14, maxDist: 64, time: 320, hitR: 13, recover: 700, status: { kind: 'poison', dps: 3, duration: 3000 } }),
      A.lunge({ range: 14, speed: 90, time: 160, hitR: 9, recover: 500 })],
  },
  bog_slime: {
    name: 'Bog Slime', tex: 'enemies/bog_slime', hp: 30, speed: 26, dmg: 8, poise: 20, alwaysAnimate: true,
    hitFx: 'slime', deathFx: 'slime', immune: ['bleed', 'poison'],
    attacks: [A.leap({ range: 30, maxDist: 34, time: 280, hitR: 12, recover: 650, status: { kind: 'poison', dps: 2, duration: 2500 } })],
    // Big slimes split into two small ones.
    onDeath(e) {
      if (e.small) return;
      const scene = e.scene, x = e.x, y = e.y;
      scene.time.delayedCall(120, () => {
        if (!scene.sys.isActive()) return;
        [-1, 1].forEach((s) => {
          const c = RR.spawnEnemy(scene, 'bog_slime', x + s * 6, y, { small: true, noLoot: true, ally: e.ally, elite: false });
          if (!c) return;
          c.target = e.target;
          c.setState('chase');
          c.knockback(s < 0 ? Math.PI : 0, 140);
        });
      });
    },
  },
});

}

// Per-strip animation speeds.
Object.assign(RR.ANIM_FPS, {
  'enemies/ghoul_walk': 8, 'enemies/wolf_run': 12, 'enemies/wraith_float': 6, 'enemies/cultist_walk': 6,
  'enemies/bat_fly': 14, 'enemies/spider_walk': 12, 'enemies/bog_slime': 5,
  'fx/shadow_bolt': 12, 'fx/ground_fire': 10,
});

// Map legend (fixed mapping other teams rely on - see the COMBAT brief in docs/CONTRACTS.md).
Object.assign(RR.LEGEND, {
  s: { tile: 'grass', spawn: 'skeleton' },
  S: { tile: 'ash', spawn: 'skeleton' },
  k: { tile: 'dry_dirt', spawn: 'skeleton' },
  K: { tile: 'snow', spawn: 'wolf' },
  g: { tile: 'mud', spawn: 'bog_slime' },
  u: { tile: 'mud', spawn: 'ghoul' },
  v: { tile: 'snow', spawn: 'wolf' },
  j: { tile: 'ash', spawn: 'wraith' },
  q: { tile: 'dry_dirt', spawn: 'cultist' },
  z: { tile: 'mud', spawn: 'spider' },
  y: { tile: 'grass', spawn: 'bat' },
  O: { tile: 'floor', spawn: 'boss_ash_knight' },
  X: { tile: 'floor', spawn: 'boss_bone_colossus' },
});

['skeleton', 'ghoul', 'wolf', 'wraith', 'cultist', 'bat', 'spider', 'bog_slime', 'boss_ash_knight', 'boss_bone_colossus'].forEach((type) => {
  RR.spawners[type] = RR.mapSpawner(type);
});
Object.assign(RR.SPAWN_SPRITES, {
  skeleton: 'enemies/skeleton_walk', ghoul: 'enemies/ghoul_walk', wolf: 'enemies/wolf_run', wraith: 'enemies/wraith_float',
  cultist: 'enemies/cultist_walk', bat: 'enemies/bat_fly', spider: 'enemies/spider_walk', bog_slime: 'enemies/bog_slime',
  boss_ash_knight: 'enemies/boss_ash_knight', boss_bone_colossus: 'enemies/boss_bone_colossus',
});

// Legacy name kept for old code: new RR.Skeleton(scene, x, y)
RR.Skeleton = class extends RR.Enemy { constructor(scene, x, y, type = 'skeleton', opts) { super(scene, x, y, type, opts); } };

// Bonfires get the "Rest" interaction (spawners.js loads before this folder, so we wrap it here).
RR.Respawn?.installBonfire();
