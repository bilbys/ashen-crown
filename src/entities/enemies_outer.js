// Foes with a job in the three outer lands (v1.5; the first six are in enemies_jobs.js, which loads before this file).
//   rime_weaver     Pale Wood    spins a shell of ice round one mate: light blows hardly reach it. A heavy blow or fire breaks it
//   glass_caller    Hollow Sea   calls two mirages of a mate: one touch and they are gone. All of them go with the caller
//   bellows_thrall  Wyrmspine    stokes a mate: while it burns, its blows set you alight. It goes out with the thrall
// Marks on a foe: e.iced {by, left, until}, e.mirage (its caller), e.stoked {by, until}; kept up by the 'outer-jobs' plugin.
// Art: assets/{pale,sands,wyrm}/ (tools/make-outer-jobs-art.js).
{
const A = RR.Attacks, ICE = 0xa8ecff, GLASS = 0x8ae0d8, EMBER = 0xff8a2a;
const near = (e, r) => RR.Combat.enemiesNear(e.scene, e.x, e.y, r).filter((k) => k !== e && k.active && !k.dead && k.ally === e.ally && !k.boss && !k.mirage);
const nearest = (e, list) => { const t = e.target || e; return list.sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0]; }; // the one closest to the hero
const lives = (by) => by?.active && !by.dead;
const away = (lo, hi) => (e, t, d, spd) => {
  const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);
  if (d < lo) e.setVelocity(-Math.cos(a) * spd, -Math.sin(a) * spd); else if (d > hi) e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd); else e.setVelocity(-Math.sin(a) * spd * 0.5, Math.cos(a) * spd * 0.5);
};
const track = (scene, e) => { const L = scene._outer = scene._outer || []; if (!L.includes(e)) L.push(e); };
const thaw = (k, loud) => {
  const i = k.iced;
  if (!i) return;
  k.iced = null;
  i.img?.destroy();
  if (loud && k.scene) { RR.FX.burst(k.scene, k.x, k.y - 8, 'fx/dust', { count: 9, speed: 60, life: 450, tint: ICE }); RR.FX.ring(k.scene, k.x, k.y - 4, { r0: 4, r1: 24, color: ICE, ms: 260 }); RR.Audio?.play?.('shatter', { vol: 0.5, throttle: 0.15 }); }
};

const weave = {
  name: 'weave', range: 190, windup: 850, recover: 450, cooldown: 5200, weight: 6,
  can: (e) => near(e, 120).some((k) => !k.iced),
  tell(e) { RR.FX.ring(e.scene, e.x, e.y - 6, { r0: 30, r1: 5, color: ICE, ms: 800 }); },
  start(e) {
    const s = e.scene, list = near(e, 130).filter((k) => !k.iced);
    for (let n = 0; n < (e.elite ? 2 : 1); n++) {
      const k = nearest(e, list.filter((q) => !q.iced));
      if (!k) return;
      const img = s.textures.exists('pale/ice_shell') ? s.add.image(k.x, k.y, 'pale/ice_shell').setOrigin(0.5, 0.95).setDepth(k.y + 1) : null;
      if (img) { const z = Math.max(0.8, Math.max(k.displayWidth * 0.95 / 24, k.displayHeight * 0.95 / 28)); img.setScale(z * 0.3); s.tweens.add({ targets: img, scale: z, duration: 220, ease: 'Back.out' }); }
      k.iced = { by: e, img, left: 5, until: s.time.now + 9000 };
      track(s, k);
      RR.FX.ring(s, k.x, k.y - 4, { r0: 20, r1: 6, color: ICE, ms: 300 });
    }
  },
  update: (e, t) => t > 160,
};
const mirage = {
  name: 'mirage', range: 200, windup: 800, recover: 500, cooldown: 7500, weight: 6,
  can: (e) => e.liveSummons().length === 0,
  tell(e) { RR.FX.ring(e.scene, e.x, e.y - 6, { r0: 6, r1: 34, color: GLASS, ms: 760 }); },
  start(e) {
    const s = e.scene, k = nearest(e, near(e, 140).filter((q) => !q.big && !RR.ENEMY_TYPES[q.type].bestiaryOnly && q.type !== e.type)), type = k?.type || 'sand_husk', at = k || e;
    for (let i = 0; i < (e.elite ? 3 : 2); i++) {
      const a = Math.random() * Math.PI * 2;
      const spot = [0, 1, 2, 3, 4, 5].map((n) => ({ x: at.x + Math.cos(a + n + i * 2) * 26, y: at.y + Math.sin(a + n + i * 2) * 20 })).find((q) => RR.openAt(s, q.x, q.y));
      const m = spot && RR.spawnEnemy(s, type, spot.x, spot.y, { noLoot: true, summoned: true, small: true, tier: e.tier, danger: e.danger });
      if (!m) continue;
      m.hp = m.maxHp = 1; m.dmg = Math.max(1, Math.round(m.dmg * 0.4)); m.mirage = e; m.baseAlpha = 0.55; m.setAlpha(0.55);
      m.target = e.target; m.setState('chase');
      e.summons.push(m); track(s, m);
      RR.FX.burst(s, m.x, m.y - 8, 'fx/dust', { count: 5, speed: 24, life: 420, tint: GLASS });
    }
  },
  update: (e, t) => t > 160,
};
const stoke = {
  name: 'stoke', range: 190, windup: 800, recover: 450, cooldown: 5600, weight: 6,
  can: (e) => near(e, 110).some((k) => !k.stoked),
  tell(e) { RR.FX.ring(e.scene, e.x, e.y - 8, { r0: 5, r1: 30, color: EMBER, ms: 760 }); },
  start(e) {
    const s = e.scene, k = nearest(e, near(e, 120).filter((q) => !q.stoked));
    if (!k) return;
    k.stoked = { by: e, until: s.time.now + 8000 };
    track(s, k);
    RR.FX.burst(s, k.x, k.y - 8, 'fx/ember', { count: 10, speed: 46, life: 600 });
    RR.FX.callout(s, k.x, k.y - 24, 'STOKED', EMBER);
  },
  update: (e, t) => t > 160,
};

Object.assign(RR.ENEMY_TYPES, {
  rime_weaver: { name: 'Rime-weaver', tex: 'pale/rime_weaver_idle', art: 'pale/rime_weaver', cls: () => RR.PaleEnemy,
    hp: 32, speed: 40, dmg: 12, poise: 10, aggro: 125, leash: 230, float: true, undead: true, hitFx: 'ghost', deathFx: 'frost', shadow: true, baseAlpha: 0.95, eliteTint: 0xd0b0ff, immune: ['bleed', 'poison', 'chill'],
    body: [10, 6, 7, 16], originY: 0.9, hitRadius: 7, eye: [1, -17],
    attacks: [weave, A.cast({ name: 'needle', range: 135, minRange: 30, windup: 620, recover: 950, cooldown: 2600, speed: 115, mult: 0.9, key: 'fx/bone_shard', tint: ICE, status: { kind: 'slow', duration: 1200 }, weight: 2 })], chase: away(65, 110),
    bestiary: { lore: 'She mended gowns for the ball. There is nobody left to dress, so she sews the cold round whoever stands still.', weak: ['A heavy blow breaks the ice she spins, and so does fire.', 'fire'] } },
  glass_caller: { name: 'Glass-caller', tex: 'sands/glass_caller_idle', art: 'sands/glass_caller', cls: () => RR.SandsEnemy,
    hp: 34, speed: 42, dmg: 13, poise: 10, aggro: 130, leash: 230, float: true, hitFx: 'ghost', deathFx: 'smoke', shadow: true, baseAlpha: 0.95, eliteTint: 0xc0fff0, immune: ['bleed', 'poison'],
    body: [10, 6, 7, 15], originY: 0.88, hitRadius: 8,
    attacks: [mirage, A.cast({ name: 'splinter', range: 130, minRange: 30, windup: 620, recover: 950, cooldown: 2800, speed: 110, count: 2, spread: 0.3, mult: 0.7, key: 'fx/bone_shard', tint: GLASS, weight: 2 })], chase: away(65, 110),
    bestiary: { lore: 'Travellers in the Hollow Sea learn to count their company at dusk, and again at dawn, and not to speak to the difference.', weak: ['What it calls breaks at a touch. Strike the caller, and all of it goes.'] } },
  bellows_thrall: { name: 'Bellows-thrall', tex: 'wyrm/bellows_thrall_idle', art: 'wyrm/bellows_thrall', cls: () => RR.SandsEnemy,
    hp: 46, speed: 36, dmg: 13, armor: 3, poise: 26, aggro: 125, leash: 230, body: [12, 7, 10, 23], originY: 0.94, hitRadius: 8, shadow: true, hitFx: 'spark', deathFx: 'bones', immune: ['burn'], eye: [0, -22],
    attacks: [stoke, A.sweep({ name: 'tongs', range: 24, windup: 600, recover: 800, cooldown: 1600, reach: 28, arc: 130, weight: 2, tint: EMBER, knock: 170 }),
      A.cast({ name: 'spark_breath', range: 90, minRange: 36, windup: 700, recover: 950, cooldown: 3800, count: 3, spread: 0.3, speed: 95, mult: 0.5, key: 'fx/ember', scale: 2, status: { kind: 'burn', dps: 2, duration: 1500 }, weight: 1 })], chase: away(50, 90),
    bestiary: { lore: 'The forge breathes because he does. They took his name off the roll when they buckled him in; the forge has his name now.', weak: ['The fire in the others is his. Put him out first.', 'Fire does nothing to it.'] } },
});
const T = RR.Loot.TABLES;
T.rime_weaver = { rolls: 1, chance: 0.6, gold: [6, 13], goldChance: 0.6, entries: [['frost_shard', 3], ['soul_essence', 2], ['potion_mana', 2], ['@gear', 2]] };
T.glass_caller = { rolls: 1, chance: 0.6, gold: [6, 13], goldChance: 0.6, entries: [['soul_essence', 2], ['ember_shard', 2], ['potion_mana', 2], ['@gear', 2]] };
T.bellows_thrall = { rolls: 1, chance: 0.6, gold: [8, 16], goldChance: 0.7, entries: [['ember_shard', 3], ['iron_ore', 2], ['potion_health', 2], ['@gear', 2]] };
['pale/rime_weaver', 'sands/glass_caller', 'wyrm/bellows_thrall'].forEach((n) => Object.assign(RR.ANIM_FPS, { [`${n}_idle`]: n.startsWith('wyrm') ? 3 : 4, [`${n}_walk`]: 8, [`${n}_attack`]: 8 }));

Object.assign(RR.JOB_FOES, { pale_wood: 'rime_weaver', hollow_sea: 'glass_caller', wyrmspine: 'bellows_thrall' });

RR.addWorldPlugin({
  name: 'outer-jobs',
  create(scene) {
    scene._outer = []; scene._outerAt = 0;
    if (RR.Combat._outer) return;
    RR.Combat._outer = true;
    RR.Combat.modifiers.push((ctx) => {
      const i = ctx.target?.iced, st = ctx.attacker?.stoked;
      if (i) {
        if (ctx.heavy || ctx.school === 'fire' || --i.left <= 0) thaw(ctx.target, true);
        else { ctx.dmg *= 0.2; ctx.knock = 0; if (!i.said) { i.said = true; RR.FX.callout(ctx.target.scene, ctx.target.x, ctx.target.y - 24, 'ICED', ICE); } }
      }
      if (st && ctx.target?.isPlayer && !ctx.status && lives(st.by) && ctx.target.scene.time.now < st.until) ctx.status = { kind: 'burn', dps: 3, duration: 2000 };
    });
  },
  update(scene, time) {
    const L = scene._outer;
    if (!L?.length) return;
    const now = scene.time.now, puff = time > scene._outerAt;
    if (puff) scene._outerAt = time + 260;
    for (let n = L.length - 1; n >= 0; n--) {
      const e = L[n];
      if (!e.active || e.dead) { thaw(e, false); L.splice(n, 1); continue; }
      if (e.iced) { if (!lives(e.iced.by) || now > e.iced.until) thaw(e, true); else e.iced.img?.setPosition(e.x, e.y + 2).setDepth(e.y + 1); }
      if (e.stoked) { if (!lives(e.stoked.by) || now > e.stoked.until) e.stoked = null; else if (puff) RR.FX.burst(scene, e.x, e.y - 8, 'fx/ember', { count: 2, speed: 16, life: 500 }); }
      if (e.mirage && !lives(e.mirage)) { RR.FX.burst(scene, e.x, e.y - 8, 'fx/dust', { count: 6, speed: 30, life: 420, tint: GLASS }); L.splice(n, 1); e.destroy(); continue; }
      if (!e.iced && !e.stoked && !e.mirage) L.splice(n, 1);
    }
  },
  shutdown(scene) { scene._outer = null; },
});
}
