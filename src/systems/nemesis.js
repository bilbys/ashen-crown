// RR.Nemesis (v1.4): the cult's hunter. Once the Ashen Cult distrusts you, it sends one of its four after you, in the open world.
//   He finds you every few minutes of travel. Badly hurt he slips away, twice; each time he comes back stronger, with a new trait
//   and used to what hurt him most (blades, or spells: 35% less). If he kills you he takes a tenth of your gold and grows too.
//   The third time he stands and dies, and gives back all he took. Then, later, the next. After the fourth the cult gives up.
//   State: RR.ns('nemesis') = {i, rank, runs, used: 'melee'|'spell'|null, purse, traits, clock, nextAt}. RR.Nemesis.send(scene) (console).
//   Events: nemesis:come / nemesis:flee / nemesis:slain {name}.
(() => {
  const FIRST = 90000, AGAIN = [300000, 480000], NEXT = 900000, RUNS = 2; // ms of time spent in the open
  const WHO = [
    { name: 'Brother Quill', title: 'First Hunter of the Cult', trait: 'frenzied', says: ['You are in my ledger.', 'I made a correction to your entry.', 'Last page.'] },
    { name: 'Sister Vane', title: 'Second Hunter of the Cult', trait: 'vortex', says: ['Quill was careless. I am not.', 'I have been thinking about your left side.', 'This is where it ends, for one of us.'] },
    { name: 'The Twins\' Brother', title: 'Third Hunter of the Cult', trait: 'chained', says: ['They told me not to talk to you.', 'You talk with your feet. I listened.', 'I will tell them you were brave.'] },
    { name: 'Mother Ledger', title: 'Last Hunter of the Cult', trait: 'shielded', says: ['I taught the other three.', 'Now I see what they saw.', 'Close the book, then.'] },
  ];
  const EXTRA = ['mortar', 'molten', 'mending', 'frenzied', 'shielded'];
  const N = RR.Nemesis = {
    WHO, foe: null, hurtBy: { melee: 0, spell: 0 },
    S: () => RR.ns('nemesis', { i: 0, rank: 0, runs: 0, used: null, purse: 0, traits: [], clock: 0, nextAt: 90000 }),
    who() { return WHO[this.S().i] || null; },
    wanted() { return !!this.who() && RR.Rep.get('ashen_cult') < -14; },
    later(ms) { const s = this.S(); s.nextAt = s.clock + ms; },
    free(scene) { const p = scene.player; return p?.active && p.state !== 'dead' && !RR.Interact?.locked && !RR.Ambush.active(scene) && !RR.Wardens?.fight && !RR.Travel.inBossFight(scene) && RR.regionAt(p.x, p.y) !== 'hollowmere' && !RR.Beacons.quietAt(p.x, p.y); },
    send(scene) {
      const w = this.who(), s = this.S(), p = scene.player;
      if (!w || this.foe?.active) return null;
      let at = null;
      for (let n = 0; n < 40 && !at; n++) { const a = Math.random() * 6.28, d = 100 + Math.random() * 50, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * 0.8; if (RR.openAt(scene, x, y) && RR.openAt(scene, (x + p.x) / 2, (y + p.y) / 2)) at = { x, y }; }
      if (!at) return null;
      const tier = RR.regions[RR.regionAt(p.x, p.y)]?.tier || 1;
      const e = RR.Heroes.make(scene, { id: `hunter_${s.i}`, type: 'cult_hunter', name: w.name, title: w.title, traits: [w.trait, ...s.traits].slice(0, 3), hpMul: 1.1 + 0.2 * s.rank, dmgMul: 1 + 0.07 * s.rank, scale: 1.3,
        drop: ['@gear', '@gear'], gold: [40 * tier, 70 * tier], xp: 60 * tier }, at.x, at.y);
      if (!e) return null;
      e.nemesis = true; e.target = p; this.foe = e; this.hurtBy = { melee: 0, spell: 0 };
      RR.playOnce(scene, 'fx/shadow_portal', at.x, at.y - 4, { fps: 12, depth: at.y - 1 });
      RR.worldMessage(scene, at.x, at.y - 34, w.says[Math.min(s.runs, 2)], '#e8b0a0');
      RR.bus.emit('nemesis:come', { name: w.name });
      return e;
    },
    vanish(e, quiet) { const { scene, x, y } = e; if (!quiet && scene) { RR.FX.burst(scene, x, y - 6, 'fx/dust', { count: 16, speed: 50, life: 700 }); RR.playOnce(scene, 'fx/shadow_portal', x, y - 4, { fps: 14, depth: y + 1 }); } this.foe = null; e.destroy(); },
    grow() { const s = this.S(); s.rank++; const t = EXTRA.filter((k) => k !== this.who().trait && !s.traits.includes(k)); if (t.length && s.traits.length < 2) s.traits.push(t[(s.rank + s.i) % t.length]); },
    flee(e) {
      const s = this.S(), w = this.who();
      s.used = this.hurtBy.spell > this.hurtBy.melee ? 'spell' : 'melee';
      s.runs++; this.grow(); this.later(Phaser.Math.Between(...AGAIN));
      RR.worldMessage(e.scene, e.x, e.y - 30, 'Not today.', '#e8b0a0');
      RR.bus.emit('toast', { text: `${w.name} gets away, and will remember ${s.used === 'spell' ? 'your spells' : 'your blade'}.`, icon: 'ui/icon_quest' });
      RR.bus.emit('nemesis:flee', { name: w.name });
      this.vanish(e);
    },
    reset() { Object.assign(this.S(), { i: 0, rank: 0, runs: 0, used: null, purse: 0, traits: [], clock: 0, nextAt: FIRST }); },
    strike(ctx) {
      const e = ctx.target;
      if (!e?.nemesis || !ctx.byPlayer) return;
      const s = N.S(), kind = ctx.spell || ctx.kind === 'spell' ? 'spell' : 'melee', edge = e.maxHp * 0.15;
      if (s.used === kind) ctx.dmg *= 0.65;
      N.hurtBy[kind] += ctx.dmg;
      if (s.runs >= RUNS || e.leaving) { if (e.leaving) ctx.dmg = 0; return; }
      if (e.hp - ctx.dmg * (ctx.crit ? 2 : 1) > edge) return;
      ctx.dmg = 0; ctx.crit = false; e.leaving = true;
      e.scene.time.delayedCall(60, () => { if (e.active) N.flee(e); });
    },
  };
  RR.bus.on('hero:slain', ({ id, x, y }) => {
    if (!String(id).startsWith('hunter_')) return;
    const s = N.S(), w = N.who(), scene = RR.UIKit.gameScene();
    N.foe = null;
    RR.Loot.drop(scene, x, y, 'crown_splinter', { qty: 2 });
    if (s.purse) RR.Loot.drop(scene, x, y, 'gold', { qty: s.purse });
    Object.assign(s, { i: s.i + 1, rank: 0, runs: 0, used: null, purse: 0, traits: [] });
    N.later(NEXT);
    RR.bus.emit('toast', { text: N.who() ? `${w.name} is dead. The cult has others.` : `${w.name} is dead. The cult has nobody left to send.`, icon: 'ui/icon_quest', color: 0xffc24a });
    RR.bus.emit('nemesis:slain', { name: w.name });
    RR.Save?.requestSave?.();
  });
  RR.bus.on('player:died', () => {
    const e = N.foe, s = N.S();
    if (!e?.active) return;
    const take = Math.floor(RR.Inventory.gold * 0.1);
    if (take) { RR.Inventory.addGold(-take); s.purse += take; }
    N.grow(); N.later(AGAIN[0]);
    RR.bus.emit('toast', { text: `${N.who().name} writes you down as settled${take ? `, and takes ${take} gold` : ''}.` });
  });
  RR.addWorldPlugin({
    name: 'nemesis',
    create(scene) { N.foe = null; scene._nemAt = 0; if (!N._mod) { N._mod = true; RR.Combat.modifiers.push((c) => N.strike(c)); } },
    update(scene, time) {
      if (scene.scene.key !== 'World' || RR.EDITOR || RR.Wilds.off || time < scene._nemAt) return;
      const step = scene._nemAt ? Math.min(2000, 1000 + time - scene._nemAt) : 0;
      scene._nemAt = time + 1000;
      const e = N.foe, p = scene.player;
      if (e) { if (!e.active) N.foe = null; else if (p && Math.hypot(e.x - p.x, e.y - p.y) > 420) { N.later(120000); N.vanish(e, true); } return; }
      if (!N.wanted() || !N.free(scene)) return;
      const s = N.S(), was = s.clock;
      s.clock += step;
      if (was < s.nextAt - 15000 && s.clock >= s.nextAt - 15000) RR.bus.emit('toast', { text: 'Somebody is keeping pace with you, just out of sight.' });
      if (s.clock >= s.nextAt && !N.send(scene)) N.later(10000);
    },
    shutdown() { N.foe = null; },
  });
})();
