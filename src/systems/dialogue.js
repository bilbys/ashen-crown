// Dialogue engine: walks the node graph in src/data/dialogue.js (RR.DIALOGUE). It has no rendering:
// the Dialogue screen (SCREENS) draws what begin()/choose() return. src/npcs/talk.js is a fallback box.
//
//   RR.Dialogue.start(npcId)    open the Dialogue screen for an NPC (what pressing E on them does)
//   RR.Dialogue.begin(npcId)    -> view node   (the screen calls this when it opens)
//   RR.Dialogue.choose(index)   -> next view node, or null when the conversation is over
//   RR.Dialogue.end()           close early (Esc). Also: .active, .npcId, .node (current view node)
//
// View node: { npcId, id, speaker, portrait, text, choices: [{ text, index, kind }] }
//   kind: 'quest' (offers a quest) | 'turnin' | 'shop' | 'leave' | 'continue' | null; use it for icons/colours.
//   `quiet: true`: the same line with another list of choices (show it without typing it out again).
//   There is always at least one choice. Choosing 'leave' (or any choice without a target) returns null.
//   After null, close the screen; a shop picked in dialogue opens on ui:close {name:'Dialogue'} (or 150 ms later).
//
// Data node: { text: string | [variants] | fn(ctx), speaker?, portrait?, as: npcId (speak as another NPC), do: action(s) on enter,
//   choices: [{ text (string or fn(ctx)), to, if: cond, do: action(s), kind }], next: node id (auto "Continue"),
//   branch: [{ if: cond, to }] (no text; jumps to the first match) }
// A node whose `next` is a hub ('<npc>.hub') shows the hub's choices under its own text: no extra click, no second greeting.
// Long lists fold: past MAX_CHOICES, questions, running quests and offers each become one entry that opens a short list.
// Actions: {start: q} {complete: q} {give: {id: n}} {take: {id: n}} {gold: n} {flag: name, value}
//   {shop: shopId} {heal: true} {toast: text} {lore: id} {emit: event, data} {pin: questId}, or fn(ctx).
//   Conditions: see RR.Cond in systems/quests.js.
// Text placeholders: {blades} (reclaimed count), {name} (the NPC's name), {player} (the hero's name).
RR.Dialogue = {
  active: false,
  npcId: null,
  node: null,
  pendingShop: null,
  MAX_CHOICES: 6,

  npc(id) { return RR.NPCS?.[id] || { name: id }; },

  start(npcId) {
    if (this.active) return;
    const hasScreen = RR.game?.scene?.keys?.Dialogue && RR.openScreen;
    if (hasScreen) RR.openScreen('Dialogue', { npcId });
    else RR.talkFallback?.(npcId);
  },

  begin(npcId) {
    const def = this.npc(npcId);
    this.active = true;
    this.npcId = npcId;
    this.ctx = { npcId, visits: RR.NpcState.visits(npcId) };
    RR.bus.emit('dialogue:open', { npcId });
    RR.NpcState.get().visits[npcId] = this.ctx.visits + 1;
    return this.enter(def.dialogue || npcId);
  },

  choose(index) {
    if (!this.active || !this.node) return null;
    const c = this.raw?.[index];
    if (!c) return this.node;
    if (c.back) return this.view(c.back, true);
    if (c.fold) return this.view([...c.fold, { text: 'Something else.', back: this.raw }], true);
    this.run(c.do);
    if (!c.to || this.pendingShop) return this.end();
    return this.enter(c.to);
  },

  end() {
    if (!this.active) return null;
    const npcId = this.npcId;
    this.active = false;
    this.node = null;
    this.raw = null;
    RR.bus.emit('dialogue:close', { npcId });
    if (this.pendingShop) this.queueShop(this.pendingShop);
    this.pendingShop = null;
    return null;
  },

  // Opens the shop once the dialogue screen is gone.
  queueShop(shopId) {
    let done = false;
    const open = () => {
      if (done) return;
      done = true;
      RR.bus.off('ui:close', onClose);
      if (shopId === 'enchant') { RR.openScreen('Enchant'); return; } // Brann's other counter (v1.4)
      RR.bus.emit('shop:open', { shopId });
      if (RR.game?.scene?.keys?.Shop && RR.openScreen) RR.openScreen('Shop', { shopId });
      else RR.shopFallback?.(shopId);
    };
    const onClose = (e) => { if (e?.name === 'Dialogue') open(); };
    RR.bus.on('ui:close', onClose);
    setTimeout(open, 150);
  },

  enter(id, depth = 0) {
    const n = RR.DIALOGUE?.[id];
    if (!n || depth > 20) { console.warn('dialogue: missing node', id); return this.end(); }
    if (n.branch) {
      const hit = n.branch.find((b) => RR.Cond.test(b.if, this.ctx));
      return hit ? this.enter(hit.to, depth + 1) : this.end();
    }
    this.run(n.do);
    const def = n.as ? this.npc(n.as) : this.npc(this.npcId);
    let text = typeof n.text === 'function' ? n.text(this.ctx) : n.text;
    if (Array.isArray(text)) text = text[Math.floor(Math.random() * text.length)];
    if (typeof text === 'function') text = text(this.ctx); // a list may hold lines that depend on the story
    this.speakerName = def.name;
    text = this.fill(text);
    const open = (list) => (list || []).filter((c) => RR.Cond.test(c.if, this.ctx));
    let raw = open(n.choices);
    if (!raw.length && n.next?.endsWith('.hub')) raw = open(RR.DIALOGUE[n.next]?.choices);
    raw = this.foldLong(raw);
    if (!raw.length) raw = n.next ? [{ text: '(Continue)', to: n.next, kind: 'continue' }] : [{ text: '(Leave)', kind: 'leave' }];
    this.node = { npcId: this.npcId, id, speaker: n.speaker || def.name, portrait: n.portrait || def.portrait, text };
    RR.bus.emit('dialogue:line', { npcId: this.npcId, text });
    return this.view(raw);
  },

  fill(text) {
    const hero = RR.state.appearance?.name || 'wanderer';
    return String(text || '').replaceAll('{blades}', RR.Quests.blades()).replaceAll('{name}', this.speakerName).replaceAll('{player}', hero);
  },

  // The current line with this list of choices.
  view(raw, quiet = false) {
    this.raw = raw;
    this.node = { ...this.node, quiet,
      choices: raw.map((c, index) => ({ text: this.fill(typeof c.text === 'function' ? c.text(this.ctx) : c.text), index, kind: c.kind || (c.to || c.fold || c.back ? null : 'leave') })) };
    return this.node;
  },

  foldLong(raw) {
    const running = (c) => !!c.if?.quest && [].concat(c.if.is).includes('active');
    const groups = [
      ['I have some questions.', null, 2, (c) => c.to && !c.kind && !c.do && !running(c)],
      ['About the work you gave me...', null, 2, (c) => c.to && !c.kind && running(c)],
      ['Do you need help with anything?', 'quest', 2, (c) => c.to && c.kind === 'quest'],
    ];
    for (const [text, kind, min, is] of groups) {
      if (raw.length <= this.MAX_CHOICES) break;
      const list = raw.filter(is);
      if (list.length < min) continue;
      const at = raw.indexOf(list[0]);
      raw = raw.flatMap((c, i) => (i === at ? [{ text, kind, fold: list }] : list.includes(c) ? [] : [c]));
    }
    return raw;
  },

  run(actions) {
    if (!actions) return;
    [].concat(actions).forEach((a) => {
      if (typeof a === 'function') return a(this.ctx);
      const Q = RR.Quests;
      if (a.start) Q.start(a.start);
      if (a.complete) Q.complete(a.complete);
      if (a.give) Object.entries(a.give).forEach(([id, n]) => Q.giveItem(id, n));
      if (a.take) Object.entries(a.take).forEach(([id, n]) => RR.Inventory?.remove?.(id, n));
      if (a.gold) Q.giveGold(a.gold);
      if (a.flag) RR.Cond.flags()[a.flag] = a.value ?? true;
      if (a.shop) this.pendingShop = a.shop;
      if (a.toast) RR.bus.emit('toast', { text: a.toast });
      if (a.lore) RR.Lore?.unlock(a.lore);
      if (a.emit) RR.bus.emit(a.emit, a.data || {});
      if (a.pin) Q.track(a.pin);
      if (a.heal) {
        const keys = RR.game?.scene?.keys || {};
        const sc = [keys.Dungeon, keys.World].find((s) => s && (s.sys.isActive() || s.sys.isPaused()));
        const p = sc?.player;
        if (p?.active && p.heal) p.heal(p.maxHp || 9999);
      }
    });
  },
};
