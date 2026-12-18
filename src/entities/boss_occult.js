// The Green Pit (Old Nettle's occult questline, src/world/occult.js). Loads before bosses.js, like the sky bosses.
//   occ_imp     an imp: quick, throws green fire that lingers on the floor, and claws
//   occ_ozrath  Ozrath, the Green-Eyed, a prince of the pit: the black blade, green fire rained round you, a pentagram
//               of fire whose five points burst in turn (from 66%), imps called through the floor, and from 33% a
//               leap that splits the floor in a ring
{
const A = RR.Attacks, TG = RR.Telegraph, GREEN = 0x50e040, BURN = { kind: 'burn' };
const later = (e, ms, fn) => { const tok = e.tok; e.scene.time.delayedCall(ms, () => { if (e.active && !e.dead && !e.dying && e.tok === tok && RR.FX.alive(e.scene)) fn(); }); };
const prey = (e) => e.target || e.scene.player || e;
const burst = (e, x, y, r, mult) => {
  RR.playOnce(e.scene, 'fx/fire_burst', x, y - 4, { fps: 16, depth: y + 30, scale: r / 16, tint: GREEN, blend: Phaser.BlendModes.ADD });
  e.areaHit(x, y, r, e.dmg * mult, { knock: 160, status: BURN });
};

// the imp, posed like the sky foes
const posed = (base) => class extends RR.Enemy {
  animate() {
    const st = this.state, atk = `${base}_attack`;
    const f = st === 'windup' ? (this.stateT < (this.curAttack?.windupMs ?? 500) * 0.45 ? 0 : 1) : st === 'attack' ? (this.stateT < 130 ? 2 : 3) : null;
    if (f != null) { if (this.texture.key !== atk || +this.frame.name !== f) { this.anims.stop(); this.setTexture(atk, f); } } else {
      const key = this.body.velocity.lengthSq() > 16 ? `${base}_walk` : `${base}_idle`;
      if ((this.anims.currentAnim?.key !== key || !this.anims.isPlaying) && this.scene.anims.exists(key)) this.play(key, true);
    }
    const dx = st === 'attack' || st === 'windup' ? Math.cos(this.atkAngle || 0) : this.target ? this.target.x - this.x : this.body.velocity.x;
    if (Math.abs(dx) > 0.2) this.facing = dx < 0 ? -1 : 1;
    this.setFlipX(this.facing < 0);
  }
};
let Imp = null, Prince = null;

// Ozrath's own blows
const pentagram = {
  name: 'pentagram', range: 240, windup: 700, recover: 900, cooldown: 7200, weight: 2, lock: true, can: (e) => e.phase >= 2,
  tell(e) { RR.FX.callout(e.scene, e.x, e.y - 70, 'KNEEL', GREEN); },
  start(e) {
    const t = prey(e), cx = t.x, cy = t.y, R = 46;
    const pts = [0, 1, 2, 3, 4].map((k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5; return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.8 }; });
    const g = e.scene.add.graphics().setDepth(cy - 30).setBlendMode(Phaser.BlendModes.ADD);
    g.lineStyle(1, GREEN, 0.8); [0, 2, 4, 1, 3, 0].reduce((a, b) => { g.lineBetween(pts[a].x, pts[a].y, pts[b].x, pts[b].y); return b; });
    e.props.push(g);
    pts.forEach((p, i) => { e.props.push(TG.circle(e.scene, p.x, p.y, 18, 700 + i * 260)); later(e, 700 + i * 260, () => burst(e, p.x, p.y, 18, 0.8)); });
    later(e, 700 + 5 * 260, () => { burst(e, cx, cy, 24, 1); g.destroy(); });
  },
  update: (e, t) => t > 2200,
};
const rain = {
  name: 'green_rain', range: 260, windup: 600, recover: 800, cooldown: 4600, weight: 2.2, lock: true,
  tell(e) { RR.FX.ring(e.scene, e.x, e.y - 30, { r0: 8, r1: 40, color: GREEN, ms: 600 }); },
  start(e) {
    const n = e.phase >= 3 ? 5 : 3;
    for (let i = 0; i < n; i++) later(e, i * 300, () => {
      const t = prey(e), x = t.x + (i ? (Math.random() - 0.5) * 50 : 0), y = t.y + (i ? (Math.random() - 0.5) * 36 : 0);
      e.props.push(TG.circle(e.scene, x, y, 20, 800));
      later(e, 800, () => { burst(e, x, y, 20, 0.8); if (RR.openAt(e.scene, x, y)) RR.Combat.hazard(e.scene, x, y, { r: 14, life: 3000, dmg: e.dmg * 0.2, tick: 500, owner: e, status: BURN, key: 'occult/green_fire', scorch: false }); });
    });
  },
  update: (e, t) => t > 1800,
};

const base = () => class OccultPrince extends RR.Boss {
  constructor(scene, x, y, type, opts) {
    super(scene, x, y, type, opts);
    this.tok = 0; this.props = [];
    this.glow = RR.Lights?.add?.(scene, { x, y: y - 30 }, { radius: 110, color: GREEN, intensity: 1, flicker: 'magic' });
  }
  halt() { this.tok++; this.props.splice(0).forEach((p) => (p?.kill ? p.active && p.kill() : p?.destroy?.())); }
  animate() {
    const n = 'occult/ozrath', st = this.state, f = st === 'windup' ? 1 : st === 'attack' ? 2 : st === 'hurt' || this.dying ? 3 : null;
    if (f != null) { if (this.texture.key !== `${n}_attack` || +this.frame.name !== f) { this.anims.stop(); this.setTexture(`${n}_attack`, f); } } else {
      const key = this.body.velocity.lengthSq() <= 16 ? `${n}_idle` : `${n}_walk`;
      if ((this.anims.currentAnim?.key !== key || !this.anims.isPlaying) && this.scene.anims.exists(key)) this.play(key, true);
    }
    if (this.target && st === 'chase') this.facing = this.target.x < this.x ? -1 : 1;
    this.setFlipX(this.facing < 0);
    if (this.glow) { this.glow.x = this.x; this.glow.y = this.y - 30; }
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
    RR.FX.shake(this.scene, 0.009, 600);
    RR.FX.screenFlash(this.scene, GREEN, 0.18, 450);
    RR.FX.ring(this.scene, this.x, this.y - 10, { r0: 12, r1: 130, color: GREEN, ms: 700, width: 3 });
    RR.FX.callout(this.scene, this.x, this.y - 80, n === 2 ? 'You smell of her.' : 'I will wear you home.', GREEN);
    const first = this.attacks.find((a) => a.name === this.def.opens?.[n]);
    if (first) first.readyAt = 0;
    RR.bus.emit('boss:phase', { enemy: this, phase: n });
  }
  reset() { this.halt(); super.reset(); this.dying = false; }
  preDestroy() { this.halt(); this.glow?.destroy?.(); super.preDestroy?.(); }
};

Object.assign(RR.ENEMY_TYPES, {
  occ_imp: {
    name: 'Imp of the Pit', tex: 'occult/imp_idle', cls: () => (Imp = Imp || posed('occult/imp')), shadow: true, originY: 0.9,
    hp: 46, speed: 74, dmg: 13, armor: 3, poise: 18, body: [10, 8, 7, 14], hitRadius: 7, aggro: 170, hitFx: 'blood', deathFx: 'smoke', eye: [3, -14], immune: ['burn'],
    attacks: [
      A.lob({ name: 'green_spit', range: 130, minRange: 30, windup: 560, recover: 800, cooldown: 2600, weight: 3, r: 13, key: 'fx/ember', scale: 2.4, tint: GREEN, burstTint: GREEN, hazard: 'occult/green_fire', hazardLife: 2600, status: BURN }),
      A.lunge({ name: 'claw', range: 26, windup: 420, recover: 620, speed: 220, time: 150, weight: 2 }),
    ],
    bestiary: { group: 'The Green Pit', lore: 'Small, quick, and very pleased with themselves. They were somebody\'s worst thought once. Now they are their own.', weak: ['Fragile. Close in after it spits.'], counters: { green_spit: 'The ring shows where it lands, and the fire stays a while.' } },
  },
  occ_ozrath: {
    name: 'Ozrath, the Green-Eyed', boss: true, phases: [0.66, 0.33], opens: { 2: 'pentagram', 3: 'brood' }, cls: () => (Prince = Prince || base()), tex: 'occult/ozrath_idle',
    hp: 1500, speed: 44, dmg: 23, armor: 10, poise: 220, staggerMs: 1600, body: [26, 12, 36, 70], originY: 0.95, hitRadius: 16, knockMul: 0.04, aggro: 300, leash: 440, engage: 150, shadow: true,
    hitFx: 'blood', deathFx: 'smoke', immune: ['burn', 'poison'], eye: [6, -60],
    attacks: [
      A.sweep({ name: 'black_blade', range: 52, windup: 660, recover: 760, reach: 62, arc: 210, weight: 3, tint: GREEN, fxScale: 2.2, cooldown: 1100 }),
      A.leap({ name: 'pounce', range: 200, minRange: 60, windup: 700, hitR: 30, maxDist: 180, time: 420, recover: 1100, cooldown: 5200, weight: 1.6, status: BURN }),
      A.summon({ name: 'brood', type: 'occ_imp', count: 2, max: 3, windup: 900, cooldown: 13000, weight: 1.4, portalTint: GREEN }),
      rain, pentagram,
    ],
    bestiary: { group: 'The Green Pit', lore: 'A prince of the pit who walked through a witch forty years ago and liked the view. He remembers every door anyone ever opened for him.', weak: ['After a pounce he must stand and breathe.', 'Each point of the pentagram bursts in turn: walk round the ring.'], counters: { pentagram: 'Five points, one after another. Keep moving the way it burns.', green_rain: 'Each ring bursts and leaves fire. Do not stand in the old ones.' } },
  },
});
RR.ENEMY_TYPES.occ_ozrath.attacks.find((a) => a.name === 'brood').can = (e) => e.phase >= 3 && e.liveSummons().length < 3;
['occ_imp', 'occ_ozrath'].forEach((t) => { RR.SPAWN_SPRITES[t] = RR.ENEMY_TYPES[t].tex; });
Object.assign(RR.ANIM_FPS, { 'occult/imp_idle': 5, 'occult/imp_walk': 9, 'occult/imp_attack': 8, 'occult/ozrath_idle': 3, 'occult/ozrath_walk': 5, 'occult/ozrath_attack': 8, 'occult/green_fire': 10 });
Object.assign(RR.STRIPS, { 'occult/imp_idle': 2, 'occult/imp_walk': 4, 'occult/imp_attack': 4, 'occult/ozrath_idle': 2, 'occult/ozrath_walk': 4, 'occult/ozrath_attack': 4 });
if (RR.Loot?.TABLES) Object.assign(RR.Loot.TABLES, {
  occ_imp: { rolls: 1, chance: 0.5, gold: [12, 26], goldChance: 0.7, entries: [['soul_essence', 2], ['potion_health', 2], ['@gear', 2]] },
  occ_ozrath: { rolls: 4, chance: 1, gold: [900, 1200], goldChance: 1, rarityBonus: 5, guaranteed: ['potion_soul'], entries: [['@gear', 5], ['rune_stone', 2], ['soul_essence', 3]] },
});
}
