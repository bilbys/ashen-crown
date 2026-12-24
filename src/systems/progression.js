// Levels, skill points, perk effects and New Game+ (GROWTH team). Perk data: src/data/skills.js.
//   RR.Progress.level / xp / need / points / ngPlus (0, 1, 2...) / won
//   RR.Progress.addXp(n, source), has(perkId), rank(perkId), canTake(id) -> {ok, why}, take(id), respec(), atBonfire()
//   Events: xp:gain {n, source}, level:up {level, points}, perk:taken {id, rank}, perk:respec {}, perk:last_stand {}, game:ngplus {cycle}
// State: RR.ns('progress') = {init, level, xp (into the current level), perks: {id: rank}, ngPlus, won, reclaimed, seen}.
//
// Balance: a level gives +1 health, +0.25% attack damage and +0.25 spell power; with perks a player gains roughly
// 5% at tier 1 up to about 22% at tier 4 (the contract allows 35% for every v0.6 system together).
RR.PROGRESS_TUNING = {
  maxLevel: 100,                                                  // v1.2: was 30; levels past 30 give half the bonus (perLevel)
  next: (L) => 50 + 30 * (L - 1) + 2 * (L - 1) * (L - 1),        // XP from level L to L + 1 (29000 to 30, about 690000 to 100)
  kill: [0, 8, 18, 34, 55], elite: 2.5, boss: 20, isildur: 36,   // by tier; multipliers
  quest: [0, 80, 200, 360, 700], mainQuest: 1.4,
  secret: [0, 35, 80, 150, 260], place: [0, 12, 25, 45, 70], region: [0, 30, 60, 110, 180],
  levelOfTier: [0, 4, 11, 18, 25],                               // the level each tier is meant for
  perLevel: { maxHp: 2, damagePct: 0.01, spellPower: 0.3 },        // v0.36: levels are felt (+1% damage, +2 health each)
  respec: (L) => 50 + 15 * L,
};
// Namespaces that New Game+ carries over; everything else starts fresh. Other teams may push their own.
RR.NG_KEEP = ['inv', 'progress', 'magic', 'appearance', 'lore', 'craft', 'crafting', 'bestiary', 'fishing', 'fish', 'run'];

RR.Progress = {
  get s() { return RR.ns('progress', { init: false, level: 1, xp: 0, perks: {}, ngPlus: 0, won: false, reclaimed: {}, seen: {} }); },
  get level() { return this.s.level; },
  get xp() { return this.s.xp; },
  get need() { return this.level >= RR.PROGRESS_TUNING.maxLevel ? 0 : RR.PROGRESS_TUNING.next(this.level); },
  get ngPlus() { return this.s.ngPlus || 0; },
  get won() { return !!(this.s.won || RR.state.world?.bossesKilled?.boss_isildur); },
  get spent() { return Object.entries(this.s.perks).reduce((n, [id, r]) => n + (RR.SKILLS[id] ? r : 0), 0); },
  get points() { return Math.max(0, this.level - 1 - this.spent); },
  // v1.3: points that can still buy something (past the last perk, unspent points stop nagging)
  get spendable() { const p = this.points; if (!p) return 0; let room = 0; for (const id in RR.SKILLS) room += Math.max(0, (RR.SKILLS[id].ranks || 1) - this.rank(id)); return Math.min(p, room); },
  rank(id) { return RR.SKILLS[id] ? this.s.perks[id] || 0 : 0; },
  has(id) { return this.rank(id) > 0; },
  branchPoints(b) { return Object.entries(this.s.perks).reduce((n, [id, r]) => n + (RR.SKILLS[id]?.branch === b ? r : 0), 0); },

  // ---------- experience
  addXp(n, source) {
    const T = RR.PROGRESS_TUNING, s = this.s;
    n = Math.round(n);
    if (!(n > 0) || s.level >= T.maxLevel) return 0;
    s.xp += n;
    RR.bus.emit('xp:gain', { n, source });
    while (s.level < T.maxLevel && s.xp >= T.next(s.level)) {
      s.xp -= T.next(s.level);
      s.level++;
      this.dirty();
      RR.bus.emit('level:up', { level: s.level, points: this.points });
    }
    if (s.level >= T.maxLevel) s.xp = 0;
    return n;
  },
  // Foes well below the player teach little: full XP up to 5 levels above their tier, then -15% a level, never under 10%.
  killXp(enemy) {
    const T = RR.PROGRESS_TUNING, t = Math.max(1, enemy.power || enemy.tier || 1), k = Math.min(4, t);
    const base = T.kill[k] * (1 + 0.25 * (t - k));
    const mul = enemy.type === 'boss_isildur' ? T.isildur : enemy.boss ? T.boss : enemy.elite ? T.elite : enemy.small ? 0.4 : 1;
    const over = this.level - (T.levelOfTier[k] + 4 * (t - k)) - 5;
    return Math.max(1, base * mul * (enemy.xpMul || 1) * (RR.Difficulty?.def.reward || 1) * (over > 0 ? Math.max(0.1, 1 - 0.15 * over) : 1)); // xpMul: the blood moon
  },
  tierOf(regionId) { return Phaser.Math.Clamp(RR.regions[regionId]?.tier || RR.dungeons[regionId]?.tier || 1, 1, 4); },
  questXp(id) {
    const T = RR.PROGRESS_TUNING, d = RR.QUEST_DEFS?.[id];
    const tier = d?.region ? this.tierOf(d.region) : [1, 1, 2, 4][d?.act || 0] || 1;
    return T.quest[tier] * (d?.main ? T.mainQuest : 1);
  },

  // A save from before levels existed: count what the story remembers, plus the fighting it must have taken.
  estimate() {
    const T = RR.PROGRESS_TUNING, st = RR.state, seen = st.quests?.seen || {};
    let xp = 0;
    Object.keys(st.quests?.done || {}).forEach((id) => { if (RR.QUEST_DEFS?.[id]) xp += this.questXp(id); });
    xp += Object.keys(st.secrets?.found || {}).length * 80;
    const regions = new Set([...Object.keys(seen.regions || {}), ...Object.keys(st.atlas?.visited || {})].filter((r) => RR.regions[r]));
    regions.forEach((r) => { xp += T.region[this.tierOf(r)] * 2; });
    const bosses = { ...seen.bosses, ...st.world?.bossesKilled };
    Object.keys(bosses).forEach((b) => { xp += b === 'boss_isildur' ? 2000 : b.startsWith('boss_') ? 700 : 0; });
    xp += Object.keys(st.world?.legendariesTaken || {}).length * 300;
    let L = 1;
    for (xp *= 1.8; L < 26 && xp >= T.next(L); L++) xp -= T.next(L);
    return L;
  },

  // ---------- perks
  canTake(id) {
    const p = RR.SKILLS[id];
    if (!p) return { ok: false, why: '' };
    if (this.rank(id) >= p.ranks) return { ok: false, why: 'Mastered' };
    if (!this.isOpen(id)) {
      if (p.capstone && p.req.some((r) => this.has(r))) return { ok: false, why: `Needs ${RR.CAPSTONE_POINTS} points in ${RR.SKILL_BRANCHES[p.branch].name} (you have ${this.branchPoints(p.branch)})` };
      return { ok: false, why: `Needs ${p.req.map((r) => RR.SKILLS[r].name).join(' or ')}` };
    }
    if (!this.points) return { ok: false, why: 'No skill points' };
    return { ok: true, why: '' };
  },
  isOpen(id) {
    const p = RR.SKILLS[id];
    return (!p.req.length || p.req.some((r) => this.has(r))) && (!p.capstone || this.branchPoints(p.branch) >= RR.CAPSTONE_POINTS);
  },
  take(id) {
    if (!this.canTake(id).ok) return false;
    this.s.perks[id] = this.rank(id) + 1;
    this.dirty();
    RR.bus.emit('perk:taken', { id, rank: this.s.perks[id] });
    RR.Save?.requestSave?.();
    return true;
  },
  respecCost() { return RR.PROGRESS_TUNING.respec(this.level); },
  // Next to a lit fire (bonfire or hearth)?
  atBonfire() {
    const sc = RR.UIKit?.gameScene?.(), p = sc?.player;
    if (!p) return false;
    const near = (o) => Phaser.Math.Distance.Between(p.x, p.y, o.x, o.y) < 48;
    const r = this._rest;
    return !!(r && r.scene === sc && near(r)) || (RR.Interact?.list || []).some((e) => e.scene === sc && e.target?.bonfireId && near(e.target));
  },
  respec() {
    if (!this.spent || !this.atBonfire() || !RR.Inventory?.spendGold(this.respecCost())) return false;
    this.s.perks = {};
    this.dirty();
    RR.bus.emit('perk:respec', {});
    RR.Save?.requestSave?.();
    return true;
  },

  // ---------- passive bonuses, read by RR.Stats.get() every frame (so they are cached)
  dirty() { this._stats = null; },
  stats() {
    const s = this.s;
    if (this._stats && this._for === s.perks && this._lv === s.level) return this._stats;
    const out = {}, add = (o, n) => Object.entries(o || {}).forEach(([k, v]) => { out[k] = (out[k] || 0) + v * n; });
    add(RR.PROGRESS_TUNING.perLevel, Math.min(s.level, 30) - 1);
    add(RR.PROGRESS_TUNING.perLevel, Math.max(0, s.level - 30) * 0.5); // past 30, half as much a level
    Object.entries(s.perks).forEach(([id, r]) => add(RR.SKILLS[id]?.stats, r));
    out.damagePct += 0.015 * this.rank('keen_edge');
    out.spellPower = Math.round(out.spellPower * 10) / 10;
    this._for = s.perks; this._lv = s.level;
    return (this._stats = out);
  },

  // ---------- New Game+
  reclaim(id) { this.s.reclaimed[id] = true; },
  // Called by RR.Save.newGamePlus() once the story state is fresh again.
  beginCycle() {
    Object.assign(this.s, { ngPlus: this.ngPlus + 1, won: false, reclaimed: {}, seen: {}, init: true });
    this.dirty();
    const inv = RR.Inventory;
    // Story keys go back to where the world hides them (a key item may opt out with keepNG: true).
    inv.grid.forEach((slot, i) => { const d = slot && inv.def(slot.id); if (d?.type === 'key' && !d.keepNG) inv.grid[i] = null; });
  },
  // Blades carried over must not count as found again: while the quest code looks, they are hidden until retaken.
  maskQuests() {
    const Q = RR.Quests, inv = RR.Inventory, P = this;
    if (!Q || !inv || Q._ngMasked) return;
    Q._ngMasked = true;
    const masked = (fn) => function (...args) {
      if (!P.ngPlus || P._masking) return fn.apply(this, args);
      const has = inv.has;
      P._masking = true;
      inv.has = (id, n) => (inv.def(id)?.legendary && !P.s.reclaimed[id] ? false : has.call(inv, id, n));
      try { return fn.apply(this, args); } finally { inv.has = has; P._masking = false; }
    };
    ['blades', 'stepProgress'].forEach((k) => { if (Q[k]) Q[k] = masked(Q[k]); });
  },
};

// ============================================================ perk effects
RR.Perks = {
  _standAt: -1e12, _spellN: 0, _manaFull: false,
  r: (id) => RR.Progress.rank(id),
  // Combat timers are measured in scene time, which restarts with every scene.
  newScene() { Object.assign(this, { _doubleAt: -1e9, _forkAt: -1e9, _communionAt: -1e9, _momentumUntil: 0, _spellbladeUntil: 0, _bladeSwing: null, _overflow: null, _calm: true, _calmAt: 0 }); },

  // ---------- numbers asked for by player.js
  comboMax() { return this.r('fourth_cut') ? 4 : 3; },
  chargeMs(ms) { return ms * (1 - 0.15 * this.r('quick_hands')); },
  swingSpeed(scene) { return scene.time.now < this._momentumUntil ? 1.12 : 1; },
  staminaRegen(v) { return v * (1 + 0.12 * this.r('tireless')); },
  rollCost(v) { return v - 3 * this.r('light_feet'); },
  perfectMs(v) { return v + (this.r('unseen_step') ? 40 : 0); },
  travelSpeed() { return this._calm && this.r('pathfinder') ? 1.1 : 1; },
  finisherStatus(p) { const r = this.r('open_vein'); return r ? { kind: 'bleed', dps: p.stats.damage * 0.15 * r, duration: 3000 } : undefined; },

  // ---------- the player is hit
  incoming(p, dmg, opts) {
    if (opts.dot) return dmg;
    if (p.state === 'heavyCharge' && this.r('iron_stance')) dmg *= 0.75;
    if (p.hp < p.maxHp / 3 && this.r('lantern_unquenched')) dmg *= 0.8;
    if (this.r('mana_ward') && RR.Magic) {
      const paid = Math.min(dmg * 0.2, RR.Magic.mana);
      if (paid >= 1) { dmg -= paid; RR.Magic.restore(-paid); RR.FX.burst(p.scene, p.x, p.y - 6, 'fx/spark', { count: 5, speed: 36, life: 260, tint: 0x8ab0ff, blend: Phaser.BlendModes.ADD }); }
    }
    return dmg;
  },
  // True when a killing blow is refused (the caller leaves 1 health).
  lastStand(p) {
    const now = Date.now(), scene = p.scene;
    if (!this.r('last_stand') || now - this._standAt < 180000) return false;
    this._standAt = now;
    p.iframesUntil = scene.time.now + 1800;
    RR.FX.slowmo(scene, 0.3, 500);
    RR.FX.ring(scene, p.x, p.y, { r0: 4, r1: 46, color: 0xffd06a, ms: 500, width: 2 });
    RR.FX.burst(scene, p.x, p.y - 6, 'fx/ember', { count: 18, speed: 70, life: 700, gravity: -30, blend: Phaser.BlendModes.ADD });
    RR.FX.callout(scene, p.x, p.y - 20, 'NOT YET', 0xffd06a);
    RR.bus.emit('perk:last_stand', {});
    return true;
  },

  // ---------- swings (called on the first active frame)
  onSlash(p, heavy, last) {
    const scene = p.scene, a = p.swingAngle;
    if (heavy && this.r('crescent_wave')) {
      RR.Combat.projectile(scene, p.x + Math.cos(a) * 12, p.y - 5 + Math.sin(a) * 12, {
        key: 'fx/crescent', angle: a, speed: 190, dmg: p.stats.damage * 0.5, life: 520, radius: 9, owner: p, pierce: true, knock: 60,
        tint: p.weaponTint, blend: Phaser.BlendModes.ADD, burstTint: p.weaponTint,
      });
    }
    if (last && this.r('echoing_blade')) {
      const T = RR.PLAYER_TUNING, x = p.x, y = p.y, dmg = p.stats.damage * T.finisher.mult * 0.4, spin = p.combo === 4, reach = T.light.reach + (p.stats.reach || 22) - 22;
      scene.time.delayedCall(500, () => {
        if (!p.active || p.state === 'dead' || !RR.FX.alive(scene)) return;
        RR.FX.slash(scene, x, y - 5, a, { tint: 0xc8d4ff, scale: 1.1, flip: true, offset: 8 });
        RR.FX.ring(scene, x, y, { r0: 4, r1: reach, color: 0xc8d4ff, ms: 220 });
        RR.Combat.inArc(RR.Combat.foesOf(p, x, y - 3, reach + 16), x, y - 3, a, spin ? Math.PI : 1, reach)
          .forEach((t) => RR.Combat.hit(p, t, { dmg, knock: 60, kind: 'echo', color: 0xc8d4ff }));
      });
    }
  },

  // ---------- a dodge near foes: a figure of ash draws the lesser ones in, then bursts
  onRoll(p) {
    const scene = p.scene, now = scene.time.now;
    if (!this.r('ash_double') || now - this._doubleAt < 4000) return;
    const foes = RR.Combat.enemiesNear(scene, p.x, p.y, 100);
    if (!foes.length) return;
    this._doubleAt = now;
    const d = scene.add.sprite(p.x, p.y, p.texture.key, p.frame.name).setOrigin(p.originX, p.originY).setFlipX(p.flipX).setDepth(p.y - 1).setTint(0x8a8094).setAlpha(0.8);
    Object.assign(d, { ally: true, dead: false, hp: 1, hitRadius: 5 }); // enough for an enemy to chase it; nothing can hurt it
    foes.forEach((e) => { if (!e.boss && e.target === p) e.target = d; });
    RR.FX.dust(scene, d.x, d.y, { count: 5, speed: 20 });
    scene.tweens.add({ targets: d, alpha: 0.45, duration: 180, yoyo: true, repeat: 3 });
    scene.time.delayedCall(1400, () => {
      if (!d.active) return;
      const { x, y } = d;
      d.dead = true;
      d.destroy();
      if (!p.active || !RR.FX.alive(scene)) return;
      RR.FX.burst(scene, x, y - 6, 'fx/ash', { count: 16, speed: 70, life: 500 });
      RR.FX.burst(scene, x, y - 6, 'fx/ember', { count: 8, speed: 60, life: 450, blend: Phaser.BlendModes.ADD });
      RR.FX.ring(scene, x, y, { r0: 4, r1: 28, color: 0xff8a2a, ms: 260 });
      RR.Combat.enemiesNear(scene, x, y, 28).forEach((e) => RR.Combat.hit(p, e, { dmg: p.stats.damage * 0.6, knock: 160, kind: 'ash', crit: false }));
    });
  },

  // ---------- damage the player deals (RR.Combat.modifiers)
  modify(ctx) {
    const p = ctx.attacker;
    if (!p?.isPlayer || this._forking) return;
    if (ctx.heavy && this.r('sunder')) ctx.poiseMul = 1.5;
    if (this.r('executioner') && ctx.target.hp < ctx.target.maxHp * 0.25) ctx.dmg *= 1.2;
    const now = p.scene.time.now;
    // the whole swing after a spell is strengthened, not only its first target
    if (ctx.weapon && ctx.combo != null && this.r('spellblade')) {
      if (now < this._spellbladeUntil) {
        this._spellbladeUntil = 0;
        this._bladeSwing = p.hitSet;
        RR.FX.ring(p.scene, ctx.target.x, ctx.target.y - 4, { r0: 2, r1: 16, color: 0x8ab0ff, ms: 200 });
      }
      if (this._bladeSwing && this._bladeSwing === p.hitSet) ctx.dmg *= 1.35;
    }
    if (ctx.spell && this.r('overflow') && (this._manaFull || (this._overflow?.id === ctx.spell && now < this._overflow.until))) ctx.dmg *= 1.25;
  },

  onHit(e) {
    const p = e.attacker, t = e.target;
    if (!e.byPlayer || !p?.isPlayer || !t || t.isPlayer) return;
    t._bySpell = !!e.spell;
    const scene = p.scene, now = scene.time.now;
    if (e.weapon && e.kind === 'melee' && this.r('blade_communion') && now - this._communionAt > 450) { this._communionAt = now; RR.Magic?.restore?.(1); }
    if (!e.spell || !this.r('forked_spell') || this._forking || now - this._forkAt <= 400) return;
    let best = null, bd = 60 * 60;
    RR.Combat.enemiesNear(scene, t.x, t.y, 60).forEach((o) => { const d = (o.x - t.x) ** 2 + (o.y - t.y) ** 2; if (o !== t && d < bd) { bd = d; best = o; } });
    if (!best) return;
    this._forkAt = now;
    const col = RR.SPELL_SCHOOLS?.[e.school]?.color ?? 0x8ab0ff;
    this.arcLine(scene, t.x, t.y - 5, best.x, best.y - 5, col);
    this._forking = true;
    try { RR.Combat.hit(p, best, { dmg: e.dmg * 0.35, spell: e.spell, school: e.school, kind: 'spell', knock: 30, crit: false, color: col }); } finally { this._forking = false; }
  },
  // A crooked spark between two points.
  arcLine(scene, x0, y0, x1, y1, color) {
    const g = scene.add.graphics().setDepth(Math.max(y0, y1) + 40).setBlendMode(Phaser.BlendModes.ADD), n = 5, pts = [];
    for (let i = 0; i <= n; i++) { const k = i && i < n ? Phaser.Math.Between(-4, 4) : 0; pts.push({ x: Math.round(x0 + ((x1 - x0) * i) / n + k), y: Math.round(y0 + ((y1 - y0) * i) / n - k) }); }
    g.lineStyle(2, color, 0.5).strokePoints(pts).lineStyle(1, 0xffffff, 0.9).strokePoints(pts);
    scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  },

  onKill(e) {
    const scene = e.scene, p = scene?.player;
    if (!e.byPlayer || !p || p.state === 'dead') return;
    if (this.r('blood_momentum')) { this._momentumUntil = scene.time.now + 3000; p.restoreStamina(20); }
    if (this.r('lantern_unquenched') && p.hp < p.maxHp / 3) p.heal(Math.round(p.maxHp * 0.06));
    if (this.r('soul_tithe') && e.enemy?._bySpell) { RR.Magic?.restore?.(8); RR.SpellFX?.motes?.(scene, p.x, p.y - 6, 'storm', { count: 6, speed: 26, angle: [240, 300] }); }
    if (this.r('grave_robber') && Math.random() < 0.25) RR.Loot?.dropGold?.(scene, e.x, e.y, Phaser.Math.Between(4, 8) * (e.enemy?.tier || 1), { delay: 120 });
  },

  onSpell(e) {
    const M = RR.Magic, scene = M?.scene, p = scene?.player, sp = RR.SPELLS?.[e.id];
    if (!p || !sp) return;
    if (this.r('overflow') && this._manaFull) this._overflow = { id: e.id, until: scene.time.now + 2500 };
    if (this.r('quick_tongue')) M.readyAt[e.id] -= sp.cooldown * 0.08 * this.r('quick_tongue');
    if (this.r('spellblade')) this._spellbladeUntil = scene.time.now + 3000;
    if (this.r('thrice_spoken') && ++this._spellN >= 3) {
      this._spellN = 0;
      M.restore(sp.mana);
      M.readyAt[e.id] = M.clock;
      RR.FX.ring(scene, p.x, p.y, { r0: 4, r1: 26, color: 0x8ab0ff, ms: 320 });
      RR.FX.callout(scene, p.x, p.y - 18, 'THRICE SPOKEN', 0x8ab0ff);
    }
    if (this.r('familiar_flame') && M.nearest(scene, p.x, p.y, 120)) M.after(scene, 350, () => this.wisp(scene, p, sp));
  },
  // Familiar Flame: a homing wisp.
  wisp(scene, p, sp) {
    const M = RR.Magic;
    if (!p.active || p.state === 'dead') return;
    const t = M.nearest(scene, p.x, p.y, 140), a = t ? Phaser.Math.Angle.Between(p.x, p.y, t.x, t.y) + Phaser.Math.FloatBetween(-0.9, 0.9) : Math.random() * 6.28;
    M.projectile(scene, {
      x: p.x, y: p.y - 12, angle: a, speed: 120, range: 260, key: 'fx/wisp', rotate: false, homing: 7, radius: 5, school: sp.school, ghost: true, light: false,
      onHit: (f) => RR.Combat.hit(p, f, { dmg: p.stats.damage * 0.35, kind: 'wisp', knock: 30, crit: false, color: RR.SPELL_SCHOOLS?.[sp.school]?.text }),
    });
  },

  update(scene, time) {
    const M = RR.Magic, p = scene.player;
    if (!p) return;
    this._manaFull = !!M && M.mana >= M.maxMana - 0.5;
    if (time >= this._calmAt && this.r('pathfinder')) {
      this._calmAt = time + 300;
      this._calm = time > p.iframesUntil + 2500 && !RR.Combat.enemiesNear(scene, p.x, p.y, 130).length;
    }
  },
};

// ============================================================ wiring
(() => {
  const P = RR.Progress, K = RR.Perks, T = RR.PROGRESS_TUNING, on = (ev, fn) => RR.bus.on(ev, fn);
  void P.s; // create the namespace with its defaults before the save system takes its snapshot
  K.newScene();

  RR.Combat.modifiers.push((ctx) => K.modify(ctx));
  const apply = RR.Combat.applyStatus;
  RR.Combat.applyStatus = function (target, kind, opts = {}) { // Lingering Curse
    if (opts.byPlayer && target && !target.isPlayer && K.r('lingering_curse')) opts = { ...opts, duration: (opts.duration ?? RR.STATUS[kind]?.duration ?? 2000) * 1.4 };
    return apply.call(this, target, kind, opts);
  };

  on('game:new', () => { P.s.init = true; P.dirty(); K._standAt = -1e12; K._spellN = 0; });
  on('game:loaded', () => {
    P.dirty();
    if (P.s.init) return;
    P.s.init = true;
    P.s.level = Math.max(P.s.level || 1, P.estimate());
    P._welcome = P.spendable > 0; // told once the HUD is up
  });

  on('enemy:killed', (e) => {
    const en = e?.enemy, p = e?.scene?.player;
    if (!en || en.ally || e.noLoot) return;
    // allies' kills near the player teach a little less, and so do the mates of a group (v1.4)
    const xp = P.killXp(en) * (RR.Packs?.share(en) ?? 1);
    if (e.byPlayer) { P.addXp(xp, 'kill'); RR.Loot?.xpMotes?.(e.scene, e.x, e.y, xp); }
    else if (p && p.state !== 'dead' && Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y) < 220) P.addXp(xp * 0.6, 'kill');
    K.onKill(e);
  });
  on('quest:completed', (e) => e?.id && P.addXp(P.questXp(e.id), 'quest'));
  on('secret:found', (e) => P.addXp(T.secret[P.tierOf(e?.region)], 'secret'));
  on('place:discovered', () => P.addXp(T.place[P.tierOf(RR.UIKit?.gameScene?.()?.currentRegion)], 'place'));
  on('region:enter', (e) => {
    if (!e?.id || !RR.regions[e.id] || P.s.seen[e.id]) return;
    P.s.seen[e.id] = true;
    if (!RR.state.atlas?.visited?.[e.id]) P.addXp(T.region[P.tierOf(e.id)], 'region');
  });
  on('boss:end', (e) => { if (e?.killed && e.enemy?.type === 'boss_isildur') P.s.won = true; });

  on('combat:hit', (e) => K.onHit(e));
  on('spell:cast', (e) => K.onSpell(e));
  on('player:perfect_dodge', () => { const p = RR.UIKit?.gameScene?.()?.player; if (p && K.r('unseen_step')) p.heal(Math.max(2, Math.round(p.maxHp * 0.04))); });
  on('item:used', (e) => { const n = e?.item?.use?.heal, p = RR.Inventory?.scene?.()?.player; if (n && p && K.r('field_medicine')) p.heal(Math.round(n * 0.25)); });
  on('bonfire:rest', (e) => {
    P._rest = e;
    K._standAt = -1e12;
    if (K.r('keepers_rest') && RR.Inventory) {
      RR.Inventory.buffs = RR.Inventory.buffs.filter((b) => b.id !== 'keepers_rest');
      RR.Inventory.buffs.push({ id: 'keepers_rest', regen: 1, until: Date.now() + 180000, tick: 0 });
    }
    if (P.spendable) RR.bus.emit('toast', { text: `${P.spendable} skill point${P.spendable > 1 ? 's' : ''} to spend (K)`, color: RR.UIKit?.colors?.goldHi });
  });

  // Level up, in the world: a faint pillar of light, full stamina and some of the lost health.
  on('level:up', () => {
    const scene = RR.UIKit?.gameScene?.(), p = scene?.player;
    if (!p || p.state === 'dead' || !RR.FX.alive(scene)) return;
    p.refreshStats?.(true);
    p.heal(Math.round(p.maxHp * 0.3));
    p.restoreStamina(p.maxStamina);
    RR.playOnce(scene, 'fx/level_up_pillar', p.x, p.y - 12, { scale: 1.2, fps: 12, depth: p.y + 40, blend: Phaser.BlendModes.ADD })?.setAlpha?.(0.4);
    RR.FX.burst(scene, p.x, p.y - 4, 'fx/ember', { count: 8, speed: 60, life: 800, gravity: -50, blend: Phaser.BlendModes.ADD });
  });

  document.addEventListener('DOMContentLoaded', () => P.maskQuests());

  // New Game+ only: Isildur learns the Ashen March, lanes of pyres that walk outward from him (more lanes each cycle).
  const ashenMarch = {
    name: 'ashen_march', range: 190, windup: 900, recover: 950, cooldown: 9000, weight: 2, lock: true, can: (e) => (e.ngPlus || 0) > 0,
    tell(e) {
      const lanes = e.ngPlus > 1 ? 5 : 3;
      e.march = [];
      for (let l = 0; l < lanes; l++) {
        const a = e.atkAngle + (l - (lanes - 1) / 2) * 0.5;
        for (let i = 1; i <= 6; i++) {
          const x = e.x + Math.cos(a) * (12 + i * 22), y = e.y + Math.sin(a) * (12 + i * 22);
          if (!RR.openAt(e.scene, x, y)) break;
          e.march.push({ x, y, at: i * 140 });
          const g = e.tele('circle', x, y, 11, e.curAttack.windupMs + i * 140);
          if (g) g.persist = true;
        }
      }
      e.crownBurst?.(10);
      e.pose = 1;
    },
    start(e) {
      e.pose = 2;
      const scene = e.scene;
      e.march.forEach((m) => scene.time.delayedCall(m.at, () => {
        if (!e.active || e.dead || !RR.FX.alive(scene)) return;
        RR.playOnce(scene, 'fx/fire_burst', m.x, m.y - 6, { fps: 16, scale: 0.7, depth: m.y + 2, blend: Phaser.BlendModes.ADD });
        e.areaHit(m.x, m.y, 11, e.dmg, { knock: 160, status: { kind: 'burn', dps: 5, duration: 2000 } });
      }));
      RR.FX.shake(scene, 0.005, 800);
    },
    update: (e, t) => t > 500,
  };

  RR.addWorldPlugin({
    name: 'progress',
    create(scene) {
      K.newScene();
      const boss = RR.ENEMY_TYPES?.boss_isildur;
      if (boss && !boss.attacks.includes(ashenMarch)) boss.attacks.push(ashenMarch);
      if (P._welcome) {
        P._welcome = false;
        scene.time.delayedCall(1800, () => RR.bus.emit('toast', { text: `Your deeds so far make you level ${P.level}. Press K to spend ${P.points} skill points.`, color: RR.UIKit?.colors?.goldHi, ms: 8000 }));
      }
    },
    update(scene, time) { K.update(scene, time); },
  });
})();
