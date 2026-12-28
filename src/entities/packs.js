// RR.Packs: foes that live and fight in groups: in the open world, and (v1.5) in the dungeons and lands that say so with
// `packs: {chance, max, lone, job}` in RR.dungeons. Bosses, summons, allies and trial waves come through RR.spawnEnemy and never
// join a pack (use RR.Packs.make to opt some in). RR.Packs.DEEP = false turns the ones below and above off (console).
//   planFor(scene, rec)   who stands with a map spawn: a hash of its place decides, so it is the same after every rest.
//                         A lone spawn often gets mates; spawns that already stand close together fight as one group.
//   settle(scene, e, plan)      places the mates and forms the pack
//   spawnAt(scene, type, x, y, {size, tier, elite, traits, mates})  a group anywhere (admin console, tests) -> [foes], leader first
//   make([foes])          turns foes that already exist into a pack
// A pack: {members, leader, x, y, broken}. Its foes share an alarm, keep a formation by role, take turns to strike
// (STRIKERS melee windups at once) and react once when the leader falls. The hooks are called from _enemy.js.
{

RR.Packs = {
  CHANCE: 0.6,    // of the lone spawns
  JOB: 0.4,       // of the groups have one foe with a job among them
  SHARE: 0.55,    // the XP, and the chance of loot, of a foe that is only there as a mate or in an ambush
  share: (e) => (e && !e.elite && !e.hero && (e.opts?.mate || e.ambushed) ? RR.Packs.SHARE : 1),
  LONE: 6,        // tiles without another foe around: alone
  DEEP: true,
  CLEAR: 7,       // tiles kept free of mates round a bonfire and a boss (dungeons)
  DOOR: 12,       // and round the way in: nobody new comes for a hero who has just arrived
  JOIN: 5,        // tiles between spawns that fight together anyway
  MAX: 6,
  STRIKERS: 2,
  // front: walks straight in, others keep behind it. back: keeps the front between itself and you. flank: comes round the sides.
  // Everything else is `line`: walks in like the front, but does not count as cover while a front foe lives.
  ROLE: {
    bone_pavise: 'front', barrow_piper: 'back', pitch_burner: 'back', net_caster: 'back', censer_bearer: 'back', pack_mother: 'line', rime_weaver: 'back', glass_caller: 'back', bellows_thrall: 'back',
    blight_knight: 'front', glass_sentinel: 'front', slag_golem: 'front', anchor_husk: 'front', uw_brute: 'front', sky_golem: 'front', sky_warden: 'front', bog_slime: 'front',
    cultist: 'back', barrow_wight: 'back', chorister: 'back', uw_imp: 'back', uw_weeper: 'back', sky_harpy: 'back',
    wolf: 'flank', ghoul: 'flank', bat: 'flank', spider: 'flank', wraith: 'flank', ash_wraith: 'flank', pale_hound: 'flank', rime_dancer: 'flank', cinder_whelp: 'flank', uw_hound: 'flank',
  },
  FLEES: { bat: 1, ghoul: 1, wolf: 1, spider: 1, cultist: 1, pale_hound: 1, cinder_whelp: 1, uw_imp: 1 }, // the weak run when the leader falls

  // By leader: {w weight, tier (from this tier on), mates (in this order, as many as the group's size asks for)}
  RECIPES: {
    skeleton: [{ w: 3, mates: ['skeleton', 'skeleton', 'skeleton'] }, { w: 2, mates: ['skeleton', 'cultist', 'skeleton', 'skeleton'] }, { w: 1, tier: 2, mates: ['cultist', 'skeleton', 'ghoul', 'cultist'] }],
    barrow_piper: [{ w: 1, mates: ['skeleton', 'skeleton', 'barrow_wight', 'skeleton'] }], pitch_burner: [{ w: 1, mates: ['skeleton', 'skeleton', 'wraith', 'skeleton'] }],
    net_caster: [{ w: 1, mates: ['drowned_sailor', 'drowned_sailor', 'drowned_sailor'] }], bone_pavise: [{ w: 1, mates: ['skeleton', 'cultist', 'skeleton', 'skeleton'] }],
    pack_mother: [{ w: 1, mates: ['wolf', 'wolf', 'wolf'] }], censer_bearer: [{ w: 1, mates: ['blight_knight', 'skeleton', 'cultist'] }],
    rime_weaver: [{ w: 1, mates: ['rime_dancer', 'rime_dancer', 'pale_hound'] }], glass_caller: [{ w: 1, mates: ['sand_husk', 'sand_husk', 'sand_husk'] }], bellows_thrall: [{ w: 1, mates: ['cinder_whelp', 'forge_thrall', 'cinder_whelp'] }],
    ghoul: [{ w: 3, mates: ['ghoul', 'ghoul', 'ghoul', 'ghoul'] }, { w: 1, mates: ['skeleton', 'ghoul', 'ghoul'] }],
    wolf: [{ w: 1, mates: ['wolf', 'wolf', 'wolf', 'wolf'] }],
    bat: [{ w: 1, mates: ['bat', 'bat', 'bat', 'bat'] }],
    spider: [{ w: 1, mates: ['spider', 'spider', 'spider'] }],
    bog_slime: [{ w: 3, mates: ['bog_slime', 'bog_slime'] }, { w: 1, mates: ['spider', 'spider', 'bog_slime'] }],
    wraith: [{ w: 2, mates: ['wraith', 'wraith'] }, { w: 1, mates: ['skeleton', 'skeleton', 'wraith', 'skeleton'] }],
    cultist: [{ w: 2, mates: ['skeleton', 'cultist', 'skeleton', 'skeleton'] }, { w: 1, mates: ['bat', 'cultist', 'bat', 'bat'] }, { w: 4, tier: 3, mates: ['blight_knight', 'cultist', 'skeleton'] }],
    blight_knight: [{ w: 1, mates: ['cultist', 'cultist', 'skeleton'] }, { w: 1, mates: ['skeleton', 'cultist', 'skeleton'] }],
    drowned_sailor: [{ w: 3, mates: ['drowned_sailor', 'drowned_sailor', 'drowned_sailor'] }, { w: 1, mates: ['drowned_sailor', 'ghoul', 'ghoul'] }],
    barrow_wight: [{ w: 3, mates: ['skeleton', 'skeleton', 'skeleton', 'wraith'] }, { w: 1, mates: ['wraith', 'skeleton', 'skeleton'] }],
    sand_husk: [{ w: 3, mates: ['sand_husk', 'sand_husk', 'sand_husk'] }, { w: 1, mates: ['sand_husk', 'ash_djinn', 'sand_husk'] }],
    dune_burrower: [{ w: 1, mates: ['dune_burrower', 'dune_burrower'] }],
    ash_djinn: [{ w: 2, mates: ['sand_husk', 'sand_husk', 'ash_djinn'] }, { w: 1, mates: ['ash_djinn', 'sand_husk'] }],
    glass_sentinel: [{ w: 1, mates: ['glass_sentinel', 'glass_sentinel'] }],
    rime_dancer: [{ w: 1, mates: ['rime_dancer', 'rime_dancer'] }],
    hollow_stag: [{ w: 1, mates: ['hollow_stag', 'hollow_stag'] }],
    pale_hound: [{ w: 1, mates: ['pale_hound', 'pale_hound', 'pale_hound'] }],
    cinder_whelp: [{ w: 3, mates: ['cinder_whelp', 'cinder_whelp', 'cinder_whelp', 'cinder_whelp'] }, { w: 1, mates: ['forge_thrall', 'cinder_whelp', 'cinder_whelp'] }],
    forge_thrall: [{ w: 2, mates: ['forge_thrall', 'cinder_whelp', 'forge_thrall'] }, { w: 1, mates: ['cinder_whelp', 'cinder_whelp', 'forge_thrall'] }],
    slag_golem: [{ w: 1, mates: ['cinder_whelp', 'cinder_whelp', 'forge_thrall'] }],
    bell_thrall: [{ w: 1, mates: ['chorister', 'bell_thrall', 'chorister'] }, { w: 1, mates: ['bell_thrall', 'chorister', 'bell_thrall'] }],
    chorister: [{ w: 1, mates: ['bell_thrall', 'chorister', 'bell_thrall'] }],
    anchor_husk: [{ w: 1, mates: ['chorister', 'drowned_sailor', 'chorister'] }, { w: 1, mates: ['drowned_sailor', 'drowned_sailor'] }],
    // for spawnAt and later opt-ins; the lands below and above place their foes by hand
    uw_imp: [{ w: 1, mates: ['uw_imp', 'uw_hound', 'uw_imp'] }], uw_hound: [{ w: 1, mates: ['uw_hound', 'uw_hound'] }],
    uw_brute: [{ w: 1, mates: ['uw_imp', 'uw_imp', 'uw_hound'] }], uw_weeper: [{ w: 1, mates: ['uw_hound', 'uw_weeper'] }],
    sky_warden: [{ w: 1, mates: ['sky_harpy', 'sky_warden', 'sky_harpy'] }], sky_harpy: [{ w: 1, mates: ['sky_harpy', 'sky_warden'] }], sky_golem: [{ w: 1, mates: ['sky_harpy', 'sky_harpy'] }],
  },
  // Group size by tier: chances of 2, 3, 4 and 5.
  SIZES: [null, [0.65, 0.35, 0, 0], [0.35, 0.45, 0.2, 0], [0.15, 0.4, 0.3, 0.15], [0.1, 0.35, 0.35, 0.2]],

  // A steady number 0..1 from a place and a salt.
  hash(x, y, salt = 0) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    h = Math.imul(h ^ (h >>> 16), 1597334677);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  },

  // The mates (types) of a group led by `type`. size: 2 to 5, by tier when left out. r(n): numbers 0..1.
  mates(type, tier, size, r = Math.random) {
    const list = (this.RECIPES[type] || []).filter((c) => (c.tier ?? 1) <= tier && c.mates.every((m) => RR.ENEMY_TYPES[m]));
    if (!list.length) return [];
    let k = r(1) * list.reduce((s, c) => s + c.w, 0);
    const pick = list.find((c) => (k -= c.w) <= 0) || list[0];
    if (!size) { let q = r(2); size = 2; for (const c of this.SIZES[Phaser.Math.Clamp(tier, 1, 4)]) { if ((q -= c) <= 0) break; size++; } }
    return pick.mates.slice(0, Math.min(5, size) - 1);
  },

  // Free tiles within two tiles of a point that can be walked to in a straight line, in a steady order.
  spots(scene, x, y, seed = 0) {
    const T = RR.TILE, tx = Math.floor(x / T), ty = Math.floor(y / T), out = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if ((!dx && !dy) || Math.abs(dx) + Math.abs(dy) > 3) continue;
      const px = (tx + dx + 0.5) * T, py = (ty + dy + 0.5) * T;
      if (!RR.openAt(scene, px, py) || !RR.openAt(scene, (px + x) / 2, (py + y) / 2)) continue;
      out.push({ x: px, y: py, k: this.hash(tx + dx, ty + dy, 7 + seed) });
    }
    return out.sort((a, b) => a.k - b.k);
  },

  // Null: no groups here. Else {mates: [{type, x, y}], near (other map foes stand close)}. Worked out once per record.
  planFor(scene, rec) {
    const def = RR.ENEMY_TYPES[rec.type];
    const deep = scene.dungeonId ? this.DEEP && RR.dungeons[scene.dungeonId]?.packs : null; // {chance, max, lone, job}
    if (!def || def.boss || !scene.world?.spawns || (scene.dungeonId ? !deep || !this.RECIPES[rec.type] : scene.scene.key !== 'World')) return null;
    if (rec.plan) return rec.plan;
    const T = RR.TILE, s = rec.s, all = scene._foeSpawns = scene._foeSpawns?.of === scene.world ? scene._foeSpawns
      : Object.assign([...scene.world.spawns, ...(scene._foePlaces || [])].filter((o) => RR.ENEMY_TYPES[o.type]), { of: scene.world });
    let best = Infinity;
    for (const o of all) if (o !== s && (o.x !== s.x || o.y !== s.y)) { const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < best) best = d; }
    const plan = rec.plan = { mates: [], near: best <= this.JOIN * T };
    const tx = Math.floor(s.x / T), ty = Math.floor(s.y / T), r = (n) => this.hash(tx, ty, n);
    if (best <= (deep?.lone ?? this.LONE) * T || r(0) >= (deep?.chance ?? this.CHANCE)) return plan;
    if (deep && this.quietSpot(scene, s)) return plan;
    const spots = this.spots(scene, s.x, s.y);
    const mates = this.mates(rec.type, RR.tierAt(scene, s.x, s.y), 0, r), job = deep ? deep.job : RR.JOB_FOES[RR.regionAt(s.x, s.y)];
    if (deep) mates.length = Math.min(mates.length, (deep.max || 3) - 1);
    if (job && mates.length && r(5) < this.JOB) mates[mates.length - 1] = job; // the land's own kind takes one place (enemies_jobs.js)
    mates.forEach((type, i) => { if (spots[i]) plan.mates.push({ type, x: spots[i].x, y: spots[i].y }); });
    return plan;
  },

  // Below and above: no groups by the way in, at a fire or in a boss's hall.
  quietSpot(scene, s) {
    const T = RR.TILE, list = [...scene.world.spawns, ...(scene._foePlaces || [])];
    return list.some((o) => (o.type === 'dungeon_exit' || o.type === 'bonfire' || RR.ENEMY_TYPES[o.type]?.boss) && Math.hypot(o.x - s.x, o.y - s.y) < (o.type === 'dungeon_exit' ? this.DOOR : this.CLEAR) * T);
  },

  settle(scene, e, plan) {
    if (plan.mates.length) { this.make([e, ...plan.mates.map((m) => RR.spawnEnemy(scene, m.type, m.x, m.y, { mapSpawn: true, mate: true, packed: true })).filter(Boolean)]); return; }
    if (!plan.near) return;
    // Spawns that already stand together: join the closest one that has room, or wait to be joined.
    let best = null, bestD = this.JOIN * RR.TILE + 1;
    scene.enemies.getChildren().forEach((o) => {
      if (o === e || !o.active || o.dead || o.ally || !o.pack || o.opts.mate || o.pack.members.length >= this.MAX) return;
      const d = Math.hypot(o.home.x - e.home.x, o.home.y - e.home.y);
      if (d < bestD) { best = o; bestD = d; }
    });
    if (best) this.join(best.pack, e); else this.make([e]);
  },

  make(foes) {
    const L = foes[0], pack = { members: [], leader: L, x: L.x, y: L.y, broken: false };
    foes.forEach((f) => this.join(pack, f));
    return pack;
  },
  join(pack, e) {
    e.pack = pack;
    e.role = this.ROLE[e.type] || 'line';
    e.packN = pack.members.length;
    e.holdUntil = e.scaredUntil = e.flankUntil = e.flankNext = e.coverAt = 0;
    e.cover = e.packReact = null;
    pack.members.push(e);
  },

  spawnAt(scene, type, x, y, o = {}) {
    if (!RR.ENEMY_TYPES[type]) return [];
    const tier = o.tier ?? RR.tierAt(scene, x, y), spots = this.spots(scene, x, y, Math.floor(Math.random() * 1e6)), base = o.tier != null ? { tier: o.tier } : {};
    const mates = o.mates || this.mates(type, tier, o.size);
    const L = RR.spawnEnemy(scene, type, x, y, { ...base, elite: o.elite || !!o.traits, traits: o.traits, packed: mates.length > 0 });
    if (!L) return [];
    const out = [L];
    mates.forEach((m, i) => { const at = spots[i] || { x, y }, f = RR.spawnEnemy(scene, m, at.x, at.y, { ...base, mate: true, packed: true }); if (f) out.push(f); });
    if (!RR.ENEMY_TYPES[type].boss) this.make(out);
    return out;
  },

  // ---------------------------------------------------------------- fighting together (hooks of RR.Enemy)
  // One noticed something: everyone who is not busy joins in.
  alarm(e) {
    const t = e.target, m = e.pack.members;
    if (!t) return;
    for (let i = 0; i < m.length; i++) {
      const o = m[i];
      if (o === e || !o.active || o.dead || (o.state !== 'idle' && o.state !== 'wander') || o.peaceful?.() || !o.validTarget(t)) continue;
      o.target = t;
      o.setState('chase');
    }
  },

  isMelee(a) { return a._melee ??= a.melee ?? (a.range ?? 0) <= 64; },
  // Melee windups running in a pack (e is left out).
  strikers(pack, e) {
    let n = 0;
    for (let i = 0; i < pack.members.length; i++) { const o = pack.members[i]; if (o !== e && o.active && !o.dead && o.state === 'windup' && o.curAttack && this.isMelee(o.curAttack)) n++; }
    return n;
  },
  mayStrike(e, atk, now) {
    if (!this.isMelee(atk) || this.strikers(e.pack, e) < this.STRIKERS) return true;
    e.holdUntil = now + 260 + e.packN * 40;
    return false;
  },

  // Before the attack choice. True: the foe's move this frame is taken care of.
  drive(e, t, d, spd, now) {
    if (e.packReact) {
      const flee = e.packReact === 'flee';
      e.packReact = null;
      if (flee) e.scaredUntil = now + 1100 + e.packN * 120;
      else { e.staggered = false; e.staggerMs = 550; e.setVelocity(0, 0); e.setState('hurt'); return true; }
    }
    if (now < e.scaredUntil) {
      const k = d > 1 ? (spd * 1.1) / d : 0;
      e.setVelocity((e.x - t.x) * k, (e.y - t.y) * k);
      return true;
    }
    if (now < e.holdUntil) { // no turn yet: circle at arm's length
      if (d < 1) return true;
      const ux = (t.x - e.x) / d, uy = (t.y - e.y) / d, side = e.packN % 2 ? 1 : -1, r = Phaser.Math.Clamp((d - 40) / 16, -1, 1) * spd * 0.8, s = spd * 0.55 * side;
      e.setVelocity(ux * r - uy * s, uy * r + ux * s);
      return true;
    }
    return false;
  },

  // Who a caster hides behind: a front foe if one lives, else someone of the line. Looked up three times a second.
  coverOf(e, now) {
    if (now < e.coverAt && e.cover?.active && !e.cover.dead) return e.cover;
    e.coverAt = now + 330;
    e.cover = null;
    const m = e.pack.members;
    for (let i = 0; i < m.length; i++) {
      const o = m[i];
      if (o === e || !o.active || o.dead || o.state === 'return' || (o.role !== 'front' && o.role !== 'line')) continue;
      if (!e.cover || (o.role === 'front' && e.cover.role !== 'front')) e.cover = o;
    }
    return e.cover;
  },

  // A place in the formation instead of the type's own chase. False: chase as always.
  form(e, t, d, spd, now) {
    if (e.role === 'back') {
      const c = this.coverOf(e, now);
      if (!c) return false;
      const cx = c.x - t.x, cy = c.y - t.y, cd = Math.hypot(cx, cy);
      if (cd < 1 || cd > 110) return false;
      if (d < 46) { const k = (spd * 0.9) / Math.max(1, d); e.setVelocity((e.x - t.x) * k, (e.y - t.y) * k); return true; }
      const R = Math.max(64, cd + 30), side = e.packN % 2 ? 10 : -10; // two casters stand side by side
      const x = t.x + (cx / cd) * R - (cy / cd) * side, y = t.y + (cy / cd) * R + (cx / cd) * side;
      if (!RR.openAt(e.scene, x, y)) return false;
      if (Math.hypot(x - e.x, y - e.y) > 10) e.moveToward(x, y, spd); else e.setVelocity(0, 0);
      return true;
    }
    if (e.role === 'flank') {
      if (e.pack.members.length < 2 || now < (e.fleeUntil || 0) || d > 130) return false;
      if (now > e.flankNext) { e.flankNext = now + 6500; e.flankUntil = now + 2400; }
      if (now > e.flankUntil) return false;
      const n = e.packN, a = Math.atan2(e.pack.y - t.y, e.pack.x - t.x) + (n % 2 ? 1 : -1) * (1.5 + (n >> 1) * 0.6);
      const x = t.x + Math.cos(a) * 42, y = t.y + Math.sin(a) * 42;
      if (Math.hypot(x - e.x, y - e.y) < 12 || !RR.openAt(e.scene, x, y)) { e.flankUntil = 0; return false; }
      e.moveToward(x, y, spd);
      return true;
    }
    return false;
  },

  // A member died. The leader's death shakes the others once: the weak run for a moment, the rest falter.
  fallen(e) {
    const p = e.pack;
    if (p.broken || p.leader !== e) return;
    p.broken = true;
    for (let i = 0; i < p.members.length; i++) {
      const o = p.members[i];
      if (o === e || !o.active || o.dead || o.state === 'idle' || o.state === 'wander' || o.state === 'return') continue;
      o.packReact = this.FLEES[o.type] ? 'flee' : 'falter'; // taken up at its next step, never in the middle of a blow
      if (!RR.FX.lowFx()) RR.FX.burst(o.scene, o.x, o.y - 14, 'fx/spark', { count: 3, speed: 16, life: 350, tint: 0xd8d0c0 });
    }
  },
};
}
