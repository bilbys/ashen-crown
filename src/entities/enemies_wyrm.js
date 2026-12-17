// Foes of the Wyrmspine and the Lava Forge (WYRM team). Every one has idle, walk and attack strips in assets/wyrm/:
//   attack frames: 0 raise, 1 hold (both during the windup), 2 strike, 3 follow through.
// cinder_whelp  quick hatchling: a marked pounce and a spit of fire
// slag_golem    slow and armoured: a ground slam, and a lob that leaves burning slag
// forge_thrall  a chained smith: wide hammer sweep, hammer charge, burning cinders
// forge_master  the overseer (always elite), keeper of the east bellows
{
const A = RR.Attacks, BURN = { kind: 'burn', dps: 4, duration: 1800 };

// Plays the idle, walk and attack strips of a texture family.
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

const SPIT = { key: 'fx/ember', speed: 105, mult: 0.8, radius: 5, scale: 2, status: BURN, burstKey: 'fx/ember', burstTint: 0xff8a2a, tint: 0xff8a2a };
const SLAG = { r: 18, flight: 560, key: 'fx/ember', scale: 3, spin: true, hazard: 'fx/ground_fire', hazardLife: 3200, status: BURN, burstTint: 0xff8a2a };

Object.assign(RR.ENEMY_TYPES, {
  cinder_whelp: {
    name: 'Cinder Whelp', tex: 'wyrm/cinder_whelp_idle', cls: cls('wyrm/cinder_whelp'),
    hp: 17, speed: 66, dmg: 8, armor: 0, poise: 14, body: [12, 7, 6, 16], originY: 0.92, hitRadius: 7, aggro: 130, shadow: true,
    hitFx: 'blood', deathFx: 'smoke', immune: ['burn'], eye: [5, -14],
    attacks: [
      A.leap({ name: 'pounce', range: 62, minRange: 14, windup: 520, hitR: 13, maxDist: 62, recover: 800, weight: 3, status: BURN }),
      A.cast({ name: 'spit', range: 115, minRange: 42, windup: 640, recover: 900, cooldown: 3200, weight: 2, ...SPIT }),
    ],
    bestiary: {
      group: 'Wyrmspine', lore: 'Hatched in hot ash, without wings, and furious about it. Hesk says one in a thousand lives long enough to grow a pair.',
      weak: ['Frost slows it badly. Fire only cheers it up.'], counters: { pounce: 'It lands where you stood. One step is enough.', spit: 'A single lane. Sidestep, then close in.' },
    },
  },
  slag_golem: {
    name: 'Slag Golem', tex: 'wyrm/slag_golem_idle', cls: cls('wyrm/slag_golem'), big: true,
    hp: 62, speed: 25, dmg: 15, armor: 8, poise: 70, body: [18, 9, 7, 22], originY: 0.94, hitRadius: 11, aggro: 115, shadow: true,
    hitFx: 'spark', deathFx: 'smoke', immune: ['burn', 'poison', 'bleed'], eye: [0, -24], knockMul: 0.2,
    attacks: [
      A.slam({ name: 'slag_slam', range: 34, windup: 860, recover: 1150, r: 30, offset: 14, weight: 3, mult: 1.25, status: BURN }),
      A.lob({ name: 'slag_lob', range: 130, minRange: 44, windup: 720, recover: 1000, cooldown: 3600, weight: 2, mult: 0.9, ...SLAG }),
    ],
    bestiary: {
      group: 'Wyrmspine', lore: 'What the forges threw away for four hundred years. It cooled on the outside.',
      weak: ['Heavy blows crack the crust.', 'Slow to turn: get behind it after a slam.'], counters: { slag_slam: 'A long windup and a longer rest. Roll out, then punish.', slag_lob: 'It marks the spot. The slag keeps burning there.' },
    },
  },
  forge_thrall: {
    name: 'Forge Thrall', tex: 'wyrm/forge_thrall_idle', cls: cls('wyrm/forge_thrall'),
    hp: 36, speed: 44, dmg: 12, armor: 4, poise: 34, body: [12, 7, 10, 23], originY: 0.94, hitRadius: 8, aggro: 125, shadow: true,
    hitFx: 'spark', deathFx: 'bones', immune: ['burn'], eye: [0, -22],
    attacks: [
      A.sweep({ name: 'hammer_sweep', range: 26, windup: 620, recover: 800, reach: 32, arc: 150, weight: 3, tint: 0xff8a2a, knock: 190 }),
      A.charge({ name: 'hammer_rush', range: 120, minRange: 46, windup: 700, recover: 950, cooldown: 5000, speed: 210, time: 420, weight: 2, tint: 0xff6a1f }),
      A.cast({ name: 'cinders', range: 110, minRange: 50, windup: 680, recover: 900, cooldown: 4500, count: 2, spread: 0.34, weight: 1, ...SPIT, mult: 0.6 }),
    ],
    bestiary: {
      group: 'Wyrmspine', lore: 'The king ordered a thousand blades. Nobody ever told the smiths to stop.',
      weak: ['The sweep leaves its left side open.'], counters: { hammer_sweep: 'Wide, and slow to start. Step back, then in.', hammer_rush: 'It cannot turn. Sidestep and hit its back.', cinders: 'Two lanes with a gap between them. Stand in the gap.' },
    },
  },
  forge_master: {
    name: 'Ombrec, Master of the Forge', tex: 'wyrm/forge_thrall_idle', cls: cls('wyrm/forge_thrall'), alwaysElite: true, big: true, scale: 1.35, tint: 0xffc8a0,
    hp: 88, speed: 48, dmg: 14, armor: 8, poise: 80, body: [13, 8, 10, 22], originY: 0.94, hitRadius: 11, aggro: 120, shadow: true, knockMul: 0.3,
    hitFx: 'spark', deathFx: 'smoke', immune: ['burn'], eye: [0, -22],
    attacks: [
      A.sweep({ name: 'hammer_sweep', range: 34, windup: 600, recover: 750, reach: 42, arc: 170, weight: 3, tint: 0xff8a2a, fxScale: 1.5 }),
      A.slam({ name: 'anvil_blow', range: 42, windup: 820, recover: 1050, r: 36, offset: 18, cooldown: 3500, weight: 2, status: BURN }),
      A.charge({ name: 'hammer_rush', range: 150, minRange: 50, windup: 680, recover: 950, cooldown: 4500, speed: 240, time: 480, weight: 2, tint: 0xff6a1f }),
      A.lob({ name: 'slag_lob', range: 140, minRange: 60, windup: 650, cooldown: 4200, weight: 1.5, ...SLAG }),
    ],
    bestiary: {
      group: 'Wyrmspine', lore: 'Ombrec signed for every blade that left the forge. The last line in his book reads: "Brisingr. Paid for. Not by us."',
      weak: ['He guards the east bellows and will not leave them for long.'], counters: { anvil_blow: 'Out of the ring, then back in. He rests after it.' },
    },
  },
});

// map spawns, loot, materials
['cinder_whelp', 'slag_golem', 'forge_thrall', 'forge_master'].forEach((t) => {
  RR.spawners[t] = RR.mapSpawner(t);
  RR.SPAWN_SPRITES[t] = RR.ENEMY_TYPES[t].tex;
});
['cinder_whelp', 'slag_golem', 'forge_thrall'].forEach((t) => Object.assign(RR.ANIM_FPS, { [`wyrm/${t}_idle`]: 3, [`wyrm/${t}_walk`]: t === 'slag_golem' ? 5 : 8, [`wyrm/${t}_attack`]: 8 }));
if (RR.Loot?.TABLES) {
  Object.assign(RR.Loot.TABLES, {
    cinder_whelp: { rolls: 1, chance: 0.4, gold: [4, 9], goldChance: 0.5, entries: [['cinder_scale', 4], ['potion_health', 2], ['ration', 2]] },
    slag_golem: { rolls: 1, chance: 0.6, gold: [10, 20], goldChance: 0.8, entries: [['ember_shard', 3], ['cinder_scale', 2], ['@gear', 3], ['rune_stone', 0.4]] },
    forge_thrall: { rolls: 1, chance: 0.5, gold: [8, 16], goldChance: 0.7, entries: [['ember_shard', 2], ['potion_health', 2], ['@gear', 3], ['cinder_scale', 1]] },
    forge_master: { rolls: 3, chance: 1, gold: [60, 90], goldChance: 1, rarityBonus: 2, entries: [['@gear', 6], ['rune_stone', 1], ['potion_soul', 1], ['ember_shard', 2]] },
    boss_wyrm: {
      rolls: 3, chance: 1, gold: [450, 650], goldChance: 1, rarityBonus: 4, guaranteed: ['@once:wyrmscale_chest', '@once:wyrm_heart', 'potion_soul'],
      entries: [['@gear', 5], ['rune_stone', 2], ['cinder_scale', 3], ['soul_essence', 2]],
    },
  });
  RR.Loot.TABLES.wyrm_blue_fire = RR.Loot.TABLES.boss_wyrm;
  if (RR.Loot.MATS) Object.assign(RR.Loot.MATS, { cinder_whelp: [['ember_shard', 0.15]], slag_golem: [['dark_ore', 0.4]], forge_thrall: [['iron_ore', 0.35], ['dark_ore', 0.12]], forge_master: [['dark_ore', 1]], wyrm_blue_fire: [['dark_ore', 1], ['ember_shard', 1]] });
}
}
