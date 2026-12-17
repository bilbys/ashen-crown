// The bestiary (CODEX): what the hero has learned about each enemy type. Shown in the quest book (src/ui/questbook.js).
//   RR.Bestiary.types()        -> every type with a page (built from RR.ENEMY_TYPES, so new types appear by themselves)
//   RR.Bestiary.stage(type)    -> 0 unknown, 1 seen, 2 lore, 3 its attacks, 4 mastered (weaknesses, drops, +5% damage)
//   RR.Bestiary.entry(type)    -> everything a page needs (fields are null until their stage is reached), or null
//   RR.Bestiary.kills(type)    -> number
//   RR.Bestiary.complete(type) -> is that page finished? Without a type: is the whole bestiary finished?
//   RR.Bestiary.count()        -> {seen, done, total}
// Events: bestiary:unlocked {type} once, on first sight; bestiary:stage {type, stage}; bestiary:complete {type}.
// State: RR.ns('bestiary') = {seen: {type: true}, kills: {type: n}, fights: {type: n}, lost: {type: n}, told: {type: stage}}.
(() => {
  const NEED = { normal: [1, 5, 12], tough: [1, 3, 6], boss: [1, 1, 1] }; // kills for lore, ways, mastery
  const BONUS = 1.05;
  const SIGHT = { x: 210, y: 115 }; // px from the player: inside the 480x270 view
  const S = () => RR.ns('bestiary', { seen: {}, kills: {}, fights: {}, lost: {}, told: {} });
  const bare = (type) => type.replace(/^(boss|guardian)_/, '').replace(/_(boss|guardian)$/, '');
  const pretty = (id) => String(id || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

  const B = {
    BONUS,
    def: (type) => RR.ENEMY_TYPES?.[type] || null,
    text(type) { return { ...(RR.BESTIARY?.[type] || RR.BESTIARY?.[bare(type)]), ...(this.def(type)?.bestiary || {}) }; },
    listed(type) {
      const d = this.def(type);
      return !!d && d.bestiary !== false && !d.companion && !d.ally && !d.hidden && !/^(companion|ally)_/.test(type)
        && !!(d.dmg || d.attacks?.length); // props that can be broken (a trial's sigil) are not creatures
    },
    types() { return Object.keys(RR.ENEMY_TYPES || {}).filter((t) => this.listed(t)); },
    isBoss(type) { const d = this.def(type); return !!(d?.boss || d?.guardian) || /^(boss|guardian)_/.test(type); },

    // Bosses that fell before the bestiary existed (old saves) count as one kill.
    kills(type) { return S().kills[type] || (RR.state.world?.bossesKilled?.[type] ? 1 : 0); },
    need(type) { return this.text(type).need || (this.isBoss(type) ? NEED.boss : this.def(type)?.alwaysElite ? NEED.tough : NEED.normal); },
    stage(type) {
      const s = S(), k = this.kills(type), need = this.need(type);
      if (k >= need[2]) return 4;
      let st = k >= need[1] ? 3 : k >= need[0] ? 2 : s.seen[type] ? 1 : 0;
      // A boss can only be killed once, so fighting it teaches too: meeting it gives its story, losing to it its attacks.
      if (this.isBoss(type)) st = Math.max(st, s.lost[type] ? 3 : s.fights[type] ? 2 : 0);
      return st;
    },
    complete(type) { return type ? this.stage(type) >= 4 : this.types().every((t) => this.stage(t) >= 4); },
    count() {
      const all = this.types().map((t) => this.stage(t));
      return { seen: all.filter((n) => n > 0).length, done: all.filter((n) => n >= 4).length, total: all.length };
    },
    group(type) {
      const d = this.def(type) || {};
      return this.text(type).group || (this.isBoss(type) ? 'Lords and Wardens' : d.undead ? 'The Restless Dead' : 'Beasts and the Fallen');
    },

    entry(type) {
      const d = this.def(type);
      if (!d) return null;
      const t = this.text(type), stage = this.stage(type), name = d.name || pretty(bare(type));
      return {
        type, stage, name, boss: this.isBoss(type), group: this.group(type), tex: d.tex || null, kills: this.kills(type), need: this.need(type),
        lore: stage >= 2 ? t.lore || `Little is written about the ${name.replace(/^the /i, '')}. Travellers who met one mostly did not stop to take notes.` : null,
        attacks: stage >= 3 ? this.attacks(type) : null,
        weak: stage >= 4 ? this.weaknesses(type) : null,
        drops: stage >= 4 ? this.drops(type) : null,
      };
    },

    attacks(type) {
      const own = this.text(type).counters || {};
      const list = this.def(type).attacks;
      return (Array.isArray(list) ? list : []).filter((a) => a?.name).map((a) => ({ name: pretty(a.name), text: own[a.name] || RR.BESTIARY_COUNTERS?.[a.name] || this.guess(a) }));
    },
    // Advice for an attack nobody has written about, from its numbers.
    guess(a) {
      if (a.type || /summon|call|raise/.test(a.name)) return 'It calls for help. Interrupt it, or thin them out quickly.';
      if ((a.minRange || 0) >= 30 || (a.range || 0) >= 90) return 'It reaches a long way. Watch the mark on the ground and step aside.';
      if ((a.windup || 0) >= 750) return 'Slow to come, and heavy. Leave the marked ground, then strike.';
      return 'A close attack. Roll through it and answer.';
    },
    weaknesses(type) {
      const d = this.def(type), out = [...(this.text(type).weak || [])];
      if (!out.length) out.push((d.armor || 0) >= 5 ? 'Well armoured. Heavy blows serve best.' : (d.poise || 0) <= 10 ? 'Easily staggered. Keep up the pressure.' : 'Strike while it recovers from an attack.');
      if (d.undead) out.push('Undead: the Flame of the West burns it.');
      if (d.immune?.length) out.push(`Unmoved by ${d.immune.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`);
      return out;
    },
    drops(type) {
      const t = RR.Loot?.TABLES?.[type] || RR.Loot?.TABLES?.default, out = [], seen = new Set();
      const WORDS = { '@gear': 'Arms and armour', '@potion': 'Draughts and food', '@material': 'Crafting materials', '@set': 'A piece of a lost set' };
      const add = (raw) => {
        const id = String(raw).replace(/^@once:/, '');
        if (seen.has(id)) return;
        seen.add(id);
        const it = RR.ITEMS?.[id];
        if (WORDS[id]) out.push({ text: WORDS[id] }); else if (it) out.push({ id, icon: it.icon, text: it.name });
      };
      (this.def(type).drops || []).forEach(add);
      (t?.guaranteed || []).forEach(add);
      [...(t?.entries || [])].sort((a, b) => b[1] - a[1]).forEach((e) => add(e[0]));
      return out;
    },

    // ---- learning
    toast(text) { RR.bus.emit('toast', { text, color: RR.UIKit?.colors?.goldHi, icon: 'questbook/quill' }); },
    // Runs `change` on the state, then announces whatever stages it reached.
    learn(type, change) {
      if (!this.listed(type)) return;
      const s = S();
      change(s);
      // Compared with what was last announced: a dying boss is already in bossesKilled when its kill arrives here.
      const before = s.told[type] || 0, now = this.stage(type);
      if (now <= before) return;
      s.told[type] = now;
      const name = this.def(type).name || pretty(type);
      if (!before) RR.bus.emit('bestiary:unlocked', { type });
      RR.bus.emit('bestiary:stage', { type, stage: now });
      if (now === 4) { this.toast(`Bestiary mastered: ${name}. +5% damage to it`); RR.bus.emit('bestiary:complete', { type }); }
      else if (now === 3) this.toast(`Bestiary: you know how the ${name.replace(/^the /i, '')} fights`);
      else if (!before) this.toast(`New bestiary page: ${name}`);
    },
    see(type) { if (!S().seen[type]) this.learn(type, (s) => { s.seen[type] = true; }); },
    killed(enemy, type, byPlayer) {
      if (!enemy || enemy.ally || enemy.small || enemy._codexCounted) return; // small: the halves of a split slime
      if (!byPlayer && !RR.Companions?.active) return;
      if (!byPlayer && enemy.opts?.summoned) return; // a boss's helpers crumble with it
      enemy._codexCounted = true;
      this.learn(type, (s) => { s.seen[type] = true; s.kills[type] = (s.kills[type] || 0) + 1; });
    },

    install() { // RR.Combat loads after this file
      if (this.installed || !RR.Combat?.modifiers) return;
      this.installed = true;
      RR.Combat.modifiers.push((ctx) => {
        if (ctx.byPlayer && ctx.target?.type && !ctx.target.isPlayer && this.def(ctx.target.type) && this.stage(ctx.target.type) >= 4) ctx.dmg *= BONUS;
      });
    },
  };
  RR.Bestiary = B;

  RR.bus.on('enemy:killed', (e) => B.killed(e?.enemy, e?.type, e?.byPlayer));
  RR.bus.on('boss:start', (e) => { const t = e?.enemy?.type; if (t) B.learn(t, (s) => { s.seen[t] = true; s.fights[t] = (s.fights[t] || 0) + 1; }); });
  RR.bus.on('boss:end', (e) => {
    const t = e?.enemy?.type;
    if (!t) return;
    if (e.killed) {
      B.killed(e.enemy, t, true); // enemy:killed normally counted it already
    } else B.learn(t, (s) => { s.lost[t] = (s.lost[t] || 0) + 1; });
  });

  RR.addWorldPlugin({
    name: 'bestiary',
    create(scene) { B.install(); scene._codexLook = 0; },
    update(scene, time) {
      if (time < scene._codexLook) return;
      scene._codexLook = time + 300;
      const p = scene.player;
      if (!p || p.state === 'dead') return;
      scene.enemies?.getChildren().forEach((e) => {
        if (e.active && !e.dead && !e.ally && Math.abs(e.x - p.x) < SIGHT.x && Math.abs(e.y - p.y) < SIGHT.y) B.see(e.type);
      });
    },
  });
})();
