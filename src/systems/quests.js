// Quest engine + shared condition checks. Quest definitions and their documented shape: src/data/quests.js.
//
//   RR.Quests.start(id) / complete(id) / state(id) / canComplete(id)
//   RR.Quests.get(id) / list()  (journal(id) = get(id)) -> full view (state, objectives with checkmarks and progress, rewards, act, journal, target)
//   RR.Quests.current()         -> the ONE tracked quest (HUD and Atlas show only this one), or null
//   RR.Quests.track(id)         -> track this quest instead of any other; track(null) tracks nothing
//   RR.Quests.pin(id)           -> toggles track(id)
//   RR.Quests.tracked()         -> all active + ready quests (the tracked one first, then main story)
//   RR.Quests.S().seen          -> everything seen so far: {blades, regions, bosses, secrets, places, interiors, dungeons, items}
//   Events: 'secrets:count' {count} after each new secret; 'story:known' {} on every world load (lore unlock hooks).
//   RR.Cond.test(cond, ctx)     conditions shared with the dialogue engine (see bottom of this comment)
//
// Quest def: { id, title, giver, turnIn (npc id, or null = completes by itself), summary, journal, journalDone,
//   main, act: 1|2|3, auto (starts itself once `requires` holds), requires: cond, onStart: action(s),
//   steps: [{ type, text, target: {region, tx, ty}, ... }], rewards: { gold, items: {id: qty}, take: {id: qty}, flags: [] } }
//   An item id may list fallbacks with '|' ('saltworn_boots|chainmail'): the first id RR.ITEMS knows is given.
// Step types (steps run in order; most are retroactive, so doing things early still counts):
//   kill {enemy: type|[types]|'*', count, region?: id|[ids]}   collect {items: {id: qty}, drop?: {enemy, region, chance}}
//   reach {region}   legendary {id}   boss {boss: enemy type}   talk {npc, take?: {id: qty}}
//   blades {count}   secret {id?, region?, count?}   place {place}   interior {interior}   dungeon {dungeon}
//   rest (rest at any bonfire or hearth while the step is active)   flag {flag}
// State: 'locked' | 'available' | 'active' | 'ready' (objectives met, hand in to turnIn) | 'done'
// Conditions: {quest, is: state|[states]} {flag} {notFlag} {has: id, qty} {gold} {blades} {met: bool}
//   {all: []} {any: []} {not: cond}, an array (= all) or a function(ctx).
RR.BLADES = ['brisingr', 'rimeheart', 'grave_oath', 'soulthirst', 'duskreaver', 'stormbrand'];

RR.Cond = {
  // A step's `region` may be one id or a list (an interior or dungeon reports its own map id).
  inRegion: (want, reg) => !want || [].concat(want).includes(reg),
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
      const needReq = want.includes('available') || want.includes('locked');
      const st = needReq ? RR.Quests.state(c.quest) : RR.Quests.progressState(c.quest);
      if (!want.includes(st)) return false;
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

// First id in an 'a|b|c' list that RR.ITEMS knows (or the first one when items are not loaded).
RR.itemPick = (spec) => {
  const ids = String(spec).split('|');
  return RR.ITEMS ? ids.find((i) => RR.ITEMS[i]) || null : ids[0];
};

RR.Quests = {
  SEEN: ['blades', 'regions', 'bosses', 'secrets', 'places', 'interiors', 'dungeons', 'items'],
  // Old saves lack the newer keys; fill them on every access (cheap) so nothing downstream checks.
  S() {
    const s = RR.ns('quests', { active: {}, done: {}, seen: {}, pinned: null });
    if (!s.seen) s.seen = {};
    this.SEEN.forEach((k) => { if (!s.seen[k]) s.seen[k] = {}; });
    return s;
  },
  def: (id) => RR.QUEST_DEFS?.[id],

  // `requires` may mention other quests; a depth guard keeps mutual requirements from recursing forever.
  state(id) {
    const s = this.S(), d = this.def(id);
    if (!d) return 'locked';
    if (s.done[id]) return 'done';
    if (s.active[id]) return s.active[id].ready ? 'ready' : 'active';
    if (this._depth > 8) return 'locked';
    this._depth = (this._depth || 0) + 1;
    try { return RR.Cond.test(d.requires) ? 'available' : 'locked'; } finally { this._depth--; }
  },
  // Started/finished state without evaluating `requires` (what most conditions need).
  progressState(id) {
    const s = this.S();
    return s.done[id] ? 'done' : s.active[id] ? (s.active[id].ready ? 'ready' : 'active') : null;
  },

  start(id) {
    const d = this.def(id), s = this.S();
    if (!d || s.done[id] || s.active[id]) return false;
    s.active[id] = { step: 0, count: 0, ready: false };
    if (d.onStart) RR.Dialogue?.run?.(d.onStart);
    RR.bus.emit('quest:started', { id, quest: this.get(id) });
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
    if (s.pinned === id) s.pinned = null;
    Object.entries(r.take || {}).forEach(([item, n]) => RR.Inventory?.remove?.(item, n));
    if (r.gold) this.giveGold(r.gold);
    Object.entries(r.items || {}).forEach(([item, n]) => this.giveItem(item, n));
    (r.flags || []).forEach((f) => (RR.Cond.flags()[f] = true));
    RR.bus.emit('quest:completed', { id, quest: this.get(id) });
    Object.keys(s.active).forEach((q) => this.evaluate(q)); // e.g. a reward blade advances the main quest
    this.autoStart();
    return true;
  },

  canComplete(id) {
    const d = this.def(id);
    const take = d?.rewards?.take || {};
    return !!d && Object.entries(take).every(([item, n]) => (RR.Inventory?.count?.(item) || 0) >= n);
  },

  giveItem(spec, n = 1) {
    const id = RR.itemPick(spec);
    if (!id) return console.warn('quests: unknown item', spec);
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

  // Starts every `auto` quest whose requirements hold (the main story never stalls on a missed conversation).
  autoStart() {
    if (this._auto) return;
    this._auto = true;
    try {
      Object.values(RR.QUEST_DEFS || {}).forEach((d) => { if (d.auto && this.state(d.id) === 'available') this.start(d.id); });
    } finally { this._auto = false; }
  },

  // Progress of a step: {have, need} (need 0 = yes/no step).
  stepProgress(step, a = {}) {
    const s = this.S(), seen = s.seen, flags = RR.Cond.flags();
    switch (step.type) {
      case 'kill': return { have: Math.min(a.count || 0, step.count), need: step.count };
      case 'collect': {
        const e = Object.entries(step.items);
        const need = e.reduce((t, [, n]) => t + n, 0);
        const have = e.reduce((t, [id, n]) => t + Math.min(n, RR.Inventory?.count?.(id) || 0), 0);
        return { have, need };
      }
      case 'blades': return { have: Math.min(this.blades(), step.count), need: step.count };
      case 'reach': return { have: seen.regions[step.region] ? 1 : 0, need: 0 };
      case 'legendary': return { have: seen.blades[step.id] || seen.items[step.id] || RR.Inventory?.has?.(step.id) ? 1 : 0, need: 0 };
      case 'boss': return { have: seen.bosses[step.boss] || RR.state.world?.bossesKilled?.[step.boss] ? 1 : 0, need: 0 };
      case 'talk': return { have: a.talked ? 1 : 0, need: 0 };
      case 'rest': return { have: a.rested ? 1 : 0, need: 0 };
      case 'flag': return { have: flags[step.flag] ? 1 : 0, need: 0 };
      case 'secret': {
        const found = Object.entries(seen.secrets).filter(([id, reg]) => (!step.id || id === step.id) && RR.Cond.inRegion(step.region, reg)).length;
        const need = step.count || 1;
        return { have: Math.min(found, need), need: need > 1 ? need : 0 };
      }
      case 'place': return { have: seen.places[step.place] || RR.state.atlas?.places?.[step.place] ? 1 : 0, need: 0 };
      case 'interior': return { have: seen.interiors[step.interior] ? 1 : 0, need: 0 };
      case 'dungeon': return { have: seen.dungeons[step.dungeon] ? 1 : 0, need: 0 };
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
    while (a.step < d.steps.length && this.stepDone(d.steps[a.step], a)) { a.step++; a.count = 0; a.talked = false; a.rested = false; }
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

  // Where a step points on the atlas: the step's own target, else the NPC to talk to or hand in to.
  // A target may name a REALM place ({region, place}); its tile comes from RR.regions[region].places when known.
  targetOf(d, st, a) {
    let t = null;
    if (st === 'ready') t = RR.npcTarget?.(d.turnIn) || null;
    else if (st === 'active') {
      const step = d.steps[a.step];
      if (step.target) t = step.target;
      else if (step.type === 'talk') t = RR.npcTarget?.(step.npc) || null;
      else if (step.type === 'reach') t = { region: step.region };
    }
    return t ? this.resolveTarget(t) : null;
  },
  resolveTarget(t) {
    const p = t.place && RR.regions?.[t.region]?.places?.find?.((x) => x.id === t.place);
    return p ? { ...t, tx: p.tx, ty: p.ty, name: p.name } : t;
  },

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
    // Objectives so far: finished ones ticked, the current one with progress; later ones stay hidden (no spoilers).
    const cur = st === 'done' || st === 'ready' ? d.steps.length : a ? a.step : -1;
    const objectives = d.steps.map((step, i) => {
      const p = i === cur && a ? this.stepProgress(step, a) : null;
      return { text: step.text, type: step.type, done: i < cur, current: i === cur, progress: p && p.need > 1 ? `${p.have}/${p.need}` : null,
        target: step.target ? this.resolveTarget(step.target) : null };
    }).filter((o) => o.done || o.current);
    if (st === 'ready') objectives.push({ text: objective, type: 'turnin', done: false, current: true, progress: null, target: RR.npcTarget?.(d.turnIn) || null });
    const r = d.rewards || {};
    const rewards = [];
    if (r.gold) rewards.push({ gold: r.gold, text: `${r.gold} gold` });
    Object.entries(r.items || {}).forEach(([spec, n]) => {
      const iid = RR.itemPick(spec), it = iid && RR.ITEMS?.[iid];
      if (it) rewards.push({ id: iid, qty: n, icon: it.icon, rarity: it.rarity, text: `${it.name}${n > 1 ? ` x${n}` : ''}` });
    });
    const act = d.act ? RR.QUEST_ACTS?.[d.act] : null;
    return {
      id, title: d.title, summary: d.summary, giver: d.giver, giverName: RR.NPCS?.[d.giver]?.name || null, turnIn: d.turnIn,
      main: !!d.main, act: d.act || null, actTitle: act?.title || null, region: d.region || null,
      state: st, objective, progress, done: st === 'ready' || st === 'done', target: this.targetOf(d, st, a),
      journal: st === 'done' && d.journalDone ? d.journalDone : d.journal || d.summary,
      objectives, rewards, pinned: this.S().pinned === id,
      steps: objectives, // aliases read by the quest book
      text: st === 'done' && d.journalDone ? d.journalDone : d.journal || d.summary,
    };
  },
  journal(id) { return this.get(id); }, // the quest book's name for get()
  list() { return Object.keys(RR.QUEST_DEFS || {}).map((id) => this.get(id)); },
  // Every active and ready quest: the pinned one first, then the main story.
  tracked() {
    const pin = this.S().pinned;
    const rank = (q) => (q.id === pin ? 2 : 0) + (q.main ? 1 : 0);
    return Object.keys(this.S().active).map((id) => this.get(id)).filter(Boolean)
      .sort((x, y) => rank(y) - rank(x))
      .map(({ id, title, objective, progress, done, target, main }) => ({ id, title, objective, progress, done, target, main }));
  },
  // One quest is tracked at a time. S().pinned: an id = the player's choice, false = the player tracks nothing,
  // null = no choice yet (or the chosen quest is finished), so the main story is tracked, else the first open quest.
  current() {
    const s = this.S();
    if (s.pinned === false) return null;
    return this.tracked()[0] || null;
  },
  track(id) {
    const s = this.S();
    if (id && !s.active[id]) return;
    s.pinned = id || false;
    RR.bus.emit('quest:tracked', { id: id || null });
  },
  pin(id) { this.track(this.current()?.id === id ? null : id); return this.S().pinned || null; },

  // Quests an NPC can give right now, and quests waiting to be handed in to them.
  availableFrom(npcId) { return Object.values(RR.QUEST_DEFS || {}).filter((d) => d.giver === npcId && !d.auto && this.state(d.id) === 'available').map((d) => d.id); },
  readyFor(npcId) { return Object.values(RR.QUEST_DEFS || {}).filter((d) => d.turnIn === npcId && this.state(d.id) === 'ready').map((d) => d.id); },
  activeFor(npcId) { return Object.values(RR.QUEST_DEFS || {}).filter((d) => d.turnIn === npcId && this.state(d.id) === 'active').map((d) => d.id); },

  // Feeds an event into the current step of every active quest.
  bump(type, match) {
    const s = this.S();
    Object.keys(s.active).forEach((id) => {
      const a = s.active[id], d = this.def(id);
      if (!d || a.ready) return;
      const step = d.steps[a.step];
      if (step?.type !== type || !match(step, a, id)) return;
      if (type === 'kill') a.count = (a.count || 0) + 1;
      if (type === 'talk') {
        if (step.take && !Object.entries(step.take).every(([i, n]) => (RR.Inventory?.count?.(i) || 0) >= n)) return;
        Object.entries(step.take || {}).forEach(([i, n]) => RR.Inventory?.remove?.(i, n));
        a.talked = true;
      }
      if (type === 'rest') a.rested = true;
      if (type === 'kill' && a.count < step.count) RR.bus.emit('quest:progress', { id, quest: this.get(id) });
      this.evaluate(id);
    });
  },

  // Collect steps with `drop`: a matching kill may yield the quest item straight into the pack.
  questDrops(e) {
    const s = this.S();
    Object.keys(s.active).forEach((id) => {
      const a = s.active[id], d = this.def(id), step = d?.steps[a.step];
      if (a.ready || step?.type !== 'collect' || !step.drop) return;
      const dr = step.drop, reg = e.scene?.currentRegion;
      if (!RR.Cond.inRegion(dr.region, reg)) return;
      if (dr.enemy && dr.enemy !== '*' && ![].concat(dr.enemy).includes(e.type)) return;
      if (Math.random() > (dr.chance ?? 0.35)) return;
      const [item] = Object.entries(step.items).find(([i, q]) => (RR.Inventory?.count?.(i) || 0) < q) || [];
      if (!item) return;
      this.giveItem(item, 1);
      RR.bus.emit('toast', { text: `Found: ${RR.ITEMS?.[item]?.name || item}`, kind: 'quest' });
    });
  },

  // v0.3 saves: the story began with Mother Ysolde. Skip the new tavern prologue for anyone already past it.
  migrate() {
    const s = this.S();
    // v0.28 cut some side quests: running ones that no longer exist are dropped (finished ones stay in the record)
    Object.keys(s.active).forEach((id) => { if (!this.def(id)) delete s.active[id]; });
    if (s.pinned && !this.def(s.pinned)) s.pinned = null;
    if (s.migrated04) return;
    s.migrated04 = true;
    const legacy = ['six_blades', 'blue_fire', 'frozen_heart', 'oath_beneath', 'fen_swallowed', 'last_cathedral', 'storms_edge', 'restless_dead', 'bog_remedy', 'teeth_on_the_road', 'sealed_letter'];
    const started = legacy.some((q) => s.active[q] || s.done[q]) || this.blades() > 0;
    if (!started) return;
    ['mq_last_lantern', 'mq_keeper'].forEach((q) => { delete s.active[q]; s.done[q] = true; });
    RR.Cond.flags().intro_seen = true;
  },
};

// ---- Event wiring: objectives listen to the bus.
(() => {
  const Q = RR.Quests, seen = () => Q.S().seen;
  const asList = (v) => [].concat(v);
  const later = () => { Q.evaluateAll(); Q.autoStart(); };
  RR.bus.on('enemy:killed', (e = {}) => {
    if (e.byPlayer === false || e.enemy?.ally) return;
    const reg = e.scene?.currentRegion;
    Q.bump('kill', (st) => (st.enemy === '*' || asList(st.enemy).includes(e.type)) && RR.Cond.inRegion(st.region, reg));
    Q.questDrops(e);
  });
  RR.bus.on('boss:end', (e = {}) => {
    if (!e.killed) return;
    const type = e.enemy?.type || e.type;
    if (type) seen().bosses[type] = true;
    later();
  });
  RR.bus.on('region:enter', (e = {}) => { if (e.id) seen().regions[e.id] = true; later(); });
  RR.bus.on('legendary:taken', (e = {}) => { if (e.id) seen().blades[e.id] = true; later(); });
  RR.bus.on('item:added', (e = {}) => {
    if (!e.id) return;
    seen().items[e.id] = true;
    if (RR.BLADES.includes(e.id)) seen().blades[e.id] = true;
    const it = e.item || RR.ITEMS?.[e.id];
    if (it?.type === 'weapon' && RR.Inventory?.s?.started) RR.Cond.flags().armed = true;
    later();
  });
  RR.bus.on('secret:found', (e = {}) => {
    if (!e.id || e.id in seen().secrets) return;
    seen().secrets[e.id] = e.region || null;
    RR.bus.emit('secrets:count', { count: Object.keys(seen().secrets).length });
    later();
  });
  RR.bus.on('place:discovered', (e = {}) => { if (e.id) seen().places[e.id] = true; later(); });
  RR.bus.on('interior:enter', (e = {}) => { if (e.id) seen().interiors[e.id] = true; later(); });
  RR.bus.on('dungeon:enter', (e = {}) => { if (e.id) seen().dungeons[e.id] = true; later(); });
  RR.bus.on('bonfire:rest', () => Q.bump('rest', () => true));
  RR.bus.on('inventory:changed', () => Q.evaluateAll());
  RR.bus.on('dialogue:open', (e = {}) => Q.bump('talk', (st) => st.npc === e.npcId));
  RR.bus.on('game:loaded', () => { Q.migrate(); later(); });
  RR.bus.on('game:new', () => { Q.S().migrated04 = true; Q.autoStart(); });
})();
