// RR.Enchant (v1.4): crown-splinters set into gear, at Brann's smithy (screen src/scenes/Enchant.js).
// A piece holds 1 to 3 enchantments by its rarity. Each place offers three, always the same three for the same piece; one is
// chosen for 1 splinter and may be raised to rank II (2 more) and III (3 more). Scraping it off gives back all but one.
//   slot object: ench: [{id, rank} | null, ...]
//   RR.ENCHANTS[id] = {name, kinds: 'w' weapon | 'a' armour and off-hand | 't' ring and relic, desc(rank), stats(rank)?}
//   RR.Enchant.room(slotObj)  .offers(slotObj, n)  .cost(rank)  .set(slotObj, n, id)  .raise(slotObj, n)  .scrape(slotObj, n)
//   RR.Enchant.rank(id)  the ranks of an effect over everything worn, at most 5
(() => {
  const pc = (v) => `${Math.round(v * 100)}%`, by = (...v) => (r) => v[Math.min(r, v.length) - 1];
  const E = {}, add = (id, name, kinds, desc, stats) => { E[id] = { id, name, kinds, desc, stats }; };
  const stat = (id, name, kinds, key, vals, say) => add(id, name, kinds, (r) => say(by(...vals)(r)), (r) => ({ [key]: by(...vals)(r) }));
  // effects: [ranks 1..5]; the last two are only reached by wearing the same one twice
  const V = {
    kindling: by(0.12, 0.18, 0.24, 0.28, 0.32), rime: by(0.12, 0.18, 0.24, 0.28, 0.32), giantsbane: by(0.08, 0.14, 0.2, 0.24, 0.28), reaping: by(3, 5, 7, 8, 9),
    echo: by(0.1, 0.15, 0.2, 0.23, 0.26), lastword: by(0.12, 0.2, 0.28, 0.32, 0.36), barbed: by(0.25, 0.4, 0.55, 0.65, 0.75), refuge: by(0.12, 0.18, 0.24, 0.28, 0.32),
    grit: by(0.05, 0.08, 0.11, 0.14, 0.17), catfoot: by(4, 6, 8, 10, 12), magpie: by(2, 4, 6, 7, 8), siphon: by(2, 3, 4, 5, 6),
  };
  add('kindling', 'Kindling', 'w', (r) => `${pc(V.kindling(r))} chance to set a foe alight`);
  add('rime', 'Rime Edge', 'w', (r) => `${pc(V.rime(r))} chance to chill a foe`);
  add('giantsbane', 'Giantsbane', 'w', (r) => `${pc(V.giantsbane(r))} more damage to elites and bosses`);
  add('reaping', 'Reaping', 'wt', (r) => `A kill restores ${V.reaping(r)} health`);
  add('echo', 'Echo', 'w', (r) => `${pc(V.echo(r))} chance to strike again, for 40%`);
  add('lastword', 'Last Word', 'w', (r) => `${pc(V.lastword(r))} more damage to foes under a third of their health`);
  stat('keen', 'Keenness', 'wt', 'crit', [0.03, 0.05, 0.07], (v) => `Critical chance +${pc(v)}`);
  stat('weight', 'Weight', 'w', 'damage', [1, 2, 4], (v) => `Damage +${v}`);
  stat('quick', 'Quickness', 'w', 'speed', [0.04, 0.07, 0.1], (v) => `Attack speed +${pc(v)}`);
  add('barbed', 'Barbs', 'a', (r) => `${pc(V.barbed(r))} of a blow goes back to who struck it`);
  add('refuge', 'Refuge', 'a', (r) => `Below a third of your health, heal ${pc(V.refuge(r))}. Once a minute`);
  add('grit', 'Grit', 'a', (r) => `${pc(V.grit(r))} less damage from elites and bosses`);
  add('catfoot', 'Catfoot', 'a', (r) => `A roll gives back ${V.catfoot(r)} stamina`);
  stat('fleet', 'Fleetness', 'a', 'moveSpeed', [0.02, 0.03, 0.04], (v) => `Move speed +${pc(v)}`);
  stat('stout', 'Stoutness', 'at', 'maxHp', [8, 14, 20], (v) => `Health +${v}`);
  stat('iron', 'Iron', 'a', 'armor', [1, 2, 3], (v) => `Armor +${v}`);
  stat('lungs', 'Long Breath', 'at', 'maxStamina', [8, 14, 20], (v) => `Stamina +${v}`);
  stat('focus', 'Focus', 'at', 'spellPower', [4, 7, 10], (v) => `Spell power +${v}`);
  stat('well', 'Deep Well', 't', 'maxMana', [8, 14, 20], (v) => `Mana +${v}`);
  stat('cruelty', 'Cruelty', 't', 'critMult', [0.08, 0.14, 0.2], (v) => `Critical damage +${pc(v)}`);
  add('magpie', 'Magpie', 't', (r) => `A kill gives ${V.magpie(r)} more gold`);
  add('siphon', 'Siphon', 't', (r) => `A kill restores ${V.siphon(r)} mana`);
  RR.ENCHANTS = E;

  const KIND = { weapon: 'w', offhand: 'a', helm: 'a', chest: 'a', gloves: 'a', boots: 'a', ring: 't', relic: 't' };
  const hash = (a, b) => { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
  let ranks = null;
  const X = RR.Enchant = {
    MAX: 3, ITEM: 'crown_splinter', NUM: ['', 'I', 'II', 'III'],
    room(s) { const it = s && RR.ITEMS[s.id]; return it && KIND[it.type] ? { common: 1, uncommon: 1, rare: 2 }[it.rarity] || 3 : 0; },
    cost: (rank) => rank,
    offers(s, n) {
      const kind = KIND[RR.ITEMS[s.id]?.type], seed = Number(s.uid) || 0, has = (s.ench || []).filter(Boolean).map((e) => e.id);
      const pool = Object.keys(E).filter((id) => E[id].kinds.includes(kind)).map((id, i) => [hash(seed, i), id]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
      const own = pool.slice(n * 3, n * 3 + 3), rest = pool.filter((id) => !own.includes(id));
      return [...own, ...rest].filter((id) => !has.includes(id)).slice(0, 3);
    },
    pay(n) { if (RR.Inventory.count(this.ITEM) < n) { RR.bus.emit('toast', { text: 'Not enough crown-splinters' }); return false; } RR.Inventory.remove(this.ITEM, n); return true; },
    done(s, what) {
      ranks = null;
      RR.Inventory.changed();
      const at = RR.EQUIP_SLOTS.find((k) => RR.Inventory.equipment[k] === s);
      if (at) RR.bus.emit('equip:changed', { slot: at, item: RR.Inventory.itemOf(s) });
      RR.bus.emit('enchant:changed', { slot: s, what });
      return true;
    },
    set(s, n, id) {
      if (n >= this.room(s) || s.ench?.[n] || !this.offers(s, n).includes(id) || !this.pay(1)) return false;
      s.ench = s.ench || [];
      while (s.ench.length < n) s.ench.push(null);
      s.ench[n] = { id, rank: 1 };
      return this.done(s, 'set');
    },
    raise(s, n) { const e = s.ench?.[n]; if (!e || e.rank >= this.MAX || !this.pay(this.cost(e.rank + 1))) return false; e.rank++; return this.done(s, 'raise'); },
    scrape(s, n) {
      const e = s.ench?.[n];
      if (!e) return false;
      const back = e.rank * (e.rank + 1) / 2 - 1;
      if (back && !RR.Inventory.add(this.ITEM, back)) return false;
      s.ench[n] = null;
      if (!s.ench.some(Boolean)) delete s.ench;
      return this.done(s, 'scrape');
    },
    list: (s) => (s?.ench || []).filter((e) => e && E[e.id]),
    line: (e) => `${E[e.id].name} ${X.NUM[e.rank]}: ${E[e.id].desc(e.rank)}`,
    // stats given by a piece's enchantments, added in RR.Inventory.itemOf
    addStats(s, stats) { this.list(s).forEach((e) => Object.entries(E[e.id].stats?.(e.rank) || {}).forEach(([k, v]) => { stats[k] = Math.round(((stats[k] || 0) + v) * 1000) / 1000; })); },
    rank(id) {
      if (!ranks) { ranks = {}; RR.EQUIP_SLOTS.forEach((k) => this.list(RR.Inventory.equipment[k]).forEach((e) => { ranks[e.id] = Math.min(5, (ranks[e.id] || 0) + e.rank); })); }
      return ranks[id] || 0;
    },
    val(id) { const r = this.rank(id); return r ? V[id](r) : 0; },

    // ---------------------------------------------------------------- the effects
    strike(ctx) {
      const t = ctx.target, big = (e) => e && (e.boss || e.elite);
      if (t?.isPlayer) { if (big(ctx.attacker)) { const g = X.val('grit'); if (g) ctx.dmg *= 1 - g; } return; }
      if (!t || !ctx.attacker?.isPlayer || ctx.kind !== 'melee' || !ctx.weapon || ctx.spell) return;
      if (big(t)) ctx.dmg *= 1 + X.val('giantsbane');
      if (t.hp < t.maxHp / 3) ctx.dmg *= 1 + X.val('lastword');
      if (ctx.status) return;
      const dmg = RR.Stats.get().damage;
      if (Math.random() < X.val('kindling')) ctx.status = { kind: 'burn', dps: Math.max(2, dmg * 0.2), duration: 2500 };
      else if (Math.random() < X.val('rime')) ctx.status = { kind: 'chill', dps: Math.max(1, dmg * 0.1), duration: 2500 };
    },
    install() { if (!this._mod && RR.Combat?.modifiers) { this._mod = true; RR.Combat.modifiers.push((c) => this.strike(c)); } },
  };
  const hero = () => { const p = RR.UIKit?.gameScene?.()?.player; return p?.active && p.state !== 'dead' ? p : null; };
  ['inventory:changed', 'equip:changed', 'game:loaded', 'game:new'].forEach((ev) => RR.bus.on(ev, () => { ranks = null; }));
  RR.bus.on('combat:hit', (e) => {
    if (!e.byPlayer || e.kind !== 'melee' || !e.weapon || e.spell || !X.rank('echo') || Math.random() >= X.val('echo')) return;
    const p = e.attacker, t = e.target;
    t.scene?.time.delayedCall(140, () => { if (t.active && !t.dead && p.active) RR.Combat.hit(p, t, { dmg: e.dmg * 0.4, crit: false, knock: 0, kind: 'spell', spell: 'echo', color: 0xe8c8ff }); });
  });
  RR.bus.on('enemy:killed', ({ byPlayer, noLoot }) => {
    const p = byPlayer && !noLoot && hero();
    if (!p) return;
    if (X.rank('reaping')) p.heal(X.val('reaping'));
    if (X.rank('siphon')) RR.Magic?.restore?.(X.val('siphon'));
    if (X.rank('magpie')) RR.Inventory.addGold(X.val('magpie'));
  });
  RR.bus.on('player:roll', () => { if (X.rank('catfoot')) hero()?.restoreStamina(X.val('catfoot')); });
  RR.bus.on('player:hurt', ({ dmg, hp, maxHp, source }) => {
    const p = hero();
    if (!p) return;
    if (X.rank('barbed') && source?.active && !source.dead && RR.ENEMY_TYPES[source.type]) RR.Combat.hit(p, source, { dmg: Math.max(1, dmg * X.val('barbed')), crit: false, knock: 0, kind: 'spell', spell: 'barbs', color: 0xc8c0b4 });
    if (hp > 0 && hp < maxHp / 3 && X.rank('refuge') && Date.now() > (X.refugeAt || 0)) { X.refugeAt = Date.now() + 60000; p.heal(Math.round(maxHp * X.val('refuge'))); RR.FX.ring(p.scene, p.x, p.y - 4, { r0: 4, r1: 34, color: 0xffd890, ms: 400 }); }
  });
  // where splinters come from, besides the crown-shards
  const give = (x, y, qty) => { const s = RR.UIKit.gameScene(); if (s) RR.Loot.drop(s, x, y, 'crown_splinter', { qty }); };
  RR.bus.on('hero:slain', ({ id, x, y }) => give(x, y, String(id).startsWith('captain_') ? 2 : 1));
  RR.bus.on('enemy:killed', ({ enemy, x, y, noLoot }) => { if (enemy?.traits && !enemy.hero && !noLoot && Math.random() < 0.07) give(x, y, 1); });
  RR.addWorldPlugin({ name: 'enchant', create() { X.install(); } });
})();
