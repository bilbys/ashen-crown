// Inventory, equipment, hotbar, gold and derived player stats (ITEMS team).
// State lives in RR.state.inv (saved by RR.Save). Always read it through RR.Inventory getters:
// a load replaces the contents, so never cache RR.state.inv.grid in another system.
//
// Slot object: {uid, id, qty, affixes?: [{id, stats}], up?: reforge level 1-5,
// ng?: times a legendary blade was claimed again in New Game+, lock?: never sold or dropped, junk?: sold by
// "Sell junk", fresh?: not looked at yet}.  Ref (drag and drop): {area:'grid', index} |
// {area:'equip', slot: one of RR.EQUIP_SLOTS} | {area:'hotbar', index}.
RR.GRID_SIZE = 30; // slots at the start; each upgrade bought from a vendor adds a row (RR.BAG)
RR.STACK_MAX = 50; // of every item that stacks
RR.BAG = { row: 6, max: 60, cost: (level) => 40 + 30 * level };
// Satchel categories, in tab order. Anything unknown counts as a key item, so nothing can go missing.
RR.BAG_CATS = [
  { id: 'all', name: 'Satchel' },
  { id: 'weapon', name: 'Weapons and shields', types: ['weapon', 'offhand'] },
  { id: 'armor', name: 'Armor', types: ['helm', 'chest', 'gloves', 'boots'] },
  { id: 'jewel', name: 'Rings and relics', types: ['ring', 'relic'] },
  { id: 'potion', name: 'Potions and food', types: ['consumable'] },
  { id: 'material', name: 'Materials and recipes', types: ['material'] },
  { id: 'key', name: 'Key items', types: ['key'] },
];
RR.BAG_SORTS = { type: 'By type', rarity: 'By rarity', value: 'By value', newest: 'Newest' };
RR.EQUIP_SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots', 'ring1', 'ring2', 'relic1', 'relic2'];
RR.EQUIP_SLOT_TYPE = { weapon: 'weapon', offhand: 'offhand', helm: 'helm', chest: 'chest', gloves: 'gloves', boots: 'boots', ring1: 'ring', ring2: 'ring', relic1: 'relic', relic2: 'relic' };
RR.SELL_RATE = 0.3;
RR.MAX_UPGRADE = 5;

RR.ns('inv', {
  grid: Array(RR.GRID_SIZE).fill(null),
  equipment: Object.fromEntries(RR.EQUIP_SLOTS.map((k) => [k, null])),
  hotbar: [null, null, null, null],
  gold: 0,
  nextUid: 1,
  started: false, // starting kit given
});

RR.Inventory = {
  get s() { return RR.ns('inv'); },
  get grid() { return this.s.grid; },
  get equipment() { return this.s.equipment; },
  get hotbar() { return this.s.hotbar; },
  get gold() { return this.s.gold; },
  buffs: [], // runtime only: [{id, stats, regen, until}]

  // ---------- helpers
  def(id) { return RR.ITEMS[id] || null; },
  newSlot(id, qty = 1, affixes) {
    const slot = { uid: this.s.nextUid++, id, qty, fresh: true };
    if (affixes && affixes.length) slot.affixes = affixes;
    return slot;
  },
  stackMax(id) { return (this.def(id)?.stack || 1) > 1 ? RR.STACK_MAX : 1; },
  // Which equipment slot an item goes to (rings and relics prefer an empty slot of the pair).
  slotFor(itemOrId) {
    const it = typeof itemOrId === 'string' ? this.def(itemOrId) : itemOrId;
    if (!it) return null;
    const pair = RR.EQUIP_SLOTS.filter((k) => RR.EQUIP_SLOT_TYPE[k] === it.type);
    // a second dagger goes to the off hand when the main hand already holds one and the off hand is free
    if (RR.isOffWeapon?.(it) && RR.isOffWeapon(this.itemOf(this.equipment.weapon)) && !this.equipment.offhand) return 'offhand';
    return pair.find((k) => !this.equipment[k]) || pair[0] || null;
  },
  // The pair slot a ring/relic would replace when both are full: the weaker one.
  weakerOf(pair) {
    const score = (s) => Object.values(this.itemOf(s)?.stats || {}).reduce((a, v) => a + v, 0);
    return score(this.equipment[pair[0]]) <= score(this.equipment[pair[1]]) ? pair[0] : pair[1];
  },
  // Make sure the equipment object has exactly the current slots (old saves: relic -> relic1).
  normalize() {
    const eq = this.s.equipment || (this.s.equipment = {});
    if (eq.relic !== undefined) { if (!eq.relic1) eq.relic1 = eq.relic; else if (eq.relic && !eq.relic2) eq.relic2 = eq.relic; delete eq.relic; }
    RR.EQUIP_SLOTS.forEach((k) => { if (eq[k] === undefined) eq[k] = null; });
    Object.keys(eq).forEach((k) => { if (!RR.EQUIP_SLOTS.includes(k)) { if (eq[k]) this.addSlot(eq[k]); delete eq[k]; } });
    // gear that no longer fits its slot goes back to the bag
    RR.EQUIP_SLOTS.forEach((k) => { if (eq[k] && !this.fits(eq[k], k) && this.def(eq[k].id)) { const o = eq[k]; eq[k] = null; this.addSlot(o); } else if (eq[k] && !this.def(eq[k].id)) eq[k] = null; });
  },
  fits(slotObj, equipSlot) { const d = slotObj && this.def(slotObj.id); return !slotObj || d?.type === RR.EQUIP_SLOT_TYPE[equipSlot] || (equipSlot === 'offhand' && !!RR.isOffWeapon?.(d)); },
  firstEmpty() { return this.grid.indexOf(null); },
  freeSlots() { return this.grid.filter((x) => !x).length; },
  changed() { RR.bus.emit('inventory:changed', {}); },

  // Merged definition: base item + affix stats + display name. Safe to call with null.
  itemOf(slotObj) {
    if (!slotObj) return null;
    const base = this.def(slotObj.id);
    if (!base) return null;
    const stats = { ...base.stats };
    let name = base.name;
    const pre = [], suf = [];
    (slotObj.affixes || []).forEach((a) => {
      Object.entries(a.stats || {}).forEach(([k, v]) => { stats[k] = Math.round(((stats[k] || 0) + v) * 1000) / 1000; });
      const af = RR.AFFIXES[a.id];
      if (af) (af.prefix ? pre : suf).push(af.name);
    });
    if (pre.length || suf.length) name = [...pre, base.name, ...suf].join(' ');
    RR.Enchant?.addStats(slotObj, stats);
    const up = slotObj.up || 0;
    if (up) {
      Object.entries(this.upgradeStats(base, up)).forEach(([k, v]) => { stats[k] = Math.round(((stats[k] || 0) + v) * 1000) / 1000; });
      name = `+${up} ${name}`;
    }
    // A legendary claimed again in New Game+: "Brisingr+", 5% more damage each time.
    const ng = slotObj.ng || 0;
    if (ng) { stats.damage = Math.round((stats.damage || 0) + Math.max(ng, (base.stats.damage || 0) * 0.05 * ng)); name += '+'.repeat(Math.min(ng, 3)); }
    return { ...base, name, baseName: base.name, stats, affixes: slotObj.affixes || [], uid: slotObj.uid, qty: slotObj.qty, up };
  },

  // Tooltip-ready lines: [{text, color}] (color is css). `compare` adds ▲/▼ vs equipped.
  describe(slotObj, compare = true) {
    const it = this.itemOf(slotObj);
    if (!it) return [];
    const r = RR.RARITY[it.rarity];
    const lines = [{ text: it.name, color: r.css, kind: 'name' },
      { text: `${r.name} ${RR.ITEM_TYPES[it.type] || it.type}`, color: '#8a8290', kind: 'type' }];
    const diff = compare ? this.compare(slotObj) : {};
    RR.STAT_KEYS.forEach((k) => {
      const v = it.stats[k];
      if (!v) return;
      const info = RR.STAT_INFO[k];
      const signed = ['speed', 'reach', 'damage'].includes(k) && it.type === 'weapon' ? info.fmt(v) : (v > 0 ? '+' : '') + info.fmt(v);
      const d = diff[k];
      lines.push({ text: `${info.label} ${signed}${d ? (d > 0 ? ' ▲' : ' ▼') : ''}`, color: d > 0 ? '#7fbf6a' : d < 0 ? '#c05a4a' : '#c8c0b4', kind: 'stat', stat: k, delta: d || 0 });
    });
    const u = it.use || {};
    if (u.heal) lines.push({ text: `Restores ${RR.Difficulty ? RR.Difficulty.heal(u.heal) : u.heal} health`, color: '#c8c0b4', kind: 'use' });
    if (u.stamina) lines.push({ text: `Restores ${u.stamina} stamina`, color: '#c8c0b4', kind: 'use' });
    if (u.buff?.regen) lines.push({ text: `+${u.buff.regen} health/s for ${u.buff.duration / 1000}s`, color: '#c8c0b4', kind: 'use' });
    if (u.buff?.stats) Object.entries(u.buff.stats).forEach(([k, v]) => lines.push({ text: `+${RR.STAT_INFO[k].fmt(v)} ${RR.STAT_INFO[k].label} for ${u.buff.duration / 1000}s`, color: '#c8c0b4', kind: 'use' }));
    if (u.teleport) lines.push({ text: 'Returns you to your last bonfire', color: '#c8c0b4', kind: 'use' });
    if (it.legendary) lines.push({ text: 'Legendary power awakens when wielded', color: r.css, kind: 'effect' });
    if (it.set && RR.SETS?.[it.set]) lines.push({ text: `Set: ${RR.SETS[it.set].name}`, color: r.css, kind: 'set' });
    RR.Enchant?.list(slotObj).forEach((e) => lines.push({ text: RR.Enchant.line(e), color: '#c890ff', kind: 'enchant' }));
    if (it.lore) lines.push({ text: it.lore, color: '#8a7f70', kind: 'lore', italic: true });
    if (slotObj.qty > 1) lines.push({ text: `x${slotObj.qty}`, color: '#8a8290', kind: 'qty' });
    const sv = this.sellValue(slotObj);
    if (sv) lines.push({ text: `Sells for ${sv} gold`, color: '#b89850', kind: 'price' });
    return lines;
  },

  // {stat: delta} of this item versus what it would replace. Empty object for non-gear or equipped items.
  compare(slotObj) {
    const it = this.itemOf(slotObj);
    if (!it || !RR.EQUIP_SLOT_TYPE[this.slotFor(it)]) return {};
    if (RR.EQUIP_SLOTS.some((k) => this.equipment[k] === slotObj)) return {};
    let target = this.slotFor(it);
    const pair = RR.EQUIP_SLOTS.filter((k) => RR.EQUIP_SLOT_TYPE[k] === it.type);
    if (pair.length > 1 && pair.every((k) => this.equipment[k])) target = this.weakerOf(pair);
    const cur = this.itemOf(this.equipment[target]);
    const out = {};
    RR.STAT_KEYS.forEach((k) => {
      const d = Math.round(((it.stats[k] || 0) - (cur?.stats[k] || 0)) * 1000) / 1000;
      if (d) out[k] = d;
    });
    return out;
  },

  // ---------- counting
  count(id) { return this.grid.reduce((n, s) => n + (s && s.id === id ? s.qty : 0), 0); },
  has(id, qty = 1) {
    return this.count(id) >= qty || (qty === 1 && RR.EQUIP_SLOTS.some((k) => this.equipment[k]?.id === id));
  },
  // How many of `id` fit (without affixes).
  room(id) {
    if (this.carried(id)) return 1; // New Game+: it is strengthened, not added
    const max = this.stackMax(id);
    return this.grid.reduce((n, s) => n + (!s ? max : s.id === id && !s.affixes && max > 1 ? Math.max(0, max - s.qty) : 0), 0);
  },

  // ---------- New Game+: a legendary weapon you already carry burns brighter instead of being doubled
  carried(id) {
    const it = RR.Progress?.ngPlus > 0 ? this.def(id) : null;
    if (!it?.legendary || it.type !== 'weapon') return null;
    return this.grid.find((s) => s?.id === id) || RR.EQUIP_SLOTS.map((k) => this.equipment[k]).find((s) => s?.id === id) || null;
  },
  temper(id) {
    const it = this.def(id);
    if (!(RR.Progress?.ngPlus > 0) || !it?.legendary || it.type !== 'weapon') return false;
    RR.Progress.reclaim(id);
    const s = this.carried(id);
    if (!s) return false;
    if ((s.ng || 0) < RR.Progress.ngPlus) {
      s.ng = (s.ng || 0) + 1;
      RR.bus.emit('toast', { text: `${it.name} remembers you, and burns brighter`, color: RR.RARITY.legendary.css });
      if (this.equipment.weapon === s) RR.bus.emit('equip:changed', { slot: 'weapon', item: this.itemOf(s) });
    }
    RR.bus.emit('item:added', { id, qty: 1, item: it });
    this.changed();
    return true;
  },

  // ---------- add / remove
  // add(id, qty=1) -> bool. All-or-nothing: false (and nothing added) when it does not fit.
  add(id, qty = 1, opts = {}) {
    if (id === 'gold') { this.addGold(qty); return true; }
    const it = this.def(id);
    if (!it || qty < 1) return false;
    if (this.temper(id)) return true;
    if (opts.affixes?.length) {
      const i = this.firstEmpty();
      if (i < 0) return false;
      this.grid[i] = this.newSlot(id, 1, opts.affixes);
    } else {
      if (this.room(id) < qty) return false;
      const max = this.stackMax(id);
      let left = qty;
      if (max > 1) this.grid.forEach((s) => { if (left && s && s.id === id && !s.affixes && s.qty < max) { const n = Math.min(left, max - s.qty); s.qty += n; left -= n; } });
      while (left > 0) { const i = this.firstEmpty(); const n = Math.min(left, max); this.grid[i] = this.newSlot(id, n); left -= n; }
    }
    if (it.type === 'consumable' && !this.hotbar.includes(id)) { const h = this.hotbar.indexOf(null); if (h >= 0) this.hotbar[h] = id; }
    RR.bus.emit('item:added', { id, qty, item: it });
    this.changed();
    return true;
  },
  // Put an existing slot object into the grid (keeps uid/affixes). -> bool
  addSlot(slotObj) {
    if (!slotObj.uid && this.temper(slotObj.id)) return true;
    if (!slotObj.affixes && this.stackMax(slotObj.id) > 1) return this.add(slotObj.id, slotObj.qty);
    const i = this.firstEmpty();
    if (i < 0) return false;
    this.grid[i] = slotObj.uid ? slotObj : this.newSlot(slotObj.id, slotObj.qty || 1, slotObj.affixes);
    RR.bus.emit('item:added', { id: slotObj.id, qty: slotObj.qty || 1, item: this.def(slotObj.id) });
    this.changed();
    return true;
  },
  // remove(id, qty=1) -> bool (false and nothing removed if not enough in the grid).
  remove(id, qty = 1) {
    if (this.count(id) < qty) return false;
    let left = qty;
    for (let i = this.grid.length - 1; i >= 0 && left; i--) {
      const s = this.grid[i];
      if (!s || s.id !== id) continue;
      const n = Math.min(left, s.qty);
      s.qty -= n; left -= n;
      if (!s.qty) this.grid[i] = null;
    }
    this.changed();
    return true;
  },
  removeAt(gridIndex, qty) {
    const s = this.grid[gridIndex];
    if (!s) return null;
    const n = Math.min(qty ?? s.qty, s.qty);
    s.qty -= n;
    if (!s.qty) this.grid[gridIndex] = null;
    this.changed();
    return { ...s, qty: n };
  },

  // ---------- gold
  addGold(n) {
    n = Math.floor(n);
    if (!n) return;
    this.s.gold = Math.max(0, this.s.gold + n);
    RR.bus.emit('gold:changed', { gold: this.s.gold, delta: n });
  },
  spendGold(n) { if (this.s.gold < n) return false; this.addGold(-n); return true; },

  // ---------- equipment
  equip(gridIndex, toSlot) {
    const s = this.grid[gridIndex];
    if (!s) return false;
    const slot = toSlot || this.slotFor(s.id);
    return slot ? this.move({ area: 'grid', index: gridIndex }, { area: 'equip', slot }) : false;
  },
  unequip(slot) {
    if (!this.equipment[slot]) return false;
    const i = this.firstEmpty();
    if (i < 0) { RR.bus.emit('toast', { text: 'Inventory full' }); return false; }
    return this.move({ area: 'equip', slot }, { area: 'grid', index: i });
  },
  setEquip(slot, slotObj) {
    if (slotObj) delete slotObj.fresh;
    this.equipment[slot] = slotObj;
    RR.bus.emit('equip:changed', { slot, item: this.itemOf(slotObj) });
  },

  // ---------- drag and drop
  get(ref) {
    if (!ref) return null;
    if (ref.area === 'grid') return this.grid[ref.index] || null;
    if (ref.area === 'equip') return this.equipment[ref.slot] || null;
    if (ref.area === 'hotbar') { const id = this.hotbar[ref.index]; return id ? { id, qty: this.count(id), link: true } : null; }
    return null;
  },
  // Can `from` be dropped on `to`? (for hover highlights)
  canMove(from, to) {
    const a = this.get(from);
    if (!a || !to) return false;
    if (to.area === 'equip') return this.fits(a, to.slot) && (from.area !== 'equip' || this.fits(this.get(to), from.slot));
    if (to.area === 'hotbar') return this.def(a.id)?.type === 'consumable';
    if (to.area === 'grid') {
      if (from.area === 'hotbar') return true;
      if (from.area === 'equip') { const b = this.get(to); return !b || this.fits(b, from.slot); }
      return true;
    }
    return false;
  },
  // move(fromRef, toRef) -> bool. Swaps, merges stacks, equips/unequips with validation.
  // Dragging a hotbar entry onto the grid or {area:'none'} clears that hotbar link.
  move(from, to) {
    if (!from || !to || (from.area === to.area && from.index === to.index && from.slot === to.slot)) return false;
    const a = this.get(from);
    if (!a) return false;
    if (from.area === 'hotbar') {
      if (to.area === 'hotbar') { const h = this.hotbar; [h[from.index], h[to.index]] = [h[to.index], h[from.index]]; }
      else this.hotbar[from.index] = null;
      this.changed();
      return true;
    }
    if (to.area === 'hotbar') {
      if (this.def(a.id)?.type !== 'consumable') return false;
      const old = this.hotbar.indexOf(a.id);
      if (old >= 0) this.hotbar[old] = this.hotbar[to.index];
      this.hotbar[to.index] = a.id;
      this.changed();
      return true;
    }
    if (!this.canMove(from, to)) return false;
    const b = this.get(to);
    // merge stacks grid -> grid
    if (from.area === 'grid' && to.area === 'grid' && b && b.id === a.id && !a.affixes && !b.affixes && this.stackMax(a.id) > 1) {
      const n = Math.min(a.qty, this.stackMax(a.id) - b.qty);
      if (n <= 0) { this.grid[from.index] = b; this.grid[to.index] = a; this.changed(); return true; }
      b.qty += n; a.qty -= n;
      if (!a.qty) this.grid[from.index] = null;
      this.changed();
      return true;
    }
    this.put(from, b);
    this.put(to, a);
    this.changed();
    return true;
  },
  put(ref, slotObj) {
    if (ref.area === 'grid') this.grid[ref.index] = slotObj;
    else if (ref.area === 'equip') this.setEquip(ref.slot, slotObj);
  },
  // Sort the grid (RR.BAG_SORTS; the last way is remembered) and put split stacks back together.
  get sortMode() { return RR.BAG_SORTS[this.s.sortMode] ? this.s.sortMode : 'type'; },
  sort(mode = this.sortMode) {
    this.s.sortMode = mode;
    const order = ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots', 'ring', 'relic', 'consumable', 'key', 'material'];
    const type = (s) => order.indexOf(this.def(s.id)?.type), rar = (s) => RR.RARITY[this.def(s.id)?.rarity]?.order ?? 0;
    const each = (s) => this.sellValue({ ...s, qty: 1 }), name = (s) => this.def(s.id)?.name || s.id;
    const by = {
      type: (a, b) => type(a) - type(b) || rar(b) - rar(a),
      rarity: (a, b) => rar(b) - rar(a) || type(a) - type(b),
      value: (a, b) => each(b) - each(a),
      newest: (a, b) => b.uid - a.uid,
    }[mode];
    const items = this.restacked().sort((a, b) => by(a, b) || name(a).localeCompare(name(b)) || b.qty - a.qty || a.uid - b.uid);
    this.grid.forEach((_, i) => { this.grid[i] = items[i] || null; });
    this.changed();
  },
  // The grid's items with every stackable item gathered into as few stacks as it needs.
  restacked() {
    const items = this.grid.filter(Boolean), out = [], piles = {};
    items.forEach((s) => {
      if (s.affixes || this.stackMax(s.id) < 2) { out.push({ ...s }); return; }
      const p = piles[s.id];
      if (!p) { out.push(piles[s.id] = { ...s }); return; }
      p.qty += s.qty;
      p.uid = Math.max(p.uid, s.uid);
      if (s.lock) { p.lock = true; delete p.junk; }
      if (!s.junk) delete p.junk;
    });
    Object.values(piles).forEach((p) => {
      const max = this.stackMax(p.id);
      while (p.qty > max) { const n = Math.min(max, p.qty - max); p.qty -= n; out.push({ ...p, uid: this.s.nextUid++, qty: n }); }
    });
    return out.length <= this.grid.length ? out : items; // a full satchel from an old save (stacks of 99) stays as it is
  },
  // Grid indexes to show for a category: its items, then the empty slots.
  view(cat = 'all') {
    const idx = this.grid.map((_, i) => i);
    if (cat === 'all') return idx;
    return [...idx.filter((i) => this.grid[i] && this.catOf(this.grid[i].id) === cat), ...idx.filter((i) => !this.grid[i])];
  },
  catOf(id) {
    if (this.def(id)?.recipe) return 'material'; // recipe pages are consumables, but nobody looks for them among the potions
    return RR.BAG_CATS.find((c) => c.types?.includes(this.def(id)?.type))?.id || 'key';
  },
  countCat(cat) { return this.grid.filter((s) => s && (cat === 'all' || this.catOf(s.id) === cat)).length; },
  // Half of a stack into the first empty slot. -> bool
  split(gridIndex) {
    const s = this.grid[gridIndex], i = this.firstEmpty();
    if (!s || s.qty < 2) return false;
    if (i < 0) { RR.bus.emit('toast', { text: 'Inventory full' }); return false; }
    const n = Math.floor(s.qty / 2);
    s.qty -= n;
    this.grid[i] = { ...s, uid: this.s.nextUid++, qty: n };
    this.changed();
    return true;
  },
  // mark(index, 'lock' | 'junk') -> bool: flips it. An item is never both, and only what sells can be junk.
  mark(gridIndex, kind) {
    const s = this.grid[gridIndex];
    if (!s || (kind === 'junk' && !this.sellValue(s))) return false;
    const on = !s[kind];
    delete s.lock; delete s.junk;
    if (on) s[kind] = true;
    this.changed();
    return true;
  },

  // ---------- a bigger satchel (sold by every vendor)
  bagLevel() { return Math.max(0, Math.round((this.grid.length - RR.GRID_SIZE) / RR.BAG.row)); },
  bagCost() { return this.grid.length >= RR.BAG.max ? null : RR.BAG.cost(this.bagLevel()); },
  growBag() {
    const cost = this.bagCost();
    if (cost == null) return false;
    if (!this.spendGold(cost)) { RR.bus.emit('toast', { text: 'Not enough gold' }); return false; }
    for (let i = 0; i < RR.BAG.row; i++) this.grid.push(null);
    RR.bus.emit('bag:grown', { slots: this.grid.length });
    this.changed();
    return true;
  },
  // The trash slot (v1.2): a grid item is gone at once. Locked items, quest items and legendaries refuse.
  trash(gridIndex) {
    const s = this.grid[gridIndex];
    if (!s) return false;
    const d = this.def(s.id);
    if (s.lock) { RR.bus.emit('toast', { text: `${d.name} is locked` }); return false; }
    if (d?.type === 'key' || d?.legendary || d?.rarity === 'legendary') { RR.bus.emit('toast', { text: `${d.name} will not leave your side` }); return false; }
    this.grid[gridIndex] = null;
    this.changed();
    RR.bus.emit('item:trashed', { id: s.id, qty: s.qty || 1 });
    return true;
  },
  // Drop a grid item into the world next to the player (no longer offered by the satchel since v1.2; kept for scripts).
  drop(gridIndex, scene = this.scene()) {
    const s = this.grid[gridIndex];
    if (!s || !scene?.player || !RR.Loot) return false;
    const d = this.def(s.id);
    if (s.lock) { RR.bus.emit('toast', { text: `${d.name} is locked` }); return false; }
    // Quest items and legendaries can't be dropped: world pickups aren't saved, so they would be lost for good.
    if (d?.type === 'key' || d?.legendary || d?.rarity === 'legendary') { RR.bus.emit('toast', { text: `${d.name} will not leave your side` }); return false; }
    this.grid[gridIndex] = null;
    this.changed();
    RR.Loot.drop(scene, scene.player.x, scene.player.y + 6, s.id, { slot: s, dropped: true });
    return true;
  },

  // ---------- use
  // The game scene the player stands in, also while a screen pauses it (never the HUD, which has a player() too).
  scene() {
    const s = this._scene;
    return s?.sys && (s.sys.isActive() || s.sys.isPaused()) ? s : RR.UIKit?.gameScene?.() || s || null;
  },
  // use(gridIndex | id) -> bool. Consumables are applied; gear is equipped.
  use(ref) {
    const index = typeof ref === 'number' ? ref : this.grid.findIndex((s) => s && s.id === ref);
    const s = this.grid[index];
    if (!s) return false;
    const it = this.def(s.id);
    if (it.type !== 'consumable') return RR.EQUIP_SLOT_TYPE[this.slotFor(it)] ? this.equip(index) : false;
    const now = Date.now();
    if (now < (this._cool || 0)) return false;
    if (!this.apply(it)) return false;
    this._cool = now + 350;
    this.removeAt(index, 1);
    RR.bus.emit('item:used', { id: it.id, item: it });
    return true;
  },
  useHotbar(i) {
    const id = this.hotbar[i];
    if (!id) return false;
    if (!this.count(id)) { RR.bus.emit('toast', { text: `No ${this.def(id)?.name || id} left` }); return false; }
    return this.use(id);
  },
  // Apply a consumable's effect to the player. Returns false when it would be wasted.
  apply(it) {
    const u = it.use || {};
    if (this.scene()?.player?.state === 'dead') return false; // no potions from beyond
    const p = this.scene()?.player;
    if (!p) return false;
    const st = RR.Stats.get();
    if (u.heal && !u.buff && !u.stamina && !u.mana && p.hp != null && p.hp >= (p.maxHp || st.maxHp)) { RR.bus.emit('toast', { text: 'Already at full health' }); return false; }
    if (u.heal) {
      const h = RR.Difficulty ? RR.Difficulty.heal(u.heal) : u.heal;
      if (typeof p.heal === 'function') p.heal(h);
      else if (p.hp != null) p.hp = Math.min(p.maxHp || st.maxHp, p.hp + h);
    }
    if (u.stamina && p.stamina != null) {
      const max = p.maxStamina || st.maxStamina;
      p.stamina = Math.min(max, p.stamina + u.stamina);
      RR.bus.emit('player:stamina', { stamina: p.stamina, max });
    }
    if (u.mana) this.restoreMana(u.mana);
    if (u.buff) {
      this.buffs = this.buffs.filter((b) => b.id !== u.buff.id);
      this.buffs.push({ ...u.buff, until: Date.now() + u.buff.duration, tick: 0 });
    }
    if (u.teleport) {
      const sc = this.scene();
      const to = RR.respawnPoint?.(sc);
      if (!to || sc.scene.key !== 'World') { RR.bus.emit('toast', { text: 'The scroll\'s words fall silent here' }); return false; }
      sc.cameras.main.fadeOut(250, 0, 0, 0);
      sc.time.delayedCall(260, () => { p.setPosition(to.x, to.y); sc.cameras.main.fadeIn(400, 0, 0, 0); });
    }
    return true;
  },

  // Mana restore (MAGIC owns mana; guarded so potions work before it exists).
  restoreMana(n) {
    const M = RR.Magic;
    if (!M) return;
    if (typeof M.restore === 'function') { M.restore(n); return; }
    if (typeof M.mana !== 'number') return;
    const max = M.maxMana || RR.Stats.get().maxMana;
    M.mana = Math.min(max, M.mana + n);
    RR.bus.emit('player:mana', { mana: M.mana, max });
  },

  // ---------- blacksmith reforging (+1..+5): weapons gain damage, armor pieces gain armor
  canUpgrade(slotObj) {
    const it = this.def(slotObj?.id);
    return !!it && ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots'].includes(it.type) && (slotObj.up || 0) < RR.MAX_UPGRADE;
  },
  upgradeStats(base, up) {
    if (base.type === 'weapon') return { damage: Math.max(up, Math.round((base.stats.damage || 0) * 0.07 * up)) };
    return { armor: up };
  },
  // Gold for the next level (rises steeply; a real gold sink).
  upgradeCost(slotObj) {
    const it = this.def(slotObj?.id);
    if (!it) return 0;
    const L = (slotObj.up || 0) + 1;
    return Math.round((40 + Math.min(it.price || 50, 900) * 0.35) * L * (1 + 0.25 * (L - 1)));
  },
  // upgrade(ref) -> bool. Spends gold.
  upgrade(ref) {
    const s = this.get(ref);
    if (!s || ref.area === 'hotbar' || !this.canUpgrade(s)) return false;
    if (!this.spendGold(this.upgradeCost(s))) { RR.bus.emit('toast', { text: 'Not enough gold' }); return false; }
    s.up = (s.up || 0) + 1;
    if (ref.area === 'equip') RR.bus.emit('equip:changed', { slot: ref.slot, item: this.itemOf(s) });
    RR.bus.emit('item:upgraded', { id: s.id, up: s.up });
    this.changed();
    return true;
  },

  // ---------- trade
  sellValue(slotObj) {
    const it = this.def(slotObj?.id);
    if (!it || it.noSell || !it.price) return 0;
    const bonus = 1 + 0.25 * (slotObj.affixes?.length || 0) + 0.15 * (slotObj.up || 0);
    return Math.max(1, Math.floor(it.price * RR.SELL_RATE * bonus)) * (slotObj.qty || 1);
  },
  // sell(gridIndex, qty = whole stack) -> gold gained (0 if unsellable)
  sell(gridIndex, qty) {
    const s = this.grid[gridIndex];
    if (!s || s.lock) return 0;
    const n = Math.min(qty ?? s.qty, s.qty);
    const gold = this.sellValue({ ...s, qty: n });
    if (!gold) return 0;
    this.removeAt(gridIndex, n);
    this.addGold(gold);
    return gold;
  },
  // Everything marked as junk: {n: items, gold: what it is worth}. sellJunk() sells it.
  junk() { return this.grid.reduce((r, s) => (s?.junk && !s.lock ? { n: r.n + s.qty, gold: r.gold + this.sellValue(s) } : r), { n: 0, gold: 0 }); },
  sellJunk() {
    const r = this.junk();
    if (!r.gold) return 0;
    this.grid.forEach((s, i) => { if (s?.junk && !s.lock) this.grid[i] = null; });
    this.changed();
    this.addGold(r.gold);
    return r.gold;
  },
  // buy(id, price = item price) -> bool (false: not enough gold or no room)
  buy(id, price, qty = 1) {
    const it = this.def(id);
    if (!it) return false;
    const cost = (price ?? it.price) * qty;
    if (this.s.gold < cost) { RR.bus.emit('toast', { text: 'Not enough gold' }); return false; }
    if (this.room(id) < qty) { RR.bus.emit('toast', { text: 'Inventory full' }); return false; }
    this.addGold(-cost);
    return this.add(id, qty);
  },

  // ---------- random affixes for drops
  rollAffixes(id, tier = 1) {
    const it = this.def(id);
    if (!it || it.legendary || it.noAffix || it.rarity === 'legendary' || !RR.EQUIP_SLOT_TYPE[this.slotFor(it)]) return undefined;
    const pool = Object.entries(RR.AFFIXES).filter(([, a]) => a.types.includes(it.type));
    const n = Math.random() < 0.08 + 0.03 * tier ? 2 : Math.random() < 0.3 + 0.05 * tier ? 1 : 0;
    const out = [];
    let hasPre = false, hasSuf = false;
    Phaser.Utils.Array.Shuffle(pool.slice()).forEach(([aid, a]) => {
      if (out.length >= n || (a.prefix ? hasPre : hasSuf)) return;
      if (a.prefix) hasPre = true; else hasSuf = true;
      out.push({ id: aid, stats: a.roll(tier) });
    });
    return out.length ? out : undefined;
  },

  // ---------- new game
  startingKit() {
    const s = this.s;
    s.grid = Array(RR.GRID_SIZE).fill(null);
    Object.keys(s.equipment).forEach((k) => { delete s.equipment[k]; });
    RR.EQUIP_SLOTS.forEach((k) => { s.equipment[k] = null; });
    s.hotbar = [null, null, null, null];
    s.gold = 0;
    s.started = true;
    this.buffs = [];
    this.setEquip('weapon', this.newSlot('iron_sword'));
    this.add('potion_health', 3);
    this.hotbar[0] = 'potion_health';
    this.addGold(20);
    this.changed();
  },
};

// ---------- derived stats
RR.Stats = {
  BASE: { damage: 4, speed: 1, reach: 16, armor: 0, maxHp: 100, maxStamina: 100, maxMana: 60, manaRegen: 2, spellPower: 0,
    crit: 0.05, critMult: 1.5, moveSpeed: 1, lifesteal: 0, poisonResist: 0, rolls: 0 },
  // Weapons set damage/speed/reach; everything else (gear, set bonuses, levels, buffs) adds on top of BASE.
  get() {
    const inv = RR.Inventory, out = { ...this.BASE };
    const weapon = inv.itemOf(inv.equipment.weapon);
    if (weapon) { out.damage = 0; out.speed = 0; out.reach = 0; }
    const add = (stats) => { for (const s in stats) if (stats[s] && s in out) out[s] += stats[s]; };
    RR.EQUIP_SLOTS.forEach((k) => {
      const it = inv.itemOf(inv.equipment[k]);
      if (!it) return;
      if (k === 'offhand' && it.type === 'weapon') { const { damage, speed, reach, ...rest } = it.stats; add(rest); } // an off-hand blade: it strikes with its own damage (player.js)
      else add(it.stats);
    });
    const sets = RR.Sets?.bonusStats?.();
    if (sets) add(sets);
    const camp = RR.Camp?.stats?.(); // trophies hung at your camp
    if (camp) add(camp);
    const grown = RR.Progress?.stats?.(); // levels and perks
    if (grown) { add(grown); out.damage *= 1 + (grown.damagePct || 0); }
    const now = Date.now();
    inv.buffs.forEach((b) => { if (b.until > now && b.stats) add(b.stats); });
    if (weapon) { out.speed = Math.max(0.4, out.speed); out.reach = out.reach || this.BASE.reach; }
    out.moveSpeed = Math.min(1.8, Math.max(0.5, out.moveSpeed));
    out.crit = Math.min(0.75, Math.max(0, out.crit));
    out.lifesteal = Math.min(0.25, Math.max(0, out.lifesteal));
    out.poisonResist = Math.min(1, Math.max(0, out.poisonResist));
    out.rolls = Math.min((RR.PLAYER_TUNING?.roll.maxRolls || 5) - 1, Math.max(0, out.rolls));
    out.weapon = weapon;
    out.offhand = inv.itemOf(inv.equipment.offhand) || null;
    out.legendary = weapon?.effect || null;
    return out;
  },
};

// Lifesteal (melee and anything else the player deals) and poison resistance, through COMBAT's hooks.
RR.StatHooks = {
  carry: 0,
  install() {
    if (this.done || !RR.Combat?.modifiers) return;
    this.done = true;
    // poison resist: a chance (1 = always) to shrug off poison carried by a hit
    RR.Combat.modifiers.push((ctx) => {
      if (!ctx.target?.isPlayer || !ctx.status) return;
      const kind = typeof ctx.status === 'string' ? ctx.status : ctx.status.kind;
      if (kind === 'poison' && Math.random() < (RR.Stats.get().poisonResist || 0)) ctx.status = null;
    });
    RR.bus.on('combat:hit', ({ target, dmg, byPlayer }) => {
      if (!byPlayer || !target || target.isPlayer || target.ally || !(dmg > 0)) return;
      const ls = RR.Stats.get().lifesteal;
      if (!ls) return;
      const p = RR.Inventory.scene()?.player;
      if (!p || p.state === 'dead' || !(p.hp < p.maxHp)) { this.carry = 0; return; }
      this.carry += dmg * ls;
      const n = Math.floor(this.carry);
      if (n < 1) return;
      this.carry -= n;
      if (typeof p.heal === 'function') p.heal(n);
    });
  },
};

// World plugin: hotbar keys 1-4, buff ticking (regen), remembers the active scene, gives a starting kit if none.
RR.addWorldPlugin({
  name: 'inventory',
  create(scene) {
    RR.Inventory._scene = scene;
    RR.StatHooks.install();
    RR.Inventory.normalize();
    if (!RR.Inventory.s.started) RR.Inventory.startingKit();
    [0, 1, 2, 3].forEach((i) => RR.Keys.on(scene, `hot${i + 1}`, () => { if (!RR.Interact?.locked) RR.Inventory.useHotbar(i); }));
    // let the player and UI read the restored equipment
    RR.EQUIP_SLOTS.forEach((slot) => { if (RR.Inventory.equipment[slot]) RR.bus.emit('equip:changed', { slot, item: RR.Inventory.itemOf(RR.Inventory.equipment[slot]) }); });
  },
  update(scene, time, delta) {
    const inv = RR.Inventory, p = scene.player;
    // full poison immunity also cleans poison applied directly (hazards, clouds)
    if (p?.statuses?.poison && RR.Stats.get().poisonResist >= 1) RR.Combat?.clearStatus?.(p, 'poison');
    if (!inv.buffs.length) return;
    const now = Date.now();
    inv.buffs.forEach((b) => {
      if (!b.regen || !p) return;
      b.tick += delta;
      while (b.tick >= 1000) { b.tick -= 1000; if (typeof p.heal === 'function' && p.hp < p.maxHp) p.heal(b.regen); }
    });
    const before = inv.buffs.length;
    inv.buffs = inv.buffs.filter((b) => b.until > now);
    if (inv.buffs.length !== before) inv.changed();
  },
});
