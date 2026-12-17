// RR.Companions: one travelling companion at a time (COMPANIONS team). Data: src/data/companions.js. Fighter: src/entities/companion.js.
//   active               id or null          order  'follow' | 'hold' (F key)
//   recruit(id)          joins the player (sends the previous companion home); emits companion:recruited {id}
//   dismiss()            goes home; emits companion:dismissed {id}
//   sprite(scene)        the companion's sprite in that scene, or null
//   recruited(id), upgraded(id), bonded(id)    quest progress (recruit quest, loyalty quest, kills fought together)
//   say(kind, opts)      banter: a kind from RR.COMPANION_LINES or {text}; rate-limited unless opts.force
// State: RR.ns('companions'). HP is kept as a fraction, so it survives doors and level-ups.
(() => {
const DEFAULTS = { active: null, order: 'follow', recruited: {}, bond: {}, told: {}, visited: {}, hp: 1 };
const FAR = 250, LOST = 400; // px from the player before they catch up (following / holding)
const now = (s) => s.time.now;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
RR.ns('companions', DEFAULTS);

const C = RR.Companions = {
  BOND_KILLS: 12,
  scene: null,
  lastFoe: null, // what the player hit last: companions prefer it

  S: () => RR.ns('companions', DEFAULTS),
  get active() { const id = this.S().active; return RR.COMPANIONS[id] ? id : null; },
  get order() { return this.S().order; },
  def(id = this.active) { return RR.COMPANIONS[id] || null; },
  recruited(id) { return !!this.S().recruited[id] || !!RR.ns('quests', {}).done?.[RR.COMPANIONS[id]?.recruitQuest]; },
  upgraded(id) { return !!RR.ns('flags', {})[`comp_${id}_upgraded`]; },
  bonded(id) { return (this.S().bond[id] || 0) >= this.BOND_KILLS; },
  sprite(scene = this.scene) { const c = scene?._companion; return c?.active ? c : null; },

  recruit(id) {
    if (!RR.COMPANIONS[id]) return false;
    if (this.active === id) return true;
    if (this.active) this.dismiss();
    const s = this.S();
    s.recruited[id] = true;
    Object.assign(s, { active: id, order: 'follow', hp: 1 });
    const sc = this.scene, home = sc?.npcs?.find((n) => n.active && n.npcId === RR.COMPANIONS[id].npc);
    if (sc?.player) { this.spawn(sc, home); this.syncHomes(sc); }
    RR.bus.emit('companion:recruited', { id });
    RR.bus.emit('toast', { text: `${RR.COMPANIONS[id].name} walks with you. F: hold or follow.`, icon: 'ui/icon_quest' });
    this.say('join', { force: true, delay: 500 });
    return true;
  },

  dismiss() {
    const id = this.active, s = this.S(), c = this.sprite();
    if (!id) return false;
    if (c) {
      this.bubble(c, RR.COMPANION_LINES[id].part[0]);
      c.depart();
      c.scene._companion = null;
    }
    Object.assign(s, { active: null, order: 'follow', hp: 1 });
    if (this.scene?.player) this.syncHomes(this.scene);
    RR.bus.emit('companion:dismissed', { id });
    return true;
  },

  setOrder(order) {
    const c = this.sprite();
    this.S().order = order;
    if (c) { c.post = order === 'hold' ? { x: c.x, y: c.y } : null; c.path = null; }
  },
  toggleOrder() {
    const c = this.sprite();
    if (!c || c.downed) return;
    this.setOrder(this.order === 'hold' ? 'follow' : 'hold');
    this.say(this.order, { force: true });
    RR.bus.emit('companion:order', { id: this.active, order: this.order });
  },

  spawn(scene, at) {
    this.sprite(scene)?.destroy();
    const p = scene.player;
    const spot = at ? { x: at.x, y: at.y } : RR.Companion.spotNear(scene, p) || { x: p.x, y: p.y };
    const c = scene._companion = new RR.Companion(scene, spot.x, spot.y, this.active);
    c.hp = Math.max(1, Math.round(c.maxHp * Phaser.Math.Clamp(this.S().hp || 0.4, 0.4, 1)));
    RR.Interact?.add(scene, c, { label: () => `Talk to ${c.info.name}`, range: 18, enabled: () => c.canTalk(), onUse: () => RR.Dialogue.start(c.info.npc) });
    return c;
  },

  // A companion on the road is not also standing at home: hide that NPC, or bring it back.
  syncHomes(scene) {
    (scene.npcs || []).forEach((n) => {
      const id = Object.keys(RR.COMPANIONS).find((k) => RR.COMPANIONS[k].npc === n.npcId);
      if (!id || !n.scene) return;
      const here = this.active !== id;
      if (n.active === here) return;
      n.setActive(here).setVisible(here);
      n.body.enable = here;
      n.label?.setVisible(here);
      n.marker?.setVisible(false);
      if (here) n.refreshMarker();
    });
  },

  // ---------------------------------------------------------------- banter
  say(kind, o = {}) {
    const id = this.active, scene = this.scene;
    if (!id || !scene?.player) return false;
    const L = RR.COMPANION_LINES[id];
    const list = o.text ? [o.text] : o.from || L[kind];
    if (!list?.length) return false;
    const t = now(scene), q = this.quiet || (this.quiet = {});
    if (!o.force && (t < (q.any || 0) || t < (q[kind] || 0))) return false;
    q.any = t + 14000;
    q[kind] = t + (o.cooldown ?? 45000);
    const text = list[Math.floor(Math.random() * list.length)];
    scene.time.delayedCall(o.delay || 0, () => { const c = this.sprite(scene); if (c && this.active === id) this.bubble(c, text); });
    return true;
  },

  // A small speech bubble that follows the speaker. It never pauses anything.
  bubble(c, text) {
    const scene = c.scene, K = RR.UIKit;
    if (!K || !RR.FX.alive(scene) && !scene.sys.isPaused()) return;
    scene._compBubble?.destroy();
    const t = K.text(scene, 0, 0, text, { color: K.colors.bone, align: 'center', maxWidth: 124, fx: 'none' });
    const w = Math.ceil((t.width + 10) / 8) * 8, h = Math.ceil((t.height + 6) / 4) * 4; // few distinct sizes: each one is a cached texture
    const b = scene._compBubble = scene.add.container(0, 0).setDepth(900100).setAlpha(0);
    t.setPosition(w / 2, Math.floor((h - t.height) / 2) + 1);
    b.add([K.panel(scene, 0, 0, w, h, { style: 'pill' }), t]);
    Object.assign(b, { speaker: c, w, h });
    b.until = now(scene) + 1800 + text.length * 45;
    this.placeBubble(scene);
    RR.bus.emit('companion:speak', { id: c.companionId, text });
  },
  placeBubble(scene) {
    const b = scene._compBubble, v = scene.cameras.main.worldView;
    if (!b?.active) return;
    const left = b.until - now(scene);
    if (left <= 0) { b.destroy(); scene._compBubble = null; return; }
    b.setAlpha(Phaser.Math.Clamp(Math.min(b.alpha + 0.12, left / 250), 0, 1));
    if (!b.speaker.active) return; // the last words of someone leaving stay where they were spoken
    const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
    const y = RR.Interact?.focused ? b.speaker.y + 8 : b.speaker.y - 20 - b.h; // below them while the [E] prompt is up
    b.setPosition(Math.round(clamp(b.speaker.x - b.w / 2, v.x + 4, v.right - b.w - 4)), Math.round(clamp(y, v.y + 4, v.bottom - b.h - 4)));
  },

  // ---------------------------------------------------------------- named foes for quest steps
  updateHunts(scene) {
    if (scene.scene.key !== 'World') return;
    Object.entries(RR.COMPANION_HUNTS).forEach(([key, h]) => {
      const a = RR.Quests.S().active[h.quest], step = a && RR.QUEST_DEFS[h.quest]?.steps[a.step];
      if (!a || a.ready || step.flag !== h.flag) return;
      const o = RR.regionOrigin(h.region), foes = scene._hunts || (scene._hunts = {});
      const foe = foes[key];
      if (foe?.active) { // name it once, when the player first sees it
        if (!foe.named && dist(foe, scene.player) < 150) { foe.named = true; RR.bus.emit('toast', { text: h.name, color: RR.UIKit?.colors?.danger }); }
        return;
      }
      if (!o) return;
      const at = { x: (o.tx + h.tx) * RR.TILE + 8, y: (o.ty + h.ty) * RR.TILE + 8 };
      if (dist(at, scene.player) > 420) return;
      const spot = RR.openAt(scene, at.x, at.y) ? at : RR.Respawn.openTileNear(scene, at.x, at.y);
      const e = spot && RR.spawnEnemy(scene, h.type, spot.x, spot.y, { elite: true });
      if (!e) return;
      e.hunt = h;
      foes[key] = e;
    });
  },
};

// ---------------------------------------------------------------- homes for the two new faces
// npcs/_npcs.js (which creates RR.NPCS) loads later, so they are registered when the first world is built.
function registerNpcs() {
  Object.entries(RR.COMPANIONS).forEach(([id, d]) => {
    if (!RR.NPCS || RR.NPCS[d.npc]) return;
    RR.NPCS[d.npc] = { id: d.npc, name: d.name, title: d.title, tile: d.home.tile, wander: 0, dialogue: d.npc, home: { region: d.home.region },
      sprite: `${d.sprite}_idle`, portrait: `${d.sprite}_portrait` };
    RR.spawners[`npc_${d.npc}`] = (scene, s) => {
      const npc = new RR.NPC(scene, s.x, s.y, d.npc);
      (scene.npcs = scene.npcs || []).push(npc);
      return npc;
    };
  });
}
function spawnHomes(scene) {
  if (scene.scene.key !== 'World') return;
  Object.values(RR.COMPANIONS).forEach((d) => {
    const o = d.home.tx != null && RR.regionOrigin(d.home.region);
    if (!o) return;
    const at = { x: (o.tx + d.home.tx) * RR.TILE + 8, y: (o.ty + d.home.ty) * RR.TILE + 8 };
    const spot = RR.openAt(scene, at.x, at.y) ? at : RR.Respawn.openTileNear(scene, at.x, at.y);
    if (spot) RR.spawnNPC(scene, d.npc, spot.x, spot.y);
  });
}

RR.addWorldPlugin({
  name: 'companions',
  create(scene) {
    C.scene = scene;
    C.quiet = {};
    C.lastFoe = null;
    Object.assign(scene, { _companion: null, _compBubble: null, _hunts: {}, _compNext: 0, _compIdleAt: now(scene) + 70000 });
    registerNpcs();
    spawnHomes(scene);
    C.setOrder('follow'); // nobody is left behind at a door
    if (C.active) C.spawn(scene);
    C.syncHomes(scene);
    const onF = () => { if (C.scene === scene && !RR.Interact?.locked && scene.player?.state !== 'dead') C.toggleOrder(); };
    scene.input.keyboard.on('keydown-F', onF);
    scene.events.once('shutdown', () => scene.input.keyboard?.off('keydown-F', onF));
  },

  update(scene, time) {
    if (C.scene !== scene || !scene.player) return;
    C.placeBubble(scene);
    if (time < scene._compNext) return;
    scene._compNext = time + 250;
    C.syncHomes(scene);
    C.updateHunts(scene);
    const old = C.sprite(scene);
    if (old && old.companionId !== C.active) { old.destroy(); scene._companion = null; } // a loaded save may name someone else
    if (!C.active) return;
    const c = C.sprite(scene) || C.spawn(scene), p = scene.player;
    C.S().hp = c.hp / c.maxHp;
    if (p.state === 'dead') return;
    const d = dist(c, p);
    if (d > (C.order === 'hold' ? LOST : FAR)) {
      C.setOrder('follow');
      if (c.downed) c.getUp(0.4);
      c.catchUp();
    }
    if (c.downed && now(scene) > c.downedAt + 3000 && !c.danger()) { c.getUp(0.4); C.say('up', { force: true }); }
    if (c.target) scene._compIdleAt = Math.max(scene._compIdleAt, now(scene) + 25000);
    else if (now(scene) > scene._compIdleAt) { scene._compIdleAt = now(scene) + Phaser.Math.Between(100000, 170000); C.say('idle'); }
    if (p.hp / p.maxHp < 0.3 && c.target) C.say('playerLow', { force: now(scene) > (C.quiet.playerLow || 0), cooldown: 40000 });
  },

  shutdown(scene) {
    const c = C.sprite(scene);
    if (c) C.S().hp = c.hp / c.maxHp;
    if (C.scene === scene) C.scene = null;
    scene._companion = scene._compBubble = null;
  },
});

// ---------------------------------------------------------------- what they react to
const on = (ev, fn) => RR.bus.on(ev, (e = {}) => { if (C.active && C.scene) fn(e, C.sprite(), RR.COMPANION_LINES[C.active]); });
on('region:enter', (e, c, L) => {
  const list = L.places[e.id], seen = C.S().visited, key = `${C.active}:${e.id}`;
  if (!list || e.scene !== C.scene || seen[key] && Math.random() > 0.3) return;
  // The line counts as heard only if it was really spoken.
  if (C.say('place', { from: list, delay: 2200, cooldown: 20000, force: !seen[key] && now(C.scene) > (C.quiet.any || 0) })) seen[key] = true;
});
on('interior:enter', (e, c) => { // furniture exists only now: step off it
  C.syncHomes(C.scene);
  if (c) { c.readObstacles(); if (c.blocked(c.x, c.y)) c.catchUp(true); }
});
on('boss:start', (e, c, L) => C.say('boss', { from: L.bosses[e.enemy?.type] || L.bosses.any, delay: 900, force: true }));
on('boss:end', (e) => { if (e.killed) C.say('win', { delay: 1800, force: true }); });
on('secret:found', () => C.say('secret', { delay: 900, cooldown: 20000 }));
on('bonfire:rest', (e, c) => { if (c?.downed) c.getUp(1); if (c) c.hp = c.maxHp; });
on('travel:go', () => C.setOrder('follow'));
on('player:respawned', (e, c) => { C.setOrder('follow'); if (!c) return; if (c.downed) c.getUp(1); c.hp = c.maxHp; c.catchUp(true); });
on('combat:hit', (e) => { if (e.byPlayer && e.target && !e.target.isPlayer) C.lastFoe = e.target; });
on('enemy:killed', (e, c) => {
  if (!e.byPlayer || !c || dist(c, e) > 300) return;
  const s = C.S(), id = C.active, before = C.bonded(id);
  s.bond[id] = (s.bond[id] || 0) + 1;
  if (!before && C.bonded(id)) {
    C.say('bond', { force: true, delay: 1500 });
    RR.bus.emit('toast', { text: `${C.def().name} wants a word with you.`, icon: 'ui/icon_quest' });
    (C.scene.npcs || []).forEach((n) => n.active && n.refreshMarker());
  } else if (e.elite) C.say('elite', { delay: 700 });
});
RR.bus.on('enemy:killed', (e = {}) => {
  const h = e.enemy?.hunt;
  if (!h) return;
  RR.ns('flags', {})[h.flag] = true;
  RR.Quests.evaluateAll();
});
RR.bus.on('quest:completed', ({ id } = {}) => {
  const d = Object.values(RR.COMPANIONS).find((x) => x.loyaltyQuest === id);
  if (d) RR.bus.emit('toast', { text: `${d.name}: ${d.upgrade.name}. ${d.upgrade.text}`, icon: 'ui/icon_quest' });
});

// ---------------------------------------------------------------- ability effects that reach into the damage code
RR.Combat.modifiers.push((ctx) => {
  const t = ctx.target;
  if (!t?.scene) return;
  if (t._huntMarkUntil > now(t.scene)) ctx.dmg *= 1.1; // Kaela's mark
  if (t.isPlayer) { // Ser Halward's renewed oath
    const c = C.sprite(t.scene);
    if (c?.guarding && C.upgraded(c.companionId) && dist(c, t) < 44) ctx.dmg *= 0.75;
  }
});
})();
