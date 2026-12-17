// RR.Magic (MAGIC team): mana, the Q/R spell slots (relic1 / relic2), cooldowns, and the runtime for spell
// objects (projectiles, zones, traps, summons). Spell definitions live in src/data/spells.js, relics in
// src/data/relics.js, visuals in src/fx/spellfx.js (optional: gameplay works without it).
//   RR.Magic.mana / maxMana, cast(i), cooldown(i) -> 0..1 (1 = just cast), spellIn(i) -> spell def + id, or null
// Lead: HUD needs the mana bar from the first frame.
RR.bus.on('world:ready', () => setTimeout(() => RR.Magic?.emit?.(true), 0));
//   Events: player:mana {mana, max}, spell:cast {id, school, x, y}, spell:fail {id, reason: 'mana'|'cooldown'|'none'}
RR.Magic = {
  DEFAULTS: { maxMana: 50, manaRegen: 2, spellPower: 0 },
  GCD: 300,       // ms between any two casts
  CAST_MS: 170,   // cast pose (player briefly rooted)
  BUFFER: 220,    // a Q/R press is remembered this long while the player is busy (swing, roll)
  clock: 0,       // ms of unpaused World/Dungeon time; cooldowns run on it
  readyAt: {},    // spellId -> clock
  gcdUntil: 0,
  click: null,    // (pointer) -> true when a running spell uses the left click instead of the sword
  forced: [null, null], // test hook: spell ids forced into the slots when no relic is equipped

  get st() { return RR.ns('magic', { mana: null, starter: false }); },
  get maxMana() { return this.stats().maxMana; },
  get mana() { const m = this.st.mana; return m == null ? this.maxMana : Math.min(m, this.maxMana); },
  set mana(v) { this.st.mana = Math.max(0, Math.min(this.maxMana, v)); },

  // Mana stats from RR.Stats (ITEMS). Missing values fall back to DEFAULTS; a bare bonus without the base is topped up.
  stats() {
    let s = null;
    try { s = RR.Stats?.get?.(); } catch (e) { s = null; }
    const d = this.DEFAULTS;
    const mm = s?.maxMana, mr = s?.manaRegen, sp = s?.spellPower;
    return {
      maxMana: Math.round(mm >= d.maxMana ? mm : d.maxMana + (mm > 0 ? mm : 0)),
      manaRegen: mr > 0 ? (mr < d.manaRegen ? d.manaRegen + mr : mr) : d.manaRegen,
      spellPower: sp > 0 ? sp : 0,
    };
  },
  power() { return 1 + this.stats().spellPower / 100; },

  // ---------- slots
  slotName(i) {
    const slots = RR.EQUIP_SLOTS || [];
    if (slots.includes('relic1')) return i === 0 ? 'relic1' : 'relic2';
    return i === 0 && slots.includes('relic') ? 'relic' : null;
  },
  relicIn(i) {
    const slot = this.slotName(i);
    const so = slot ? RR.Inventory?.equipment?.[slot] : null;
    return so ? (RR.Inventory.itemOf?.(so) || RR.ITEMS?.[so.id] || null) : null;
  },
  spellIdOf(item) { return item ? item.spell || RR.RELIC_SPELLS?.[item.id] || null : null; },
  spellIn(i) {
    const id = this.spellIdOf(this.relicIn(i)) || this.forced[i];
    const def = id && RR.SPELLS?.[id];
    return def ? { ...def, id } : null;
  },
  cooldown(i) {
    const sp = this.spellIn(i);
    if (!sp) return 0;
    const left = (this.readyAt[sp.id] || 0) - this.clock;
    return left > 0 ? Math.min(1, left / sp.cooldown) : 0;
  },
  cooldownLeft(i) { const sp = this.spellIn(i); return sp ? Math.max(0, (this.readyAt[sp.id] || 0) - this.clock) : 0; },

  // ---------- mana
  emit(force) {
    const m = Math.floor(this.mana);
    if (!force && m === this._last && this.maxMana === this._lastMax) return;
    this._last = m; this._lastMax = this.maxMana;
    RR.bus.emit('player:mana', { mana: this.mana, max: this.maxMana });
  },
  restore(n) { this.mana = this.mana + n; this.emit(); },
  refill() { this.mana = this.maxMana; this.emit(true); },

  // ---------- casting
  // cast(i) -> true when the spell went off. Q = 0 (relic1), R = 1 (relic2).
  cast(i) {
    const scene = this.scene, p = scene?.player;
    if (!p || !p.active || p.state === 'dead' || RR.Interact?.locked || !scene.sys.isActive()) return false;
    const sp = this.spellIn(i);
    if (!sp) return this.fail(null, 'none', i);
    if (this.clock < (this.readyAt[sp.id] || 0) || this.clock < this.gcdUntil) return this.fail(sp.id, 'cooldown', i);
    if (this.mana < sp.mana) return this.fail(sp.id, 'mana', i);
    if (p.canAct && !p.canAct() && p.state !== 'cast') { this.pending = { i, at: this.clock }; return false; }
    this.pending = null;
    const ctx = this.context(scene, p, sp);
    this.mana -= sp.mana;
    this.emit();
    this.readyAt[sp.id] = this.clock + sp.cooldown;
    this.gcdUntil = this.clock + this.GCD;
    this.pose(scene, p, sp, ctx);
    try { sp.cast(scene, p, ctx); } catch (e) { console.error('spell ' + sp.id, e); }
    RR.bus.emit('spell:cast', { id: sp.id, school: sp.school, x: p.x, y: p.y, slot: i });
    return true;
  },

  fail(id, reason, slot) {
    RR.bus.emit('spell:fail', { id, reason, slot });
    const scene = this.scene, p = scene?.player;
    if (p && this.clock - (this._failAt || -1e9) > 700) {
      this._failAt = this.clock;
      const txt = reason === 'mana' ? 'No mana' : reason === 'none' ? 'No relic' : null;
      if (txt) RR.FX?.damageNumber?.(scene, p.x, p.y - 16, txt, { color: 0x7a9ae8 });
    }
    return false;
  },

  // Aim: the player's aim angle; the target point is the cursor (clamped to the spell's range).
  context(scene, p, sp) {
    const angle = p.aimAngle ?? (p.flipX ? Math.PI : 0);
    const ptr = scene.input.activePointer;
    let tx = p.x + Math.cos(angle) * 60, ty = p.y - 5 + Math.sin(angle) * 60;
    if (p.mouseAim !== false && ptr) { const wp = scene.cameras.main.getWorldPoint(ptr.x, ptr.y); tx = wp.x; ty = wp.y; }
    const range = sp.range || 120, d = Math.hypot(tx - p.x, ty - p.y);
    if (d > range) { tx = p.x + (tx - p.x) * range / d; ty = p.y + (ty - p.y) * range / d; }
    return { id: sp.id, def: sp, school: sp.school, angle, power: this.power(), x: p.x + Math.cos(angle) * 7, y: p.y - 5 + Math.sin(angle) * 7, tx, ty };
  },

  // Short cast pose: rooted and facing the aim (player state 'cast' is outside the player's own states,
  // so its update leaves movement alone). Restored to idle afterwards unless something else took over.
  pose(scene, p, sp, ctx) {
    if (p.canAct?.() !== false) {
      p.state = 'cast'; p.stateT = 0;
      p.body?.velocity?.scale(0.25);
      this.poseUntil = this.clock + (sp.castMs ?? this.CAST_MS);
    }
    RR.SpellFX?.cast(scene, p, sp.school, ctx.angle);
  },

  // ---------- helpers used by spells (src/data/spells.js)
  foes(scene, x, y, r) { const p = scene.player; return RR.Combat?.foesOf ? RR.Combat.foesOf(p, x, y, r).filter((t) => !t.isPlayer) : []; },
  nearest(scene, x, y, r, exclude) {
    let best = null, bd = Infinity;
    this.foes(scene, x, y, r).forEach((e) => { if (exclude?.has(e)) return; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } });
    return best;
  },
  // Spell damage through RR.Combat.hit, scaled by spell power. opts: {status, knock, silent, crit}
  hit(scene, target, base, spell, opts = {}) {
    const p = scene.player;
    if (!p || !target || !RR.Combat?.hit) return 0;
    const sc = RR.SPELL_SCHOOLS?.[spell.school];
    const dmg = base * this.power() * Phaser.Math.FloatBetween(0.9, 1.1);
    const out = RR.Combat.hit(p, target, { dmg, spell: spell.id, school: spell.school, kind: 'spell', knock: opts.knock ?? 60, status: opts.status, color: sc?.text, silent: opts.silent, crit: opts.crit });
    if (opts.silent && out) {
      RR.FX?.flash?.(target, 50);
      RR.FX?.damageNumber?.(scene, target.x + Phaser.Math.Between(-3, 3), target.y - (target.displayHeight || 16) * 0.75, out, { color: sc?.text });
    }
    return out;
  },
  status(target, kind, opts) { if (target?.active) RR.Combat?.applyStatus?.(target, kind, { byPlayer: true, ...opts }); },
  solidAt(scene, x, y) { const t = scene.solids?.getTileAtWorldXY?.(x, y); return !!(t && t.collides); },

  // Runtime objects: {update(dt, time) -> false when done, destroy()}. Frozen during hit-stop, cleared on scene shutdown.
  add(scene, obj) { (scene._spellObjs = scene._spellObjs || []).push(obj); return obj; },

  // Projectile. o: {x, y, angle, speed, range, key, radius, pierce (n | Infinity), school, onHit(t, pr), onEnd(x, y, pr),
  //   fps, scale, spin, homing (rad/s), light, trail, rotate (default true), hitEvery (ms, for piercing multi-hits)}
  projectile(scene, o) {
    const key = scene.textures.exists(o.key) ? o.key : 'fx/spark';
    const s = scene.add.sprite(o.x, o.y, key, 0).setDepth(o.y + 20).setScale(o.scale ?? 1);
    if (scene.anims.exists(key)) s.play({ key, frameRate: o.fps ?? 14 });
    if (o.rotate !== false) s.setRotation(o.angle);
    const pr = { ...o, s, ang: o.angle, dist: 0, hits: new Map(), left: o.pierce ?? 0 };
    const FX = RR.SpellFX;
    pr.halo = FX?.glow(scene, o.x, o.y, o.school, { scale: o.glow ?? 0.6, alpha: 0.75, follow: s });
    pr.trail = o.trail === false ? null : FX?.trail(scene, s, o.school, o.trailCfg);
    pr.light = o.light === false ? null : FX?.light(scene, s, o.school, o.lightR ?? 30, 0.8);
    if (o.bloom) FX?.bloom(s, o.school);
    pr.end = (x, y) => {
      if (pr.done) return;
      pr.done = true;
      o.onEnd?.(x, y, pr);
      pr.destroy();
    };
    pr.destroy = () => {
      pr.done = true;
      pr.light?.destroy();
      pr.halo?.destroy();
      if (pr.trail) { pr.trail.stop(); scene.time.delayedCall(400, () => pr.trail.destroy()); }
      s.destroy();
    };
    pr.update = (dt, time) => {
      if (pr.done || !s.active) return false;
      if (o.homing) {
        const t = this.nearest(scene, s.x, s.y, 90);
        if (t) {
          const want = Phaser.Math.Angle.Between(s.x, s.y, t.x, t.y - 4);
          pr.ang = Phaser.Math.Angle.RotateTo(pr.ang, want, o.homing * dt);
          if (o.rotate !== false) s.setRotation(pr.ang);
        }
      }
      const step = o.speed * dt;
      s.x += Math.cos(pr.ang) * step; s.y += Math.sin(pr.ang) * step;
      pr.dist += step;
      s.setDepth(s.y + 20);
      if (o.spin) s.rotation += o.spin * dt;
      if (this.solidAt(scene, s.x, s.y + 3) && !o.ghost) { pr.end(s.x, s.y); return false; }
      for (const t of this.foes(scene, s.x, s.y + 3, (o.radius ?? 5) + 5)) {
        const last = pr.hits.get(t);
        if (last != null && !(o.hitEvery && time - last >= o.hitEvery)) continue;
        pr.hits.set(t, time);
        o.onHit?.(t, pr);
        if (pr.left-- <= 0) { pr.end(s.x, s.y); return false; }
      }
      if (pr.dist >= (o.range ?? 200)) { pr.end(s.x, s.y); return false; }
      return true;
    };
    return this.add(scene, pr);
  },

  // Delayed call on the magic clock (pauses with the scene and with hit-stop-free timing).
  after(scene, ms, fn) {
    const at = this.clock + ms;
    return this.add(scene, { update: () => { if (this.clock < at) return true; fn(); return false; }, destroy() {} });
  },

  // ---------- per-scene wiring (World, Dungeon, Interior)
  update(scene, time, delta) {
    this.clock += delta;
    const p = scene.player;
    if (!p) return;
    // regen (not while dead)
    if (p.state !== 'dead' && this.mana < this.maxMana) { this.mana = this.mana + this.stats().manaRegen * delta / 1000; }
    this.emit();
    // end the cast pose
    if (p.state === 'cast' && (this.clock >= (this.poseUntil || 0) || p.stateT > 600)) { p.state = 'idle'; p.stateT = 0; }
    // buffered press
    if (this.pending) {
      if (this.clock - this.pending.at > this.BUFFER) this.pending = null;
      else if (!p.canAct || p.canAct()) this.cast(this.pending.i);
    }
    // spell objects
    if (RR.FX?.frozen?.(scene)) return;
    const dt = Math.min(delta, 50) / 1000;
    const list = scene._spellObjs;
    if (!list || !list.length) return;
    scene._spellObjs = []; // objects added while updating (a projectile spawned by a channel) land here
    const kept = list.filter((o) => {
      let keep = false;
      try { keep = o.update(dt, time) !== false; } catch (e) { console.error('spell object', e); keep = false; }
      if (!keep) { try { o.destroy?.(); } catch (e) { /* already gone */ } }
      return keep;
    });
    scene._spellObjs = kept.concat(scene._spellObjs || []);
  },
};

// The starter relic (Ember Bolt) on a new game: equipped into relic1 when possible, else put in the bag.
RR.Magic.giveStarter = function () {
  const st = this.st, inv = RR.Inventory;
  if (st.starter || !inv?.add || !RR.ITEMS?.[RR.STARTER_RELIC]) return;
  if (!inv.s?.started) return; // the starting kit comes first
  if (!inv.add(RR.STARTER_RELIC, 1)) return;
  st.starter = true;
  const slot = this.slotName(0);
  const idx = inv.grid?.findIndex((s) => s && s.id === RR.STARTER_RELIC);
  if (slot && idx >= 0 && !inv.equipment?.[slot]) { try { inv.equip(idx, slot); } catch (e) { /* inventory busy */ } }
  this.refill();
};

(() => {
  const M = RR.Magic;
  RR.bus.on('game:new', () => { M.readyAt = {}; M.gcdUntil = 0; M.st.starter = false; M.st.mana = null; M.giveStarter(); });
  RR.bus.on('game:loaded', () => { M.readyAt = {}; M.emit(true); });
  RR.bus.on('bonfire:rest', () => M.refill());
  RR.bus.on('player:respawned', () => M.refill());
  RR.bus.on('equip:changed', () => M.emit(true));
  // Mana potions (ITEMS calls RR.Magic.restore): a little sparkle on the player.
  RR.bus.on('item:used', (e) => { const p = M.scene?.player; if (e?.item?.use?.mana > 0 && p) RR.SpellFX?.motes(M.scene, p.x, p.y - 6, 'storm', { count: 10, speed: 30, angle: [240, 300] }); });

  RR.addWorldPlugin({
    name: 'magic',
    create(scene) {
      M.scene = scene;
      M.click = null;
      scene._spellObjs = [];
      M.pending = null;
      M.giveStarter();
      RR.MagicLoot?.install?.();
      const onKey = (i) => () => { if (M.scene === scene && !RR.Interact?.locked) M.cast(i); };
      const q = onKey(0), r = onKey(1);
      scene.input.keyboard.on('keydown-Q', q);
      scene.input.keyboard.on('keydown-R', r);
      scene.events.once('shutdown', () => { scene.input.keyboard?.off('keydown-Q', q); scene.input.keyboard?.off('keydown-R', r); });
      M.emit(true);
    },
    update(scene, time, delta) { if (M.scene === scene) M.update(scene, time, delta); },
    shutdown(scene) {
      (scene._spellObjs || []).forEach((o) => { try { o.destroy?.(); } catch (e) { /* gone */ } });
      scene._spellObjs = [];
      if (M.scene === scene) M.scene = null;
    },
  });
})();
