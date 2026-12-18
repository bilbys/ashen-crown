// Admin mode: switched on with a password on the title screen (src/scenes/Menu.js), used through the in-game menu
// (src/scenes/ModMenu.js). Since v1.2 it stays on across relaunches (localStorage) until it is switched off; cheats are
// never written to the save, but what they change (gold, items, levels, quests) is.
//   RR.Admin.on, unlock(password) -> bool, lock(), open (is the menu showing), cheats {name: value}, act.* (one-off actions)
RR.Admin = {
  KEY: 'rr-admin',
  HASH: '2cwpw295xw0', // of the password, so that it cannot be read here
  DEFAULTS: { god: false, stamina: false, mana: false, rolls: false, infinite: false, speed: 1, ghost: false, unseen: false, oneHit: false, damage: 1, freeze: false, holdTime: false, hitboxes: false, info: false, clickTp: false },
  on: false,
  open: false,
  cheats: {},

  hash(str, seed = 9173) {
    let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed;
    for (const c of str) { const n = c.charCodeAt(0); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  },
  unlock(password) {
    if (this.hash(`ashen:${password}`) !== this.HASH) return false;
    this.start();
    return true;
  },
  start() {
    this.on = true;
    try { sessionStorage.setItem(this.KEY, this.HASH); localStorage.setItem(this.KEY, this.HASH); } catch (e) { /* this page only */ }
  },
  lock() {
    this.on = false;
    this.cheats = { ...this.DEFAULTS };
    try { sessionStorage.setItem(this.KEY, 'off'); localStorage.removeItem(this.KEY); } catch (e) { /* nothing stored */ }
  },
  // What a cheat is set to right now (always its harmless default while admin mode is off).
  c(name) { return this.on ? this.cheats[name] : this.DEFAULTS[name]; },

  scene() { return RR.UIKit.gameScene(); },
  player() { const p = this.scene()?.player; return p?.active && p.state !== 'dead' ? p : null; },
  say(text) { RR.bus.emit('toast', { text }); },

  // ---------------------------------------------------------------- one-off actions (the menu calls these)
  act: {
    heal() {
      const A = RR.Admin, p = A.player();
      if (!p) return;
      RR.Combat.clearAllStatuses(p);
      p.hp = p.maxHp; p.emitHp(0);
      p.restoreStamina(p.maxStamina);
      RR.Magic?.refill?.();
    },
    levels(n) {
      const P = RR.Progress;
      for (let i = 0; i < n && P.need; i++) P.addXp(P.need - P.xp, 'admin');
    },
    give(id, qty = 1) {
      if (!RR.Inventory.add(id, qty)) RR.Admin.say('Your satchel is full');
    },
    killNear() {
      const A = RR.Admin, p = A.player();
      if (!p) return 0;
      const list = A.scene().enemies.getChildren().filter((e) => e.active && !e.ally && !e.dead && !e.boss && Math.hypot(e.x - p.x, e.y - p.y) < 260);
      list.forEach((e) => e.die(true));
      return list.length;
    },
    spawn(type) {
      const A = RR.Admin, p = A.player(), s = A.scene();
      if (!p) return;
      if (s.enemies.getChildren().filter((e) => e.active && !e.dead).length > 160) { A.say('Too many creatures here already'); return; }
      const at = [[44, 0], [-44, 0], [0, 40], [0, -40]].map(([x, y]) => ({ x: p.x + x, y: p.y + y }))
        .find((q) => { const t = s.solids?.getTileAtWorldXY(q.x, q.y); return t && !t.collides; }) || RR.Respawn.openTileNear(s, p.x, p.y);
      if (at) RR.spawnEnemy(s, type, at.x, at.y);
    },
    // Moves on the tracked quest by one step; after the last one it can be handed in.
    skipStep() {
      const Q = RR.Quests, id = Q.current()?.id, a = id && Q.S().active[id], d = id && Q.def(id);
      if (!a) { RR.Admin.say('No quest is tracked'); return; }
      if (a.ready) { RR.Admin.say('Ready to hand in'); return; }
      if (a.step < d.steps.length - 1) Object.assign(a, { step: a.step + 1, count: 0, talked: false, rested: false });
      else {
        Object.entries({ ...d.steps[a.step].items, ...d.rewards?.take }).forEach(([item, n]) => { const lack = n - RR.Inventory.count(item); if (lack > 0) Q.giveItem(item, lack); });
        if (!Q.S().active[id]) return; // the items finished it
        if (!d.turnIn) { Q.complete(id); return; }
        a.ready = true;
      }
      Q.evaluate(id);
      RR.bus.emit('quest:progress', { id, quest: Q.get(id) });
    },
    toFire(fire) {
      const A = RR.Admin, s = A.scene();
      if (!A.player() || RR.Interact.locked) return;
      RR.Travel._depart(s, { fire, cost: 0 });
    },
    // A named place in the overworld (region `places`, e.g. Lower Hollowmere): walk there at once.
    toPlace(region, pl) {
      const A = RR.Admin, s = A.scene(), o = RR.regionOrigin(region);
      if (!A.player() || RR.Interact.locked || !o) return;
      const x = (o.tx + pl.tx + 0.5) * RR.TILE, y = (o.ty + pl.ty + 0.5) * RR.TILE;
      if (s.scene.key === 'World') { const at = RR.Respawn.openTileNear(s, x, y) || { x, y }; s.player.body.reset(at.x, at.y); }
      else s.scene.start('World', { spawnAt: { x, y } });
    },
    toDungeon(id) {
      const A = RR.Admin;
      if (!A.player() || RR.Interact.locked) return;
      RR.enterDungeon(A.scene(), id); // leaving it leads to its own door
    },
    revealMap() {
      const M = RR.AtlasMap, st = M.state(), W = RR.WORLD;
      M.reveal(RR.Realm.SIZE / 2, RR.Realm.SIZE / 2, 9999);
      M.places().forEach((p) => { st.places[p.id] = true; });
      W.layout.flat().filter(Boolean).forEach((id) => { st.visited[id] = true; });
    },
    lightFires() { const lit = RR.ns('travel', { lit: {} }).lit; RR.Travel.all().forEach((f) => { lit[f.id] = true; }); },

    // ---- v0.21-v0.25 features
    spawnBoss(type) { RR.Admin.act.spawn(type); },
    // Endless satchel turned off: the extra rows go again. Items in them move into empty slots of the real satchel;
    // what does not fit stays (the satchel keeps the rows it still needs).
    shrinkBag() {
      const inv = RR.Inventory, real = RR.Admin.realBag;
      if (real == null || !inv?.grid) return;
      for (let i = real; i < inv.grid.length; i++) {
        if (!inv.grid[i]) continue;
        const j = inv.grid.slice(0, real).indexOf(null);
        if (j >= 0) { inv.grid[j] = inv.grid[i]; inv.grid[i] = null; }
      }
      let len = inv.grid.length;
      while (len > real && inv.grid.slice(len - RR.BAG.row, len).every((x) => !x)) len -= RR.BAG.row;
      inv.grid.length = len;
      if (len === real) RR.Admin.realBag = null;
      inv.changed?.();
      RR.Admin.say(len === real ? 'The satchel is its own size again' : 'Some extra rows stay: they still hold things');
    },
    forgetSkills() { RR.Progress.s.perks = {}; RR.bus.emit('perk:respec', {}); RR.Admin.say(`Every skill forgotten: ${RR.Progress.points} points to spend`); },
    event(id) { const s = RR.Admin.scene(); if (s?.scene.key !== 'World') { RR.Admin.say('Events happen outdoors'); return; } RR.WorldEvents.end(s); if (RR.WORLD_EVENTS[id]?.night && RR.TimeOfDay.phase !== 'night') RR.TimeOfDay.set(0.05); RR.WorldEvents.start(id, s); },
    bountiesNew() { const S = RR.Bounties.S(); S.day = RR.Bounties.today(); S.list = RR.Bounties.post(); RR.Admin.say('New bounties are posted'); },
    bountiesFill() { RR.Bounties.list().forEach((b) => { b.got = b.n; }); RR.Admin.say('Every bounty is ready to claim'); },
    campAll() { const C = RR.Camp, S = C.S(); Object.keys(RR.CAMP_PROJECTS).forEach((id) => { S.built[id] = true; }); C.dirty = true; RR.Admin.say('The camp is fully built'); },
    campReset() { const S = RR.Camp.S(); S.built = {}; S.trophies = {}; RR.Camp.dirty = true; RR.Admin.say('The camp is a ruin again (the stash is kept)'); },
    trophies() { Object.keys(RR.CAMP_TROPHIES).forEach((id) => RR.Admin.act.give(id)); },
    toCamp() {
      const A = RR.Admin, s = A.scene(), p = A.player();
      if (!p || s.scene.key !== 'World') { A.say('Go outside first'); return; }
      const c = RR.Camp.site(); p.body.reset(c.tx * RR.TILE + 8, c.ty * RR.TILE + 40);
    },
    story(step) {
      const f = RR.Cond.flags();
      if (step >= 1) f.act4_done = true;
      if (step >= 2) { f.under_done = true; RR.state.world.bossesKilled = { ...RR.state.world.bossesKilled, uw_vael: true }; }
      if (step >= 3) { RR.Sky.S().beacons = { west: true, east: true, north: true }; f.sky_beacons = true; }
      RR.Quests.autoStart(); RR.Quests.evaluateAll();
      RR.Admin.say(['', 'The Underworld is open', 'The Empyrean is open', 'Every sky beacon burns'][step]);
    },
    chains() { RR.Under.S().chains = { west: true, east: true, north: true }; RR.Cond.flags().under_chains = true; RR.Quests.evaluateAll(); RR.Admin.say('Every soul chain is broken'); },

    // ---- testing
    finishQuest(id) {
      const Q = RR.Quests;
      if (!Q.S().active[id]) Q.start(id);
      const was = Q.S().pinned;
      Q.S().pinned = id;
      for (let i = 0; i < 30 && Q.S().active[id]; i++) { RR.Admin.act.skipStep(); if (Q.S().active[id]?.ready) Q.complete(id); }
      Q.S().pinned = Q.S().active[was] ? was : Q.S().pinned;
    },
    // Old Nettle's occult line: skip to the ritual (both earlier quests done, the ritual quest running, night)
    occult() {
      const Q = RR.Quests, s = Q.S();
      ['occ_jar', 'occ_candles'].forEach((id) => { delete s.active[id]; s.done[id] = true; });
      Q.start('occ_ritual');
      RR.TimeOfDay.set(0.9);
      RR.Admin.say('The circle in Nettle\'s back room is ready');
    },
    copyPos() {
      const A = RR.Admin, s = A.scene(), p = A.player();
      if (!p) return;
      const T = RR.TILE, tx = Math.floor(p.x / T), ty = Math.floor(p.y / T), reg = s.scene.key === 'World' ? RR.regionAt(p.x, p.y) : null, o = reg && RR.regionOrigin(reg);
      const text = `${s.scene.key}${s.dungeonId ? ' ' + s.dungeonId : s.interiorId ? ' ' + s.interiorId : ''} tile ${tx},${ty}${o ? ` (${reg} ${tx - o.tx},${ty - o.ty})` : ''} px ${Math.round(p.x)},${Math.round(p.y)}`;
      try { navigator.clipboard.writeText(text); } catch (e) { /* blocked: the toast still shows it */ }
      A.say(`Copied: ${text}`);
    },
    reload() {
      const A = RR.Admin, s = A.scene(), p = A.player();
      if (!p || RR.Interact.locked) return;
      const at = { x: p.x, y: p.y }, k = s.scene.key;
      if (k === 'Dungeon') s.scene.start('Dungeon', { id: s.dungeonId, returnTo: s.returnTo, spawnAt: at });
      else if (k === 'Interior') s.scene.restart({ id: s.interiorId, returnTo: s.returnTo, spawnAt: at });
      else s.scene.start('World', { spawnAt: at });
    },
  },
  errors: [], // the last page errors, newest first (kept always, shown in the menu)

  // ---------------------------------------------------------------- the cheats themselves
  install() {
    if (this.installed) return;
    this.installed = true;
    const A = this, P = RR.Player.prototype, E = RR.Enemy.prototype;
    const wrap = (o, name, fn) => { const was = o[name]; o[name] = function (...args) { return fn.call(this, was, args); }; };
    wrap(P, 'hurt', function (was, args) { return A.c('god') ? 0 : was.apply(this, args); });
    wrap(P, 'die', function (was, args) {
      if (!A.c('god')) return was.apply(this, args);
      this.hp = this.maxHp; this.emitHp(0);
      return undefined;
    });
    wrap(P, 'useStamina', function (was, args) { if (!A.c('stamina')) was.apply(this, args); });
    wrap(RR.Inventory, 'firstEmpty', function (was, args) { // endless satchel: a new row whenever it is full
      const i = was.apply(this, args);
      if (i >= 0 || !A.c('infinite')) return i;
      const at = this.grid.length;
      if (A.realBag == null) A.realBag = at; // the satchel's own size, to shrink back to (v1.3)
      this.grid.push(...Array(RR.BAG.row).fill(null));
      return at;
    });
    wrap(RR.Inventory, 'room', function (was, args) { return A.c('infinite') ? 9999 : was.apply(this, args); });
    wrap(P, 'startRoll', function (was, args) { was.apply(this, args); if (A.c('rolls')) { this.rollsUsed = 0; this.rollWait = 0; } });
    wrap(RR.Combat, 'playerStats', function (was, args) { const s = was.apply(this, args); s.moveSpeed *= A.c('speed'); return s; });
    wrap(E, 'validTarget', function (was, args) { return args[0]?.isPlayer && A.c('unseen') ? false : was.apply(this, args); });
    wrap(E, 'update', function (was, args) {
      if (!A.c('freeze') || this.ally || this.dead || !this.active || !this.body) return was.apply(this, args);
      this.setVelocity(0, 0);
      this.syncAttachments();
      return undefined;
    });
    RR.Combat.modifiers.push((ctx) => {
      if (!ctx.byPlayer || ctx.target?.isPlayer) return;
      ctx.dmg *= A.c('damage');
      // bosses change phase by health, so they still take a few blows
      if (A.c('oneHit')) ctx.dmg = Math.max(ctx.dmg, ctx.target.boss ? ctx.target.maxHp * 0.3 : ctx.target.maxHp * 50);
    });
  },

  update(scene) {
    const p = scene.player, M = RR.Magic;
    if (!p?.body) return;
    const ghost = this.c('ghost');
    if (ghost !== !!p._adminGhost) {
      p._adminGhost = ghost;
      p.body.checkCollision.none = ghost;
      if (!ghost) { // never leave the player inside a wall
        const t = scene.solids?.getTileAtWorldXY(p.x, p.y);
        if (!t || t.collides) {
          const at = RR.Respawn.openTileNear(scene, p.x, p.y) || scene._adminSafe;
          if (at) p.body.reset(at.x, at.y);
        }
      }
    }
    if (ghost) { const t = scene.solids?.getTileAtWorldXY(p.x, p.y); if (t && !t.collides) scene._adminSafe = { x: p.x, y: p.y }; } else scene._adminSafe = null;
    p.body.setMaxSpeed(this.c('speed') > 1 ? 560 : -1); // a fast roll must not jump through a wall
    const box = this.c('hitboxes') || RR.DEBUG, w = scene.physics.world;
    if (box && !w.debugGraphic) w.createDebugGraphic();
    if (w.debugGraphic) { w.drawDebug = box; if (!box) w.debugGraphic.clear(); }
    if (!this.on) return;
    if (this.cheats.mana && M) { M.mana = M.maxMana; M.readyAt = {}; M.emit(); }
    if (this.cheats.holdTime) {
      this.heldTime = this.heldTime ?? RR.TimeOfDay.t;
      RR.TimeOfDay.set(this.heldTime);
    } else this.heldTime = null;
  },
};
RR.Admin.cheats = { ...RR.Admin.DEFAULTS };
// Only the password turns admin mode on (v0.17-0.18 gave it for beating the game: that old key is wiped here).
// Page errors, for the admin menu's error log (also when admin mode is off, so it is there once you switch it on).
(() => {
  const keep = (text) => { RR.Admin.errors.unshift({ text: String(text).slice(0, 400), at: new Date().toLocaleTimeString() }); RR.Admin.errors.length = Math.min(RR.Admin.errors.length, 40); };
  const was = console.error.bind(console);
  console.error = (...a) => { try { keep(a.map((x) => (x?.stack || x?.message || x)).join(' ')); } catch (e) { /* never break logging */ } was(...a); };
  window.addEventListener('error', (e) => keep(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
})();
try { localStorage.removeItem('rr-admin-earned'); const k = RR.Admin.KEY, s = sessionStorage.getItem(k); RR.Admin.on = s === RR.Admin.HASH || (s !== 'off' && localStorage.getItem(k) === RR.Admin.HASH); } catch (e) { /* storage blocked: off */ }

RR.addWorldPlugin({
  name: 'admin',
  create(scene) {
    const A = RR.Admin;
    A.install();
    if (!A.on) return;
    if (!scene.scene.isActive('ModMenu')) scene.scene.launch('ModMenu');
    if (!A.told) { A.told = true; scene.time.delayedCall(2500, () => A.say('Admin mode is on. F8 or ` opens the menu')); }
  },
  update(scene) { if (RR.Admin.installed) RR.Admin.update(scene); },
});
