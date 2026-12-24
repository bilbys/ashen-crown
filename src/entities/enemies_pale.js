// Enemies of the Pale Wood and the Ice Palace (PALE). Numbers are tier-1 values (see RR.TIER_SCALE).
//   glass_sentinel  a statue until you come close. Spear thrust, shield slam, a fan of glass. Elite: thrusts twice.
//   rime_dancer     spins through you, steps out of the world and back. Elite: leaves frost where she vanished.
//   hollow_stag     charges, sweeps its antlers, breathes cold. Elite: turns and charges again.
//   pale_hound      the Huntsman's pack: quick lunges. Also the hunting hound of the Pale Hunt set (as an ally).
//   pale_decoy      the double left by that set. Never placed on a map.
// Art: assets/pale/<name>_idle, _walk and _attack.png (4 frames each; attack: 2 wind up, 2 strike).
RR.PaleAnim = (Base) => class extends Base {
  animate() {
    const st = this.state, art = this.def.art, v = this.body.velocity;
    if (!this.statuses.freeze) {
      let frame = null;
      if (st === 'windup') frame = this.stateT > (this.curAttack?.windupMs || 600) * 0.5 ? 1 : 0;
      else if (st === 'attack') frame = this.stateT < 130 ? 2 : 3;
      else if (st === 'recover' && this.stateT < 220) frame = 3;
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
// `peace`: name of a flag that makes this kind leave you alone in the Pale Wood, until you strike first.
RR.PaleEnemy = class extends RR.PaleAnim(RR.Enemy) {
  peaceful() { return !this.ally && !this.provoked && !!this.def.peace && !!RR.Cond.flags()[this.def.peace] && this.scene.currentRegion === 'pale_wood'; }
  findTarget() {
    if (this.peaceful()) return null;
    return super.findTarget();
  }
  onDamaged(dmg, ctx) { this.provoked = true; super.onDamaged(dmg, ctx); }
  pickWander() { super.pickWander(); if (this.def.statue) { this.wanderV.x = this.wanderV.y = 0; } }
  refreshTint() {
    super.refreshTint();
    if (this.active && this.ally && !Object.keys(this.statuses || {}).length && !this.windupTint) this.setTint(0xb8dcff);
  }
};
RR.PaleDecoy = class extends RR.Enemy {
  update() { if (this.active && !this.dead) { this.syncAttachments(); this.setVelocity(0, 0); this.setAlpha(0.55 + Math.sin(this.scene.time.now / 70) * 0.12); } }
  refreshTint() { if (this.active) this.setTint(0x9cc8ff); }
  knockback() {}
};

{ // block scope: top-level consts would collide across <script>s
const A = RR.Attacks, rad = Phaser.Math.DegToRad, angTo = (e, t) => Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);
const ICE = 0x9cd0ff, MOON = 0xd8ecff;
const chill = { kind: 'chill', duration: 2200 };

// ---------------------------------------------------------------- glass sentinel
const thrust = {
  name: 'spear_thrust', range: 40, windup: 560, recover: 720, cooldown: 1500, weight: 3,
  tell(e) { e.tele('line', e.x, e.y - 3, e.atkAngle, 44, 10); },
  jab(e) {
    e.hitOnce = new Set();
    e.setVelocity(Math.cos(e.atkAngle) * 130, Math.sin(e.atkAngle) * 130);
    const c = Math.cos(e.atkAngle), s = Math.sin(e.atkAngle);
    RR.FX.burst(e.scene, e.x + c * 26, e.y - 5 + s * 26, 'fx/spark', { count: 5, speed: 40, life: 250, tint: MOON });
    [14, 26, 38].forEach((d) => e.foes(e.x + c * d, e.y + s * d, 8).forEach((f) => { if (!e.hitOnce.has(f)) { e.hitOnce.add(f); RR.Combat.hit(e, f, { dmg: e.dmg, knock: 170 }); } }));
  },
  start(e) { e.jabs = e.elite ? 1 : 0; this.jab(e); },
  update(e, t) {
    e.body.velocity.scale(0.82);
    if (e.jabs && t > 320) { e.jabs = 0; if (e.target) e.atkAngle = angTo(e, e.target); this.jab(e); }
    return t > (e.elite ? 480 : 160);
  },
};
const glassFan = A.cast({ name: 'glass_fan', range: 120, minRange: 44, windup: 700, recover: 800, cooldown: 4200, weight: 1.6, count: 3, spread: 0.24, speed: 130, mult: 0.55, life: 1200, key: 'pale/glass_shard', tint: ICE, burstTint: MOON });
const shieldSlam = A.slam({ name: 'shield_slam', range: 26, r: 24, offset: 8, windup: 760, recover: 950, cooldown: 4600, weight: 1.5, mult: 1.2, status: chill });

// ---------------------------------------------------------------- rime dancer
const whirl = A.charge({ name: 'whirl', range: 90, minRange: 18, windup: 520, recover: 700, cooldown: 2600, weight: 3, speed: 190, time: 420, width: 18, hitR: 13, knock: 140, tint: ICE });
const vanish = { // gone for a breath, then back behind you: the circle shows where
  melee: true, name: 'vanish', range: 130, windup: 480, recover: 800, cooldown: 5200, weight: 2, lock: true,
  tell(e) { e.scene.tweens.add({ targets: e, alpha: 0.1, duration: e.curAttack.windupMs }); RR.FX.burst(e.scene, e.x, e.y - 6, 'fx/snow', { count: 8, speed: 20, life: 500, tint: MOON }); },
  start(e) {
    const t = e.target || e, a = (t.aimAngle ?? e.atkAngle) + Math.PI, spot = [[a, 24], [a + 1.2, 24], [a - 1.2, 24], [a, 10]].map(([g, d]) => ({ x: t.x + Math.cos(g) * d, y: t.y + Math.sin(g) * d })).find((p) => RR.openAt(e.scene, p.x, p.y)) || { x: e.x, y: e.y };
    if (e.elite) RR.Combat.hazard(e.scene, e.x, e.y, { r: 11, life: 2800, dmg: e.dmg * 0.2, tick: 500, owner: e, status: chill, key: 'fx/frost_ground', scorch: false });
    e.body.reset(spot.x, spot.y);
    RR.Telegraph.circle(e.scene, spot.x, spot.y, 22, 420, { edge: ICE });
    e._back = false;
  },
  update(e, t) {
    e.setVelocity(0, 0);
    if (t > 420 && !e._back) {
      e._back = true;
      e.setAlpha(e.baseAlpha);
      RR.FX.ring(e.scene, e.x, e.y, { r0: 4, r1: 24, color: ICE, ms: 220, width: 2 });
      RR.FX.slash(e.scene, e.x, e.y - 5, e.target ? angTo(e, e.target) : 0, { tint: MOON, scale: 1 });
      e.areaHit(e.x, e.y, 22, e.dmg * 1.1, { knock: 160 });
    }
    return t > 620;
  },
};
const blades = A.swipes({ name: 'twin_blades', range: 22, reach: 22, windup: 380, recover: 600, cooldown: 1400, weight: 2, count: 3, gap: 170, mult: 0.55, tint: ICE });

// ---------------------------------------------------------------- hollow stag
const ram = A.charge({ name: 'antler_charge', range: 140, minRange: 36, windup: 700, recover: 900, cooldown: 3600, weight: 3, speed: 250, time: 520, width: 16, hitR: 13, mult: 1.3, tint: ICE });
const antlerCharge = {
  ...ram,
  start(e) { ram.start(e); e.turn = e.elite ? 1 : 0; e.t0 = 0; },
  update(e, t) {
    const done = ram.update(e, t - e.t0);
    if (!done) return false;
    if (!e.turn || !e.target || t > 1500) return true;
    e.turn = 0; e.t0 = t + 420; // a short breath, the lane shows, then it comes back
    e.atkAngle = angTo(e, e.target);
    e.setVelocity(0, 0);
    RR.Telegraph.line(e.scene, e.x, e.y, e.atkAngle, 130, 16, 420, {});
    return false;
  },
};
const ramWait = antlerCharge.update;
antlerCharge.update = (e, t) => { if (t < e.t0) { e.setVelocity(0, 0); e.hitOnce = new Set(); return false; } return ramWait(e, t); };
const frostBreath = {
  name: 'frost_breath', range: 52, windup: 640, recover: 750, cooldown: 5000, weight: 1.6, lock: true,
  tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, rad(30), 58, { color: 0x2a4a8a, edge: ICE }); },
  start(e) {
    const c = Math.cos(e.atkAngle), s = Math.sin(e.atkAngle);
    [18, 34, 50].forEach((d, i) => RR.FX.burst(e.scene, e.x + c * d, e.y - 5 + s * d, 'fx/snow', { count: RR.lowFx() ? 3 : 8, speed: 20 + i * 8, life: 600, tint: MOON }));
    e.arcHit(58, 30, e.dmg * 0.6, { knock: 60, status: chill });
  },
  update: (e, t) => t > 180,
};
const antlers = A.sweep({ name: 'antler_sweep', range: 26, reach: 30, arc: 150, windup: 560, recover: 700, cooldown: 1700, weight: 2.4, tint: MOON });

Object.assign(RR.ENEMY_TYPES, {
  glass_sentinel: {
    name: 'Glass Sentinel', tex: 'pale/glass_sentinel_idle', art: 'pale/glass_sentinel', cls: () => RR.PaleEnemy, statue: true, peace: 'pale_sleeper_woken',
    hp: 48, speed: 30, dmg: 15, armor: 4, poise: 30, aggro: 62, leash: 190, hitFx: 'spark', deathFx: 'frost', shadow: true, eliteTint: 0xa8b8ff, immune: ['bleed', 'poison'],
    body: [10, 6, 7, 17], originY: 0.9, hitRadius: 7, eye: [2, -15], attacks: [thrust, shieldSlam, glassFan],
    bestiary: { lore: 'The elves of the Pale Wood carved their guards from glass, so that nobody would have to stand out in the cold. The guards still do.', weak: ['heavy blows'], counters: { spear_thrust: 'Step to the side. The spear is long and narrow.', shield_slam: 'Leave the circle.', glass_fan: 'Stand between the lanes.' } },
  },
  rime_dancer: {
    name: 'Rime Dancer', tex: 'pale/rime_dancer_idle', art: 'pale/rime_dancer', cls: () => RR.PaleEnemy,
    hp: 34, speed: 52, dmg: 13, armor: 0, poise: 12, aggro: 110, leash: 210, float: true, undead: true, hitFx: 'ghost', deathFx: 'frost', shadow: true, baseAlpha: 0.92, eliteTint: 0xd0b0ff, immune: ['bleed', 'poison', 'chill'],
    body: [10, 6, 7, 16], originY: 0.9, hitRadius: 7, eye: [1, -17], attacks: [whirl, vanish, blades],
    bestiary: { lore: 'There was a ball at the palace the night it froze. Nobody has told the dancers that the music stopped.', weak: ['fire'], counters: { whirl: 'Roll through her, not away.', vanish: 'She returns behind you. Leave the ring.', twin_blades: 'Three cuts. Strike after the third.' } },
  },
  hollow_stag: {
    name: 'Hollow Stag', tex: 'pale/hollow_stag_idle', art: 'pale/hollow_stag', cls: () => RR.PaleEnemy, peace: 'pale_stags_freed',
    hp: 52, speed: 50, dmg: 15, armor: 1, poise: 24, aggro: 100, leash: 220, hitFx: 'bone', deathFx: 'frost', shadow: true, eliteTint: 0xb0a0ff,
    body: [14, 7, 8, 22], originY: 0.9, hitRadius: 9, eye: [10, -20], attacks: [antlerCharge, antlers, frostBreath],
    bestiary: { lore: 'The hunt killed the herd, and the cold kept it walking. The light inside is not its own.', weak: ['fire'], counters: { antler_charge: 'Wait, then roll across the lane. Walls stop it short.', antler_sweep: 'Get behind its shoulder.', frost_breath: 'Step out of the cone, or be slowed.' } },
  },
  pale_hound: {
    name: 'Pale Hound', tex: 'pale/pale_hound_idle', art: 'pale/pale_hound', cls: () => RR.PaleEnemy,
    hp: 20, speed: 84, dmg: 10, armor: 0, poise: 8, aggro: 130, leash: 240, undead: true, hitFx: 'ghost', deathFx: 'frost', shadow: true, baseAlpha: 0.95, eliteTint: 0xc0a0ff,
    body: [12, 6, 6, 15], originY: 0.88, hitRadius: 7, eye: [9, -11],
    attacks: [A.lunge({ name: 'lunge', range: 40, windup: 400, recover: 650, cooldown: 1500, weight: 3, speed: 210, time: 240, hitR: 11 }), A.swipes({ name: 'worry', range: 18, reach: 18, windup: 340, recover: 600, cooldown: 2200, weight: 1, count: 2, mult: 0.6, tint: ICE })],
    bestiary: { lore: 'He whistled for them on the last morning, and they came. They always came. That is the sad part.', weak: ['fire'], counters: { lunge: 'Sidestep; it cannot turn in the air.', worry: 'One step back.' } },
  },
  pale_decoy: { name: 'Pale Double', tex: 'pale/pale_hound_idle', cls: () => RR.PaleDecoy, bestiary: false, hidden: true, hp: 60, speed: 0, dmg: 0, poise: 999, knockMul: 0, aggro: 0, hitFx: 'ghost', deathFx: 'none', attacks: [], body: [8, 5, 4, 11], hitRadius: 6, originY: 0.75 },
});
['glass_sentinel', 'rime_dancer', 'hollow_stag'].forEach((t) => { RR.spawners[t] = RR.mapSpawner(t); });
// The pack of the wood: gone once the horn is broken; yours while you keep it.
RR.spawners.pale_hound = (scene, s) => {
  const f = RR.Cond.flags();
  if (f.pale_horn_broken) return null;
  if (f.pale_horn_kept) return RR.spawnEnemy(scene, 'pale_hound', s.x, s.y, { ally: true, noLoot: true });
  return RR.mapSpawner('pale_hound')(scene, s);
};
['glass_sentinel', 'rime_dancer', 'hollow_stag', 'pale_hound', 'huntsman'].forEach((n) => Object.assign(RR.ANIM_FPS, { [`pale/${n}_idle`]: 4, [`pale/${n}_walk`]: n === 'pale_hound' ? 12 : 8, [`pale/${n}_attack`]: 8 }));

if (RR.Loot?.TABLES) {
  Object.assign(RR.Loot.TABLES, {
    glass_sentinel: { rolls: 1, chance: 0.5, gold: [5, 12], goldChance: 0.5, entries: [['frost_shard', 4], ['rune_stone', 0.5], ['@gear', 2]] },
    rime_dancer: { rolls: 1, chance: 0.5, gold: [5, 12], goldChance: 0.6, entries: [['soul_essence', 2], ['potion_mana', 2], ['@potion', 2], ['@gear', 2]] },
    hollow_stag: { rolls: 1, chance: 0.5, gold: [2, 6], goldChance: 0.3, entries: [['beast_hide', 4], ['bone_dust', 2], ['@gear', 2]] },
    pale_hound: { rolls: 1, chance: 0.3, gold: [1, 4], goldChance: 0.3, entries: [['beast_hide', 2], ['bone_dust', 2], ['@potion', 1]] },
  });
  Object.assign(RR.Loot.MATS || {}, { glass_sentinel: [['frost_shard', 0.2]], rime_dancer: [['soul_essence', 0.08]], hollow_stag: [['beast_hide', 0.3]] });
}
}
