// Foes of the Underworld. Each has idle, walk and attack strips in assets/under/ (attack: 0 raise, 1 hold, 2 strike, 3 follow through).
//   uw_imp     keeps away and throws fire           uw_hound   hunts in pairs: a long marked pounce
//   uw_brute   slow, armoured: slams and charges    uw_weeper  a chained soul: grief rings and pools that slow
//   uw_reaver  sent by the Pit at full torment (src/world/under.js)
// They are placed by the maps in src/world/_under_maps.js, so they have no map characters.
{
const A = RR.Attacks, BURN = { kind: 'burn', dps: 5, duration: 2000 }, CHILL = { kind: 'chill' };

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
const BOLT = { key: 'fx/ember', speed: 125, mult: 0.8, radius: 5, scale: 2, status: BURN, burstKey: 'fx/ember', burstTint: 0xff8a2a, tint: 0xff6a2a };
const GRIEF = { key: 'fx/shadow_bolt', tint: 0xc8d8e8, burstTint: 0xc8d8e8 };
const foe = (n, o) => ({ tex: `under/${n}_idle`, cls: cls(`under/${n}`), shadow: true, originY: 0.94, immune: ['burn'], ...o });

Object.assign(RR.ENEMY_TYPES, {
  uw_imp: foe('imp', {
    name: 'Cinder Imp', hp: 26, speed: 62, dmg: 10, armor: 0, poise: 14, body: [10, 6, 7, 17], hitRadius: 6, aggro: 150, hitFx: 'blood', deathFx: 'smoke', eye: [1, -15],
    attacks: [
      A.cast({ name: 'fire_dart', range: 135, minRange: 46, windup: 600, recover: 900, cooldown: 2400, weight: 3, count: 2, spread: 0.3, ...BOLT }),
      A.swipes({ name: 'claws', range: 18, windup: 420, recover: 650, weight: 2, count: 2, tint: 0xff8a4a }),
    ],
    bestiary: { group: 'Underworld', lore: 'It was a small lie once. It has had a long time to grow teeth.', weak: ['It hates to be close. Corner it.'], counters: { fire_dart: 'Two lanes with a gap between them. Stand in the gap.' } },
  }),
  uw_hound: foe('hound', {
    name: 'Pit Hound', hp: 34, speed: 82, dmg: 12, armor: 1, poise: 22, body: [14, 7, 12, 15], hitRadius: 8, aggro: 165, hitFx: 'blood', deathFx: 'smoke', eye: [9, -12],
    attacks: [
      A.leap({ name: 'hound_pounce', range: 90, minRange: 26, windup: 540, hitR: 14, maxDist: 88, time: 340, recover: 850, cooldown: 2000, weight: 3 }),
      A.lunge({ name: 'bite', range: 24, windup: 380, recover: 600, speed: 170, time: 170, weight: 2, status: BURN }),
    ],
    bestiary: { group: 'Underworld', lore: 'They are never told whom to hunt. They smell it.', weak: ['After a pounce it needs a moment to turn.'], counters: { hound_pounce: 'The ring shows where it lands. Leave it late.' } },
  }),
  uw_brute: foe('brute', {
    name: 'Chain Brute', big: true, hp: 96, speed: 34, dmg: 18, armor: 8, poise: 80, body: [20, 10, 18, 39], hitRadius: 12, aggro: 130, knockMul: 0.2, hitFx: 'blood', deathFx: 'smoke', eye: [0, -30],
    attacks: [
      A.slam({ name: 'chain_slam', range: 38, windup: 880, recover: 1150, r: 34, offset: 18, weight: 3, mult: 1.2, status: BURN }),
      A.sweep({ name: 'chain_sweep', range: 34, windup: 680, recover: 850, reach: 42, arc: 190, weight: 2, tint: 0xd8a080, fxScale: 1.6 }),
      A.charge({ name: 'brute_charge', range: 150, minRange: 56, windup: 760, recover: 1200, cooldown: 5000, speed: 225, time: 520, width: 18, weight: 2 }),
    ],
    bestiary: { group: 'Underworld', lore: 'It pulls the chain of the one in front. The one behind pulls its own.', weak: ['Lead a charge into the rock.', 'Heavy blows break its stance.'], counters: { chain_sweep: 'Wide, but only in front. Step through and behind.', brute_charge: 'It cannot turn.' } },
  }),
  uw_weeper: foe('weeper', {
    name: 'Weeper', hp: 48, speed: 38, dmg: 13, armor: 2, poise: 30, body: [12, 7, 8, 27], hitRadius: 8, aggro: 150, hitFx: 'ghost', deathFx: 'smoke', immune: ['burn', 'bleed', 'poison'], eye: [0, -24],
    attacks: [
      A.nova({ name: 'wail', range: 40, windup: 820, recover: 900, r: 46, cooldown: 3800, weight: 3, tint: 0xc8d8e8, status: CHILL, mult: 0.9 }),
      A.zone({ name: 'tears', range: 150, windup: 850, recover: 950, count: 4, r: 13, life: 4200, cooldown: 6500, weight: 2, key: 'fx/floor_fire_blue', status: CHILL }),
      A.volley({ name: 'grief', range: 140, minRange: 40, windup: 650, count: 3, gap: 190, speed: 95, mult: 0.6, cooldown: 4200, weight: 2, status: CHILL, ...GRIEF }),
    ],
    bestiary: { group: 'Underworld', lore: 'It has forgotten what for.', weak: ['Interrupt the wail with a heavy blow.'], counters: { wail: 'A full circle. Out, then back in.', tears: 'Do not stand still.' } },
  }),
  uw_reaver: foe('reaver', {
    name: 'Reaver of the Pit', alwaysElite: true, big: true, hp: 74, speed: 70, dmg: 16, armor: 4, poise: 55, body: [13, 8, 24, 45], hitRadius: 9, aggro: 400, knockMul: 0.5, hitFx: 'spark', deathFx: 'smoke', eye: [0, -28],
    attacks: [
      A.sweep({ name: 'reap', range: 34, windup: 560, recover: 700, reach: 42, arc: 170, weight: 3, tint: 0xff5a3a, fxScale: 1.6 }),
      A.charge({ name: 'reaver_rush', range: 170, minRange: 50, windup: 620, recover: 850, cooldown: 3600, speed: 260, time: 460, weight: 2 }),
    ],
    bestiary: { group: 'Underworld', lore: 'The Pit does not chase. It sends.', weak: ['A ward fire calms the torment that calls it.'], counters: { reaver_rush: 'One straight lane. Step aside and strike its back.' } },
  }),
});

['uw_imp', 'uw_hound', 'uw_brute', 'uw_weeper', 'uw_reaver'].forEach((t) => {
  const n = t.slice(3);
  RR.SPAWN_SPRITES[t] = RR.ENEMY_TYPES[t].tex;
  Object.assign(RR.ANIM_FPS, { [`under/${n}_idle`]: 3, [`under/${n}_walk`]: n === 'brute' ? 5 : n === 'hound' ? 10 : 7, [`under/${n}_attack`]: 8 });
  Object.assign(RR.STRIPS, { [`under/${n}_idle`]: 2, [`under/${n}_walk`]: 4, [`under/${n}_attack`]: 4 });
});
if (RR.Loot?.TABLES) Object.assign(RR.Loot.TABLES, {
  uw_imp: { rolls: 1, chance: 0.45, gold: [10, 20], goldChance: 0.6, entries: [['ember_shard', 3], ['potion_health_greater', 2], ['@gear', 1]] },
  uw_hound: { rolls: 1, chance: 0.4, gold: [8, 18], goldChance: 0.5, entries: [['potion_health', 3], ['soul_essence', 1], ['@gear', 1]] },
  uw_brute: { rolls: 2, chance: 0.8, gold: [25, 50], goldChance: 0.9, rarityBonus: 1, entries: [['@gear', 5], ['rune_stone', 1], ['potion_soul', 1], ['soul_essence', 2]] },
  uw_weeper: { rolls: 1, chance: 0.6, gold: [15, 30], goldChance: 0.7, rarityBonus: 1, entries: [['soul_essence', 3], ['@gear', 3], ['potion_health_greater', 2]] },
  uw_gaoler: { rolls: 4, chance: 1, gold: [700, 900], goldChance: 1, rarityBonus: 5, guaranteed: ['potion_soul'], entries: [['@gear', 5], ['rune_stone', 3], ['soul_essence', 3]] },
  uw_vael: { rolls: 5, chance: 1, gold: [2500, 3000], goldChance: 1, rarityBonus: 6, guaranteed: ['potion_soul'], entries: [['@gear', 6], ['rune_stone', 3], ['soul_essence', 3]] },
});
}
