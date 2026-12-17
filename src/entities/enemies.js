// Enemy types. Every type has at least two distinct, telegraphed attacks (built from RR.Attacks in _enemy.js).
// Numbers are tier-1 values; RR.TIER_SCALE multiplies hp and dmg by the tier where they spawn.
// Balance: an at-level player (iron sword, 10 dmg) kills trash in 3-5 light hits and survives 5-8 of their hits.
// Fields: hp, speed (px/s), dmg, armor, poise (damage before stagger), aggro/leash (px), windup (ms), undead (Andúril bonus).
{ // block scope: top-level consts would collide across <script>s
const A = RR.Attacks;
const angTo = (e, t) => (t ? Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) : e.atkAngle || 0);

// Drowned sailor's grapple: a hook on a chain; on a hit it drags the victim in and readies a cutlass follow-up.
const grapple = {
  name: 'grapple', range: 110, minRange: 34, windup: 650, recover: 500, cooldown: 6000, weight: 1.2,
  tell(e) { e.tele('line', e.x, e.y - 4, e.atkAngle, 110, 6); },
  start(e) {
    const scene = e.scene;
    const chain = scene.add.graphics().setDepth(e.y + 15);
    const hook = e.shoot(e.atkAngle, {
      key: 'fx/grapple_hook', speed: 210, mult: 0.5, life: 560, knock: 0, burstTint: 0x9aa0b0,
      onHit(f) {
        if (!f.active || f.dead) return;
        const a = Phaser.Math.Angle.Between(f.x, f.y, e.x, e.y), d = Phaser.Math.Distance.Between(f.x, f.y, e.x, e.y);
        const pull = Math.min(260, d * 3.2);
        if (f.isPlayer) { f.cancelAction?.(); f.setState?.('hurt'); }
        f.body?.setVelocity(Math.cos(a) * pull, Math.sin(a) * pull);
        if (!f.isPlayer) { f.kbVel = { x: Math.cos(a) * pull, y: Math.sin(a) * pull }; f.kbUntil = scene.time.now + 250; }
        RR.FX.callout(scene, f.x, f.y - 16, 'HOOKED', 0x9aa0b0);
        const cut = e.attacks.find((x) => x.name === 'cutlass');
        if (cut) cut.readyAt = 0;
        RR.bus.emit('enemy:grapple', { enemy: e, target: f });
      },
    });
    const upd = () => {
      if (!hook || !hook.active || !e.active || e.dead) { scene.events.off('update', upd); chain.destroy(); return; }
      chain.clear().lineStyle(1, 0x6a6e80, 1).lineBetween(e.x + Math.cos(e.atkAngle) * 5, e.y - 6, hook.x, hook.y);
    };
    scene.events.on('update', upd);
  },
  update: (e, t) => t > 260,
};

// Anchor throw: a heavy spinning anchor along a lane; knocks the victim far back.
const anchor = {
  name: 'anchor', range: 120, minRange: 30, windup: 720, recover: 900, cooldown: 3500, weight: 1.5,
  tell(e) { e.tele('line', e.x, e.y - 4, e.atkAngle, 120, 12); },
  start(e) { e.shoot(e.atkAngle, { key: 'fx/anchor', speed: 150, mult: 1.3, life: 900, radius: 6, knock: 230, spin: true, burstKey: 'fx/dust', burstTint: 0x6a6e80 }); RR.FX.shake(e.scene, 0.002, 80); },
  update: (e, t) => t > 120,
};

// Barrow wight's frost curse: a sigil under the victim, then it chills, and frost lingers on the ground.
const frostCurse = {
  name: 'curse', range: 130, minRange: 20, windup: 900, recover: 900, cooldown: 5500, weight: 1.6, lock: true,
  tell(e) {
    const t = e.target || e;
    e.curseAt = { x: t.x, y: t.y };
    e.tele('circle', t.x, t.y, 20, e.curAttack.windupMs, { color: 0x2a5a80, edge: 0x88c8ec });
    const sig = e.scene.add.sprite(t.x, t.y, RR.FX.key(e.scene, 'fx/frost_sigil')).setDepth(4).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    if (e.scene.anims.exists('fx/frost_sigil')) sig.play('fx/frost_sigil');
    e.scene.tweens.add({ targets: sig, alpha: 0.9, duration: 300 });
    e.scene.time.delayedCall(e.curAttack.windupMs + 200, () => e.scene && e.scene.tweens.add({ targets: sig, alpha: 0, duration: 250, onComplete: () => sig.destroy() }));
    RR.FX.burst(e.scene, e.x, e.y - 10, 'fx/snow', { count: 8, speed: 14, life: 600, tint: 0xc8ecff });
  },
  start(e) {
    const { x, y } = e.curseAt;
    RR.playOnce(e.scene, 'fx/ice_shatter', x, y - 6, { fps: 16, depth: y + 2, scale: 0.8 });
    RR.FX.ring(e.scene, x, y, { r0: 4, r1: 22, color: 0xc8ecff, ms: 280 });
    e.areaHit(x, y, 20, e.dmg * 0.8, { knock: 40, status: { kind: 'chill', dps: 2 + e.tier, duration: 3200 } });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2, px = x + Math.cos(a) * 9, py = y + Math.sin(a) * 6;
      if (RR.openAt(e.scene, px, py)) RR.Combat.hazard(e.scene, px, py, { r: 8, life: 3000, dmg: e.dmg * 0.15, tick: 600, owner: e, key: 'fx/frost_ground', scorch: false, status: { kind: 'chill', dps: 1, duration: 1500 } });
    }
  },
  update: (e, t) => t > 150,
};

// Blight knight's shield: front-facing hits are mostly blocked unless heavy, staggered or from behind.
const shieldGuard = (e, dmg, ctx, ang) => {
  if (e.state === 'hurt' || e.state === 'attack' || ctx.kind === 'hazard' || ctx.kind === 'spell') return dmg;
  const fromAng = ang + Math.PI; // direction from the knight toward the attacker
  const facingAng = e.state === 'windup' ? e.atkAngle : (e.facing < 0 ? Math.PI : 0);
  if (Math.abs(Phaser.Math.Angle.Wrap(fromAng - facingAng)) > Math.PI * 0.45) return dmg;
  ctx.blocked = !ctx.heavy;
  if (ctx.blocked) {
    RR.FX.sparks(e.scene, e.x + Math.cos(fromAng) * 6, e.y - 6, fromAng, { count: 5, tint: 0xc8f060 });
    if (!e._blkAt || e.scene.time.now - e._blkAt > 600) { e._blkAt = e.scene.time.now; RR.FX.callout(e.scene, e.x, e.y - 20, 'BLOCKED', 0x9a9aa8); }
    RR.bus.emit('enemy:block', { enemy: e });
  }
  return ctx.heavy ? dmg * 0.75 : dmg * 0.25;
};

Object.assign(RR.ENEMY_TYPES, {
  skeleton: {
    name: 'Skeleton', tex: 'enemies/skeleton_walk', hp: 32, speed: 35, dmg: 16, armor: 2, poise: 14, undead: true,
    hitFx: 'bone', deathFx: 'bones', immune: ['bleed'],
    attacks: [
      A.lunge({ name: 'thrust', range: 24, speed: 170, time: 200, hitR: 10, recover: 650, slash: true }),
      A.sweep({ name: 'cleave', range: 22, reach: 24, arc: 150, windup: 650, recover: 750, cooldown: 2600, mult: 1.25, weight: 0.8 }),
      A.cast({ name: 'bone_toss', range: 110, minRange: 60, windup: 600, recover: 900, cooldown: 4000, speed: 95, key: 'fx/bone_shard', tint: 0xd8cdb4, burstKey: 'fx/bone_chip', weight: 0.5 }),
    ],
  },
  ghoul: {
    name: 'Ghoul', tex: 'enemies/ghoul_walk', hp: 26, speed: 60, dmg: 9, poise: 8, undead: true,
    hitFx: 'blood', deathFx: 'blood',
    attacks: [
      A.swipes({ range: 18, count: 2, gap: 190, reach: 20, recover: 500, status: { kind: 'bleed', dps: 3, duration: 2000 } }),
      A.leap({ name: 'pounce', range: 60, minRange: 26, maxDist: 60, time: 300, hitR: 11, windup: 520, recover: 650, cooldown: 3000, mult: 1.4, status: { kind: 'bleed', dps: 3, duration: 2500 } }),
    ],
    // Flees briefly at low HP.
    chase(e, t, d, spd, now) {
      if (e.hp < e.maxHp * 0.3 && !e.fled) { e.fled = true; e.fleeUntil = now + 1200; }
      if (now < (e.fleeUntil || 0)) { const a = Phaser.Math.Angle.Between(t.x, t.y, e.x, e.y); e.setVelocity(Math.cos(a) * spd * 1.1, Math.sin(a) * spd * 1.1); return; }
      e.moveToward(t.x, t.y, spd);
    },
  },
  wolf: {
    name: 'Grave Wolf', tex: 'enemies/wolf_run', hp: 28, speed: 72, dmg: 15, poise: 9, aggro: 110, leash: 220,
    hitFx: 'blood', deathFx: 'blood',
    attacks: [
      A.lunge({ range: 46, minRange: 16, speed: 260, time: 260, hitR: 10, recover: 750, knock: 170 }),
      A.swipes({ name: 'rend', range: 16, count: 2, gap: 170, reach: 18, recover: 600, cooldown: 1500, mult: 0.7, tint: 0xd8d0c0 }),
      A.howl({ range: 100, cooldown: 14000 }),
    ],
    // Circles in before lunging.
    chase(e, t, d, spd) {
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) + (d < 70 ? 0.9 * (e.home.x % 2 ? 1 : -1) : 0);
      e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
    },
  },
  wraith: {
    name: 'Wraith', tex: 'enemies/wraith_float', hp: 30, speed: 40, dmg: 16, poise: 12, float: true, shadow: true, alwaysAnimate: true, undead: true, wraith: true,
    hitFx: 'ghost', deathFx: 'smoke', immune: ['bleed', 'poison'], baseAlpha: 0.85,
    attacks: [{
      // Phasing dash: turns translucent and streaks through the target.
      ...A.lunge({ name: 'phase', range: 60, speed: 230, time: 320, hitR: 10, recover: 800, knock: 120 }),
      start(e) { e.hitOnce = new Set(); e.setAlpha(0.35); RR.FX.afterimage(e, { alpha: 0.5, tint: 0x9ad8e8 }); },
      update(e, t) {
        const sp = 230 * (t < 240 ? 1 : 0.3);
        e.setVelocity(Math.cos(e.atkAngle) * sp, Math.sin(e.atkAngle) * sp);
        if (Math.floor(t / 50) !== e._ai) { e._ai = Math.floor(t / 50); RR.FX.afterimage(e, { alpha: 0.35, tint: 0x9ad8e8, life: 260 }); }
        e.contactHit(10, e.dmg, { knock: 120, status: { kind: 'freeze', duration: 900 } });
        if (t >= 320) { e.setAlpha(e.baseAlpha); return true; }
        return false;
      },
    },
    A.nova({ name: 'frost_wail', range: 22, r: 26, windup: 750, cooldown: 5000, mult: 0.9, tint: 0xa8dcff, status: { kind: 'chill', dps: 2, duration: 2000 }, teleColor: 0x2a5a80 }),
    A.volley({ name: 'soul_bolts', range: 120, minRange: 50, count: 3, gap: 170, speed: 90, mult: 0.6, cooldown: 4500, tint: 0x9ad8e8, key: 'fx/shadow_bolt', ptint: 0x9ad8e8 })],
  },
  cultist: {
    name: 'Ash Cultist', tex: 'enemies/cultist_walk', hp: 26, speed: 38, dmg: 14, poise: 8, aggro: 130, leash: 220,
    hitFx: 'blood', deathFx: 'blood',
    attacks: [
      A.cast({ range: 130, windup: 550, recover: 1000, speed: 75, tint: 0xa860e0 }),
      A.zone({ name: 'hellfire', range: 120, minRange: 30, count: 3, r: 9, windup: 850, cooldown: 6500, mult: 0.35, status: { kind: 'burn', dps: 3, duration: 2000 }, burst: 'fx/fire_burst' }),
      A.summon({ name: 'call_bats', type: 'bat', count: 2, max: 2, windup: 900, cooldown: 14000, weight: 0.6, portalTint: 0xa860e0 }),
    ],
    // Keeps its distance: backs off when close, strafes at mid range.
    chase(e, t, d, spd) {
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);
      if (d < 60) e.setVelocity(-Math.cos(a) * spd, -Math.sin(a) * spd);
      else if (d > 110) e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
      else e.setVelocity(-Math.sin(a) * spd * 0.6, Math.cos(a) * spd * 0.6);
    },
  },
  bat: {
    name: 'Bat', tex: 'enemies/bat_fly', hp: 12, speed: 70, dmg: 9, poise: 3, aggro: 110, float: true, shadow: true, alwaysAnimate: true,
    hitFx: 'blood', deathFx: 'blood', windup: 380,
    attacks: [
      A.lunge({ name: 'dive', range: 34, speed: 210, time: 200, hitR: 8, recover: 500, knock: 80 }),
      A.nova({ name: 'screech', range: 26, r: 22, windup: 550, cooldown: 6000, mult: 0.5, knock: 60, tint: 0xd8c8e8, particle: 'fx/spark', shards: 6, shardSpeed: 80, weight: 0.5 }),
    ],
    // Erratic flight: jittered heading toward the target.
    chase(e, t, d, spd, now) {
      if (now > (e.jitAt || 0)) { e.jitAt = now + 180; e.jit = Phaser.Math.FloatBetween(-1.3, 1.3); }
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) + e.jit;
      e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
    },
  },
  spider: {
    name: 'Fen Spider', tex: 'enemies/spider_walk', hp: 24, speed: 50, dmg: 13, poise: 8, shadow: true,
    hitFx: 'blood', deathFx: 'blood', bloodTint: 0x4a5a3a,
    attacks: [
      A.leap({ range: 56, minRange: 14, maxDist: 64, time: 320, hitR: 13, recover: 700, status: { kind: 'poison', dps: 3, duration: 3000 } }),
      A.lunge({ name: 'bite', range: 14, speed: 90, time: 160, hitR: 9, recover: 500 }),
      A.lob({ name: 'web', range: 100, minRange: 30, r: 12, windup: 550, flight: 380, cooldown: 5000, mult: 0.4, knock: 20, key: 'fx/web_glob', status: { kind: 'slow', duration: 2200 }, burstTint: 0xd8d0c0 }),
    ],
  },
  bog_slime: {
    name: 'Bog Slime', tex: 'enemies/bog_slime', hp: 34, speed: 26, dmg: 14, poise: 20, alwaysAnimate: true,
    hitFx: 'slime', deathFx: 'slime', immune: ['bleed', 'poison'],
    attacks: [
      A.leap({ range: 30, maxDist: 34, time: 280, hitR: 12, recover: 650, status: { kind: 'poison', dps: 2, duration: 2500 } }),
      A.lob({ name: 'acid_spit', range: 90, minRange: 26, r: 13, windup: 650, flight: 480, cooldown: 4500, mult: 0.6, key: 'fx/web_glob', tint: 0x80c030, burstTint: 0x80c030,
        hazard: 'fx/acid_pool', hazardLife: 3500, status: { kind: 'poison', dps: 2, duration: 2000 } }),
    ],
    // Big slimes split into two small ones.
    onDeath(e) {
      if (e.small) return;
      const scene = e.scene, x = e.x, y = e.y;
      scene.time.delayedCall(120, () => {
        if (!scene.sys.isActive()) return;
        [-1, 1].forEach((s) => {
          const c = RR.spawnEnemy(scene, 'bog_slime', x + s * 6, y, { small: true, noLoot: true, ally: e.ally, elite: false, tier: e.tier });
          if (!c) return;
          c.target = e.target;
          c.setState('chase');
          c.knockback(s < 0 ? Math.PI : 0, 140);
        });
      });
    },
  },

  // ------------------------------------------------------------ v0.4 region enemies
  drowned_sailor: {
    name: 'Drowned Sailor', tex: 'enemies/drowned_sailor_walk', hp: 40, speed: 34, dmg: 16, armor: 2, poise: 16, aggro: 120, leash: 220, undead: true,
    hitFx: 'blood', deathFx: 'blood', bloodTint: 0x3a6a6a, immune: ['poison'],
    attacks: [
      A.swipes({ name: 'cutlass', range: 20, count: 2, gap: 220, reach: 22, recover: 600, tint: 0x9aa0b0, weight: 1.4 }),
      anchor,
      grapple,
    ],
    // Lumbers in; keeps throwing range when the target hangs back.
    chase(e, t, d, spd) { if (d > 14) e.moveToward(t.x, t.y, spd); else e.setVelocity(0, 0); },
  },
  barrow_wight: {
    name: 'Barrow Wight', tex: 'enemies/barrow_wight_walk', hp: 38, speed: 36, dmg: 15, armor: 3, poise: 18, aggro: 130, leash: 230, undead: true, wraith: true,
    hitFx: 'ghost', deathFx: 'frost', immune: ['bleed', 'poison', 'freeze'], eye: [0, -10],
    attacks: [
      frostCurse,
      A.sweep({ name: 'grave_blade', range: 22, reach: 24, arc: 130, windup: 600, cooldown: 1600, mult: 1.1, tint: 0xa8dcff, status: { kind: 'chill', dps: 1, duration: 1500 } }),
      A.summon({ name: 'raise_dead', type: 'skeleton', count: 1, max: 2, windup: 1000, cooldown: 16000, weight: 0.5, small: true, portalTint: 0x88c8ec }),
    ],
    // Keeps a cursing distance, closes in when cornered.
    chase(e, t, d, spd) {
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);
      if (d < 40 && e.hp > e.maxHp * 0.4) e.setVelocity(-Math.sin(a) * spd, Math.cos(a) * spd);
      else e.moveToward(t.x, t.y, spd);
    },
  },
  blight_knight: {
    name: 'Blight Knight', tex: 'enemies/blight_knight_walk', hp: 70, speed: 30, dmg: 16, armor: 6, poise: 34, aggro: 120, leash: 240, scale: 1.3,
    alwaysElite: true, big: true, staggerMs: 1000, knockMul: 0.4, hitRadius: 7, body: [10, 6, 3, 10],
    hitFx: 'spark', deathFx: 'blood', bloodTint: 0x4a5a2a, immune: ['poison'], eye: [1, -9],
    guard: shieldGuard,
    attacks: [
      A.charge({ name: 'shield_charge', range: 130, minRange: 40, speed: 220, time: 420, width: 16, hitR: 12, windup: 700, cooldown: 4500, mult: 1.2, knock: 280, tint: 0x80c030 }),
      A.slam({ name: 'overhead', range: 26, r: 18, offset: 12, windup: 800, cooldown: 2600, mult: 1.5, status: { kind: 'poison', dps: 3, duration: 2500 } }),
      A.sweep({ name: 'shield_bash', range: 18, reach: 20, arc: 100, windup: 450, recover: 600, cooldown: 1400, mult: 0.8, knock: 260, tint: 0xc8f060 }),
    ],
    chase(e, t, d, spd) { if (d > 12) e.moveToward(t.x, t.y, spd); else e.setVelocity(0, 0); },
  },
  // Isildur's summons (also used by ash-touched places): a fast, fragile wraith of embers.
  ash_wraith: {
    name: 'Ash Wraith', tex: 'enemies/wraith_float', hp: 22, speed: 48, dmg: 14, poise: 8, float: true, shadow: true, alwaysAnimate: true, undead: true, wraith: true,
    tint: 0xc09080, hitFx: 'ghost', deathFx: 'smoke', immune: ['bleed', 'poison', 'burn'], baseAlpha: 0.8, aggro: 200, leash: 400,
    attacks: [
      A.lunge({ name: 'ember_dash', range: 60, speed: 220, time: 300, hitR: 10, recover: 700, knock: 110, status: { kind: 'burn', dps: 3, duration: 2000 } }),
      A.cast({ name: 'cinder', range: 110, minRange: 40, windup: 600, recover: 1000, cooldown: 3000, speed: 85, key: 'fx/ash_wave', tint: 0xff8a2a, status: { kind: 'burn', dps: 3, duration: 1500 } }),
    ],
  },
});

}

// Per-strip animation speeds.
Object.assign(RR.ANIM_FPS, {
  'enemies/ghoul_walk': 8, 'enemies/wolf_run': 12, 'enemies/wraith_float': 6, 'enemies/cultist_walk': 6,
  'enemies/bat_fly': 14, 'enemies/spider_walk': 12, 'enemies/bog_slime': 5,
  'enemies/drowned_sailor_walk': 5, 'enemies/barrow_wight_walk': 5, 'enemies/blight_knight_walk': 5,
  'fx/shadow_bolt': 12, 'fx/ground_fire': 10, 'fx/acid_pool': 6, 'fx/frost_ground': 4, 'fx/frost_sigil': 8, 'fx/ash_wave': 12, 'fx/light_wave': 14,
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
  // v0.4
  J: { tile: 'mud', spawn: 'drowned_sailor' },   // Sunken Coast
  M: { tile: 'grass2', spawn: 'barrow_wight' },  // Elder Downs
  U: { tile: 'ash', spawn: 'blight_knight' },    // Blackspire
});

['skeleton', 'ghoul', 'wolf', 'wraith', 'cultist', 'bat', 'spider', 'bog_slime', 'boss_ash_knight', 'boss_bone_colossus',
  'drowned_sailor', 'barrow_wight', 'blight_knight', 'ash_wraith'].forEach((type) => {
  RR.spawners[type] = RR.mapSpawner(type);
});
Object.assign(RR.SPAWN_SPRITES, {
  skeleton: 'enemies/skeleton_walk', ghoul: 'enemies/ghoul_walk', wolf: 'enemies/wolf_run', wraith: 'enemies/wraith_float',
  cultist: 'enemies/cultist_walk', bat: 'enemies/bat_fly', spider: 'enemies/spider_walk', bog_slime: 'enemies/bog_slime',
  boss_ash_knight: 'enemies/boss_ash_knight', boss_bone_colossus: 'enemies/boss_bone_colossus',
  drowned_sailor: 'enemies/drowned_sailor_walk', barrow_wight: 'enemies/barrow_wight_walk', blight_knight: 'enemies/blight_knight_walk', ash_wraith: 'enemies/wraith_float',
});

// Legacy name kept for old code: new RR.Skeleton(scene, x, y)
RR.Skeleton = class extends RR.Enemy { constructor(scene, x, y, type = 'skeleton', opts) { super(scene, x, y, type, opts); } };

// Bonfires get the "Rest" interaction (spawners.js loads before this folder, so we wrap it here).
RR.Respawn?.installBonfire();
