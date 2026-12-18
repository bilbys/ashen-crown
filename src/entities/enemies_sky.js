// Foes of the Drowned Sky (part three). Each has idle, walk and attack strips in assets/sky/ (attack: 0 raise, 1 hold, 2 strike, 3 follow through).
//   sky_warden  a sentinel with a glaive: long thrusts, a sweep        sky_harpy  hovers, throws feathers of lightning, dives
//   sky_golem   slate held by lightning: slow, heavy, a shocking slam   (lightning rods hurt them as well: src/world/sky.js)
// Placed by the maps in src/world/_sky_maps.js, so they have no map characters.
{
const A = RR.Attacks, SHOCK = { kind: 'shock', dps: 3, duration: 1800 };
RR.STATUS.shock = RR.STATUS.shock || { dps: 3, duration: 1800, color: 0x8ab0ff, tint: 0xc0d4ff, particle: 'fx/spark', slow: 0.7 };
const posed = (base) => class extends RR.Enemy {
  animate() {
    const st = this.state, atk = `${base}_attack`;
    const f = st === 'windup' ? (this.stateT < (this.curAttack?.windupMs ?? 500) * 0.45 ? 0 : 1) : st === 'attack' ? (this.stateT < 130 ? 2 : 3) : null;
    if (f != null) {
      if (this.texture.key !== atk || +this.frame.name !== f) { this.anims.stop(); this.setTexture(atk, f); }
    } else {
      const key = this.body.velocity.lengthSq() > 16 ? `${base}_walk` : `${base}_idle`;
      if ((this.anims.currentAnim?.key !== key || !this.anims.isPlaying) && this.scene.anims.exists(key)) this.play(key, true);
    }
    const dx = st === 'attack' || st === 'windup' ? Math.cos(this.atkAngle || 0) : this.target ? this.target.x - this.x : this.body.velocity.x;
    if (Math.abs(dx) > 0.2) this.facing = dx < 0 ? -1 : 1;
    this.setFlipX(this.facing < 0);
  }
};
const cls = (base) => { let C = null; return () => (C = C || posed(base)); };
const FEATHER = { key: 'fx/spark', speed: 140, mult: 0.7, radius: 5, scale: 1.6, status: SHOCK, burstKey: 'fx/spark', burstTint: 0xa8c8ff, tint: 0xa8c8ff };
const foe = (n, o) => ({ tex: `sky/${n}_idle`, cls: cls(`sky/${n}`), shadow: true, originY: 0.94, immune: ['freeze'], ...o });

Object.assign(RR.ENEMY_TYPES, {
  sky_warden: foe('warden', {
    name: 'Sky Warden', hp: 50, speed: 52, dmg: 14, armor: 6, poise: 50, body: [12, 8, 9, 28], hitRadius: 8, aggro: 160, hitFx: 'spark', deathFx: 'smoke', eye: [1, -26],
    attacks: [
      A.lunge({ name: 'glaive_thrust', range: 40, minRange: 12, windup: 560, recover: 750, speed: 230, time: 180, weight: 3 }),
      A.sweep({ name: 'glaive_sweep', range: 30, windup: 640, recover: 800, reach: 40, arc: 200, weight: 2, tint: 0xd8e4ff, fxScale: 1.5 }),
    ],
    bestiary: { group: 'Drowned Sky', lore: 'They were told to keep the king safe. Nobody ever came back to tell them they could stop.', weak: ['After a thrust it stands open for a breath.'], counters: { glaive_thrust: 'One straight line. Step aside.' } },
  }),
  sky_harpy: foe('harpy', {
    name: 'Storm Harpy', hp: 30, speed: 78, dmg: 11, armor: 0, poise: 14, body: [10, 8, 12, 12], hitRadius: 7, aggro: 175, hitFx: 'blood', deathFx: 'smoke', eye: [2, -18], originY: 0.8,
    attacks: [
      A.cast({ name: 'feathers', range: 140, minRange: 40, windup: 560, recover: 850, cooldown: 2200, weight: 3, count: 3, spread: 0.35, ...FEATHER }),
      A.leap({ name: 'dive', range: 100, minRange: 30, windup: 520, hitR: 13, maxDist: 96, time: 320, recover: 800, cooldown: 2400, weight: 2, status: SHOCK }),
    ],
    bestiary: { group: 'Drowned Sky', lore: 'She sings to the wind, and the wind does what she says. Mostly it pushes people off things.', weak: ['Fragile. One good hit staggers her.'], counters: { dive: 'The ring shows where she lands. Leave it late.', feathers: 'Three in a fan. The gaps are wide.' } },
  }),
  sky_golem: foe('golem', {
    name: 'Storm Golem', big: true, hp: 110, speed: 30, dmg: 20, armor: 10, poise: 90, body: [22, 10, 15, 39], hitRadius: 12, aggro: 130, knockMul: 0.15, hitFx: 'spark', deathFx: 'smoke', eye: [0, -34], immune: ['freeze', 'bleed', 'poison'],
    attacks: [
      A.slam({ name: 'storm_slam', range: 38, windup: 900, recover: 1150, r: 36, offset: 18, weight: 3, mult: 1.2, status: SHOCK, shards: 6, shardKey: 'fx/spark', shardTint: 0xa8c8ff }),
      A.nova({ name: 'discharge', range: 44, windup: 820, recover: 950, r: 50, cooldown: 5200, weight: 2, tint: 0xa8c8ff, status: SHOCK, mult: 0.9 }),
    ],
    bestiary: { group: 'Drowned Sky', lore: 'The citadel builders ran out of mortar. They used weather.', weak: ['Slow to turn. Strike from behind.', 'Lightning from the rods cracks it badly.'], counters: { discharge: 'A full ring: out, then back in.' } },
  }),
});

['sky_warden', 'sky_harpy', 'sky_golem'].forEach((t) => {
  const n = t.slice(4);
  RR.SPAWN_SPRITES[t] = RR.ENEMY_TYPES[t].tex;
  Object.assign(RR.ANIM_FPS, { [`sky/${n}_idle`]: n === 'harpy' ? 6 : 3, [`sky/${n}_walk`]: n === 'golem' ? 5 : n === 'harpy' ? 10 : 7, [`sky/${n}_attack`]: 8 });
  Object.assign(RR.STRIPS, { [`sky/${n}_idle`]: 2, [`sky/${n}_walk`]: 4, [`sky/${n}_attack`]: 4 });
});
if (RR.Loot?.TABLES) Object.assign(RR.Loot.TABLES, {
  sky_warden: { rolls: 1, chance: 0.55, gold: [15, 30], goldChance: 0.7, rarityBonus: 1, entries: [['@gear', 3], ['iron_ore', 2], ['potion_health_greater', 2]] },
  sky_harpy: { rolls: 1, chance: 0.45, gold: [10, 22], goldChance: 0.6, entries: [['frost_shard', 2], ['potion_health', 3], ['@gear', 1]] },
  sky_golem: { rolls: 2, chance: 0.85, gold: [30, 60], goldChance: 0.9, rarityBonus: 1, entries: [['@gear', 5], ['rune_stone', 1], ['dark_ore', 2], ['soul_essence', 1]] },
  sky_tempest: { rolls: 4, chance: 1, gold: [1200, 1500], goldChance: 1, rarityBonus: 6, guaranteed: ['potion_soul'], entries: [['@gear', 5], ['rune_stone', 3], ['soul_essence', 3]] },
  sky_king: { rolls: 5, chance: 1, gold: [3500, 4000], goldChance: 1, rarityBonus: 7, guaranteed: ['potion_soul'], entries: [['@gear', 6], ['rune_stone', 3], ['soul_essence', 3]] },
});
}
