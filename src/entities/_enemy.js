// RR.Enemy: base class for every enemy, ally and boss.
// FSM: idle -> wander -> chase -> windup (readable tell) -> attack -> recover, plus hurt (stagger), return (leash) and dead.
// Types live in RR.ENEMY_TYPES (entities/enemies.js, bosses.js, isildur.js); spawn with RR.spawnEnemy(scene, type, x, y, opts).
// opts: {elite, traits (ids of RR.ELITE_TRAITS), packed (has mates), ally, small, noLoot, summoned, tier, spawn (map spawn record)}
// Groups: src/entities/packs.js (this.pack). Elite traits: src/entities/elite_traits.js (this.traits, this.displayName).
// Stats scale with the tier of the region/dungeon they spawn in (RR.TIER_SCALE in systems/combat.js). `tier` stays 1-4 (loot,
// summons); `power` adds one per New Game+ cycle and drives health, damage and poise.
RR.ENEMY_TYPES = RR.ENEMY_TYPES || {};

// Tier (1-4) at a world position: the dungeon's tier inside a Dungeon, else the region's. Defaults to 1.
RR.tierAt = (scene, x, y) => {
  let t = 0;
  try {
    if (scene?.dungeonId) t = RR.dungeons?.[scene.dungeonId]?.tier;
    else { const id = RR.regionAt?.(x, y); t = id ? RR.regions?.[id]?.tier : 0; }
  } catch (e) { t = 0; }
  return Phaser.Math.Clamp(Math.round(t || 1), 1, 4);
};
// Danger at a world position: how strong foes are there. The place's `danger` (may pass 4 and be fractional: the
// underworld, the Empyrean, the Green Pit), else how deep in its land it lies (RR.Depth, src/world/depth.js), else its tier.
// Foes never scale with the player's level.
RR.dangerAt = (scene, x, y) => {
  let d = 0;
  try {
    const p = scene?.dungeonId ? RR.dungeons?.[scene.regionIdAt?.(x, y) || scene.dungeonId] : RR.regions?.[RR.regionAt?.(x, y)];
    d = p ? p.danger ?? (scene?.dungeonId ? null : RR.Depth?.dangerAt(x, y)) ?? p.tier : 0;
  } catch (e) { d = 0; }
  return Math.max(1, d || 1);
};

// RR.TIER_SCALE, continued past tier 4 for New Game+.
RR.tierScale = (kind, t) => {
  const list = RR.TIER_SCALE?.[kind];
  if (!list) return 1;
  const last = list.length - 1, g = kind === 'hp' ? 1.25 : 1.15;
  const at = (i) => (i <= last ? list[i] : list[last] * Math.pow(g, i - last));
  const f = Math.floor(t);
  return at(f) + (at(f + 1) - at(f)) * (t - f); // fractional dangers blend between steps
};

// Boss pacing (v0.37): how a boss spaces its attacks, on top of its moves. Every profile grows faster below half health
// (`rage`: windups and pauses shrink toward that factor at 0 health).
//   windup / recover  multipliers     chain  chance to follow an attack at once (up to chainMax in a row)
//   burst + rest      after `burst` attacks it stops to breathe for `rest` ms (an opening)     kite  keeps this far away
RR.BOSS_PACE = {
  duelist: { windup: 0.9, recover: 0.65, chain: 0.4, chainMax: 2, rage: 0.85 },  // quick, follows up, punishes greed
  brute: { windup: 1.2, recover: 1.5, chain: 0, rage: 0.72 },                   // slow, huge hits, long openings
  hunter: { windup: 0.95, recover: 0.8, chain: 0.2, chainMax: 1, rage: 0.85, kite: 70 }, // keeps its distance
  tide: { windup: 1, recover: 0.85, burst: 3, rest: 1900, rage: 0.8 },           // waves of attacks, then a breath
  frenzy: { windup: 1.1, recover: 1.15, chain: 0.25, chainMax: 3, rage: 0.55 },  // measured at first, wild at the end
};
RR.BOSS_PACE_OF = {
  boss_ash_knight: 'duelist', boss_isildur: 'duelist', guardian_oath: 'duelist', sky_tempest: 'duelist',
  boss_bone_colossus: 'brute', crypt_warden: 'brute', guardian_ice: 'brute', uw_gaoler: 'brute',
  pale_huntsman: 'hunter', guardian_storm: 'hunter',
  drowned_queen: 'tide', crownless_king: { windup: 1, recover: 0.85, burst: 4, rest: 2200, rage: 0.75 }, uw_vael: 'tide',
  guardian_flame: 'frenzy', wyrm_blue_fire: 'frenzy', sky_king: 'frenzy', occ_ozrath: 'frenzy',
};

// Telegraph shapes drawn on the floor during windups (blood-red, low alpha). Each has an inner fill that grows
// over `ms`: when it is full, the attack lands. arc/line are drawn around their origin and can be rotated.
RR.Telegraph = {
  COLOR: 0xa01414, EDGE: 0xff3020,
  _life(scene, g, ms) {
    g.setAlpha(0);
    scene.tweens.add({ targets: g, alpha: 1, duration: Math.min(200, ms * 0.35) });
    if (g.fill) scene.tweens.add({ targets: g.fill, scaleX: 1, scaleY: 1, duration: ms, ease: 'Linear' });
    g.kill = () => { g.fill?.destroy(); g.destroy(); };
    scene.time.delayedCall(ms, () => g.kill());
    return g;
  },
  circle(scene, x, y, r, ms, o = {}) {
    const col = o.color ?? this.COLOR;
    const g = scene.add.graphics({ x, y }).setDepth(4);
    g.lineStyle(1, o.edge ?? this.EDGE, 0.75);
    g.fillStyle(col, 0.16);
    g.fillEllipse(0, 0, r * 2, r * 1.4);
    g.strokeEllipse(0, 0, r * 2, r * 1.4);
    g.fill = scene.add.graphics({ x, y }).setDepth(4).setScale(0.05);
    g.fill.fillStyle(col, 0.28).fillEllipse(0, 0, r * 2, r * 1.4);
    return this._life(scene, g, ms);
  },
  arc(scene, x, y, angle, half, r, ms, o = {}) {
    const col = o.color ?? this.COLOR;
    const g = scene.add.graphics({ x, y }).setDepth(4).setRotation(angle);
    g.fillStyle(col, 0.16);
    g.slice(0, 0, r, -half, half, false).fillPath();
    g.lineStyle(1, o.edge ?? this.EDGE, 0.7);
    g.beginPath(); g.arc(0, 0, r, -half, half, false); g.strokePath();
    g.fill = scene.add.graphics({ x, y }).setDepth(4).setRotation(angle).setScale(0.05);
    g.fill.fillStyle(col, 0.26).slice(0, 0, r, -half, half, false).fillPath();
    return this._life(scene, g, ms);
  },
  // v1.0: lanes are faint (only foes that shoot draw them, see tele()); the edge is a hint, not a red bar.
  line(scene, x, y, angle, len, w, ms, o = {}) {
    const col = o.color ?? this.COLOR;
    const g = scene.add.graphics({ x, y }).setDepth(4).setRotation(angle);
    g.fillStyle(col, 0.07).fillRect(0, -w / 2, len, w);
    g.lineStyle(1, o.edge ?? this.EDGE, 0.25).strokeRect(0, -w / 2, len, w);
    g.fill = scene.add.graphics({ x, y }).setDepth(4).setRotation(angle).setScale(0.02, 1);
    g.fill.fillStyle(col, 0.12).fillRect(0, -w / 2, len, w);
    return this._life(scene, g, ms);
  },
};

{ // block scope: top-level consts would collide across <script>s
const angTo = (e, t) => (t ? Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y) : e.atkAngle || 0);
const openAt = (scene, x, y) => { const tile = scene.solids?.getTileAtWorldXY(x, y); return !(tile && tile.collides); };
RR.openAt = openAt;

// Attack builders: each returns {range, minRange, windup, recover, cooldown, weight, lock, can(e, d), tell(e), start(e), update(e, t, dt) -> done}
// lock: the aim is fixed when the windup starts (used when the tell marks a spot on the floor).
RR.Attacks = {
  // Dash along the aim, hitting anything touched once.
  lunge: (o) => ({
    melee: true, name: o.name ?? 'lunge', range: o.range ?? 22, minRange: o.minRange, windup: o.windup, recover: o.recover ?? 600, cooldown: o.cooldown, weight: o.weight,
    tell(e) { e.tele('line', e.x, e.y, e.atkAngle, ((o.speed ?? 160) * (o.time ?? 200)) / 1000 * 0.85 + 10, (o.hitR ?? 10) * 1.2); },
    start(e) { e.hitOnce = new Set(); RR.FX.dust(e.scene, e.x, e.y + 1, { count: 3 }); if (o.slash) RR.FX.slash(e.scene, e.x, e.y - 4, e.atkAngle, { tint: o.slashTint ?? 0xc8c0b0, scale: 0.7, offset: 6 }); },
    update(e, t) {
      const sp = (o.speed ?? 160) * (t < (o.time ?? 200) * 0.7 ? 1 : 0.4);
      e.setVelocity(Math.cos(e.atkAngle) * sp, Math.sin(e.atkAngle) * sp);
      e.contactHit(o.hitR ?? 10, e.dmg * (o.mult ?? 1), { knock: o.knock ?? 140, status: o.status });
      return t >= (o.time ?? 200);
    },
  }),
  // Several quick claw/blade swipes in front, re-aiming between swipes.
  swipes: (o) => ({
    melee: true, name: o.name ?? 'swipes', range: o.range ?? 18, windup: o.windup, recover: o.recover ?? 550, cooldown: o.cooldown, weight: o.weight,
    tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad(60), (o.reach ?? 20) + 2); },
    start(e) { e.swipeN = 0; },
    update(e, t) {
      const gap = o.gap ?? 200;
      e.setVelocity(Math.cos(e.atkAngle) * 40, Math.sin(e.atkAngle) * 40);
      if (e.swipeN < (o.count ?? 2) && t >= e.swipeN * gap) {
        e.atkAngle = angTo(e, e.target);
        RR.FX.slash(e.scene, e.x, e.y - 4, e.atkAngle, { tint: o.tint ?? 0xb04040, scale: 0.65, flip: e.swipeN % 2 === 1, offset: 6 });
        e.arcHit(o.reach ?? 20, 60, e.dmg * (o.mult ?? 1), { knock: 90, status: o.status });
        e.swipeN++;
      }
      return t >= (o.count ?? 2) * gap;
    },
  }),
  // One wide, heavy swing (overhead cleave / sweep).
  sweep: (o) => ({
    melee: true, name: o.name ?? 'sweep', range: o.range ?? 22, windup: o.windup ?? 620, recover: o.recover ?? 700, cooldown: o.cooldown ?? 1800, weight: o.weight,
    tell(e) { e.tele('arc', e.x, e.y, e.atkAngle, Phaser.Math.DegToRad((o.arc ?? 140) / 2), (o.reach ?? 24) + 2); },
    start(e) {
      e.setVelocity(Math.cos(e.atkAngle) * 50, Math.sin(e.atkAngle) * 50);
      RR.FX.slash(e.scene, e.x, e.y - 5, e.atkAngle, { tint: o.tint ?? 0xd8d0c0, scale: o.fxScale ?? 1.1, offset: 8 });
      if (e.arcHit(o.reach ?? 24, (o.arc ?? 140) / 2, e.dmg * (o.mult ?? 1.3), { knock: o.knock ?? 200, status: o.status })) RR.FX.shake(e.scene, 0.003, 100);
    },
    update(e, t) { e.body.velocity.scale(0.85); return t >= 140; },
  }),
  // Jump onto a spot marked when the windup starts; hurts on landing.
  leap: (o) => ({
    melee: true, name: o.name ?? 'leap', range: o.range ?? 50, minRange: o.minRange ?? 0, windup: o.windup, recover: o.recover ?? 700, cooldown: o.cooldown, weight: o.weight, lock: true,
    tell(e) {
      const d = e.target ? Math.min(o.maxDist ?? 70, Phaser.Math.Distance.Between(e.x, e.y, e.target.x, e.target.y)) : 30;
      e.leapDist = d;
      e.tele('circle', e.x + Math.cos(e.atkAngle) * d, e.y + Math.sin(e.atkAngle) * d, (o.hitR ?? 13) + 2, e.curAttack.windupMs + (o.time ?? 320)).persist = true;
    },
    start(e) {
      e.leapSpeed = (e.leapDist ?? 30) / ((o.time ?? 320) / 1000);
      e.scene.tweens.add({ targets: e, scaleX: e.baseScale * 1.35, scaleY: e.baseScale * 1.35, duration: (o.time ?? 320) / 2, yoyo: true, ease: 'Sine.out' });
      e.landed = false;
    },
    update(e, t) {
      const T = o.time ?? 320;
      if (t < T) e.setVelocity(Math.cos(e.atkAngle) * e.leapSpeed, Math.sin(e.atkAngle) * e.leapSpeed);
      else if (!e.landed) {
        e.landed = true;
        e.setVelocity(0, 0);
        e.setScale(e.baseScale);
        RR.FX.dust(e.scene, e.x, e.y + 1, { count: 5, speed: 26 });
        e.areaHit(e.x, e.y, o.hitR ?? 13, e.dmg * (o.mult ?? 1), { knock: 150, status: o.status });
        if (o.slam) { RR.FX.ring(e.scene, e.x, e.y, { r0: 4, r1: (o.hitR ?? 13) + 4, color: 0xd8cdb4, ms: 240 }); RR.FX.shake(e.scene, 0.004, 140); }
      }
      return t >= T + 60;
    },
  }),
  // Fire a projectile (or a fan) at the target; the lanes are telegraphed.
  cast: (o) => ({
    name: o.name ?? 'cast', range: o.range ?? 120, minRange: o.minRange, windup: o.windup, recover: o.recover ?? 900, cooldown: o.cooldown, weight: o.weight,
    tell(e) {
      e.castFx = RR.FX.burst(e.scene, e.x, e.y - 8, 'fx/spark', { count: 8, speed: 16, life: 500, tint: o.tint ?? 0xa860e0, blend: Phaser.BlendModes.ADD });
      const n = (o.count ?? 1) + (e.elite ? 2 : 0);
      for (let i = 0; i < n; i++) e.tele('line', e.x, e.y - 3, e.atkAngle + (i - (n - 1) / 2) * (o.spread ?? 0.28), 70, 5);
    },
    start(e) {
      const n = (o.count ?? 1) + (e.elite ? 2 : 0);
      for (let i = 0; i < n; i++) e.shoot(e.atkAngle + (i - (n - 1) / 2) * (o.spread ?? 0.28), o);
    },
    update: () => true,
  }),
  // A rapid volley: `count` shots, `gap` ms apart, each re-aimed at the target.
  volley: (o) => ({
    name: o.name ?? 'volley', range: o.range ?? 120, minRange: o.minRange, windup: o.windup ?? 600, recover: o.recover ?? 900, cooldown: o.cooldown ?? 3500, weight: o.weight,
    tell(e) { e.tele('line', e.x, e.y - 3, e.atkAngle, 80, 8); RR.FX.burst(e.scene, e.x, e.y - 8, 'fx/spark', { count: 6, speed: 14, life: 400, tint: o.tint ?? 0xa860e0, blend: Phaser.BlendModes.ADD }); },
    start(e) { e.volN = 0; },
    update(e, t) {
      const n = (o.count ?? 3) + (e.elite ? 1 : 0), gap = o.gap ?? 160;
      if (e.volN < n && t >= e.volN * gap) { e.shoot(angTo(e, e.target) + Phaser.Math.FloatBetween(-0.08, 0.08), o); e.volN++; }
      return t >= n * gap;
    },
  }),
  // Ground slam: a marked circle in front, then a shockwave (optionally bone/ember shards outward).
  slam: (o) => ({
    melee: true, name: o.name ?? 'slam', range: o.range ?? 28, windup: o.windup ?? 750, recover: o.recover ?? 850, cooldown: o.cooldown ?? 2500, weight: o.weight, lock: true,
    tell(e) {
      e.slamAt = { x: e.x + Math.cos(e.atkAngle) * (o.offset ?? 10), y: e.y + Math.sin(e.atkAngle) * (o.offset ?? 10) };
      e.tele('circle', e.slamAt.x, e.slamAt.y, o.r ?? 22, e.curAttack.windupMs);
      e.scene.tweens.add({ targets: e, scaleY: e.baseScale * 1.12, duration: e.curAttack.windupMs * 0.8 });
    },
    start(e) {
      const { x, y } = e.slamAt;
      e.setScale(e.baseScale);
      RR.playOnce(e.scene, 'fx/shockwave', x, y, { fps: 16, scale: (o.r ?? 22) / 24, depth: 5 });
      RR.FX.dust(e.scene, x, y, { count: 8, speed: 40 });
      RR.FX.shake(e.scene, 0.005, 180);
      e.areaHit(x, y, o.r ?? 22, e.dmg * (o.mult ?? 1.4), { knock: o.knock ?? 220, status: o.status });
      const n = o.shards ?? 0;
      for (let i = 0; i < n; i++) {
        e.shoot((i / n) * Math.PI * 2, { key: o.shardKey ?? 'fx/bone_shard', speed: 85, mult: 0.45, life: 1200, tint: o.shardTint, burstKey: 'fx/bone_chip', burstTint: 0xd8cdb4 }, x, y - 4);
      }
    },
    update: (e, t) => t > 160,
  }),
  // Straight charge with a long lane telegraph; stops early at walls.
  charge: (o) => ({
    melee: true, name: o.name ?? 'charge', range: o.range ?? 130, minRange: o.minRange ?? 40, windup: o.windup ?? 650, recover: o.recover ?? 900, cooldown: o.cooldown ?? 4000, weight: o.weight,
    tell(e) { e.tele('line', e.x, e.y, e.atkAngle, ((o.speed ?? 230) * (o.time ?? 450)) / 1000, o.width ?? 14); },
    start(e) { e.hitOnce = new Set(); },
    update(e, t) {
      const T = o.time ?? 450, sp = t < T ? o.speed ?? 230 : 50;
      e.setVelocity(Math.cos(e.atkAngle) * sp, Math.sin(e.atkAngle) * sp);
      if (Math.floor(t / 50) !== e._ai) { e._ai = Math.floor(t / 50); RR.FX.afterimage(e, { alpha: 0.35, tint: o.tint ?? 0xff5040 }); }
      e.contactHit(o.hitR ?? 12, e.dmg * (o.mult ?? 1.2), { knock: o.knock ?? 260, status: o.status });
      const blocked = e.body.blocked; // hit a wall: stop and stagger briefly
      if (t > 80 && t < T && (blocked.left || blocked.right || blocked.up || blocked.down)) { RR.FX.dust(e.scene, e.x, e.y, { count: 6, speed: 30 }); RR.FX.shake(e.scene, 0.003, 120); return true; }
      return t >= T + 80;
    },
  }),
  // Lob something onto a marked spot (acid, an anchor): lands after `flight` ms, hits the area and may leave a hazard.
  lob: (o) => ({
    name: o.name ?? 'lob', range: o.range ?? 110, minRange: o.minRange ?? 20, windup: o.windup ?? 600, recover: o.recover ?? 800, cooldown: o.cooldown ?? 3000, weight: o.weight, lock: true,
    tell(e) {
      const t = e.target;
      const d = t ? Math.min(o.range ?? 110, Phaser.Math.Distance.Between(e.x, e.y, t.x, t.y)) : 40;
      e.lobAt = { x: e.x + Math.cos(e.atkAngle) * d, y: e.y + Math.sin(e.atkAngle) * d };
      e.tele('circle', e.lobAt.x, e.lobAt.y, o.r ?? 14, e.curAttack.windupMs + (o.flight ?? 450)).persist = true;
    },
    start(e) {
      const scene = e.scene, to = e.lobAt, from = { x: e.x, y: e.y - 8 };
      const s = scene.add.sprite(from.x, from.y, RR.FX.key(scene, o.key ?? 'fx/web_glob')).setDepth(e.y + 40);
      if (o.tint) s.setTint(o.tint);
      if (o.scale) s.setScale(o.scale);
      const p = { t: 0 };
      scene.tweens.add({
        targets: p, t: 1, duration: o.flight ?? 450,
        onUpdate: () => { if (!s.active) return; s.setPosition(from.x + (to.x - from.x) * p.t, from.y + (to.y - from.y) * p.t - Math.sin(p.t * Math.PI) * (o.arcH ?? 22)); s.rotation += o.spin ? 0.3 : 0; },
        onComplete: () => {
          s.destroy();
          if (!e.scene || !RR.FX.alive(scene)) return;
          RR.FX.burst(scene, to.x, to.y, 'fx/spark', { count: 6, speed: 40, tint: o.burstTint ?? 0xd8d0c0 });
          e.areaHit(to.x, to.y, o.r ?? 14, e.dmg * (o.mult ?? 1), { knock: o.knock ?? 120, status: o.status });
          if (o.hazard && openAt(scene, to.x, to.y)) RR.Combat.hazard(scene, to.x, to.y, { r: (o.r ?? 14) - 2, life: o.hazardLife ?? 3500, dmg: e.dmg * 0.25, tick: 500, owner: e, status: o.status, key: o.hazard, scorch: false });
          if (o.onLand) o.onLand(e, to.x, to.y);
        },
      });
    },
    update: (e, t) => t > 120,
  }),
  // Area denial: mark spots around the target, then they erupt into lasting hazards (fire, acid, frost).
  zone: (o) => ({
    name: o.name ?? 'zone', range: o.range ?? 120, windup: o.windup ?? 800, recover: o.recover ?? 900, cooldown: o.cooldown ?? 6000, weight: o.weight, lock: true,
    tell(e) {
      const t = e.target || e;
      e.zoneAt = [];
      for (let i = 0; i < (o.count ?? 3); i++) {
        const a = Math.random() * Math.PI * 2, d = i === 0 ? 0 : 14 + Math.random() * 14;
        const p = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d * 0.8 };
        if (!openAt(e.scene, p.x, p.y)) continue;
        e.zoneAt.push(p);
        e.tele('circle', p.x, p.y, o.r ?? 10, e.curAttack.windupMs);
      }
    },
    start(e) {
      (e.zoneAt || []).forEach((p) => {
        RR.Combat.hazard(e.scene, p.x, p.y, { r: o.r ?? 10, life: o.life ?? 3500, dmg: e.dmg * (o.mult ?? 0.3), tick: 450, owner: e, status: o.status, key: o.key, scorch: o.key ? false : undefined });
        if (o.burst) RR.playOnce(e.scene, o.burst, p.x, p.y - 6, { fps: 14, depth: p.y + 2, scale: 0.6, blend: Phaser.BlendModes.ADD });
      });
    },
    update: (e, t) => t > 120,
  }),
  // Burst around itself (frost nova, screech).
  nova: (o) => ({
    melee: true, name: o.name ?? 'nova', range: o.range ?? 20, windup: o.windup ?? 700, recover: o.recover ?? 800, cooldown: o.cooldown ?? 5000, weight: o.weight,
    tell(e) { e.tele('circle', e.x, e.y, o.r ?? 24, e.curAttack.windupMs, o.teleColor ? { color: o.teleColor } : undefined); },
    start(e) {
      RR.FX.ring(e.scene, e.x, e.y, { r0: 4, r1: o.r ?? 24, color: o.tint ?? 0xa8dcff, ms: 300, width: 2 });
      RR.FX.burst(e.scene, e.x, e.y - 4, o.particle ?? 'fx/snow', { count: 14, speed: 70, life: 450, tint: o.tint });
      e.areaHit(e.x, e.y, o.r ?? 24, e.dmg * (o.mult ?? 1), { knock: o.knock ?? 160, status: o.status });
      const n = o.shards ?? 0;
      for (let i = 0; i < n; i++) e.shoot((i / n) * Math.PI * 2, { key: o.shardKey ?? 'fx/shadow_bolt', speed: o.shardSpeed ?? 70, mult: 0.5, life: 1000, tint: o.tint, burstTint: o.tint });
    },
    update: (e, t) => t > 150,
  }),
  // Raise helpers from portals (capped). opts: {type, count, max}
  summon: (o) => ({
    name: o.name ?? 'summon', range: o.range ?? 160, windup: o.windup ?? 900, recover: o.recover ?? 700, cooldown: o.cooldown ?? 10000, weight: o.weight ?? 1,
    can: (e) => e.liveSummons().length < (o.max ?? 2),
    tell(e) {
      e.summonAt = [];
      for (let i = 0; i < (o.count ?? 1); i++) {
        const a = Math.random() * Math.PI * 2;
        const p = { x: e.x + Math.cos(a) * 22, y: e.y + Math.sin(a) * 16 };
        if (!openAt(e.scene, p.x, p.y)) continue;
        e.summonAt.push(p);
        RR.playOnce(e.scene, 'fx/shadow_portal', p.x, p.y - 4, { fps: 6 / (e.curAttack.windupMs / 1000), depth: p.y - 1, tint: o.portalTint });
      }
    },
    start(e) {
      (e.summonAt || []).forEach((p) => {
        const s = RR.spawnEnemy(e.scene, o.type ?? 'skeleton', p.x, p.y, { noLoot: true, summoned: true, tier: e.tier, danger: e.danger, small: o.small });
        if (!s) return;
        s.target = e.target; s.setState('chase'); s.home = { x: e.home.x, y: e.home.y };
        RR.FX.burst(e.scene, p.x, p.y - 4, 'fx/spark', { count: 8, speed: 30, tint: o.portalTint ?? 0x6a2aa0, blend: Phaser.BlendModes.ADD });
        e.summons.push(s);
      });
    },
    update: (e, t) => t > 200,
  }),
  // Rally: nearby kin of the same type join the fight and speed up for a while.
  howl: (o) => ({
    name: 'howl', range: o.range ?? 90, windup: o.windup ?? 500, recover: o.recover ?? 400, cooldown: o.cooldown ?? 12000, weight: o.weight ?? 0.6,
    tell(e) { RR.FX.ring(e.scene, e.x, e.y - 4, { r0: 2, r1: 16, color: 0xd04030, ms: e.curAttack.windupMs }); },
    start(e) {
      RR.FX.ring(e.scene, e.x, e.y, { r0: 6, r1: 70, color: 0xd04030, ms: 500 });
      RR.Combat.enemiesNear(e.scene, e.x, e.y, 90).forEach((k) => {
        if (k.type !== e.type || k.ally !== e.ally) return;
        k.target = e.target; if (k.state === 'idle' || k.state === 'wander') k.setState('chase');
        k.hasteUntil = e.scene.time.now + (o.time ?? 4000);
      });
    },
    update: (e, t) => t > 100,
  }),
};
}

RR.Enemy = class extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, type, opts = {}) {
    const def = RR.ENEMY_TYPES[type];
    super(scene, x, y, scene.textures.exists(def.tex) ? def.tex : 'enemies/skeleton_walk', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.enemies?.add(this);
    this.def = def;
    this.type = type;
    this.opts = opts;
    this.ally = !!opts.ally;
    this.elite = (!!opts.elite || !!def.alwaysElite) && !def.boss;
    this.boss = !!def.boss;
    this.small = !!opts.small;
    this.big = this.boss || this.elite || !!def.big;
    this.statuses = {};
    this.dead = false;
    this.home = { x, y };
    this.tier = opts.tier ?? RR.tierAt(scene, x, y);
    this.ngPlus = RR.Progress?.ngPlus || 0;
    this.danger = opts.danger ?? (opts.tier != null ? opts.tier : RR.dangerAt(scene, x, y));
    this.power = this.danger + this.ngPlus;
    const D = RR.Difficulty?.def || { hp: 1, dmg: 1, boss: 1, cd: 1 };
    this.cdMul = D.cd;
    const pace = def.pace ?? (def.boss ? RR.BOSS_PACE_OF[type] ?? 'duelist' : null);
    this.pace = typeof pace === 'string' ? RR.BOSS_PACE[pace] : pace;
    this.burstN = 0; this.chainN = 0;
    const hpMul = RR.tierScale('hp', this.power) * D.hp * (this.boss ? D.boss : 1), dmgMul = RR.tierScale('dmg', this.power) * D.dmg;
    const em = this.elite ? def.eliteMul ?? 1 : 1;
    this.maxHp = Math.round(def.hp * (this.elite && !def.alwaysElite ? 2.2 : 1) * (this.small ? 0.35 : 1) * em * hpMul);
    this.hp = this.maxHp;
    this.dmg = def.dmg * (this.elite ? 1.35 : 1) * (this.small ? 0.6 : 1) * dmgMul;
    this.armor = def.armor || 0;
    this.speed = def.speed * (this.elite ? 1.1 : 1) * (this.small ? 1.2 : 1);
    this.maxPoise = (def.poise ?? 10) * (this.elite ? 2 : 1) * hpMul;
    this.poise = this.maxPoise;
    this.lastHitAt = -1e9;
    this.hitRadius = def.hitRadius ?? 5;
    this.baseScale = (def.scale ?? 1) * (this.elite && !def.alwaysElite ? 1.25 : 1) * (this.small ? 0.65 : 1);
    this.setScale(this.baseScale);
    this.baseAlpha = def.baseAlpha ?? 1;
    this.setAlpha(this.baseAlpha);
    this.setOrigin(0.5, def.originY ?? 0.75);
    const [bw, bh, bx, by] = def.body || [8, 5, 4, 11];
    this.body.setSize(bw, bh).setOffset(bx, by);
    this.setCollideWorldBounds(true);
    this.attacks = def.attacks.map((a) => ({ ...a, readyAt: 0 }));
    this.summons = [];
    this.state = 'idle';
    this.stateT = 0;
    this.thinkAt = 0;
    this.kbUntil = 0;
    this.facing = 1;
    if (def.shadow) this.shadow = scene.add.image(x, y, RR.FX.key(scene, 'fx/shadow_blob', 'fx/ash')).setDepth(4).setScale(def.boss ? 2 : 1);
    if (scene.anims.exists(this.texture.key)) this.play({ key: this.texture.key, startFrame: Phaser.Math.Between(0, RR.frameCount(this.texture) - 1) });
    this.displayName = def.name;
    RR.Traits?.attach(this, opts);
    this.refreshTint();
  }

  // ---------------------------------------------------------------- look
  refreshTint() {
    if (!this.active) return;
    const s = this.statuses || {};
    let t = null;
    if (s.freeze) t = RR.STATUS.freeze.tint;
    else if (s.chill) t = RR.STATUS.chill.tint;
    else if (s.poison) t = RR.STATUS.poison.tint;
    else if (s.burn) t = s.burn.color === RR.STATUS.burn.color ? RR.STATUS.burn.tint : 0xa0c4ff;
    else if (s.bleed) t = RR.STATUS.bleed.tint;
    else if (s.slow) t = RR.STATUS.slow.tint;
    else if (this.windupTint) t = 0xff7070;
    else if (this.ally) t = 0x8ee08e;
    else if (this.elite && !this.def.alwaysElite) t = this.traitTint ?? this.def.eliteTint ?? 0xe09a9a;
    else if (this.def.tint) t = this.def.tint;
    if (t === null) this.clearTint(); else this.setTint(t);
  }

  isInvulnerable() { return this.dead || this.state === 'return' || !!this.invuln; }

  // ---------------------------------------------------------------- damage
  damage(n) { return RR.Combat.hit(null, this, { dmg: n, crit: false }); }

  // Staggered foes take extra damage; types may guard (shields) with def.guard(e, dmg, ctx, angle).
  modifyIncoming(dmg, ctx, ang) {
    if (this.staggered && this.state === 'hurt') dmg *= 1.3;
    if (this.def.guard) dmg = this.def.guard(this, dmg, ctx, ang);
    if (this.traits) dmg = RR.Traits.incoming(this, dmg, ctx, ang);
    return dmg;
  }

  onDamaged(dmg, ctx) {
    if (ctx.attacker && ctx.attacker.active && RR.Combat.isHostilePair(this, ctx.attacker)) this.target = ctx.attacker;
    if (this.state === 'idle' || this.state === 'wander') { this.setState('chase'); if (this.pack) RR.Packs.alarm(this); }
    this.lastHitAt = this.scene.time.now;
    if (ctx.blocked || this.hp <= 0) return;
    this.poise -= dmg * (ctx.heavy ? 2 : 1) * (ctx.combo >= 3 ? 1.5 : 1) * (ctx.poiseMul || 1) * (ctx.kind === 'hazard' ? 0.3 : 1);
    if (this.poise <= 0 && this.canStagger()) this.stagger(ctx);
  }

  canStagger() { return !this.dead && !this.invuln && this.state !== 'hurt' && (this.boss || this.state !== 'attack'); }

  // Poise broken: interrupt any windup and reel. Big foes reel longer, show "STAGGER" and take +30% meanwhile.
  stagger(ctx) {
    this.poise = this.maxPoise;
    this.endWindup();
    this.setVelocity(0, 0);
    this.staggered = this.big;
    this.staggerMs = this.def.staggerMs ?? (this.big ? 900 : ctx?.heavy ? 380 : 260);
    this.setState('hurt');
    if (this.big) {
      RR.FX.callout(this.scene, this.x, this.y - (this.displayHeight || 16) * 0.9, 'STAGGER', 0xffd34a);
      RR.FX.ring(this.scene, this.x, this.y, { r0: 4, r1: 18 * this.baseScale, color: 0xffd34a, ms: 300 });
    }
    RR.bus.emit('enemy:stagger', { enemy: this, big: this.big });
  }

  knockback(ang, force) {
    const f = force * (this.def.knockMul ?? 1) * (this.elite ? 0.6 : 1);
    if (f < 10 || !this.body) return;
    this.kbVel = { x: Math.cos(ang) * f, y: Math.sin(ang) * f };
    this.kbUntil = this.scene.time.now + 130;
  }

  die(byPlayer) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    const scene = this.scene, x = this.x, y = this.y;
    this.endWindup();
    this.setState('dead');
    this.setVelocity(0, 0);
    this.body.enable = false;
    RR.Combat.clearAllStatuses(this);
    this.anims.stop();
    this.bars?.destroy(); this.bars = null;
    const fx = this.def.deathFx || 'bones';
    if (fx === 'bones') RR.FX.boneChips(scene, x, y - 5, { count: this.boss ? 30 : 12 });
    if (fx === 'blood') { RR.FX.blood(scene, x, y - 4, -Math.PI / 2, { count: 12 }); RR.FX.decal(scene, x, y + 1, 'fx/blood_splat', { tint: this.def.bloodTint, alpha: 0.8 }); }
    if (fx === 'slime') { RR.FX.burst(scene, x, y - 3, 'fx/blood', { count: 12, speed: 70, gravity: 120, tint: 0x6a9a3a }); RR.FX.decal(scene, x, y + 1, 'fx/blood_splat', { tint: 0x6a9a3a, alpha: 0.7 }); }
    if (fx === 'frost') RR.FX.burst(scene, x, y - 5, 'fx/snow', { count: 16, speed: 60, life: 600, tint: 0xc8ecff });
    if (fx === 'smoke' || fx === 'frost' || this.boss) RR.playOnce(scene, 'fx/death_smoke', x, y - 6, { fps: 14, depth: y + 2, scale: this.boss ? 1.6 : 0.8 });
    RR.bus.emit('enemy:killed', { enemy: this, type: this.type, x, y, scene, byPlayer: !!byPlayer, elite: this.elite, noLoot: !!(this.opts.noLoot || this.ally) });
    // Loot is dropped by ITEMS from enemy:killed (bosses add guaranteed story drops themselves).
    this.def.onDeath?.(this);
    if (this.traits) RR.Traits.died(this);
    if (this.pack) RR.Packs.fallen(this);
    // Collapse, then dissolve.
    this.shadow?.destroy();
    scene.tweens.add({ targets: this, scaleY: this.baseScale * 0.3, duration: 220, ease: 'Quad.in' });
    scene.tweens.add({ targets: this, alpha: 0, delay: 260, duration: 420, onComplete: () => this.destroy() });
  }

  // ---------------------------------------------------------------- hit helpers
  foes(x, y, r) { return RR.Combat.foesOf(this, x, y, r); }

  contactHit(r, dmg, opts) {
    const cx = this.x + Math.cos(this.atkAngle) * 5, cy = this.y + Math.sin(this.atkAngle) * 5;
    for (const f of this.foes(cx, cy, r)) {
      if (this.hitOnce?.has(f)) continue;
      this.hitOnce?.add(f);
      RR.Combat.hit(this, f, { dmg, ...opts });
    }
  }

  // halfDeg: half the arc's width, in degrees.
  arcHit(reach, halfDeg, dmg, opts) {
    const list = RR.Combat.inArc(this.foes(this.x, this.y, reach + 12), this.x, this.y, this.atkAngle, Phaser.Math.DegToRad(halfDeg), reach);
    list.forEach((f) => RR.Combat.hit(this, f, { dmg, ...opts }));
    return list.length;
  }

  areaHit(x, y, r, dmg, opts) { this.foes(x, y, r).forEach((f) => RR.Combat.hit(this, f, { dmg, ...opts })); }

  // Projectile owned by this enemy. o: {key, speed, mult, life, tint, status, knock, onHit, spin, scale, burstKey, burstTint}
  shoot(angle, o = {}, x, y) {
    const sx = x ?? this.x + Math.cos(angle) * 6, sy = y ?? this.y - 6 + Math.sin(angle) * 6;
    return RR.Combat.projectile(this.scene, sx, sy, {
      key: o.key ?? 'fx/shadow_bolt', angle, speed: o.speed ?? 75, dmg: this.dmg * (o.mult ?? 1), life: o.life ?? 2600, radius: o.radius ?? 5, owner: this,
      status: o.status, knock: o.knock, onHit: o.onHit, spin: o.spin, scale: o.scale, tint: o.ptint, burstKey: o.burstKey, burstTint: o.burstTint ?? o.tint ?? 0xa860e0,
    });
  }

  // Does this kind of foe have a ranged attack (something that fires projectiles)? Worked out once per type.
  shoots() {
    const c = RR.Enemy._shoots = RR.Enemy._shoots || {};
    if (!(this.type in c)) c[this.type] = (this.attacks || []).some((a) => ['tell', 'start', 'update', 'fire'].some((k) => typeof a[k] === 'function' && /\.shoot\(|Projectile|bolt/i.test(String(a[k]))));
    return c[this.type];
  }

  liveSummons() { this.summons = (this.summons || []).filter((s) => s.active && !s.dead); return this.summons; }

  // A telegraph tied to this enemy's windup: arcs/lines turn with the aim, all vanish when the windup ends or is interrupted.
  tele(kind, ...args) {
    if (kind === 'line' && !this.shoots()) return null; // aim lanes only for foes with projectiles
    const msAt = kind === 'circle' ? 3 : 5; // ms defaults to the windup length
    if (args[msAt] == null) args[msAt] = this.curAttack?.windupMs ?? 500;
    const g = RR.Telegraph[kind](this.scene, ...args);
    if (!g) return null;
    if (kind !== 'circle' && !this.curAttack?.lock) { g.follow = true; g.aimOff = args[2] - this.atkAngle; }
    (this.teles = this.teles || []).push(g);
    return g;
  }

  // ---------------------------------------------------------------- AI
  setState(s) { this.state = s; this.stateT = 0; }

  validTarget(t) {
    if (!t || !t.active) return false;
    if (t.isPlayer) return t.state !== 'dead' && !this.ally;
    return !t.dead && RR.Combat.isHostilePair(this, t);
  }

  // Nearest foe within aggro radius (player + allies for hostiles; hostiles for allies).
  findTarget() {
    const aggro = (this.def.aggro ?? 90) * (this.aggroMul ?? 1); // aggroMul: the ash storm (world_events.js)
    const from = this.ally && this.scene.player ? this.scene.player : this;
    let best = null, bestD = this.ally ? aggro * 1.4 : aggro;
    const consider = (t) => {
      if (!this.validTarget(t)) return;
      const d = Phaser.Math.Distance.Between(from.x, from.y, t.x, t.y);
      if (d < bestD) { best = t; bestD = d; }
    };
    if (!this.ally) { consider(this.scene.player); this.alliesHere().forEach(consider); } else this.scene.enemies.getChildren().forEach(consider);
    return best;
  }
  // The player's allies on this map, looked up a few times a second for all foes together (hundreds of them each look for a target).
  alliesHere() {
    const c = this.scene._allies = this.scene._allies || { at: -1, list: [] }, now = this.scene.time.now;
    if (now >= c.at || now < c.at - 200) {
      c.at = now + 150; c.list.length = 0;
      const all = this.scene.enemies.getChildren();
      for (let i = 0; i < all.length; i++) if (all[i].ally) c.list.push(all[i]);
    }
    return c.list;
  }

  moveToward(x, y, speed) {
    const a = Phaser.Math.Angle.Between(this.x, this.y, x, y);
    this.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
    return a;
  }

  update(time, delta) {
    if (this.dead || !this.active || !this.body) return;
    const scene = this.scene;
    this.syncAttachments();
    if (RR.FX.frozen(scene)) return;
    delta *= RR.FX.timeScale(scene);
    this.stateT += delta;
    const now = scene.time.now;
    if (this.traits) RR.Traits.update(this, now, delta);
    if (now < this.kbUntil) {
      this.setVelocity(this.kbVel.x, this.kbVel.y);
      return;
    }
    const slow = RR.Combat.slowOf(this) * (now < (this.hasteUntil || 0) ? 1.35 : 1);
    if (this.statuses.freeze && this.state !== 'attack') { this.setVelocity(0, 0); return; }
    this.think(now, delta, slow);
    this.animate();
  }

  think(now, delta, slow) {
    const def = this.def;
    const p = this.scene.player;
    // Re-pick targets a few times per second (cheap). Poise refills after a short lull.
    if (now >= this.thinkAt) {
      this.thinkAt = now + 220;
      if (now - this.lastHitAt > 2200) this.poise = this.maxPoise;
      if (!this.validTarget(this.target)) this.target = null;
      const leashFrom = this.ally && p ? p : this.home;
      if (this.target && !this.ally && Phaser.Math.Distance.Between(leashFrom.x, leashFrom.y, this.x, this.y) > (def.leash ?? 180) && ['chase', 'recover'].includes(this.state)) {
        this.target = null;
        this.setState('return');
      } else if (this.target && Phaser.Math.Distance.Between(this.x, this.y, this.target.x, this.target.y) > (def.aggro ?? 90) * 2.2) this.target = null;
      if (!this.target && this.state !== 'return') this.target = this.findTarget();
      if (this.target && (this.state === 'idle' || this.state === 'wander' || this.state === 'follow')) this.onAggro();
    }
    const spd = this.speed * slow;
    const t = this.target;
    switch (this.state) {
      case 'idle':
        this.setVelocity(0, 0);
        if (this.ally && p && Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) > 28) { this.setState('follow'); break; }
        if (this.stateT > (this.idleFor ??= Phaser.Math.Between(700, 2200))) { this.idleFor = null; this.setState('wander'); this.pickWander(); }
        break;
      case 'wander':
        this.setVelocity(this.wanderV.x * slow, this.wanderV.y * slow);
        if (this.stateT > this.wanderFor) this.setState('idle');
        break;
      case 'follow': // allies trail the player
        if (!p || Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) < 20) { this.setState('idle'); break; }
        this.moveToward(p.x, p.y, Math.max(spd, 70));
        break;
      case 'return': {
        const d = Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y);
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5 * (delta / 1000));
        if (d < 6 || this.stateT > 6000) { this.setVelocity(0, 0); this.setState('idle'); if (this.stateT > 6000) this.setPosition(this.home.x, this.home.y); }
        else this.moveToward(this.home.x, this.home.y, spd * 1.3);
        break;
      }
      case 'chase': {
        if (!t) { this.setState(this.ally ? 'follow' : 'idle'); break; }
        const d = Phaser.Math.Distance.Between(this.x, this.y, t.x, t.y);
        if (this.pack && RR.Packs.drive(this, t, d, spd, now)) break; // falter, flee, or wait for a turn to strike
        const atk = this.pickAttack(d, now);
        if (atk) { if (!this.pack || RR.Packs.mayStrike(this, atk, now)) this.startWindup(atk); break; }
        this.chaseMove(t, d, spd, now);
        break;
      }
      case 'windup': {
        this.setVelocity(0, 0);
        const a = this.curAttack;
        // Track the target until the last 120 ms, then lock (fair to dodge). Telegraphs turn with the aim.
        if (t && !a.lock && this.stateT < a.windupMs - 120) {
          this.atkAngle = Phaser.Math.Angle.Between(this.x, this.y, t.x, t.y);
          this.teles?.forEach((g) => { if (g.follow && g.active) { g.setRotation(this.atkAngle + g.aimOff); g.fill?.setRotation(this.atkAngle + g.aimOff); } });
        }
        this.facing = Math.cos(this.atkAngle) < 0 ? -1 : 1;
        if (this.stateT >= a.windupMs) {
          this.endWindup(false);
          this.setState('attack');
          a.start?.(this);
        }
        break;
      }
      case 'attack': {
        const a = this.curAttack;
        if (a.update(this, this.stateT, delta)) {
          this.setVelocity(0, 0);
          a.readyAt = now + (a.cooldown ?? 0) * (this.cdMul || 1);
          this.recoverMs = this.paceRecover(a);
          this.recoverFor = a;
          this.setState('recover');
        }
        break;
      }
      case 'recover':
        this.body.velocity.scale(0.8);
        if (this.stateT >= (this.recoverFor === this.curAttack && this.recoverMs != null ? this.recoverMs : this.curAttack?.recover ?? 600)) this.setState('chase');
        break;
      case 'hurt':
        this.body.velocity.scale(0.8);
        if (this.stateT >= (this.staggerMs || 200)) { this.staggered = false; this.staggerMs = 0; this.setState('chase'); }
        break;
    }
  }

  onAggro() {
    this.setState('chase');
    if (!this.ally) RR.FX.burst(this.scene, this.x, this.y - 14, 'fx/spark', { count: 3, speed: 12, life: 300, tint: 0xff4030 });
    if (this.pack) RR.Packs.alarm(this);
  }

  pickWander() {
    const a = Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y) > 40
      ? Phaser.Math.Angle.Between(this.x, this.y, this.home.x, this.home.y) + Phaser.Math.FloatBetween(-0.5, 0.5)
      : Math.random() * Math.PI * 2;
    const s = this.speed * 0.45;
    this.wanderV = { x: Math.cos(a) * s, y: Math.sin(a) * s };
    this.wanderFor = Phaser.Math.Between(600, 1600);
  }

  // Pacing: a multiplier for windups / pauses, smaller as a paced boss weakens.
  paceMul(k) {
    const P = this.pace;
    if (!P) return 1;
    const f = this.maxHp ? this.hp / this.maxHp : 1, rage = f < 0.5 ? 1 - (1 - P.rage) * (1 - f / 0.5) : 1;
    return (P[k] ?? 1) * rage;
  }
  paceRecover(a) {
    const P = this.pace;
    let rec = (a.recover ?? 600) * this.paceMul('recover');
    if (!P) return rec;
    this.burstN++;
    if (P.burst && this.burstN >= P.burst) { this.burstN = 0; this.chainN = 0; rec += P.rest * this.paceMul('recover'); this.breathe(rec); }
    else if (P.chain && this.chainN < (P.chainMax ?? 2) && Math.random() < P.chain * (this.hp < this.maxHp * 0.5 ? 1.4 : 1)) { this.chainN++; rec = 130; }
    else this.chainN = 0;
    return rec;
  }
  // The opening after a burst: the boss sags and pants. Hit it now.
  breathe(ms) {
    if (!this.scene || this.dead) return;
    this.scene.tweens.add({ targets: this, scaleY: this.baseScale * 0.9, duration: 220, yoyo: true, repeat: Math.max(0, Math.floor(ms / 520) - 1), onComplete: () => this.active && this.setScale(this.baseScale) });
    RR.FX.dust(this.scene, this.x, this.y, { count: 6, speed: 18 });
    RR.bus.emit('boss:breathe', { enemy: this, ms });
  }

  // Default chase: straight at the target. Types may override with def.chase(e, t, d, spd, now).
  chaseMove(t, d, spd, now) {
    if (this.pack && RR.Packs.form(this, t, d, spd, now)) return; // a place in the group's formation
    if (this.def.chase) { this.def.chase(this, t, d, spd, now); return; }
    if (this.pace?.kite && d < this.pace.kite) { const a = Phaser.Math.Angle.Between(t.x, t.y, this.x, this.y); this.setVelocity(Math.cos(a) * spd * 0.9, Math.sin(a) * spd * 0.9); return; }
    if (d > 8) this.moveToward(t.x, t.y, spd); else this.setVelocity(0, 0);
  }

  pickAttack(d, now) {
    // Runs every frame for every chasing foe, so it allocates nothing: a weighted pick in one pass.
    let total = 0, pick = null;
    for (let i = 0; i < this.attacks.length; i++) {
      const a = this.attacks[i];
      if (now < a.readyAt || d > a.range || d < (a.minRange ?? 0) || (a.can && !a.can(this, d))) continue;
      const w = a.weight ?? 1;
      total += w;
      if (!pick || Math.random() * total < w) pick = a;
    }
    return pick;
  }

  // The readable tell: freeze, squash, red eyes, red tint, a floor telegraph, enemy:windup.
  startWindup(a) {
    this.curAttack = a;
    a.windupMs = (a.windup ?? this.def.windup ?? 450) * (this.windupMul ?? 1);
    if (this.pace) a.windupMs = Math.max(260, a.windupMs * this.paceMul('windup'));
    this.atkAngle = this.target ? Phaser.Math.Angle.Between(this.x, this.y, this.target.x, this.target.y) : 0;
    this.setState('windup');
    this.setVelocity(0, 0);
    this.anims.pause();
    this.windupTint = true;
    this.refreshTint();
    const scene = this.scene;
    if (scene.textures.exists('fx/eye_flash')) {
      const [ex, ey] = this.def.eye || [0, -9];
      this.eye = scene.add.image(this.x + ex * this.facing * this.baseScale, this.y + ey * this.baseScale, 'fx/eye_flash').setDepth(this.y + 2).setBlendMode(Phaser.BlendModes.ADD);
      this.eyeOff = [ex, ey];
      scene.tweens.add({ targets: this.eye, alpha: { from: 1, to: 0.3 }, duration: 110, yoyo: true, repeat: -1 });
    }
    this.squashTw = scene.tweens.add({
      targets: this, scaleX: this.baseScale * 1.14, scaleY: this.baseScale * 0.84, duration: Math.min(260, a.windupMs * 0.6), ease: 'Quad.out',
    });
    a.tell?.(this);
    RR.bus.emit('enemy:windup', { enemy: this, attack: a.name || null });
  }

  // interrupted (default): every telegraph goes. A normal windup end keeps `persist` markers (landing spots).
  endWindup(interrupted = true) {
    if (this.squashTw) { this.squashTw.stop(); this.squashTw = null; if (!this.dead) this.setScale(this.baseScale); }
    this.eye?.destroy(); this.eye = null;
    this.castFx = null;
    this.teles?.forEach((g) => g.active && (interrupted || !g.persist) && g.kill());
    this.teles = null;
    if (this.windupTint) { this.windupTint = false; this.refreshTint(); }
    if (this.anims?.isPaused && !this.statuses?.freeze) this.anims.resume();
  }

  animate() {
    const v = this.body.velocity;
    const moving = v.lengthSq() > 16;
    const key = this.texture.key;
    if (this.state === 'windup' || this.statuses.freeze) { /* hold pose */ } else if (moving || this.def.alwaysAnimate) { if (!this.anims.isPlaying && this.scene.anims.exists(key)) this.play(key, true); } else this.anims.stop();
    if (this.state === 'chase' || this.state === 'attack' || this.state === 'windup') {
      const fx = this.state === 'chase' && this.target ? this.target.x - this.x : Math.cos(this.atkAngle || 0);
      if (Math.abs(fx) > 1 || this.state !== 'chase') this.facing = fx < 0 ? -1 : 1;
    } else if (Math.abs(v.x) > 2) this.facing = v.x < 0 ? -1 : 1;
    this.setFlipX(this.def.faceLeft ? this.facing > 0 : this.facing < 0);
  }

  // Elites and big foes show a small HP + poise bar after being hit; bosses show only poise (the HUD has their HP).
  drawBars() {
    const now = this.scene.time.now;
    const show = this.big && !this.ally && (this.boss ? this.engaged : now - this.lastHitAt < 5000);
    if (!show) { if (this.bars) this.bars.setVisible(false); return; }
    if (!this.bars) this.bars = this.scene.add.graphics();
    const g = this.bars, w = this.boss ? 30 : 16;
    const x = Math.round(this.x - w / 2), y = Math.round(this.y - this.displayHeight * this.originY - 5);
    const hp = this.hp / this.maxHp, po = Phaser.Math.Clamp(this.poise / this.maxPoise, 0, 1);
    const key = `${x},${y},${Math.round(hp * w)},${Math.round(po * w)},${this.state === 'hurt'}`;
    g.setVisible(true).setDepth(this.y + 70);
    if (key === this._barKey) return;
    this._barKey = key;
    g.clear();
    g.fillStyle(0x0d0a10, 0.85).fillRect(x - 1, y - 1, w + 2, this.boss ? 3 : 5);
    let py = y;
    if (!this.boss) { g.fillStyle(0x9a1c18, 1).fillRect(x, y, Math.round(hp * w), 2); py = y + 2; }
    // poise drains as you land hits; it flashes white while staggered
    g.fillStyle(this.state === 'hurt' && this.staggered ? 0xffffff : 0xd8a030, 1).fillRect(x, py, Math.round(po * w), 1);
  }

  syncAttachments() {
    const bob = this.def.float ? Math.sin(this.scene.time.now / 260 + this.home.x) * 2 : 0;
    this.shadow?.setPosition(Math.round(this.x), Math.round(this.y + 2 + (this.def.float ? 4 : 0)));
    if (this.def.float && this._bob !== Math.round(bob)) {
      // Raise the sprite without moving the physics body (shift origin and body offset together).
      const d = Math.round(bob) - (this._bob || 0);
      this._bob = Math.round(bob);
      this.setDisplayOrigin(this.displayOriginX, this.displayOriginY + d);
      this.body.setOffset(this.body.offset.x, this.body.offset.y + d);
    }
    if (this.eye) this.eye.setPosition(Math.round(this.x + this.eyeOff[0] * this.facing * this.baseScale), Math.round(this.y + this.eyeOff[1] * this.baseScale));
    this.setDepth(this.y);
    if (this.big) this.drawBars();
  }

  preDestroy() {
    this.dead = true;
    this.shadow?.destroy();
    this.eye?.destroy();
    this.bars?.destroy();
    this.squashTw?.stop();
    this.teles?.forEach((g) => g.active && g.kill());
    Object.values(this.statuses || {}).forEach((s) => s.emitter?.destroy());
    if (this.traits) RR.Traits.clear(this);
    this.onRemoved?.();
    super.preDestroy?.();
  }
};

RR.spawnEnemy = (scene, type, x, y, opts = {}) => {
  const def = RR.ENEMY_TYPES[type];
  if (!def) { console.warn('unknown enemy type', type); return null; }
  const Cls = def.cls ? def.cls() : RR.Enemy;
  return new Cls(scene, x, y, type, opts);
};

// Map spawners remember what they spawned so bonfires/death can respawn the world.
RR.mapSpawner = (type) => (scene, s) => {
  scene._enemySpawns = scene._enemySpawns || [];
  const rec = { type, s }; // one object: it remembers its group (RR.Packs.planFor)
  scene._enemySpawns.push(rec);
  return RR.spawnFromRecord(scene, rec);
};
RR.spawnFromRecord = (scene, rec) => {
  const def = RR.ENEMY_TYPES[rec.type];
  if (!def) return null;
  if (def.boss && RR.ns('world', { bossesKilled: {} }).bossesKilled?.[rec.type]) return null;
  const elite = !def.boss && Math.random() < (RR.ELITE_CHANCE ?? 0.08);
  const plan = RR.Packs?.planFor(scene, rec); // the same mates every time; null where groups do not apply
  const e = RR.spawnEnemy(scene, rec.type, rec.s.x, rec.s.y, { spawn: rec.s, elite, mapSpawn: true, packed: !!plan && (plan.mates.length > 0 || plan.near) });
  if (e && plan) RR.Packs.settle(scene, e, plan);
  return e;
};
