// Loot tables and world pickups (ITEMS team).
//   RR.Loot.roll(table, tier) -> item id or null (one roll)
//   RR.Loot.drop(scene, x, y, idOrTable, {tier, qty, slot, affixes, persistKey, delay}) -> array of pickups
//   RR.Loot.setPiece(setId) -> an id of a piece of that set the player does not own yet (or null)
// Enemies drop from the table named after their type when `enemy:killed` fires (plus 'elite' for elites).
// Named tables 'set_<setId>' (e.g. 'set_speedster') drop one missing piece of that set: for secret caches.
// Pickups: bounce out, rarity glow/beam/label, magnet + auto pickup on walk-over (gear can also be taken with E).
RR.Loot = {
  // Fallback tiers when a region file gives none (REALM sets RR.regions[id].tier / RR.dungeons[id].tier).
  REGION_TIER: { hollowmere: 1, ashen_wood: 1, elder_downs: 1, weeping_fen: 2, sunken_coast: 2, bone_fields: 3, frostfang: 3, blackspire: 4 },
  DUNGEON_TIER: { drowned_crypt: 2, duskhold_cathedral: 3, blackspire_keep: 4 },
  MAGNET: 80,   // px: gold flies to the player from this far (items wait to be walked over or taken with E)
  REACH: 9,     // px: picked up when this close

  // Table: {rolls, chance (per roll), gold: [min, max], goldChance, rarityBonus, guaranteed: [ids], entries: [[id, weight]]}
  // Special entry ids: '@gear' (random non-legendary, non-set gear by tier/rarity), '@potion', '@material',
  // '@set' (a rare set piece matched to the place and tier), '@once:<id>' (that id only while the player lacks it),
  // '@recipe' (a crafting recipe of the place's tier or below that the player has not learned).
  TABLES: {
    skeleton:  { rolls: 1, chance: 0.35, gold: [2, 6], goldChance: 0.6, entries: [['bone_dust', 5], ['potion_health', 2], ['ration', 2], ['rusty_sword', 1], ['@gear', 2]] },
    ghoul:     { rolls: 1, chance: 0.4, gold: [3, 7], goldChance: 0.5, entries: [['bone_dust', 3], ['ration', 3], ['potion_health', 2], ['@gear', 2]] },
    wolf:      { rolls: 1, chance: 0.3, gold: [0, 0], goldChance: 0, entries: [['ration', 4], ['bone_dust', 2], ['@potion', 1]] },
    bat:       { rolls: 1, chance: 0.2, gold: [1, 3], goldChance: 0.3, entries: [['bone_dust', 2], ['@potion', 1]] },
    spider:    { rolls: 1, chance: 0.35, gold: [1, 4], goldChance: 0.3, entries: [['potion_poison', 3], ['bone_dust', 2], ['@gear', 1]] },
    bog_slime: { rolls: 1, chance: 0.4, gold: [2, 5], goldChance: 0.5, entries: [['potion_poison', 2], ['potion_mana', 3], ['ring_jade', 0.3]] },
    wraith:    { rolls: 1, chance: 0.5, gold: [5, 10], goldChance: 0.6, entries: [['frost_shard', 4], ['soul_essence', 2], ['potion_mana', 2], ['@gear', 2]] },
    cultist:   { rolls: 1, chance: 0.5, gold: [6, 14], goldChance: 0.8, entries: [['cultist_dagger', 1], ['cultist_robe', 1], ['ember_shard', 3], ['scroll_return', 1], ['potion_health', 2], ['@gear', 2]] },
    elite:     { rolls: 2, chance: 1, gold: [15, 30], goldChance: 1, rarityBonus: 1, entries: [['@gear', 6], ['@set', 0.7], ['potion_soul', 1], ['soul_essence', 2], ['rune_stone', 1]] },
    boss_ash_knight:    { rolls: 3, chance: 1, gold: [150, 220], goldChance: 1, rarityBonus: 3, guaranteed: ['ember_heart', 'potion_soul'], entries: [['@gear', 5], ['@set', 2], ['ember_shard', 3], ['rune_stone', 1]] },
    boss_bone_colossus: { rolls: 3, chance: 1, gold: [150, 220], goldChance: 1, rarityBonus: 3, guaranteed: ['crypt_key', 'skull_relic', '@once:fenwarden_chest'], entries: [['@gear', 5], ['@set', 2], ['soul_essence', 3], ['rune_stone', 2]] },
    boss_isildur:       { rolls: 3, chance: 1, gold: [400, 600], goldChance: 1, rarityBonus: 4, guaranteed: ['@once:hollow_king_chest', 'potion_soul'], entries: [['@gear', 4], ['@set', 3], ['rune_stone', 2]] },
    chest:      { rolls: 2, chance: 0.9, gold: [10, 25], goldChance: 1, rarityBonus: 1, entries: [['@gear', 4], ['@set', 0.3], ['@potion', 4], ['@material', 2], ['scroll_return', 1]] },
    chest_rich: { rolls: 3, chance: 1, gold: [40, 80], goldChance: 1, rarityBonus: 2, entries: [['@gear', 7], ['@set', 0.9], ['potion_soul', 2], ['@potion', 2], ['rune_stone', 1]] },
    default:    { rolls: 1, chance: 0.3, gold: [1, 5], goldChance: 0.5, entries: [['bone_dust', 2], ['@potion', 2], ['@gear', 1]] },
  },
  // Crafting materials by enemy type (CRAFT team): extra rolls on top of the tables above, [id, chance].
  // Tier 3+ foes have a one in three chance of dropping a second one.
  MATS: {
    skeleton: [['iron_ore', 0.12]], ghoul: [['bone_dust', 0.2], ['grimleaf', 0.08]], wolf: [['beast_hide', 0.5]], bat: [['beast_hide', 0.12]],
    spider: [['venom_sac', 0.4]], bog_slime: [['venom_sac', 0.3], ['fen_cap', 0.25]], wraith: [['soul_essence', 0.06]], cultist: [['ember_shard', 0.15]],
    drowned_sailor: [['driftwood', 0.35], ['iron_ore', 0.15]], barrow_wight: [['frost_shard', 0.25], ['soul_essence', 0.08]],
    blight_knight: [['dark_ore', 0.45], ['venom_sac', 0.15]], ash_wraith: [['ember_shard', 0.3], ['soul_essence', 0.08]],
    boss_ash_knight: [['dark_ore', 1], ['ember_shard', 1]], boss_bone_colossus: [['bone_dust', 1], ['soul_essence', 1]], boss_isildur: [['dark_ore', 1], ['rune_stone', 1]],
  },
  // Chance of a recipe scroll the player has not learned yet, by table.
  RECIPES: { elite: 0.25, chest: 0.2, chest_rich: 0.35, boss_ash_knight: 1, boss_bone_colossus: 1, boss_isildur: 1 },
  POTIONS: [['potion_health', 5], ['potion_mana', 3], ['ration', 3], ['potion_poison', 1], ['potion_health_greater', 0.8], ['potion_mana_greater', 0.5], ['potion_soul', 0.4]],
  MATERIALS: [['bone_dust', 4], ['ember_shard', 2], ['frost_shard', 2], ['soul_essence', 1], ['rune_stone', 0.5]],

  // Region or dungeon id at (x, y) (or where the player is). Interiors count as the region they open onto.
  placeOf(scene, x, y) {
    if (!scene) return null;
    const key = scene.scene?.key;
    if (key === 'Dungeon') return scene.dungeonId || scene.sceneData?.id || null;
    if (key === 'World') return (x != null ? RR.regionAt?.(x, y) : null) || scene.currentRegion || null;
    return RR.interiors?.[scene.interiorId || scene.sceneData?.id]?.exitTo?.region || 'hollowmere';
  },
  // Tier (1-4) of the region at (x, y), or of the place the player is in.
  tierOf(scene, x, y) {
    if (!scene) return 1;
    const id = this.placeOf(scene, x, y);
    if (scene.scene?.key === 'Dungeon') return RR.dungeons?.[id]?.tier || this.DUNGEON_TIER[id] || 3;
    return RR.regions?.[id]?.tier || this.REGION_TIER[id] || 1;
  },
  owned(id, scene) {
    if (RR.Inventory?.has?.(id)) return true;
    return !!(scene?.loot || []).find((pk) => pk.id === id && !pk.done);
  },
  // A piece of `setId` the player does not own yet (random among the missing), or null when complete.
  setPiece(setId, scene) {
    const s = RR.SETS?.[setId];
    if (!s) return null;
    const missing = s.pieces.filter((id) => !this.owned(id, scene || RR.Inventory?.scene?.()));
    return missing.length ? Phaser.Utils.Array.GetRandom(missing) : null;
  },
  // '@set': sets found at this place weigh most; lesser sets of the same tier can turn up anywhere.
  rollSet(scene, tier) {
    const place = this.placeOf(scene);
    const cands = [];
    Object.values(RR.SETS || {}).forEach((s) => {
      const here = s.places.includes(place);
      const w = here ? (s.legendary ? 0.5 : 1) : !s.legendary && s.tier === tier ? 0.25 : 0;
      if (w) cands.push([s.id, w]);
    });
    if (!cands.length) return null;
    const setId = this.pickWeighted(cands), s = RR.SETS[setId];
    // missing pieces are three times as likely, so sets can be completed
    return this.pickWeighted(s.pieces.map((id) => [id, this.owned(id, scene) ? 1 : 3]));
  },
  pickWeighted(entries) {
    const total = entries.reduce((a, e) => a + e[1], 0);
    let r = Math.random() * total;
    for (const [id, w] of entries) { if ((r -= w) <= 0) return id; }
    return entries[entries.length - 1][0];
  },
  // Rarity odds shift upward with tier and the table's bonus. Never legendary (those are found at altars).
  bonus: 0, // added to every rarity roll (the blood moon, src/systems/world_events.js)
  pickRarity(tier = 1, bonus = 0) {
    const t = tier + bonus + (this.bonus || 0);
    return this.pickWeighted([['common', Math.max(8, 60 - 10 * t)], ['uncommon', 30], ['rare', 6 + 5 * t], ['epic', Math.max(0, 1 + 2 * (t - 2))]]);
  },
  gearOf(rarity) {
    return Object.values(RR.ITEMS).filter((it) => !it.legendary && !it.set && !it.special && !it.noSell && !it.crafted && it.rarity === rarity && RR.GEAR_TYPES.includes(it.type));
  },
  // Can this item be found only once? (The drop key asks first.) Keys, legendaries and `special` gear; the rest
  // comes back from shops, crafting, chests or foes.
  once(id) { const it = RR.ITEMS[id]; return !!it && (it.type === 'key' || it.rarity === 'legendary' || !!it.legendary || !!it.special || (!!it.set && !RR.SETS?.[it.set]?.places?.length)); },

  // Resolve one special id ('@once:x', '@set', ...) or a plain id.
  resolve(id, tier, t = {}, scene) {
    if (id.startsWith('@once:')) { const x = id.slice(6); return this.owned(x, scene) ? null : x; }
    if (id === '@set') return this.rollSet(scene || RR.Inventory?.scene?.(), tier) || this.resolve('@gear', tier, t, scene);
    if (id === '@recipe') { const x = RR.Craft?.unknownFor?.(tier); return x && !this.owned(`recipe_${x}`, scene) ? `recipe_${x}` : null; }
    if (id === '@potion') return this.pickWeighted(this.POTIONS);
    if (id === '@material') return this.pickWeighted(this.MATERIALS);
    if (id === '@gear') {
      let r = this.pickRarity(tier, t.rarityBonus || 0), pool = this.gearOf(r);
      while (!pool.length && r !== 'common') { r = { epic: 'rare', rare: 'uncommon', uncommon: 'common' }[r]; pool = this.gearOf(r); }
      return pool.length ? Phaser.Utils.Array.GetRandom(pool).id : null;
    }
    return id;
  },
  roll(table, tier = 1, scene) {
    const t = typeof table === 'string' ? this.TABLES[table] : table;
    if (!t) return RR.ITEMS[table] ? table : null;
    if (Math.random() > (t.chance ?? 1)) return null;
    return this.resolve(this.pickWeighted(t.entries), tier, t, scene);
  },

  drop(scene, x, y, idOrTable, opts = {}) {
    if (!scene || !scene.sys) return [];
    const tier = opts.tier || this.tierOf(scene);
    const out = [];
    if (typeof idOrTable === 'string' && idOrTable.startsWith('set_') && RR.SETS?.[idOrTable.slice(4)]) {
      const pid = this.setPiece(idOrTable.slice(4), scene) || this.rollSet(scene, tier) || '@gear';
      return this.drop(scene, x, y, pid.startsWith('@') ? this.resolve(pid, tier, {}, scene) : pid, opts);
    }
    let table = typeof idOrTable === 'string' ? this.TABLES[idOrTable] : idOrTable && typeof idOrTable === 'object' ? idOrTable : null;
    if (table && opts.bonus) table = { ...table, rarityBonus: (table.rarityBonus || 0) + opts.bonus }; // elites with a trait
    if (!table) {
      if (idOrTable === 'gold') return this.dropGold(scene, x, y, opts.qty || 10, opts);
      const pk = this.spawn(scene, x, y, idOrTable, { ...opts, tier });
      return pk ? [pk] : [];
    }
    const ids = (table.guaranteed || []).map((id) => this.resolve(id, tier, table, scene)).filter(Boolean);
    for (let i = 0; i < (table.rolls || 1); i++) { const id = this.roll(table, tier, scene); if (id) ids.push(id); }
    if (typeof idOrTable === 'string') {
      (this.MATS[idOrTable] || []).forEach(([id, chance]) => {
        if (!RR.ITEMS[id] || Math.random() >= chance) return;
        ids.push(id);
        if (tier >= 3 && Math.random() < 0.33) ids.push(id);
      });
      const scroll = Math.random() < (this.RECIPES[idOrTable] || 0) && this.resolve('@recipe', tier, table, scene);
      if (scroll) ids.push(scroll);
    }
    ids.forEach((id, i) => { const pk = this.spawn(scene, x, y, id, { tier, delay: i * 90 }); if (pk) out.push(pk); });
    if (table.gold && table.gold[1] > 0 && Math.random() < (table.goldChance ?? 1)) {
      const amt = Math.round(Phaser.Math.Between(table.gold[0], table.gold[1]) * (1 + 0.5 * (tier - 1)) * (RR.Difficulty?.def.reward || 1));
      if (amt > 0) out.push(...this.dropGold(scene, x, y, amt, { delay: ids.length * 90 }));
    }
    return out;
  },

  // Materials of an enemy type that has no loot table of its own (it rolled 'default').
  dropMats(scene, x, y, type, tier) {
    (this.MATS[type] || []).forEach(([id, chance], i) => { if (RR.ITEMS[id] && Math.random() < chance) this.spawn(scene, x, y, id, { tier, qty: tier >= 3 && Math.random() < 0.33 ? 2 : 1, delay: 90 + i * 90 }); });
  },

  dropGold(scene, x, y, amount, opts = {}) {
    const n = Math.min(3, Math.ceil(amount / 12)), out = [];
    for (let i = 0; i < n; i++) {
      const part = i < n - 1 ? Math.floor(amount / n) : amount - Math.floor(amount / n) * (n - 1);
      out.push(this.spawn(scene, x, y, 'gold', { ...opts, gold: part, delay: (opts.delay || 0) + i * 60 }));
    }
    return out;
  },

  // ---------- pickups
  spawn(scene, x, y, id, opts = {}) {
    const isGold = id === 'gold';
    const def = isGold ? null : RR.ITEMS[id];
    if (!isGold && !def) { console.warn('loot: unknown item', id); return null; }
    const slot = isGold ? null : opts.slot || { id, qty: opts.qty || 1, affixes: opts.affixes !== undefined ? opts.affixes : RR.Inventory?.rollAffixes(id, opts.tier) };
    const rarity = isGold ? 'common' : def.rarity;
    const key = isGold ? (opts.pile ? 'items/gold_pile' : 'items/coin_spin') : def.icon;
    // landing spot: a small random fan, kept out of walls
    let tx = x, ty = y;
    if (!opts.still) {
      const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 12;
      tx = x + Math.cos(a) * r; ty = y + Math.sin(a) * r * 0.7;
      const tile = scene.solids?.getTileAtWorldXY?.(tx, ty);
      if (tile && tile.collides) { tx = x; ty = y; }
    }
    const spr = scene.add.sprite(x, y, scene.textures.exists(key) ? key : 'items/key').setDepth(ty);
    if (isGold && !opts.pile && scene.anims.exists('items/coin_spin')) spr.play({ key: 'items/coin_spin', frameRate: 10, startFrame: Phaser.Math.Between(0, 3) });
    if (isGold && !opts.pile) spr.setScale(0.75);
    if (def?.tint) spr.setTint(def.tint);
    const pk = { spr, id, slot, gold: opts.gold || 0, rarity, def, persistKey: opts.persistKey, scene, dropped: !!opts.dropped, landed: false, born: scene.time.now + (opts.delay || 0), fx: [] };
    spr.lootPickup = pk;
    (scene.loot = scene.loot || []).push(pk);

    const big = !isGold && RR.GEAR_TYPES.includes(def.type);
    pk.magnet = isGold;
    if (opts.still) { spr.setPosition(tx, ty); this.land(pk, tx, ty); }
    else {
      spr.setVisible(false);
      scene.time.delayedCall(opts.delay || 0, () => {
        if (!spr.active) return;
        spr.setVisible(true);
        const h = 14 + Math.random() * 8, x0 = x, y0 = y;
        scene.tweens.addCounter({
          from: 0, to: 1, duration: 420, ease: 'Linear',
          onUpdate: (tw) => { const t = tw.getValue(); spr.setPosition(Math.round(x0 + (tx - x0) * t), Math.round(y0 + (ty - y0) * t - Math.sin(Math.PI * t) * h)); },
          onComplete: () => {
            if (!spr.active) return;
            scene.tweens.add({ targets: spr, y: ty - 3, duration: 110, yoyo: true, ease: 'Quad.out', onComplete: () => spr.active && this.land(pk, tx, ty) });
          },
        });
      });
    }
    if (!isGold && RR.RARITY[rarity].order >= 3) RR.bus.emit('loot:drop', { id, rarity, x: tx, y: ty });
    if (big && RR.Interact) RR.Interact.add(scene, spr, { label: () => `Take ${RR.Inventory?.itemOf(slot)?.name || def.name}`, range: 16, onUse: () => this.collect(pk) });
    return pk;
  },

  // Landed: rarity glow, beam, label, gentle bob. Epic/legendary beams draw above the night darkness (900000).
  land(pk, x, y) {
    const { scene, spr, rarity } = pk;
    pk.landed = true;
    pk.home = { x, y };
    const r = RR.RARITY[rarity], ord = r.order, low = RR.LOW_FX || RR.Settings?.get?.().lowFx;
    const add = (o) => { pk.fx.push(o); return o; };
    if (ord >= 1 && scene.textures.exists('items/fx/loot_glow')) {
      add(scene.add.image(x, y + 5, this.tinted(scene, 'items/fx/loot_glow', r.color)).setTint(r.color).setAlpha(0.55).setDepth(3).setBlendMode(Phaser.BlendModes.ADD));
    }
    if (ord >= 2 && scene.textures.exists('items/fx/loot_beam')) {
      const tall = ord >= 4 ? 2.2 : ord === 3 ? 1.3 : 0.6;
      const beam = add(scene.add.image(x, y + 5, this.tinted(scene, 'items/fx/loot_beam', r.color)).setOrigin(0.5, 1).setTint(r.color)
        .setScale(ord >= 4 ? 1.5 : 1, tall).setAlpha(ord >= 3 ? 0.7 : 0.55).setDepth(ord >= 3 ? 900001 : y + 2).setBlendMode(Phaser.BlendModes.ADD));
      if (ord >= 3 && !low) scene.tweens.add({ targets: beam, alpha: { from: 0.45, to: 0.85 }, scaleX: beam.scaleX * 1.25, duration: ord >= 4 ? 700 : 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    if (ord >= 4 && !low && scene.textures.exists('fx/ember')) {
      add(scene.add.particles(x, y, 'fx/ember', {
        x: { min: -4, max: 4 }, speedY: { min: -40, max: -18 }, lifespan: 1400, frequency: 140, maxAliveParticles: 12,
        tint: r.color, alpha: { start: 1, end: 0 }, blendMode: 'ADD',
      }).setDepth(y + 3));
    }
    if (ord >= 3) { const l = RR.Lights?.add?.(scene, { x, y }, { radius: ord >= 4 ? 70 : 45, color: r.color, intensity: ord >= 4 ? 0.9 : 0.6, flicker: 'magic' }); if (l) add(l); }
    if (ord >= 2) {
      const name = RR.Inventory?.itemOf(pk.slot)?.name || pk.def.name;
      pk.label = add(this.label(scene, x, y - 10, name, r.css).setDepth(y + 60).setVisible(ord >= 4));
    }
    if (!low) pk.bob = scene.tweens.add({ targets: spr, y: y - 1, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  },

  // Canvas renderer cannot tint: build a coloured copy of a white texture once (WebGL just uses setTint).
  tinted(scene, key, color) {
    if (scene.webgl || scene.game.renderer.type === Phaser.WEBGL) return key;
    const out = `${key}#${color.toString(16)}`;
    if (scene.textures.exists(out)) return out;
    const src = scene.textures.get(key).getSourceImage();
    const tex = scene.textures.createCanvas(out, src.width, src.height);
    const ctx = tex.getContext();
    ctx.drawImage(src, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
    ctx.fillRect(0, 0, src.width, src.height);
    tex.refresh();
    return out;
  },

  // Floating name: UIKit pixel font when the UI team provides it, else a small canvas text.
  label(scene, x, y, str, color) {
    let t = null;
    try { t = RR.UIKit?.text?.(scene, Math.round(x), Math.round(y), str, { font: 'small', color, align: 'center' }); } catch { t = null; }
    if (!t || !t.setOrigin) t = scene.add.text(Math.round(x), Math.round(y), str, { fontFamily: 'monospace', fontSize: '8px', color, stroke: '#0d0a10', strokeThickness: 2 });
    return t.setOrigin(0.5, 1);
  },

  // Experience from a kill flies to the player as a few motes. The XP itself is given at once (RR.Progress); these only show it.
  xpMotes(scene, x, y, xp) {
    const list = scene.xpMotes = scene.xpMotes || [], p = scene.player;
    if (!p || !scene.sys.isActive() || !scene.textures.exists('fx/wisp')) return;
    const n = Math.min(5, 1 + Math.floor(xp / 15), 40 - list.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = scene.add.image(x, y - 6, 'fx/wisp').setTint(0xb8f0a0).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e5);
      list.push({ s, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 30, t: -i * 50 });
    }
  },
  updateMotes(scene, delta) {
    const list = scene.xpMotes, p = scene.player;
    if (!list?.length) return;
    const dt = delta / 1000;
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i], s = m.s;
      m.t += delta;
      if (m.t < 0) continue;
      const dx = p.x - s.x, dy = p.y - 8 - s.y, d = Math.hypot(dx, dy), pull = Math.min(1, m.t / 350) * 900;
      m.vx = (m.vx + (dx / (d || 1)) * pull * dt) * 0.92; m.vy = (m.vy + (dy / (d || 1)) * pull * dt) * 0.92;
      s.x += m.vx * dt; s.y += m.vy * dt;
      if (d < 7 || m.t > 1600 || !p.active) { s.destroy(); list.splice(i, 1); }
    }
  },

  collect(pk) {
    if (pk.done || !pk.spr.active) return false;
    const inv = RR.Inventory;
    if (!inv) return false;
    if (pk.id === 'gold') inv.addGold(pk.gold);
    else if (!inv.addSlot(pk.slot)) {
      const now = pk.scene.time.now;
      if (!(pk.warnAt > now)) { RR.bus.emit('toast', { text: 'Inventory full' }); pk.warnAt = now + 2500; }
      return false;
    }
    pk.done = true;
    if (pk.persistKey) RR.ns('world', { pickupsTaken: {} }).pickupsTaken[pk.persistKey] = true;
    RR.bus.emit('loot:pickup', { id: pk.id, rarity: pk.rarity, qty: pk.gold || pk.slot?.qty || 1 });
    this.remove(pk, true);
    return true;
  },

  remove(pk, flourish) {
    const { scene, spr } = pk;
    pk.fx.forEach((o) => o.destroy?.());
    pk.fx = [];
    pk.bob?.stop();
    if (scene.loot) scene.loot = scene.loot.filter((p) => p !== pk);
    RR.Interact?.remove(spr);
    if (flourish && spr.active) {
      scene.tweens.add({ targets: spr, y: spr.y - 10, alpha: 0, duration: 220, ease: 'Quad.out', onComplete: () => spr.destroy() });
    } else spr.destroy();
  },
};

// Enemies drop loot from the table named after their type.
RR.bus.on('enemy:killed', ({ enemy, type, x, y, scene, elite, noLoot }) => {
  if (!scene || !scene.sys || enemy?.ally || noLoot) return; // summons/splits/allies drop nothing
  if (Math.random() >= (RR.Packs?.share(enemy) ?? 1)) return; // bigger groups, not more loot (v1.4)
  const tier = RR.Loot.tierOf(scene, x, y);
  RR.Loot.drop(scene, x, y, RR.Loot.TABLES[type] ? type : 'default', { tier });
  if (!RR.Loot.TABLES[type]) RR.Loot.dropMats(scene, x, y, type, tier);
  if (elite || enemy?.elite) RR.Loot.drop(scene, x, y, 'elite', { tier, bonus: enemy?.traits ? 1 : 0 });
  // The Sigil of the Crown: COMBAT drops it on the Ash Knight's first kill; this is the safety net.
  if (type === 'boss_ash_knight') {
    scene.time.delayedCall(1500, () => {
      if (scene.sys && scene.sys.isActive() && !RR.Loot.owned('sigil_crown', scene)) RR.Loot.drop(scene, x, y, 'sigil_crown', { tier });
    });
  }
});

// Pickup magnet + walk-over collection.
RR.addWorldPlugin({
  name: 'loot',
  create(scene) { scene.loot = scene.loot || []; }, // spawners (gold piles) may have added some already
  update(scene, time, delta) {
    const p = scene.player;
    if (p?.active) RR.Loot.updateMotes(scene, delta);
    if (!p || !p.active || !scene.loot || !scene.loot.length) return;
    if (p.state === 'dead' || (p.hp != null && p.hp <= 0)) return;
    const now = scene.time.now;
    let nearest = null, nearD = 64;
    for (const pk of scene.loot.slice()) {
      if (!pk.landed || now < pk.born + 250) continue;
      const s = pk.spr, d = Phaser.Math.Distance.Between(p.x, p.y, s.x, s.y);
      if (pk.dropped) { if (d > 30) pk.dropped = false; continue; } // thrown away on purpose: not picked up until you have stepped back
      if (d < RR.Loot.REACH) { RR.Loot.collect(pk); continue; }
      if (pk.label && pk.rarity !== 'legendary') { pk.label.setVisible(false); if (d < nearD) { nearest = pk; nearD = d; } }
      if (pk.magnet && d < RR.Loot.MAGNET && !(pk.warnAt > now)) {
        pk.bob?.stop(); pk.bob = null;
        const k = Math.min(1, (delta / 1000) * (6 + (RR.Loot.MAGNET - d) * 0.4));
        s.x += (p.x - s.x) * k; s.y += (p.y - s.y) * k;
        pk.fx.forEach((o) => { if (o.setPosition && o !== pk.label) o.setPosition(s.x, s.y + 5); });
      }
    }
    // only the closest rare/epic name is shown, so piles of loot stay readable
    if (nearest) nearest.label.setVisible(true);
  },
  shutdown(scene) { scene.loot = []; scene.xpMotes = []; },
});
