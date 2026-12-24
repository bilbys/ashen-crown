// Foes with a job (v1.4): one kind for each of six lands, that makes the group round it harder until it is dealt with.
//   barrow_piper   Elder Downs   plays the others back to health and quickens them
//   pitch_burner   Ashen Wood    throws burning pitch where you stand: do not stay
//   net_caster     Sunken Coast  a net that slows, then a harpoon
//   bone_pavise    Bone Fields   a wall of bone; others shelter behind it. Heavy blows and flanks
//   pack_mother    Frostfang     calls every wolf near and drives them on
//   censer_bearer  Blackspire    its smoke halves the harm done to the foes in it. Kill it first
// They join the groups of their land (RR.JOB_FOES, src/entities/packs.js) and its ambushes. cult_hunter: src/systems/nemesis.js.
// Art: assets/enemies/ (tools/make-jobs-art.js).
{
const A = RR.Attacks, near = (e, r) => RR.Combat.enemiesNear(e.scene, e.x, e.y, r).filter((k) => k !== e && k.active && !k.dead && k.ally === e.ally);
const away = (lo, hi) => (e, t, d, spd) => {
  const a = Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);
  if (d < lo) e.setVelocity(-Math.cos(a) * spd, -Math.sin(a) * spd); else if (d > hi) e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd); else e.setVelocity(-Math.sin(a) * spd * 0.5, Math.cos(a) * spd * 0.5);
};
const RED = { hitFx: 'blood', deathFx: 'blood' };

const tune = {
  name: 'tune', range: 170, windup: 900, recover: 500, cooldown: 7000, weight: 5, TUNE_R: 100,
  can: (e) => near(e, 100).some((k) => k.hp < k.maxHp || k.state === 'chase'),
  tell(e) { RR.FX.ring(e.scene, e.x, e.y - 4, { r0: 60, r1: 6, color: 0x9ae08a, ms: 900 }); },
  start(e) {
    RR.FX.ring(e.scene, e.x, e.y, { r0: 6, r1: 100, color: 0x9ae08a, ms: 500 });
    near(e, 100).forEach((k) => {
      const up = Math.min(k.maxHp - k.hp, Math.round(k.maxHp * (e.elite ? 0.22 : 0.15)));
      k.hasteUntil = e.scene.time.now + 3500;
      if (up > 0) { k.hp += up; RR.FX.damageNumber(e.scene, k.x, k.y - 14, `+${up}`, { color: 0x9ae08a }); }
    });
  },
  update: (e, t) => t > 200,
};
const cense = {
  name: 'cense', range: 200, windup: 700, recover: 400, cooldown: 6500, weight: 6,
  can: (e) => near(e, 90).length > 0,
  tell(e) { RR.FX.ring(e.scene, e.x, e.y - 4, { r0: 4, r1: 40, color: 0xd8b060, ms: 700 }); },
  start(e) {
    RR.FX.ring(e.scene, e.x, e.y, { r0: 10, r1: 90, color: 0xd8b060, ms: 500 });
    near(e, 90).forEach((k) => { k.censed = { by: e, until: e.scene.time.now + 6500 }; RR.FX.burst(e.scene, k.x, k.y - 6, 'fx/dust', { count: 5, speed: 14, life: 700, tint: 0xd8b060 }); });
  },
  update: (e, t) => t > 150,
};

Object.assign(RR.ENEMY_TYPES, {
  barrow_piper: { name: 'Barrow Piper', tex: 'enemies/barrow_piper', hp: 28, speed: 38, dmg: 10, poise: 8, aggro: 130, leash: 230, undead: true, ...RED, deathFx: 'smoke', hitFx: 'ghost',
    attacks: [tune, A.cast({ name: 'sour_note', range: 130, windup: 600, recover: 1000, cooldown: 2600, speed: 80, tint: 0x9ae08a })], chase: away(70, 115),
    bestiary: { lore: 'Every barrow was given a piper, so that the dead would have company. Nobody told the pipers when to stop.', weak: ['It hides at the back and has no strength of its own. Reach it first.'] } },
  pitch_burner: { name: 'Pitch-burner', tex: 'enemies/pitch_burner', hp: 30, speed: 34, dmg: 14, armor: 1, poise: 10, aggro: 130, leash: 230, undead: true, immune: ['burn'], hitFx: 'bone', deathFx: 'bones',
    attacks: [A.lob({ name: 'pitch_pot', range: 130, minRange: 34, r: 16, windup: 700, flight: 520, cooldown: 2800, mult: 0.7, spin: 6, key: 'fx/web_glob', tint: 0xff8a2a, burstTint: 0xff8a2a, hazard: 'fx/ground_fire', hazardLife: 4200, status: { kind: 'burn', dps: 3, duration: 2000 }, weight: 3 }),
      A.sweep({ name: 'torch', range: 20, reach: 22, arc: 120, windup: 520, recover: 700, cooldown: 1500, mult: 0.9, tint: 0xff9a40, status: { kind: 'burn', dps: 2, duration: 1500 } })], chase: away(60, 110),
    bestiary: { lore: 'The charcoal men sealed their kilns with pitch. When the Wood burned, the pitch burned longest.', weak: ['It throws at where you stand. So do not.', 'Fire does nothing to it.'] } },
  net_caster: { name: 'Net-caster', tex: 'enemies/net_caster', hp: 36, speed: 36, dmg: 14, armor: 1, poise: 14, aggro: 130, leash: 230, undead: true, ...RED, bloodTint: 0x3a6a6a, immune: ['poison'],
    attacks: [A.lob({ name: 'net', range: 115, minRange: 26, r: 17, windup: 650, flight: 420, cooldown: 5200, mult: 0.3, knock: 0, key: 'fx/web_glob', tint: 0xd8d0a8, scale: 1.5, status: { kind: 'slow', duration: 2600 }, burstTint: 0xd8d0a8, weight: 3 }),
      A.cast({ name: 'harpoon', range: 130, minRange: 40, windup: 620, recover: 900, cooldown: 2600, speed: 150, mult: 1.1, key: 'fx/bone_shard', tint: 0xb8c8d0, weight: 2 }),
      A.sweep({ name: 'gaff', range: 20, reach: 22, arc: 110, windup: 520, recover: 650, cooldown: 1500 })], chase: away(50, 100),
    bestiary: { lore: 'It mends the net every night with whatever washes up. Some of the knots are hair.', weak: ['Roll as the net leaves its hands. Caught, you are slow for the others.'] } },
  bone_pavise: { name: 'Pavise-bearer', tex: 'enemies/bone_pavise', hp: 58, speed: 26, dmg: 14, armor: 5, poise: 32, aggro: 120, leash: 230, scale: 1.15, undead: true, big: true, knockMul: 0.35, hitFx: 'spark', deathFx: 'bones', immune: ['bleed'],
    guard: RR.ENEMY_TYPES.blight_knight.guard,
    attacks: [A.sweep({ name: 'pavise_shove', range: 20, reach: 22, arc: 110, windup: 520, recover: 700, cooldown: 1500, mult: 0.8, knock: 290, tint: 0xe8dcb8, weight: 2 }),
      A.slam({ name: 'set_wall', range: 28, r: 22, offset: 12, windup: 850, recover: 950, cooldown: 4200, mult: 1.3, shards: 5 })],
    chase(e, t, d, spd) { if (d > 14) e.moveToward(t.x, t.y, spd); else e.setVelocity(0, 0); },
    bestiary: { lore: 'The third line had no shields left, so it built some. There was no shortage of material.', weak: ['Blows from the front are stopped. Go round, or strike heavy.'] } },
  pack_mother: { name: 'Pack-mother', tex: 'enemies/pack_mother', hp: 52, speed: 66, dmg: 16, poise: 16, aggro: 130, leash: 260, scale: 1.3, big: true, ...RED,
    attacks: [{ ...A.howl({ range: 150, windup: 800, cooldown: 9000, weight: 3 }), name: 'mother_call', start(e) {
      RR.FX.ring(e.scene, e.x, e.y, { r0: 6, r1: 130, color: 0xc8d4e0, ms: 600 });
      near(e, 150).filter((k) => /wolf|hound/.test(k.type)).forEach((k) => { k.target = e.target; if (k.state === 'idle' || k.state === 'wander') k.setState('chase'); k.hasteUntil = e.scene.time.now + 5000; });
      if (e.liveSummons().length < 2) for (const s of [-1, 1]) { const x = e.x + s * 20, y = e.y + 8; if (!RR.openAt(e.scene, x, y)) continue; const w = RR.spawnEnemy(e.scene, 'wolf', x, y, { noLoot: true, summoned: true, small: true, tier: e.tier, danger: e.danger }); if (w) { w.target = e.target; w.setState('chase'); e.summons.push(w); } }
    } }, A.lunge({ range: 50, minRange: 16, speed: 250, time: 280, hitR: 12, recover: 700, knock: 180, weight: 2 }), A.swipes({ name: 'rend', range: 18, count: 2, gap: 180, reach: 20, recover: 600, cooldown: 1500, mult: 0.7, tint: 0xd8e0e8 })],
    bestiary: { lore: 'White from the day she was born. The Lodge has offered for her pelt for eleven winters and buried nine who tried.', weak: ['Break her call: she stands still for it.'] } },
  censer_bearer: { name: 'Censer-bearer', tex: 'enemies/censer_bearer', hp: 34, speed: 34, dmg: 12, poise: 10, aggro: 130, leash: 230, ...RED,
    attacks: [cense, A.nova({ name: 'choke', range: 26, r: 30, windup: 650, recover: 800, cooldown: 5000, mult: 0.7, tint: 0xd8b060, particle: 'fx/dust', status: { kind: 'poison', dps: 2, duration: 2500 }, weight: 2 }),
      A.cast({ name: 'ember_grain', range: 130, windup: 650, recover: 1000, cooldown: 3000, speed: 80, tint: 0xd8b060 })], chase: away(65, 110),
    bestiary: { lore: 'The incense was meant to keep the king\'s bad dreams in. It works. They have nowhere else to go.', weak: ['Foes in its smoke take half the harm. When it dies, the smoke goes with it.'] } },
  cult_hunter: { name: 'Hunter of the Cult', tex: 'enemies/cult_hunter', hp: 78, speed: 58, dmg: 15, armor: 2, poise: 24, aggro: 400, leash: 900, ...RED,
    attacks: [A.lunge({ name: 'long_knife', range: 48, minRange: 14, speed: 270, time: 240, hitR: 11, windup: 480, recover: 620, cooldown: 1300, slash: true, slashTint: 0xd8e0e8, weight: 3 }),
      A.swipes({ name: 'two_knives', range: 18, count: 3, gap: 160, reach: 21, windup: 420, recover: 650, cooldown: 1600, mult: 0.6, tint: 0xd8e0e8, weight: 2 }),
      A.volley({ name: 'throwing_knives', range: 150, minRange: 50, count: 3, gap: 150, windup: 520, recover: 700, cooldown: 3600, speed: 150, mult: 0.5, key: 'fx/bone_shard', tint: 0xd8e0e8, weight: 2 })],
    chase(e, t, d, spd) { if (d > 14) e.moveToward(t.x, t.y, spd); else e.setVelocity(0, 0); },
    bestiary: { need: [1, 2, 4], lore: 'The cult keeps four, and sends one at a time. They do not hate you. They keep a very neat ledger.', weak: ['A hunter who gets away has learned what hurt. Change what you hit with.'] } },
});
const T = RR.Loot.TABLES, like = (id, from, extra = []) => { T[id] = { ...T[from], entries: [...T[from].entries, ...extra] }; };
like('barrow_piper', 'skeleton', [['potion_mana', 2]]); like('pitch_burner', 'skeleton', [['ember_shard', 4]]); like('net_caster', 'skeleton', [['driftwood', 3]]);
like('bone_pavise', 'skeleton', [['iron_ore', 4]]); like('pack_mother', 'wolf', [['beast_hide', 5]]); like('censer_bearer', 'cultist', [['soul_essence', 2]]);

RR.JOB_FOES = { elder_downs: 'barrow_piper', ashen_wood: 'pitch_burner', sunken_coast: 'net_caster', bone_fields: 'bone_pavise', frostfang: 'pack_mother', blackspire: 'censer_bearer' };
// censer smoke: half the harm, while its bearer lives
RR.addWorldPlugin({ name: 'censer', create(scene) {
  if (RR.Combat._censer) return;
  RR.Combat._censer = true;
  RR.Combat.modifiers.push((ctx) => {
    const c = ctx.target?.censed;
    if (!c) return;
    if (!c.by.active || c.by.dead || ctx.target.scene.time.now > c.until) { ctx.target.censed = null; return; }
    ctx.dmg *= 0.5;
    if (!c.said) { c.said = true; RR.FX.callout(ctx.target.scene, ctx.target.x, ctx.target.y - 20, 'CENSED', 0xd8b060); }
  });
} });
}
