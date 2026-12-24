// Enemies of the Hollow Sea and the Endless Crypt (SANDS). Numbers are tier-1 values (see RR.TIER_SCALE).
//   sand_husk      a dead caravan guard: wide sweeps, and a handful of ash that slows. Elite: a second and third cut.
//   dune_burrower  runs under the sand (plated), then bursts out of a marked circle. Elite: an aftershock ring.
//   ash_djinn      a mask in a whirlwind: glass shards and a charge. Elite: leaves burning ash in its wake.
//   dune_matriarch the huge burrower under the Fifth Grave.
// Art: assets/sands/<name>_idle, _walk and _attack.png (4 frames each; attack: 2 wind up, 2 strike).
RR.SandsAnim = (Base) => class extends Base {
  animate() {
    const st = this.state, art = this.def.art, v = this.body.velocity;
    if (!this.statuses.freeze) {
      let frame = null;
      if (st === 'windup') frame = this.stateT > (this.curAttack?.windupMs || 600) * 0.5 ? 1 : 0;
      else if (st === 'attack') frame = this.stateT < 130 ? 2 : 3;
      else if (st === 'hurt' || st === 'recover') frame = st === 'recover' && this.stateT < 220 ? 3 : null;
      if (frame != null) {
        if (this.texture.key !== `${art}_attack` || Number(this.frame.name) !== frame) { this.anims.stop(); this.setTexture(`${art}_attack`, frame); }
      } else {
        const key = `${art}_${v.lengthSq() > 16 && st !== 'hurt' ? 'walk' : 'idle'}`;
        if ((this.anims.currentAnim?.key !== key || !this.anims.isPlaying || this.texture.key !== key) && this.scene.anims.exists(key)) this.play(key, true);
      }
    } else this.anims.stop();
    if (st === 'chase' || st === 'attack' || st === 'windup') {
      const fx = st === 'chase' && this.target ? this.target.x - this.x : Math.cos(this.atkAngle || 0);
      if (Math.abs(fx) > 1 || st !== 'chase') this.facing = fx < 0 ? -1 : 1;
    } else if (Math.abs(v.x) > 2) this.facing = v.x < 0 ? -1 : 1;
    this.setFlipX(this.facing < 0);
  }
};
RR.SandsEnemy = class extends RR.SandsAnim(RR.Enemy) {};

{ // block scope: top-level consts would collide across <script>s
const A = RR.Attacks, rad = Phaser.Math.DegToRad;
const ASH = 0xb8aa92, GLASS = 0x9fe0dc;
const slow = { kind: 'slow', duration: 1800 };

const sweep = A.sweep({ name: 'hook_sweep', range: 24, reach: 28, arc: 150, windup: 640, recover: 750, cooldown: 1600, weight: 3, tint: 0xe8d8b0 });
const hookSweep = { // elites follow through with two quicker cuts
  ...sweep,
  start(e) { sweep.start(e); e.cuts = e.elite ? 2 : 0; },
  update(e, t) {
    e.body.velocity.scale(0.85);
    if (e.cuts > 0 && t > 200 * (3 - e.cuts)) {
      e.cuts--;
      if (e.target) e.atkAngle = Phaser.Math.Angle.Between(e.x, e.y, e.target.x, e.target.y);
      e.setVelocity(Math.cos(e.atkAngle) * 70, Math.sin(e.atkAngle) * 70);
      RR.FX.slash(e.scene, e.x, e.y - 5, e.atkAngle, { tint: 0xe8d8b0, scale: 0.9, flip: e.cuts % 2 === 0, offset: 8 });
      e.arcHit(26, 60, e.dmg * 0.8, { knock: 120 });
    }
    return t >= (e.elite ? 560 : 150);
  },
};
const throwAsh = {
  name: 'throw_ash', range: 62, minRange: 20, windup: 520, recover: 550, cooldown: 5200, weight: 1.4, lock: true,
  tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, rad(28), 64, { color: 0x6a6258, edge: ASH }); },
  start(e) {
    const c = Math.cos(e.atkAngle), s = Math.sin(e.atkAngle);
    [20, 38, 54].forEach((d, i) => RR.FX.burst(e.scene, e.x + c * d, e.y - 5 + s * d, 'fx/ash', { count: RR.lowFx() ? 3 : 7, speed: 18 + i * 8, life: 650, tint: ASH }));
    e.arcHit(64, 28, e.dmg * 0.35, { knock: 40, status: slow });
  },
  update: (e, t) => t > 160,
};

const burstOut = (o) => ({
  melee: true, name: 'burst_out', range: o.range, windup: o.windup, recover: 1050, cooldown: 2600, weight: 3, lock: true,
  tell(e) {
    const t = e.target || e;
    e.burstAt = RR.openAt(e.scene, t.x, t.y) ? { x: t.x, y: t.y } : { x: e.x, y: e.y };
    e.tele('circle', e.burstAt.x, e.burstAt.y, o.r, e.curAttack.windupMs);
    e.scene.tweens.add({ targets: e, alpha: 0.12, duration: 200 });
    RR.FX.burst(e.scene, e.burstAt.x, e.burstAt.y, 'fx/dust', { count: 8, speed: 16, life: e.curAttack.windupMs });
  },
  start(e) {
    const { x, y } = e.burstAt;
    e.body.reset(x, y);
    e.setAlpha(1);
    RR.FX.ring(e.scene, x, y, { r0: 4, r1: o.r + 4, color: ASH, ms: 260 });
    RR.FX.dust(e.scene, x, y, { count: 9, speed: 48 });
    RR.FX.shake(e.scene, 0.004, 140);
    e.areaHit(x, y, o.r, e.dmg * 1.3, { knock: 200 });
    if (!e.elite && !o.shock) return;
    const r2 = o.r * 1.9, scene = e.scene; // the aftershock
    RR.Telegraph.circle(scene, x, y, r2, 560, { edge: ASH });
    scene.time.delayedCall(560, () => {
      if (!e.active || e.dead || !RR.FX.alive(scene)) return;
      RR.FX.ring(scene, x, y, { r0: 8, r1: r2, color: ASH, ms: 260 });
      e.areaHit(x, y, r2, e.dmg * 0.7, { knock: 140, status: slow });
    });
  },
  update: (e, t) => t > 320,
});
const under = (e) => !e.staggered && (e.state === 'chase' || e.state === 'wander' || e.state === 'windup');
const plated = (e, dmg) => (under(e) ? dmg * 0.4 : dmg);

const charge = A.charge({ name: 'whirl_charge', range: 120, minRange: 34, windup: 620, recover: 800, cooldown: 3800, weight: 2, speed: 210, time: 480, width: 16, hitR: 12, mult: 1.1, tint: ASH });
const whirlCharge = {
  ...charge,
  start(e) { charge.start(e); e._trail = 0; },
  update(e, t) {
    if (e.elite && t > e._trail * 110 && e._trail < 4) {
      e._trail++;
      if (RR.openAt(e.scene, e.x, e.y)) RR.Combat.hazard(e.scene, e.x, e.y, { r: 9, life: 2400, dmg: e.dmg * 0.22, tick: 450, owner: e, scorch: false });
    }
    return charge.update(e, t);
  },
};
const shards = A.cast({ name: 'glass_shards', range: 130, minRange: 30, windup: 620, recover: 800, cooldown: 2600, weight: 2, count: 3, spread: 0.26, speed: 125, mult: 0.6, life: 1300, key: 'fx/bone_shard', tint: GLASS, burstTint: GLASS });

Object.assign(RR.ENEMY_TYPES, {
  sand_husk: {
    name: 'Sand Husk', tex: 'sands/sand_husk_idle', art: 'sands/sand_husk', cls: () => RR.SandsEnemy,
    hp: 38, speed: 40, dmg: 14, armor: 1, poise: 16, aggro: 95, leash: 190, undead: true, hitFx: 'bone', deathFx: 'smoke', shadow: true, eliteTint: 0xffc890,
    body: [9, 6, 8, 17], originY: 0.88, hitRadius: 7, eye: [3, -15], attacks: [hookSweep, throwAsh],
    bestiary: { lore: 'A guard of some lost caravan, dried where it stood. It still keeps its watch. It has only forgotten who for.', weak: ['fire'], counters: { hook_sweep: 'The hook swings wide. Step inside it.', throw_ash: 'Sidestep the cone; the ash slows you.' } },
  },
  dune_burrower: {
    name: 'Dune Burrower', tex: 'sands/dune_burrower_idle', art: 'sands/dune_burrower', cls: () => RR.SandsEnemy,
    hp: 46, speed: 78, dmg: 15, armor: 2, poise: 22, aggro: 120, leash: 210, hitFx: 'blood', bloodTint: 0xc8a040, deathFx: 'blood', shadow: false, eliteTint: 0xffa080, guard: plated,
    body: [12, 6, 6, 16], originY: 0.85, hitRadius: 8, attacks: [burstOut({ range: 96, windup: 720, r: 18 }), A.lunge({ name: 'mandibles', range: 26, windup: 420, recover: 800, cooldown: 1800, weight: 1.4, speed: 150, time: 200, hitR: 12, status: { kind: 'bleed', dps: 3, duration: 2500 } })],
    bestiary: { lore: 'It hears footsteps the way a spider feels a web. Below the sand its plates are shut.', weak: ['frost'], counters: { burst_out: 'Leave the ring, then strike while it is above the sand.', mandibles: 'Roll past its head.' } },
  },
  ash_djinn: {
    name: 'Ash Djinn', tex: 'sands/ash_djinn_idle', art: 'sands/ash_djinn', cls: () => RR.SandsEnemy,
    hp: 34, speed: 46, dmg: 14, armor: 0, poise: 12, aggro: 125, leash: 220, float: true, hitFx: 'ghost', deathFx: 'smoke', shadow: true, baseAlpha: 0.95, eliteTint: 0xffb0c0, immune: ['bleed', 'poison'],
    body: [10, 6, 7, 15], originY: 0.88, hitRadius: 8, attacks: [shards, whirlCharge],
    chase(e, t, d, spd) { // keeps its distance, circling
      const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) + (d < 55 ? Math.PI * 0.8 : d < 85 ? 1.5 : 0);
      e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
    },
    bestiary: { lore: 'A burial mask, and a wind that has learned to wear it.', weak: ['frost'], counters: { glass_shards: 'Stand between the lanes.', whirl_charge: 'Roll through it. The wind cannot turn.' } },
  },
  dune_matriarch: {
    name: 'The Matriarch of the Fifth Grave', tex: 'sands/dune_burrower_idle', art: 'sands/dune_burrower', cls: () => RR.SandsEnemy, alwaysElite: true, big: true, scale: 1.9,
    hp: 190, speed: 74, dmg: 13, armor: 3, poise: 60, aggro: 260, leash: 320, knockMul: 0.2, hitFx: 'blood', bloodTint: 0xc8a040, deathFx: 'blood', tint: 0xd8a890, guard: plated,
    body: [12, 6, 6, 16], originY: 0.85, hitRadius: 14,
    attacks: [burstOut({ range: 180, windup: 820, r: 28, shock: true }), A.summon({ name: 'brood', type: 'dune_burrower', count: 2, max: 2, small: true, windup: 900, cooldown: 11000, weight: 1.2, portalTint: ASH }), A.lob({ name: 'spit', range: 130, minRange: 40, windup: 600, recover: 700, cooldown: 3600, weight: 1.4, r: 16, tint: 0xc8d060, mult: 0.8, status: { kind: 'poison', dps: 4, duration: 3000 } })],
    bestiary: { lore: 'She found the fifth thief before the gravediggers did, and has brooded on him ever since.', weak: ['frost'], counters: { burst_out: 'Two rings: leave the small one, then the wide one.', brood: 'Kill the young first. They are quick.', spit: 'Keep moving.' } },
  },
});
// In an ash storm the desert's hunters notice you from half as far.
['sand_husk', 'dune_burrower', 'ash_djinn'].forEach((t) => {
  const d = RR.ENEMY_TYPES[t], full = d.aggro;
  Object.defineProperty(d, 'aggro', { enumerable: true, configurable: true, get: () => (RR.SandsStorm?.() ? Math.round(full * 0.5) : full) });
  RR.SPAWN_SPRITES[t] = d.tex;
  RR.spawners[t] = RR.mapSpawner(t);
});
['sand_husk', 'dune_burrower', 'ash_djinn', 'crypt_warden'].forEach((n) => Object.assign(RR.ANIM_FPS, { [`sands/${n}_idle`]: 4, [`sands/${n}_walk`]: n === 'crypt_warden' ? 5 : 8, [`sands/${n}_attack`]: 8 }));

if (RR.Loot?.TABLES) {
  Object.assign(RR.Loot.TABLES, {
    sand_husk: { rolls: 1, chance: 0.4, gold: [4, 10], goldChance: 0.6, entries: [['bone_dust', 3], ['ration', 2], ['spiced_water', 2], ['@potion', 1], ['@gear', 2]] },
    dune_burrower: { rolls: 1, chance: 0.5, gold: [2, 6], goldChance: 0.3, entries: [['beast_hide', 4], ['potion_poison', 1], ['@gear', 2]] },
    ash_djinn: { rolls: 1, chance: 0.5, gold: [5, 12], goldChance: 0.5, entries: [['ember_shard', 3], ['soul_essence', 2], ['potion_mana', 2], ['@gear', 2]] },
    dune_matriarch: { rolls: 2, chance: 1, gold: [70, 110], goldChance: 1, rarityBonus: 2, guaranteed: ['potion_soul'], entries: [['@gear', 5], ['beast_hide', 3], ['rune_stone', 1]] },
    crypt_warden: { rolls: 2, chance: 1, gold: [90, 140], goldChance: 1, rarityBonus: 3, guaranteed: ['potion_soul'], entries: [['@gear', 6], ['soul_essence', 2], ['rune_stone', 2]] },
    crypt_urn: { rolls: 1, chance: 0.75, gold: [5, 14], goldChance: 0.7, entries: [['@potion', 4], ['bone_dust', 3], ['@material', 2], ['spiced_water', 1]] },
    crypt_reliquary: { rolls: 2, chance: 1, rarityBonus: 2, entries: [['@gear', 6], ['potion_soul', 1], ['rune_stone', 1], ['soul_essence', 1]] },
    crypt_reliquary_deep: { rolls: 3, chance: 1, rarityBonus: 3, entries: [['@gear', 7], ['potion_soul', 1], ['rune_stone', 1.5]] },
  });
  Object.assign(RR.Loot.MATS || {}, { sand_husk: [['iron_ore', 0.15]], dune_burrower: [['beast_hide', 0.3], ['venom_sac', 0.15]], ash_djinn: [['ember_shard', 0.2], ['soul_essence', 0.06]] });
}
}
