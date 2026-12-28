// RR.Outposts (v1.5): a stronghold won back and lit grows in three steps: 0 camp, 1 post (a trader), 2 hamlet (two guards, more wares).
// The settler there asks for one thing per step (src/npcs/settlers.js); RR.Strongholds.dress draws what has been built.
//   RR.Outposts.level(id) 0..2  .task(id) -> {text, have, need, done, item} or null  .finish(id)  .setLevel(id, n) (console)
//   .wares(id) -> stock for the Shop screen   State: RR.ns('outposts') {level, kills, sold}   Event: outpost:grown {region, level}
(() => {
  // mat: [item, how many] for the first step. deed: 'kills' | 'heroes' | 'shards' for the second (the Fen has no shards)
  RR.OUTPOSTS = {
    elder_downs: { mat: ['grimleaf', 4], deed: 'kills' }, ashen_wood: { mat: ['ember_shard', 3], deed: 'heroes' }, weeping_fen: { mat: ['fen_cap', 4], deed: 'kills' },
    sunken_coast: { mat: ['driftwood', 4], deed: 'shards' }, bone_fields: { mat: ['bone_dust', 5], deed: 'kills' }, frostfang: { mat: ['beast_hide', 4], deed: 'heroes' },
    blackspire: { mat: ['dark_ore', 3], deed: 'shards' }, pale_wood: { mat: ['frost_shard', 4], deed: 'shards' }, hollow_sea: { mat: ['iron_ore', 5], deed: 'heroes' },
    wyrmspine: { mat: ['ember_shard', 5], deed: 'shards' },
  };
  const KILLS = 15, NAMES = ['camp', 'post', 'hamlet'];
  const O = RR.Outposts = {
    MAX: 2, NAMES,
    S: () => RR.ns('outposts', { level: {}, kills: {}, sold: {} }),
    level(id) { return this.S().level[id] || 0; },
    task(id) {
      const d = RR.OUTPOSTS[id], n = this.level(id);
      if (!d || n >= this.MAX) return null;
      const t = (text, have, need, item) => ({ text, have: Math.min(have, need), need, done: have >= need, item });
      if (n === 0) return t(`Bring ${d.mat[1]} ${RR.ITEMS[d.mat[0]].name}`, RR.Inventory.count(d.mat[0]), d.mat[1], d.mat[0]);
      const land = RR.regions[id].name.replace(/^The /, 'the ');
      if (d.deed === 'heroes') { const l = Object.values(RR.HEROES).filter((h) => h.region === id); return t(`Slay the named foes of ${land}`, l.filter((h) => RR.Heroes.slain(h.id)).length, l.length); }
      if (d.deed === 'shards') { const l = RR.Shards.of(id); return t(`Break the crown-shards of ${land}`, l.length - RR.Shards.left(id), l.length); }
      return t(`Slay foes in ${land}`, this.S().kills[id] || 0, KILLS);
    },
    finish(id) {
      const t = this.task(id);
      if (!t?.done || RR.Strongholds.state(id) !== 'outpost' || (t.item && !RR.Inventory.remove(t.item, t.need))) return false;
      const tier = RR.regions[id]?.tier || 1;
      this.setLevel(id, this.level(id) + 1);
      RR.Progress?.addXp?.(30 * tier, 'outpost');
      RR.Rep?.add('hollowmere', 3);
      RR.bus.emit('toast', { text: `${RR.STRONGHOLDS[id].place} is a ${NAMES[this.level(id)]} now. ${this.level(id) > 1 ? 'Guards have come to stay.' : 'A trader has set up a stall.'}`, icon: 'ui/icon_quest', color: 0xffc24a });
      RR.Save?.requestSave?.();
      return true;
    },
    setLevel(id, n) {
      n = Math.max(0, Math.min(this.MAX, n));
      if (!RR.OUTPOSTS[id] || n === this.level(id)) return;
      this.S().level[id] = n;
      RR.Strongholds.redress(id);
      RR.bus.emit('outpost:grown', { region: id, level: n });
    },
    wares(id) {
      const n = this.level(id), out = [[...new Set([RR.OUTPOSTS[id].mat[0], 'iron_ore'])].map((m) => ({ id: m, price: Math.max(12, (RR.ITEMS[m].price || 0) * 2) })),
        { id: 'potion_health', price: 30 }, { id: 'potion_mana', price: 35 }, { id: 'ration', price: 12 }].flat();
      if (n < 2) return out;
      out.push({ id: 'potion_health_greater', price: 90 }, { id: 'potion_mana_greater', price: 95 }, { id: 'scroll_return', price: 60 });
      if (!this.S().sold[id]) out.push({ id: 'crown_splinter', price: 250, limit: 1, onBuy: () => { this.S().sold[id] = true; } }); // one until the next rest
      return out;
    },
  };
  RR.bus.on('enemy:killed', ({ enemy, byPlayer, noLoot, scene, x, y } = {}) => {
    if (!byPlayer || noLoot || enemy?.ally || scene?.scene?.key !== 'World') return;
    const id = RR.regionAt(x, y);
    if (RR.OUTPOSTS[id]?.deed === 'kills' && O.level(id) === 1) O.S().kills[id] = (O.S().kills[id] || 0) + 1;
  });
  RR.bus.on('bonfire:rest', () => { O.S().sold = {}; });
})();
