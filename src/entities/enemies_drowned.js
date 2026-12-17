// Enemies of the Drowned City and its cathedral (DROWNED). Numbers are tier-1 values (see RR.TIER_SCALE).
//   bell_thrall   swings a bell on a chain, rings it: the ring grows outward. Elite: two rings.
//   chorister     sings lanes of water, calls geysers under your feet. Elite: more lanes.
//   anchor_husk   drags an anchor: a slow slam, a long throw that hauls you in. Elite: the slam splashes outward.
// Art: assets/drowned/<name>_idle, _walk and _attack.png (attack: 2 wind up, 2 strike). Animation: RR.PaleAnim (enemies_pale.js,
// which loads after this file, so the class is built on first use).
{
const A = RR.Attacks, SEA = 0x40e0c8, FOAM = 0xc8f4f0, BRASS = 0xe0c070;
const soaked = { kind: 'slow', duration: 1400 };
let Cls = null;
const cls = () => (Cls = Cls || RR.PaleAnim(RR.Enemy));
const alive = (e) => e.active && !e.dead && RR.FX.alive(e.scene);

// A ring that grows outward from (x, y); it hurts only where the front is, so a roll goes through it (and counts as dodged). Shared with the Queen.
RR.tollRing = (e, x, y, o = {}) => {
  const scene = e.scene, r1 = o.r ?? 70, ms = o.ms ?? 700, hit = new Set(), g = scene.add.graphics().setDepth(5), k = { r: 8 };
  RR.Audio?.play?.('bell', { x, y, vol: 0.4, pitch: o.pitch ?? 1.1 });
  scene.tweens.add({
    targets: k, r: r1, duration: ms, ease: 'Linear',
    onUpdate: () => {
      if (!g.active) return;
      g.clear();
      g.lineStyle(5, o.color ?? BRASS, 0.25).strokeEllipse(x, y, k.r * 2, k.r * 1.4);
      g.lineStyle(2, o.color ?? BRASS, 0.9).strokeEllipse(x, y, k.r * 2, k.r * 1.4);
      if (!alive(e)) return;
      e.foes(x, y, k.r + 10).forEach((f) => {
        const d = Math.hypot(f.x - x, (f.y - y) / 0.7);
        if (hit.has(f) || Math.abs(d - k.r) > 8) return;
        hit.add(f);
        RR.Combat.hit(e, f, { dmg: e.dmg * (o.mult ?? 0.8), knock: o.knock ?? 140, kind: 'spell', status: o.status });
      });
    },
    onComplete: () => g.destroy(),
  });
};
// A marked circle, then a column of water.
RR.geyser = (e, x, y, o = {}) => {
  if (!RR.openAt(e.scene, x, y)) return;
  const r = o.r ?? 16, ms = o.ms ?? 800, scene = e.scene;
  RR.Telegraph.circle(scene, x, y, r, ms, { color: 0x1a6a70, edge: SEA });
  scene.time.delayedCall(ms, () => {
    if (!alive(e)) return;
    RR.playOnce(scene, 'drowned/geyser', x, y - 12, { fps: 12, depth: y + 2, scale: r / 14 });
    RR.FX.burst(scene, x, y - 6, 'fx/spark', { count: 6, speed: 50, life: 450, tint: FOAM, gravity: 90 });
    e.areaHit(x, y, r, e.dmg * (o.mult ?? 0.8), { knock: 120, kind: 'spell', status: soaked });
  });
};

const bellSwing = A.sweep({ name: 'bell_swing', range: 26, reach: 28, arc: 150, windup: 560, recover: 750, cooldown: 1500, weight: 3, mult: 1.1, tint: BRASS });
const toll = {
  name: 'toll', range: 64, windup: 780, recover: 850, cooldown: 4600, weight: 2, lock: true,
  tell(e) { e.tele('circle', e.x, e.y, 12, e.curAttack.windupMs, { color: 0x6a5020, edge: BRASS }); },
  start(e) { e.tolls = 0; },
  update(e, t) {
    e.setVelocity(0, 0);
    if (e.tolls < (e.elite ? 2 : 1) && t >= e.tolls * 420) { RR.tollRing(e, e.x, e.y, { r: 70, mult: 0.75 }); e.tolls++; }
    return t > (e.elite ? 700 : 240);
  },
};

const hymn = A.cast({ name: 'hymn', range: 130, minRange: 24, windup: 720, recover: 850, cooldown: 2600, weight: 3, count: 3, spread: 0.3, key: 'drowned/wave', speed: 105, mult: 0.7, life: 1500, radius: 8, status: soaked, tint: SEA, burstTint: FOAM });
const springs = {
  name: 'springs', range: 150, windup: 620, recover: 900, cooldown: 5200, weight: 2, lock: true,
  tell(e) { RR.FX.burst(e.scene, e.x, e.y - 14, 'fx/wisp', { count: 5, speed: 18, life: 700, tint: SEA }); },
  start(e) { e.springN = 0; },
  update(e, t) { // one under you at each call: keep walking
    e.setVelocity(0, 0);
    const n = e.elite ? 4 : 3;
    if (e.springN < n && t >= e.springN * 320) { const f = e.target || e; RR.geyser(e, f.x, f.y, { r: 15, ms: 720, mult: 0.75 }); e.springN++; }
    return t >= n * 320;
  },
};
const hush = A.nova({ name: 'hush', range: 22, r: 30, windup: 520, recover: 700, cooldown: 4200, weight: 1.5, mult: 0.7, knock: 260, tint: SEA, particle: 'fx/spark' });

const slamBase = A.slam({ name: 'anchor_slam', range: 34, r: 27, offset: 16, windup: 860, recover: 1050, cooldown: 2400, weight: 3, mult: 1.4, knock: 260, status: soaked });
const anchorSlam = { ...slamBase, start(e) { slamBase.start(e); if (e.elite) RR.tollRing(e, e.slamAt.x, e.slamAt.y, { r: 62, mult: 0.5, color: SEA, pitch: 0.5 }); } };
const haul = { // the anchor flies down the lane, bites, and drags what it bit back to him
  name: 'haul', range: 120, minRange: 44, windup: 820, recover: 950, cooldown: 5600, weight: 2,
  tell(e) { e.tele('line', e.x, e.y - 3, e.atkAngle, 118, 13); },
  start(e) {
    const scene = e.scene, c = Math.cos(e.atkAngle), s = Math.sin(e.atkAngle), k = { d: 10 };
    const img = scene.add.image(e.x, e.y - 8, 'fx/anchor').setRotation(e.atkAngle).setDepth(e.y + 20), chain = scene.add.graphics().setDepth(e.y + 19);
    let bit = null;
    e.hauling = true;
    const end = () => { img.destroy(); chain.destroy(); e.hauling = false; };
    scene.tweens.add({
      targets: k, d: 118, duration: 300, yoyo: true, hold: 60, ease: 'Quad.out',
      onUpdate: () => {
        if (!img.active) return;
        if (!alive(e)) { end(); return; }
        const x = e.x + c * k.d, y = e.y - 8 + s * k.d;
        img.setPosition(x, y);
        chain.clear().lineStyle(2, 0x5a5448, 1).lineBetween(e.x, e.y - 8, x, y);
        if (!bit) {
          e.foes(x, y + 8, 12).forEach((f) => { if (!bit && !f.isInvulnerable?.() && RR.Combat.hit(e, f, { dmg: e.dmg * 0.8, knock: 0 })) bit = f; });
        } else if (bit.active && k.d < Math.hypot(bit.x - e.x, bit.y - e.y) && k.d > 22) {
          const nx = e.x + c * k.d, ny = e.y + s * k.d;
          if (RR.openAt(scene, nx, ny)) { bit.x = nx; bit.y = ny; }
        }
      },
      onComplete: end,
    });
  },
  update(e, t) { e.setVelocity(0, 0); return t > 700; },
};
const shoulder = A.charge({ name: 'shoulder', range: 90, minRange: 30, windup: 680, recover: 900, cooldown: 4800, weight: 1.4, speed: 190, time: 420, width: 18, hitR: 14, mult: 1, tint: SEA });

const base = { cls, undead: true, hitFx: 'ghost', deathFx: 'smoke', shadow: true, immune: ['bleed', 'poison'] };
Object.assign(RR.ENEMY_TYPES, {
  bell_thrall: {
    ...base, name: 'Bell Thrall', tex: 'drowned/bell_thrall_idle', art: 'drowned/bell_thrall',
    hp: 44, speed: 36, dmg: 14, armor: 2, poise: 22, aggro: 100, leash: 200, eliteTint: 0xffd890,
    body: [10, 6, 11, 24], originY: 0.94, hitRadius: 7, eye: [2, -18], attacks: [bellSwing, toll],
    bestiary: { group: 'The Drowned City', lore: 'The ringers drowned at their ropes. When the Queen sat up and called the hours, they reached for what was still in their hands.', weak: ['fire', 'lightning'], counters: { bell_swing: 'Step back once. The bell is heavy and the swing is wide.', toll: 'The ring only hurts at its edge. Roll through it, toward him.' } },
  },
  chorister: {
    ...base, name: 'Drowned Chorister', tex: 'drowned/chorister_idle', art: 'drowned/chorister',
    hp: 32, speed: 40, dmg: 13, armor: 0, poise: 12, aggro: 130, leash: 220, float: true, eliteTint: 0xd0b0ff,
    body: [10, 6, 11, 24], originY: 0.94, hitRadius: 7, eye: [1, -19], attacks: [hymn, springs, hush],
    bestiary: { group: 'The Drowned City', lore: 'They were in the second verse when the windows went. They have been trying to finish the second verse ever since.', weak: ['heavy blows', 'lightning'], counters: { hymn: 'Stand between the waves, then close in.', springs: 'Each one rises where you stood. Keep walking.', hush: 'It only means to push you away. Wait, then return.' } },
  },
  anchor_husk: {
    ...base, name: 'Anchor Husk', tex: 'drowned/anchor_husk_idle', art: 'drowned/anchor_husk',
    hp: 72, speed: 26, dmg: 17, armor: 5, poise: 46, aggro: 110, leash: 190, knockMul: 0.5, eliteTint: 0x90ffe0,
    body: [14, 8, 13, 30], originY: 0.95, hitRadius: 10, eye: [2, -22], attacks: [anchorSlam, haul, shoulder],
    bestiary: { group: 'The Drowned City', lore: 'A harbour man who chained himself to his anchor so that the sea would not move him. It did not move him. It simply went over.', weak: ['lightning', 'attacks from behind'], counters: { anchor_slam: 'Leave the circle, then punish: the anchor sticks.', haul: 'Step out of the lane. If it bites, roll as you arrive.', shoulder: 'Sidestep. Walls stop him short.' } },
  },
});
['bell_thrall', 'chorister', 'anchor_husk'].forEach((n) => {
  RR.spawners[n] = RR.mapSpawner(n);
  RR.SPAWN_SPRITES[n] = `drowned/${n}_idle`;
});
['bell_thrall', 'chorister', 'anchor_husk', 'queen'].forEach((n) => Object.assign(RR.ANIM_FPS, { [`drowned/${n}_idle`]: 4, [`drowned/${n}_walk`]: 7, [`drowned/${n}_attack`]: 8 }));
Object.assign(RR.ANIM_FPS, { 'drowned/wave': 10, 'drowned/whirl': 10, 'drowned/geyser': 12 });

if (RR.Loot?.TABLES) {
  Object.assign(RR.Loot.TABLES, {
    bell_thrall: { rolls: 1, chance: 0.5, gold: [5, 12], goldChance: 0.6, entries: [['iron_ore', 2], ['rune_stone', 0.5], ['@potion', 2], ['@gear', 2]] },
    chorister: { rolls: 1, chance: 0.5, gold: [5, 12], goldChance: 0.5, entries: [['soul_essence', 2], ['potion_mana', 2], ['@potion', 1], ['@gear', 2]] },
    anchor_husk: { rolls: 1, chance: 0.7, gold: [9, 20], goldChance: 0.8, entries: [['dark_ore', 2], ['driftwood', 2], ['@potion', 1], ['@gear', 3]] },
  });
  Object.assign(RR.Loot.MATS || {}, { bell_thrall: [['iron_ore', 0.2]], chorister: [['soul_essence', 0.08]], anchor_husk: [['driftwood', 0.3], ['dark_ore', 0.12]] });
}

// The widow's brass name-tags hang on the ringers, while she is asking for them (quest dr_names).
RR.bus.on('enemy:killed', (p = {}) => {
  const type = p.type || p.enemy?.type, scene = p.enemy?.scene || RR.UIKit?.gameScene?.();
  if (type !== 'bell_thrall' || RR.Quests?.state?.('dr_names') !== 'active' || !scene) return;
  const lying = (scene.loot || []).filter((l) => l.id === 'name_token' && !l.done).length;
  if ((RR.Inventory?.count?.('name_token') || 0) + lying >= 3) return;
  RR.Loot?.drop?.(scene, p.x ?? p.enemy.x, p.y ?? p.enemy.y, 'name_token');
});
}
