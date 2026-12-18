// Your camp (v0.23): an old ruin in the wild just west of Hollowmere, rebuilt project by project at the planning desk
// inside (screen 'Camp'). Clearing the rubble comes first; then a stash, a forge, a garden, a trophy wall and beds.
//   RR.Camp.built(id) / .canBuild(id) -> {ok, why} / .build(id)      RR.CAMP_PROJECTS: name, text, gold, mats {id: n}, needs
//   Trophies (world bosses drop them) hang on the wall for small lasting bonuses (RR.CAMP_TROPHIES, folded into RR.Stats).
//   The stash: RR.Camp.stash() is a list of slot objects (screen 'Stash'). The garden grows potions every GARDEN_MS.
//   The camp itself: interior 'camp' (src/world/interiors/camp.js); outside, the ruin (later the camp) and its door are
//   placed by the 'camp-site' world plugin below, on open ground near SITE.
//   State: RR.ns('camp', {built: {}, trophies: {}, stash: [], gardenAt: 0}).  Event: camp:built {id}.
RR.CAMP_PROJECTS = {
  clear: { name: 'Clear the rubble', text: 'Haul the stones out and light a fire. Rest by it to heal.', gold: 80, mats: {} },
  stash: { name: 'Stash chest', text: 'A strongbox for what you do not want to carry. 40 slots.', gold: 120, mats: { iron_ore: 3 }, needs: 'clear' },
  forge: { name: 'Forge', text: 'An anvil and a forge of your own: craft arms and armour here.', gold: 350, mats: { iron_ore: 6, dark_ore: 2, ember_shard: 2 }, needs: 'clear' },
  garden: { name: 'Garden', text: 'Herb beds. Every ten minutes they give two healing potions.', gold: 200, mats: { grimleaf: 4, fen_cap: 2 }, needs: 'clear' },
  trophies: { name: 'Trophy wall', text: 'Hang the trophies of great foes here. Each gives a small lasting bonus.', gold: 250, mats: { driftwood: 4, beast_hide: 2 }, needs: 'clear' },
  beds: { name: 'Beds', text: 'Beds for you and your companions. Sleep until morning and wake well rested.', gold: 300, mats: { driftwood: 4, beast_hide: 4 }, needs: 'clear' },
};
// boss: who drops it (every kill until you own or have hung it; saves where the boss is already dead get it on load)
RR.CAMP_TROPHIES = {
  trophy_marshal: { stats: { armor: 3 }, text: '+3 armor', boss: 'boss_ash_knight' },
  trophy_colossus: { stats: { critMult: 0.1 }, text: '+10% critical damage', boss: 'boss_bone_colossus' },
  trophy_chains: { stats: { maxHp: 12 }, text: '+12 health', boss: 'uw_gaoler' },
};
Object.assign(RR.ITEMS, {
  trophy_marshal: { id: 'trophy_marshal', name: 'Horned Helm of the Ash Knight', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_marshal', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Still warm from the fire inside it. Hang it somewhere it can watch the door.' },
  trophy_colossus: { id: 'trophy_colossus', name: 'Heart of the Bone Colossus', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_colossus', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'It beats once a minute. Smiths would give a great deal to work beside it.' },
  trophy_chains: { id: 'trophy_chains', name: 'The Gaoler\'s Shackle', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_chains', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Broken at last. Whatever he kept locked up, he has stopped keeping it.' },
});
{
  const owed = (id) => !RR.Camp.S().trophies[id] && !RR.Inventory.has(id) && !RR.Inventory.grid.some((s) => s?.id === id);
  RR.bus.on('boss:end', ({ killed, enemy } = {}) => {
    const id = killed && Object.keys(RR.CAMP_TROPHIES).find((k) => RR.CAMP_TROPHIES[k].boss === enemy?.type);
    if (id && owed(id) && enemy.scene) RR.dropStoryItems(enemy.scene, enemy.x, enemy.y, [id]);
  });
  RR.bus.on('game:loaded', () => Object.entries(RR.CAMP_TROPHIES).forEach(([id, t]) => { if (RR.state.world?.bossesKilled?.[t.boss] && owed(id)) RR.Inventory.add(id, 1); }));
}

RR.Camp = {
  SITE: { tx: 80, ty: 134 }, // the v0.15 realm tile the ruin is placed near (west of Hollowmere, off the road); see site()
  GARDEN_MS: 10 * 60 * 1000,
  STASH_SIZE: 40,
  S: () => RR.ns('camp', { built: {}, trophies: {}, stash: [], gardenAt: 0 }),
  built(id) { return !!this.S().built[id]; },
  canBuild(id) {
    const p = RR.CAMP_PROJECTS[id], inv = RR.Inventory;
    if (!p) return { ok: false, why: '' };
    if (this.built(id)) return { ok: false, why: 'Built' };
    if (p.needs && !this.built(p.needs)) return { ok: false, why: `First: ${RR.CAMP_PROJECTS[p.needs].name}` };
    if (inv.gold < p.gold) return { ok: false, why: `Needs ${p.gold} gold` };
    const short = Object.entries(p.mats).find(([m, n]) => inv.count(m) < n);
    if (short) return { ok: false, why: `Needs ${short[1]} ${RR.ITEMS[short[0]]?.name || short[0]}` };
    return { ok: true, why: '' };
  },
  build(id) {
    if (!this.canBuild(id).ok) return false;
    const p = RR.CAMP_PROJECTS[id], inv = RR.Inventory;
    inv.spendGold(p.gold);
    Object.entries(p.mats).forEach(([m, n]) => inv.remove(m, n));
    this.S().built[id] = true;
    if (id === 'garden') this.S().gardenAt = Date.now();
    this.dirty = true; // the camp interior rebuilds itself when the screen closes
    RR.bus.emit('toast', { text: `Camp: ${p.name} done`, color: 0xffd34a, icon: 'ui/icon_quest' });
    RR.bus.emit('camp:built', { id });
    RR.Save?.save?.();
    return true;
  },

  // Bonuses of the hung trophies, added to RR.Stats.
  stats() {
    const out = {};
    Object.keys(this.S().trophies).forEach((id) => Object.entries(RR.CAMP_TROPHIES[id]?.stats || {}).forEach(([k, v]) => { out[k] = (out[k] || 0) + v; }));
    return out;
  },
  hangTrophies() {
    const inv = RR.Inventory, got = Object.keys(RR.CAMP_TROPHIES).filter((id) => !this.S().trophies[id] && inv.count(id) > 0);
    got.forEach((id) => { inv.remove(id, 1); this.S().trophies[id] = true; RR.bus.emit('toast', { text: `${RR.ITEMS[id].name} hung: ${RR.CAMP_TROPHIES[id].text}`, color: 0xffd34a }); });
    if (!got.length) RR.bus.emit('toast', { text: Object.keys(this.S().trophies).length ? 'No new trophies to hang' : 'Great foes drop trophies: the Ash Knight, the Bone Colossus, the Gaoler. Bring them here.', color: RR.UIKit.colors.muted });
    else this.dirty = true;
    return got.length;
  },

  gardenReady() { return this.built('garden') && Date.now() - this.S().gardenAt >= this.GARDEN_MS; },
  harvest() {
    if (!this.gardenReady()) {
      const m = Math.ceil((this.GARDEN_MS - (Date.now() - this.S().gardenAt)) / 60000);
      RR.bus.emit('toast', { text: `The herbs need ${m} more minute${m === 1 ? '' : 's'}`, color: RR.UIKit.colors.muted });
      return false;
    }
    if (!RR.Inventory.add('potion_health', 2)) { RR.bus.emit('toast', { text: 'Your satchel is full', color: RR.UIKit.colors.danger }); return false; }
    this.S().gardenAt = Date.now();
    RR.bus.emit('toast', { text: 'Harvested: 2 Healing Potions', color: 0x8ad07a });
    return true;
  },

  rest(scene) {
    const p = scene.player;
    if (p) { p.heal?.(p.maxHp); p.restoreStamina?.(p.maxStamina); }
    RR.bus.emit('toast', { text: 'You rest by the fire. Your wounds close.', color: 0xffb060 });
  },
  sleep(scene) {
    this.rest(scene);
    RR.TimeOfDay.set(0.3);
    RR.Inventory.buffs.push({ id: 'well_rested', name: 'Well Rested', stats: { maxStamina: 15, moveSpeed: 0.05 }, until: Date.now() + 10 * 60 * 1000, tick: 0 });
    RR.Inventory.changed();
    RR.bus.emit('toast', { text: 'You sleep until morning and wake well rested: more stamina and a lighter step for 10 minutes.', color: 0xb8c8ff });
  },

  // The stash: slot objects kept between visits. Key items stay with you.
  stash() { return this.S().stash; },
  deposit(index) {
    const inv = RR.Inventory, obj = inv.grid[index], st = this.stash();
    if (!obj) return false;
    const it = inv.def(obj.id);
    if (it?.type === 'key') { RR.bus.emit('toast', { text: 'Key items stay with you', color: RR.UIKit.colors.muted }); return false; }
    const max = inv.stackMax(obj.id);
    let left = obj.qty || 1;
    if (max > 1 && !obj.affixes) st.forEach((s) => { if (left && s.id === obj.id && !s.affixes && s.qty < max) { const n = Math.min(left, max - s.qty); s.qty += n; left -= n; } });
    if (left && st.length >= this.STASH_SIZE) { RR.bus.emit('toast', { text: 'The stash is full', color: RR.UIKit.colors.danger }); if (left === (obj.qty || 1)) return false; }
    if (left && st.length < this.STASH_SIZE) { st.push({ ...obj, qty: left }); left = 0; }
    if (left) obj.qty = left; else inv.grid[index] = null;
    inv.changed();
    return true;
  },
  withdraw(i) {
    const inv = RR.Inventory, st = this.stash(), obj = st[i];
    if (!obj) return false;
    const max = inv.stackMax(obj.id);
    let left = obj.qty || 1;
    if (max > 1 && !obj.affixes) inv.grid.forEach((s) => { if (left && s && s.id === obj.id && !s.affixes && s.qty < max) { const n = Math.min(left, max - s.qty); s.qty += n; left -= n; } });
    while (left > 0) {
      const e = inv.firstEmpty();
      if (e < 0) break;
      const n = max > 1 && !obj.affixes ? Math.min(left, max) : left;
      inv.grid[e] = { ...obj, qty: n };
      left -= n;
    }
    if (left === (obj.qty || 1)) { RR.bus.emit('toast', { text: 'Your satchel is full', color: RR.UIKit.colors.danger }); return false; }
    if (left) obj.qty = left; else st.splice(i, 1);
    inv.changed();
    return true;
  },

  // The realm tile of the ruin: the open tile nearest SITE with open ground around it (found once).
  site() {
    if (this._site) return this._site;
    const R = RR.Realm, made = R.get(RR.USE_DRAFTS), N = R.SIZE;
    const open = (x, y) => x >= 0 && y >= 0 && x < N && y < N && made.land[y * N + x] && !made.core[y * N + x] && !RR.LEGEND[made.rows[y][x]]?.solid && made.rows[y][x] !== '=';
    const roomy = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (!open(x + i, y + j)) return false; return true; };
    const { tx, ty } = R.fromV3 ? R.fromV3(this.SITE.tx, this.SITE.ty) : this.SITE;
    for (let r = 0; r < 20; r++) for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) if (roomy(x, y)) return (this._site = { tx: x, ty: y });
    return (this._site = { tx, ty });
  },
};

// Outside: the ruin (or the camp, once the rubble is cleared) and its door.
RR.addWorldPlugin({
  name: 'camp-site',
  create(scene) {
    if (scene.scene.key !== 'World') return;
    const T = RR.TILE, s = RR.Camp.site(), x = s.tx * T + 8, y = s.ty * T + 16;
    const key = RR.Camp.built('clear') ? 'camp/camp_outside' : 'camp/ruin_outside';
    const img = scene.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y - 2);
    const wall = scene.add.zone(x, y - 10, 40, 12);
    scene.physics.add.existing(wall, true);
    scene.physics.add.collider(scene.player, wall);
    const door = scene.add.zone(x, y + 2, 16, 12);
    door.active = true;
    if (RR.Camp.built('clear')) RR.Lights.add(scene, { x: x + 14, y: y - 14 }, { radius: 40, color: 0xffb060, intensity: 0.8, flicker: 'fire', noGlow: true });
    RR.Interact.add(scene, door, { label: () => (RR.Camp.built('clear') ? 'Enter your camp' : 'Enter the old ruin'), range: 24, onUse: () => RR.enterInterior(scene, 'camp', { x, y: y + 14 }) });
    scene.campSite = img;
  },
  update(scene) {
    // back from building: show the camp as it is now
    if (scene.scene.key === 'Interior' && scene.interiorId === 'camp' && RR.Camp.dirty && !RR.UIKit.stack.length && !scene.sys.isPaused()) {
      RR.Camp.dirty = false;
      scene.scene.restart({ id: 'camp', returnTo: scene.returnTo, spawnAt: { x: scene.player.x, y: scene.player.y } });
    }
  },
});
