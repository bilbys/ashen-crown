// RR.Rep: standing with the three factions (WAYS team). Numbers, shops and greetings: src/data/factions.js.
//   get(id) -> -100..100      add(id, n, {silent}) -> new value       tier(id) -> 'hated'|'distrusted'|'neutral'|'friendly'|'honoured'
//   tierInfo(id) -> {id, name, price, color}      atLeast(id, tier) -> bool      price(base, shopId)      stock(shopId) -> extra wares
//   Event: rep:changed {id, value, tier}. State: RR.ns('rep') = {v: {faction: n}, greeted: {node: tier}, init}.
RR.Rep = {
  S: () => RR.ns('rep', { v: {}, greeted: {}, init: false }),
  get(id) { return this.S().v[id] || 0; },
  _info(v) { return RR.REP_TIERS.reduce((best, t) => (v >= t.min ? t : best), RR.REP_TIERS[0]); },
  tierInfo(id) { return this._info(this.get(id)); },
  tier(id) { return this.tierInfo(id).id; },
  atLeast(id, tier) { return this.get(id) >= (RR.REP_TIERS.find((t) => t.id === tier)?.min ?? Infinity); },

  add(id, n, o = {}) {
    const f = RR.FACTIONS[id];
    if (!f || !n) return this.get(id);
    const before = this.get(id), was = this._info(before);
    const value = Math.max(-100, Math.min(100, Math.round(before + n)));
    if (value === before) return value;
    this.S().v[id] = value;
    const now = this._info(value), up = value > before;
    if (!o.silent) RR.bus.emit('toast', { text: `${f.name}: standing ${up ? '+' : ''}${value - before}`, color: up ? 0x7ab04a : 0xc84030 });
    if (now !== was) RR.bus.emit('toast', { text: `${f.name}: you are now ${now.name}`, color: now.color });
    RR.bus.emit('rep:changed', { id, value, tier: now.id });
    return value;
  },

  shopFaction: (shopId) => RR.REP_SHOPS[shopId] || null,
  price(base, shopId) {
    const f = this.shopFaction(shopId);
    if (!f) return base;
    const k = this.tierInfo(f).price;
    return Math.max(1, k > 1 ? Math.floor(base * k) : Math.ceil(base * k)); // rounds towards the base price: never past 15%
  },
  stock(shopId) {
    const f = this.shopFaction(shopId);
    return f ? (RR.REP_STOCK[shopId] || []).filter((s) => this.atLeast(f, s.tier)) : [];
  },

  questGain: (id) => RR.REP_QUESTS[id] || RR.REP_GIVERS[RR.QUEST_DEFS?.[id]?.giver] || {},
  // Saves from before v0.6: work standing out from the quests already finished.
  seed() {
    const s = this.S();
    if (s.init) return;
    s.init = true;
    s.v = {};
    Object.keys(RR.state.quests?.done || {}).forEach((q) => Object.entries(this.questGain(q)).forEach(([f, n]) => {
      s.v[f] = Math.max(-100, Math.min(100, (s.v[f] || 0) + n));
    }));
  },
};
RR.SHOPS = Object.assign(RR.SHOPS || {}, RR.REP_NEW_SHOPS);
RR.bus.on('game:new', () => { RR.Rep.S().init = true; });
RR.bus.on('game:loaded', () => RR.Rep.seed());
RR.bus.on('quest:completed', ({ id } = {}) => Object.entries(RR.Rep.questGain(id)).forEach(([f, n]) => RR.Rep.add(f, n)));
RR.bus.on('enemy:killed', (e = {}) => {
  if (e.byPlayer === false || e.enemy?.ally) return;
  const { gainCap, lossCap, types } = RR.REP_KILLS;
  Object.entries(types[e.type] || {}).forEach(([f, n]) => {
    const v = RR.Rep.get(f);
    if (n > 0 ? v < gainCap : v > lossCap) RR.Rep.add(f, n, { silent: true });
  });
});
