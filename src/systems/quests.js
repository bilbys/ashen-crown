// Quest engine + shared condition checks. Quest definitions live in src/data/quests.js (RR.QUEST_DEFS).
//
//   RR.Quests.start(id) / complete(id) / get(id) / list() / tracked() / state(id) / canComplete(id)
//   RR.Cond.test(cond, ctx)   conditions shared with the dialogue engine (see bottom of this comment)
//
// Quest def: { id, title, giver, turnIn (npc id, or null = completes by itself), summary,
//   requires: cond, steps: [{ type, text, ... }], rewards: { gold, items: {id: qty}, take: {id: qty}, flags: [] } }
// Step types (steps run in order):
//   kill {enemy: type|[types], count}   collect {items: {id: qty}}   reach {region}   legendary {id}
//   boss {boss: enemy type}   talk {npc}   blades {count}  (legendary blades reclaimed)
// State: 'locked' | 'available' | 'active' | 'ready' (objectives met, hand in to turnIn) | 'done'
// Conditions: {quest, is: state|[states]} {flag} {notFlag} {has: id, qty} {gold} {blades} {met: bool}
//   {all: []} {any: []} {not: cond}, an array (= all) or a function(ctx).
RR.BLADES = ['brisingr', 'rimeheart', 'grave_oath', 'soulthirst', 'duskreaver', 'stormbrand'];

RR.Cond = {
  flags: () => RR.ns('flags', {}),
  test(c, ctx = {}) {
    if (!c) return true;
    if (typeof c === 'function') return !!c(ctx);
    if (Array.isArray(c)) return c.every((x) => this.test(x, ctx));
    if (c.all && !c.all.every((x) => this.test(x, ctx))) return false;
    if (c.any && !c.any.some((x) => this.test(x, ctx))) return false;
    if (c.not && this.test(c.not, ctx)) return false;
    if (c.quest) {
      const want = [].concat(c.is || 'done');
      if (!want.includes(RR.Quests.state(c.quest))) return false;
    }
    if (c.flag && !this.flags()[c.flag]) return false;
    if (c.notFlag && this.flags()[c.notFlag]) return false;
    if (c.has && (RR.Inventory?.count?.(c.has) || 0) < (c.qty || 1)) return false;
    if (c.gold != null && (RR.Inventory?.gold || 0) < c.gold) return false;
    if (c.blades != null && RR.Quests.blades() < c.blades) return false;
    if (c.met != null && ((ctx.visits ?? RR.NpcState.visits(ctx.npcId)) > 0) !== c.met) return false;
    return true;
  },
};

RR.NpcState = {
  get: () => RR.ns('npc', { visits: {} }),
  visits(id) { return this.get().visits[id] || 0; },
};

RR.Quests = {
  S: () => RR.ns('quests', { active: {}, done: {}, seen: { blades: {}, regions: {}, bosses: {} } }),
  def: (id) => RR.QUEST_DEFS?.[id],

  state(id) {
    const s = this.S(), d = this.def(id);
    if (!d) return 'locked';
    if (s.done[id]) return 'done';
    if (s.active[id]) return s.active[id].ready ? 'ready' : 'active';
    return RR.Cond.test(d.requires) ? 'available' : 'locked';
  },

  start(id) {
    const d = this.def(id), s = this.S();
    if (!d || s.done[id] || s.active[id]) return false;
    s.active[id] = { step: 0, count: 0, ready: false };
    RR.bus.emit('quest:started', { id, quest: this.get(id) });
    RR.bus.emit('toast', { text: `Quest begun: ${d.title}`, kind: 'quest' });
    this.evaluate(id);
    return true;
  },

  // Hands the quest in: takes `rewards.take`, pays out, marks done. False if required items are missing.
  complete(id) {
    const d = this.def(id), s = this.S();
    if (!d || s.done[id] || !this.canComplete(id)) return false;
    const r = d.rewards || {};
    delete s.active[id]; // first, so inventory events fired below don't re-evaluate this quest
    s.done[id] = true;
    Object.entries(r.take || {}).forEach(([item, n]) => RR.Inventory?.remove?.(item, n));
    if (r.gold) this.giveGold(r.gold);
    Object.entries(r.items || {}).forEach(([item, n]) => this.giveItem(item, n));
    (r.flags || []).forEach((f) => (RR.Cond.flags()[f] = true));
    RR.bus.emit('quest:completed', { id, quest: this.get(id) });
    RR.bus.emit('toast', { text: `Quest complete: ${d.title}`, kind: 'quest' });
    Object.keys(s.active).forEach((q) => this.evaluate(q)); // e.g. a reward blade advances the main quest
    return true;
  },

  canComplete(id) {
    const d = this.def(id);
    const take = d?.rewards?.take || {};
    return !!d && Object.entries(take).every(([item, n]) => (RR.Inventory?.count?.(item) || 0) >= n);
  },

  giveItem(id, n = 1) {
    if (RR.ITEMS && !RR.ITEMS[id]) return console.warn('quests: unknown item', id);
    if (RR.Inventory?.add?.(id, n)) return;
    // Full pack: drop the reward at the player's feet rather than losing it.
    const gs = RR.game?.scene.getScenes(false).find((sc) => sc.player && (sc.sys.isActive() || sc.sys.isPaused()));
    if (gs && RR.Loot?.drop) for (let i = 0; i < n; i++) RR.Loot.drop(gs, gs.player.x, gs.player.y + 6, id);
    RR.bus.emit('toast', { text: 'Your pack is full - the reward lies at your feet.', kind: 'warn' });
  },
  giveGold(n) {
    if (RR.Inventory?.addGold) RR.Inventory.addGold(n);
    else RR.Inventory?.add?.('gold', n);
  },

  // Number of legendary blades the player has reclaimed.
  blades() {
    const seen = this.S().seen.blades;
    RR.BLADES.forEach((b) => { if (RR.Inventory?.has?.(b)) seen[b] = true; });
    return RR.BLADES.filter((b) => seen[b]).length;
  },

  // Progress of the current step: {have, need} (need 0 = yes/no step).
  stepProgress(step, a) {
    const s = this.S();
    switch (step.type) {
      case 'kill': return { have: Math.min(a.count, step.count), need: step.count };
      case 'collect': {
        const e = Object.entries(step.items);
        const need = e.reduce((t, [, n]) => t + n, 0);
        const have = e.reduce((t, [id, n]) => t + Math.min(n, RR.Inventory?.count?.(id) || 0), 0);
        return { have, need };
      }
      case 'blades': return { have: Math.min(this.blades(), step.count), need: step.count };
      case 'reach': return { have: s.seen.regions[step.region] ? 1 : 0, need: 0 };
      case 'legendary': return { have: s.seen.blades[step.id] || RR.Inventory?.has?.(step.id) ? 1 : 0, need: 0 };
      case 'boss': return { have: s.seen.bosses[step.boss] || RR.state.world?.bossesKilled?.[step.boss] ? 1 : 0, need: 0 };
      case 'talk': return { have: a.talked ? 1 : 0, need: 0 };
      default: return { have: 0, need: 0 };
    }
  },
  stepDone(step, a) { const p = this.stepProgress(step, a); return p.need ? p.have >= p.need : p.have > 0; },

  // Advances an active quest through every step that is already satisfied.
  evaluate(id) {
    const d = this.def(id), a = this.S().active[id];
    if (!d || !a) return;
    const wasReady = a.ready, startStep = a.step;
    // A collect step at the end can be undone by selling or using the items.
    if (a.ready) {
      const last = d.steps[d.steps.length - 1];
      if (last.type === 'collect' && !this.stepDone(last, a)) { a.ready = false; a.step = d.steps.length - 1; }
      else return;
    }
    while (a.step < d.steps.length && this.stepDone(d.steps[a.step], a)) { a.step++; a.count = 0; a.talked = false; }
    if (a.step >= d.steps.length) {
      a.step = d.steps.length - 1;
      if (!d.turnIn) return this.complete(id);
      a.ready = true;
    }
    if (a.ready && !wasReady) {
      const who = RR.NPCS?.[d.turnIn]?.name || 'the quest giver';
      RR.bus.emit('toast', { text: `${d.title}: return to ${who}`, kind: 'quest' });
    }
    if (a.ready !== wasReady || a.step !== startStep) RR.bus.emit('quest:progress', { id, quest: this.get(id) });
  },
  evaluateAll() { Object.keys(this.S().active).forEach((id) => this.evaluate(id)); },

  get(id) {
    const d = this.def(id);
    if (!d) return null;
    const st = this.state(id), a = this.S().active[id];
    let objective = d.summary, progress = null;
    if (st === 'ready') objective = `Return to ${RR.NPCS?.[d.turnIn]?.name || d.turnIn}`;
    else if (st === 'active') {
      const step = d.steps[a.step], p = this.stepProgress(step, a);
      objective = step.text;
      if (p.need > 1) progress = `${p.have}/${p.need}`;
    } else if (st === 'done') objective = 'Completed';
    return { id, title: d.title, summary: d.summary, giver: d.giver, turnIn: d.turnIn, main: !!d.main,
      state: st, objective, progress, done: st === 'ready' || st === 'done' };
  },
  list() { return Object.keys(RR.QUEST_DEFS || {}).map((id) => this.get(id)); },
  // Active and ready quests for the HUD tracker, main quest first.
  tracked() {
    return Object.keys(this.S().active).map((id) => this.get(id)).filter(Boolean)
      .sort((x, y) => (y.main ? 1 : 0) - (x.main ? 1 : 0))
      .map(({ id, title, objective, progress, done }) => ({ id, title, objective, progress, done }));
  },
  // Quests an NPC can give right now, and quests waiting to be handed in to them.
  availableFrom(npcId) { return Object.values(RR.QUEST_DEFS || {}).filter((d) => d.giver === npcId && this.state(d.id) === 'available').map((d) => d.id); },
  readyFor(npcId) { return Object.values(RR.QUEST_DEFS || {}).filter((d) => d.turnIn === npcId && this.state(d.id) === 'ready').map((d) => d.id); },
  activeFor(npcId) { return Object.values(RR.QUEST_DEFS || {}).filter((d) => d.turnIn === npcId && this.state(d.id) === 'active').map((d) => d.id); },

  // Feeds an event into the current step of every active quest.
  bump(type, match) {
    const s = this.S();
    Object.keys(s.active).forEach((id) => {
      const a = s.active[id], d = this.def(id);
      if (!d || a.ready) return;
      const step = d.steps[a.step];
      if (step?.type !== type || !match(step)) return;
      if (type === 'kill') a.count++;
      if (type === 'talk') a.talked = true;
      if (type === 'kill' && a.count < step.count) RR.bus.emit('quest:progress', { id, quest: this.get(id) });
      this.evaluate(id);
    });
  },
};

// ---- Event wiring: objectives listen to the bus.
(() => {
  const Q = RR.Quests, seen = () => Q.S().seen;
  const asList = (v) => [].concat(v);
  RR.bus.on('enemy:killed', (e = {}) => {
    if (e.byPlayer === false || e.enemy?.ally) return;
    Q.bump('kill', (st) => asList(st.enemy).includes(e.type));
  });
  RR.bus.on('boss:end', (e = {}) => {
    if (!e.killed) return;
    const type = e.enemy?.type || e.type;
    if (type) seen().bosses[type] = true;
    Q.evaluateAll();
  });
  RR.bus.on('region:enter', (e = {}) => { if (e.id) seen().regions[e.id] = true; Q.evaluateAll(); });
  RR.bus.on('legendary:taken', (e = {}) => { if (e.id) seen().blades[e.id] = true; Q.evaluateAll(); });
  RR.bus.on('item:added', (e = {}) => { if (RR.BLADES.includes(e.id)) seen().blades[e.id] = true; Q.evaluateAll(); });
  RR.bus.on('inventory:changed', () => Q.evaluateAll());
  RR.bus.on('dialogue:open', (e = {}) => Q.bump('talk', (st) => st.npc === e.npcId));
  RR.bus.on('game:loaded', () => Q.evaluateAll());
})();
