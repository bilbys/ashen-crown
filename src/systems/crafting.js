// Crafting (CRAFT team): known recipes, crafting, thrown bombs and weapon oils.
//   RR.Craft.known(id), learn(id) -> bool (true when new), craft(id) -> bool, can(id) -> {ok, reason}, list(station, cat)
//   Events: craft:made {id, item, qty}, craft:learned {id, item}, bomb:throw / bomb:burst {kind, x, y}, oil:applied {kind}
// Items: src/data/items_craft.js. Recipes: src/data/recipes.js. Screen: src/scenes/Crafting.js. Gathering: src/world/nodes.js.
RR.Craft = {
  DEFAULTS: { known: {}, made: {}, gathered: {} }, // gathered: nodes picked since the last rest
  get s() { return RR.ns('craft', this.DEFAULTS); },
  recipe(id) { return RR.RECIPES?.[id] || null; },
  known(id) { const r = this.recipe(id); return !!r && (r.start || !!this.s.known[id]); },
  learn(id) {
    const r = this.recipe(id);
    if (!r || this.known(id)) return false;
    this.s.known[id] = true;
    RR.bus.emit('craft:learned', { id, item: RR.ITEMS[r.out] });
    return true;
  },
  // Recipes of a station (and category), known ones first, in file order.
  list(station, cat) {
    const all = Object.values(RR.RECIPES || {}).filter((r) => r.station === station && (!cat || r.cat === cat) && RR.ITEMS[r.out]);
    return [...all.filter((r) => this.known(r.id)), ...all.filter((r) => !this.known(r.id))];
  },
  // A random unknown recipe suited to `tier` (for loot), or null when they are all known.
  unknownFor(tier = 1) {
    const pool = Object.values(RR.RECIPES || {}).filter((r) => !this.known(r.id) && r.tier <= tier && RR.ITEMS[`recipe_${r.id}`]);
    return pool.length ? Phaser.Utils.Array.GetRandom(pool).id : null;
  },

  can(id) {
    const r = this.recipe(id), inv = RR.Inventory, out = r && RR.ITEMS[r.out];
    if (!r || !inv || !out) return { ok: false, reason: 'Unknown recipe' };
    if (out.legendary || out.rarity === 'legendary') return { ok: false, reason: 'No hand can make this' };
    if (!this.known(id)) return { ok: false, reason: 'Recipe not learned' };
    if (r.needs.some(([i, n]) => inv.count(i) < n)) return { ok: false, reason: 'Missing materials' };
    if (inv.gold < r.gold) return { ok: false, reason: 'Not enough gold' };
    return { ok: true };
  },

  // craft(id) -> bool. All or nothing: the satchel and gold are untouched when it fails.
  craft(id) {
    const c = this.can(id);
    if (!c.ok) { RR.bus.emit('toast', { text: c.reason }); return false; }
    const r = this.recipe(id), inv = RR.Inventory, item = RR.ITEMS[r.out];
    const before = inv.grid.map((x) => (x ? { ref: x, qty: x.qty } : null));
    let carry = null;
    r.needs.forEach(([i, n]) => {
      if (!RR.GEAR_TYPES.includes(RR.ITEMS[i].type)) { inv.remove(i, n); return; }
      for (let k = 0; k < n; k++) { // gear: use the plainest copy, and keep its reforging and affixes
        const at = inv.grid.map((x, j) => [x, j]).filter(([x]) => x && x.id === i)
          .sort(([a], [b]) => !!a.lock - !!b.lock || (a.up || 0) - (b.up || 0) || (a.affixes?.length || 0) - (b.affixes?.length || 0))[0];
        const used = inv.removeAt(at[1], 1);
        if (used && (used.up || used.affixes || used.ench)) carry = used;
      }
    });
    let ok;
    if (carry && RR.GEAR_TYPES.includes(item.type)) {
      const slot = inv.newSlot(r.out, 1, carry.affixes);
      if (carry.up) slot.up = carry.up;
      if (carry.ench) slot.ench = carry.ench;
      ok = inv.firstEmpty() >= 0;
      if (ok) {
        inv.grid[inv.firstEmpty()] = slot;
        RR.bus.emit('item:added', { id: r.out, qty: 1, item });
        inv.changed();
      }
    } else ok = inv.add(r.out, r.qty);
    if (!ok) {
      before.forEach((b, i) => { if (b) b.ref.qty = b.qty; inv.grid[i] = b ? b.ref : null; });
      inv.changed();
      RR.bus.emit('toast', { text: 'Inventory full' });
      return false;
    }
    if (r.gold) inv.addGold(-r.gold);
    this.s.made[id] = (this.s.made[id] || 0) + 1;
    RR.bus.emit('craft:made', { id, item, qty: r.qty });
    return true;
  },

  // ---------------------------------------------------------------- bombs
  THROW_MS: 420, THROW_RANGE: 115, COOLDOWN: 900,
  TIER_DMG: [1, 1, 1.5, 2.2, 3], // index = tier of the place (enemy health grows 1, 1.6, 2.5, 3.6)
  throwBomb(item) {
    const scene = RR.Inventory.scene(), p = scene?.player, b = item.use.bomb;
    if (!p || p.state === 'dead') return false;
    if (RR.Interact?.locked) { RR.bus.emit('toast', { text: 'Throw it with the hotbar keys, 1 to 4' }); return false; }
    if (scene.scene.key === 'Interior') { RR.bus.emit('toast', { text: 'Not in here' }); return false; }
    const now = scene.time.now;
    if (scene._bombAt && now - scene._bombAt < this.COOLDOWN) return false;
    scene._bombAt = now;
    const x0 = p.x, y0 = p.y - 6;
    let d = 70, ang = p.aimAngle ?? (p.flipX ? Math.PI : 0);
    const ptr = scene.input.activePointer;
    if (p.mouseAim && ptr) {
      const w = scene.cameras.main.getWorldPoint(ptr.x, ptr.y);
      ang = Math.atan2(w.y - p.y, w.x - p.x);
      d = Phaser.Math.Clamp(Math.hypot(w.x - p.x, w.y - p.y), 14, this.THROW_RANGE);
    }
    // stop in front of walls
    let tx = p.x, ty = p.y;
    for (let k = 4; k <= d; k += 4) {
      const x = p.x + Math.cos(ang) * k, y = p.y + Math.sin(ang) * k, t = scene.solids?.getTileAtWorldXY?.(x, y);
      if (t && t.collides) break;
      tx = x; ty = y;
    }
    const spr = scene.add.image(x0, y0, item.icon).setScale(0.75).setDepth(y0 + 30);
    const shadow = scene.add.ellipse(x0, y0 + 6, 8, 3, 0x000000, 0.35).setDepth(4);
    const h = 16 + d * 0.16;
    scene.tweens.addCounter({
      from: 0, to: 1, duration: this.THROW_MS,
      onUpdate: (tw) => {
        if (!spr.active) return;
        const t = tw.getValue(), gx = x0 + (tx - x0) * t, gy = y0 + (ty - y0) * t;
        spr.setPosition(gx, gy - Math.sin(Math.PI * t) * h).setDepth(gy + 30).setRotation(t * 7);
        shadow.setPosition(gx, gy + 6 * (1 - t));
      },
      onComplete: () => { if (!spr.active) return; spr.destroy(); shadow.destroy(); this.burst(scene, tx, ty, b); },
    });
    RR.bus.emit('bomb:throw', { kind: b.kind, x: x0, y: y0 });
    return true;
  },

  FX: {
    fire: { color: 0xff8a2a, particle: 'fx/ember', school: 'fire' },
    frost: { color: 0xa8dcff, particle: 'fx/snow', school: 'frost' },
    poison: { color: 0x80c030, particle: 'fx/spore', school: 'poison' },
    shrapnel: { color: 0xd8cdb4, particle: 'fx/bone_chip', school: null },
  },
  burst(scene, x, y, b) {
    const p = scene.player, fx = this.FX[b.kind], C = RR.Combat, ADD = Phaser.BlendModes.ADD;
    if (!p || !p.active || !C) return;
    const tier = RR.Loot?.tierOf?.(scene, x, y) || 1, mult = this.TIER_DMG[tier] || 1, low = RR.LOW_FX || RR.Settings?.get?.().lowFx;
    const status = (e) => {
      if (b.kind === 'fire') return { kind: 'burn', dps: 3 * mult, duration: 3000 };
      if (b.kind === 'frost') return e.boss ? { kind: 'chill', dps: mult, duration: 3000 } : { kind: 'freeze', duration: 1600 };
      if (b.kind === 'poison') return { kind: 'poison', dps: 3 * mult, duration: 3000 };
      return { kind: 'bleed', dps: 4 * mult, duration: 3500 };
    };
    C.foesOf(p, x, y, b.r).forEach((e) => C.hit(p, e, {
      dmg: b.dmg * mult, crit: false, knock: 90, kind: 'spell', spell: `bomb_${b.kind}`, school: fx.school, status: status(e), color: fx.color,
    }));
    RR.FX?.ring?.(scene, x, y, { r0: 4, r1: b.r, color: fx.color, ms: 260 });
    RR.FX?.burst?.(scene, x, y - 4, fx.particle, { count: low ? 6 : 16, speed: 90, life: 600, ...(b.kind === 'shrapnel' ? { gravity: 120 } : {}) });
    if (b.kind === 'fire') {
      RR.playOnce(scene, 'fx/fire_burst', x, y - 6, { fps: 16, depth: y + 4, scale: 1.3, blend: ADD });
      RR.FX?.decal?.(scene, x, y + 1, 'fx/scorch', { life: 8000, alpha: 0.75, depth: 2 });
    }
    if (b.kind === 'frost') RR.playOnce(scene, 'fx/ice_shatter', x, y - 6, { fps: 16, depth: y + 4, scale: 1.1 });
    RR.FX?.shake?.(scene, 0.004, 120);
    const light = RR.Lights?.add?.(scene, { x, y: y - 4 }, { radius: b.r * 1.8, color: fx.color, intensity: 0.9 });
    if (light) scene.time.delayedCall(220, () => light.destroy?.());
    if (b.kind === 'poison') this.cloud(scene, x, y, b.r, mult);
    RR.bus.emit('bomb:burst', { kind: b.kind, x, y });
  },
  // Ten half-second ticks that keep foes in the cloud poisoned (status only, so no hit-stop on every tick).
  cloud(scene, x, y, r, mult) {
    const low = RR.LOW_FX || RR.Settings?.get?.().lowFx;
    const puffs = [[0, 0], [-0.5, 0.2], [0.5, 0.2], [-0.15, -0.4], [0.25, 0.5]].slice(0, low ? 2 : 5).map(([dx, dy]) => {
      const s = scene.add.sprite(x + dx * r, y + dy * r * 0.8, 'fx/poison_cloud', 0).setDepth(y + 12).setAlpha(0);
      if (scene.anims.exists('fx/poison_cloud')) s.play({ key: 'fx/poison_cloud', repeat: -1 });
      scene.tweens.add({ targets: s, alpha: 0.55, duration: 300 });
      return s;
    });
    let n = 0;
    scene.time.addEvent({
      delay: 500, repeat: 9,
      callback: () => {
        const p = scene.player;
        if (p?.active) RR.Combat.foesOf(p, x, y, r).forEach((e) => RR.Combat.applyStatus(e, 'poison', { dps: 3 * mult, duration: 1500, byPlayer: true }));
        if (++n === 9) puffs.forEach((s) => scene.tweens.add({ targets: s, alpha: 0, duration: 450, onComplete: () => s.destroy() }));
      },
    });
  },

  // ---------------------------------------------------------------- oils
  activeOil() { const now = Date.now(); return RR.Inventory?.buffs.find((b) => b.id === 'weapon_oil' && b.until > now)?.oil || null; },
  // Damage modifier: weapon strikes carry the oil, unless the blow already brings a status of its own.
  oilStrike(ctx) {
    const t = ctx.target;
    if (!ctx.attacker?.isPlayer || ctx.kind !== 'melee' || !ctx.weapon || ctx.spell || ctx.status || !t || t.isPlayer) return;
    const oil = this.activeOil();
    if (!oil) return;
    const dmg = RR.Stats.get().damage;
    if (oil === 'burn') ctx.status = { kind: 'burn', dps: Math.max(2, dmg * 0.2), duration: 2000 };
    else if (oil === 'bleed') ctx.status = { kind: 'bleed', dps: Math.max(2, dmg * 0.24), duration: 2000 };
    else if (oil === 'freeze') {
      const now = t.scene.time.now;
      if (!t.boss && now > (t._oilFreezeAt || 0) && Math.random() < 0.15) { t._oilFreezeAt = now + 6000; ctx.status = { kind: 'freeze', duration: 1000 }; }
      else if (!t.statuses?.freeze) ctx.status = { kind: 'chill', dps: Math.max(2, dmg * 0.12), duration: 1800 };
    }
  },

  // Hooks into the inventory and combat once both exist (this file loads before the inventory).
  install() {
    const inv = RR.Inventory;
    if (inv && !inv._craftApply) {
      const base = inv._craftApply = inv.apply;
      inv.apply = function (it) {
        const u = it?.use || {};
        if (u.bomb) return RR.Craft.throwBomb(it);
        if (!base.call(this, it)) return false;
        if (u.cure) { const p = this.scene()?.player; if (p) u.cure.forEach((k) => RR.Combat?.clearStatus?.(p, k)); }
        // one coating at a time, Venom Oil included
        if (u.oil) {
          this.buffs = this.buffs.filter((b) => b.id !== 'venom');
          RR.bus.emit('oil:applied', { kind: u.oil });
          RR.bus.emit('toast', { text: `${it.name} coats your blade`, icon: it.icon });
        } else if (u.buff?.id === 'venom') this.buffs = this.buffs.filter((b) => b.id !== 'weapon_oil');
        return true;
      };
    }
    if (RR.Combat?.modifiers && !this._mod) { this._mod = true; RR.Combat.modifiers.push((ctx) => this.oilStrike(ctx)); }
  },
};
RR.ns('craft', RR.Craft.DEFAULTS); // registers the save system's defaults

// Resting lets every gathering node grow back. (Registered here, before save.js, so the autosave sees it.)
RR.bus.on('bonfire:rest', ({ scene } = {}) => { RR.Craft.s.gathered = {}; RR.Nodes?.refresh?.(scene); });

// Recipe scrolls teach on pickup and leave the satchel at once.
RR.bus.on('item:added', ({ id, item }) => {
  if (!item?.recipe) return;
  const fresh = RR.Craft.learn(item.recipe);
  RR.Inventory.remove(id, RR.Inventory.count(id));
  RR.bus.emit('toast', { text: fresh ? `Learned ${item.name}` : 'You already know this recipe', icon: item.icon });
});

RR.addWorldPlugin({
  name: 'crafting',
  create() { RR.Craft.install(); },
  // drops of oil fall from a coated blade
  update(scene, time) {
    if (time < (scene._oilFxAt || 0)) return;
    scene._oilFxAt = time + 260;
    const p = scene.player, oil = p?.active && p.state !== 'dead' && RR.Craft.activeOil();
    if (!oil || RR.LOW_FX || RR.Settings?.get?.().lowFx) return;
    const a = p.aimAngle ?? 0;
    RR.FX?.burst?.(scene, p.x + Math.cos(a) * 11, p.y - 5 + Math.sin(a) * 11, { burn: 'fx/ember', freeze: 'fx/snow', bleed: 'fx/blood' }[oil], { count: 1, speed: 10, life: 450 });
  },
  shutdown(scene) { scene._bombAt = 0; scene._oilFxAt = 0; },
});
