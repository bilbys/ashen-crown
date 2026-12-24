// RR.Travel: fast travel between bonfires the player has rested at (WAYS team). UI: the Atlas (src/scenes/Atlas.js).
//   all()   every bonfire: {id, scene, region, interior, x, y (px in its scene), wx, wy (tile on the world map), name, sub, lit}
//   lit()   the ones rested at      find(id)      cost(fire) gold, by distance      check(id) -> {ok, reason, cost, fire}
//   go(id)  pays, closes the screens, fades out and arrives. false + a toast when refused.
//   Events: travel:go {id, cost} on leaving, travel:arrive {id, scene} on arrival.
// Ids survive world layout changes: 'hollowmere:24,13' (region-local tile) or 'in:last_lantern:5,3'.
// State: RR.ns('travel') = {lit: {id: true}}. Arriving is not resting: the respawn fire stays where it was.
(() => {
  const T = RR.TILE, COMBAT_MS = 4000, ANGRY = ['chase', 'windup', 'attack', 'hurt'];
  let catalog = null, busy = false, boss = null, fight = null; // fight: {scene, t} of the last blow given or taken

  const firesIn = (rows) => rows.flatMap((row, ty) => [...row].flatMap((ch, tx) => (RR.LEGEND[ch]?.spawn === 'bonfire' ? [{ tx, ty }] : [])));
  function landmark(region, tx, ty) {
    let best = null, bd = Infinity;
    (RR.regions[region]?.places || []).forEach((p) => { const d = Math.hypot(p.tx - tx, p.ty - ty); if (d < bd) { bd = d; best = p; } });
    if (!best) return `${RR.regions[region]?.name || 'Wayside'} Bonfire`;
    return bd <= 7 ? best.name : `Near ${best.name.replace(/^The /, 'the ')}`;
  }
  function build() {
    const out = [];
    firesIn(RR.composeWorld(RR.USE_DRAFTS)).forEach(({ tx, ty }) => {
      const region = RR.regionAt(tx * T, ty * T), o = region && RR.regionOrigin(region);
      if (!o) return;
      const lx = tx - o.tx, ly = ty - o.ty;
      out.push({ id: `${region}:${lx},${ly}`, scene: 'World', region, interior: null, x: tx * T + T / 2, y: ty * T + T / 2, wx: tx, wy: ty,
        name: landmark(region, lx, ly), sub: RR.regions[region].name });
    });
    if (RR.Camp?.built('clear')) { // your camp's bonfire (v0.35), in the open west of Hollowmere
      const s = RR.Camp.site();
      out.push({ id: 'camp:fire', scene: 'World', region: 'hollowmere', interior: null, x: s.tx * T + T / 2, y: s.ty * T + T / 2, wx: s.tx, wy: s.ty, name: 'Your Camp', sub: 'Hollowmere' });
    }
    Object.keys(RR.STRONGHOLDS || {}).filter((id) => RR.Strongholds.state(id) === 'outpost').forEach((id) => { // strongholds won back (v1.4)
      const s = RR.Strongholds.spot(id);
      if (s) out.push({ id: `outpost:${id}`, scene: 'World', region: id, interior: null, x: s.x, y: s.y, wx: s.tx, wy: s.ty, name: RR.STRONGHOLDS[id].place, sub: RR.regions[id].name });
    });
    Object.entries(RR.interiors).forEach(([id, def]) => {
      if (id === 'camp') return; // the old camp interior is not used since v0.35
      const o = def.exitTo && RR.regionOrigin(def.exitTo.region);
      if (!o) return;
      firesIn(def.map.replace(/\r/g, '').split('\n').filter((l) => l.length)).forEach(({ tx, ty }) => out.push({
        id: `in:${id}:${tx},${ty}`, scene: 'Interior', region: def.exitTo.region, interior: id, x: tx * T + T / 2, y: ty * T + T / 2,
        wx: o.tx + def.exitTo.tx, wy: o.ty + def.exitTo.ty, name: def.name, sub: `Hearth in ${RR.regions[def.exitTo.region].name}` }));
    });
    return out;
  }
  const state = () => RR.ns('travel', { lit: {} });
  const fireAt = (scene, interior, x, y) => RR.Travel.all().find((f) => f.scene === scene && f.interior === (interior || null) && Math.hypot(f.x - x, f.y - y) < T);

  RR.Travel = {
    all() { catalog = catalog || build(); const { lit } = state(); return catalog.map((f) => ({ ...f, lit: !!lit[f.id] })); },
    lit() { return this.all().filter((f) => f.lit); },
    find(id) { return this.all().find((f) => f.id === id) || null; },

    // Where the player stands on the world map, in tiles (inside a building: its door).
    here() {
      const gs = RR.UIKit.gameScene();
      const p = gs?.scene.key === 'World' ? gs.player : gs?.isInterior ? gs.returnTo : RR.AtlasMap?.state().last;
      return p ? { wx: p.x / T, wy: p.y / T } : null;
    },
    cost(f) {
      const h = this.here();
      return h ? Math.max(3, Math.round(Math.hypot(f.wx - h.wx, f.wy - h.wy) / 4)) : 3;
    },
    inCombat(gs) {
      if (fight && fight.scene === gs && gs.time.now - fight.t < COMBAT_MS) return true;
      return !!gs.enemies?.getChildren().some((e) => e.active && !e.ally && !e.dead && e.target === gs.player && ANGRY.includes(e.state) && Math.hypot(e.x - gs.player.x, e.y - gs.player.y) < 240);
    },
    inBossFight(gs) {
      return !!RR.Ambush?.active(gs) || !!(boss?.active && boss.scene === gs) || !!gs.enemies?.getChildren().some((e) => e.active && e.boss && e.engaged && !e.dead);
    },
    check(id) {
      const gs = RR.UIKit.gameScene(), p = gs?.player, fire = this.find(id), cost = fire ? this.cost(fire) : 0;
      const no = (reason) => ({ ok: false, reason, cost, fire });
      if (!fire) return no('There is no such bonfire.');
      if (!fire.lit) return no('Rest at this fire once before you travel to it.');
      if (!p || busy) return no('You cannot travel right now.');
      if (p.state === 'dead' || p.hp <= 0 || gs._dying) return no('The dead do not choose their road.');
      if (gs.scene.key === 'Dungeon') return no('No fire can reach you down here. Leave the dungeon first.');
      if (this.inBossFight(gs)) return no('You cannot leave in the middle of this fight.');
      if (this.inCombat(gs)) return no('Enemies are too close. Finish the fight or lose them.');
      const there = fire.scene === 'Interior' ? gs.interiorId === fire.interior && gs.isInterior : gs.scene.key === 'World' && Math.hypot(p.x - fire.x, p.y - fire.y) < 40;
      if (there) return no('You are already at this fire.');
      if ((RR.Inventory?.gold || 0) < cost) return no(`You need ${cost} gold.`);
      return { ok: true, reason: null, cost, fire };
    },

    go(id) {
      const c = this.check(id), gs = RR.UIKit.gameScene();
      if (!c.ok) { RR.bus.emit('toast', { text: c.reason, color: 0xc88040, icon: 'ui/icon_bonfire' }); return false; }
      busy = true;
      RR.Inventory.addGold(-c.cost);
      RR.closeAllScreens();
      RR.bus.emit('travel:go', { id, cost: c.cost });
      setTimeout(() => this._depart(gs, c), 30); // after closeScreen has resumed the scene and unlocked interaction
      return true;
    },

    _embers(scene, x, y) {
      RR.FX?.burst?.(scene, x, y, 'fx/ember', { count: RR.lowFx?.() || RR.LOW_FX ? 12 : 30, speed: 60, life: 900, gravity: -70, blend: Phaser.BlendModes.ADD });
    },
    _depart(gs, { fire, cost }) {
      const p = gs.player, cam = gs.cameras.main, spot = { x: fire.x, y: fire.y + 16 };
      const free = () => { busy = false; RR.Interact.locked = false; };
      if (!p?.active) { free(); RR.Inventory.addGold(cost); return; }
      RR.Interact.locked = true;
      p.setVelocity(0, 0);
      gs.physics.world.pause(); // nobody walks or lands a blow during the fade
      this._embers(gs, p.x, p.y - 4);
      gs.events.once('shutdown', free); // whatever ends this scene also ends the journey
      cam.fadeOut(600, 60, 20, 6);
      cam.once('camerafadeoutcomplete', () => {
        gs.events.off('shutdown', free);
        free();
        if (p.state === 'dead') { gs.physics.world.resume(); RR.Inventory.addGold(cost); return; } // a burn or poison won the race
        if (gs.isInterior) RR.bus.emit('interior:exit', { id: gs.interiorId });
        if (fire.scene === 'World' && gs.scene.key === 'World') {
          gs.physics.world.resume();
          p.body.reset(spot.x, spot.y);
          cam.centerOn(spot.x, spot.y);
          cam.fadeIn(700, 60, 20, 6);
          this._arrive(gs, fire);
          return;
        }
        const ready = (s) => {
          RR.bus.off('world:ready', ready);
          if (s.scene.key === fire.scene) this._arrive(s, fire);
        };
        RR.bus.on('world:ready', ready);
        if (fire.scene === 'Interior') gs.scene.start('Interior', { id: fire.interior, returnTo: RR.interiorExit(fire.interior), spawnAt: spot });
        else gs.scene.start('World', { spawnAt: spot });
      });
    },
    _arrive(scene, fire) {
      scene.time.delayedCall(150, () => { this._embers(scene, fire.x, fire.y - 4); RR.Respawn?.kindle?.(scene, fire.x, fire.y); });
      RR.bus.emit('travel:arrive', { id: fire.id, scene });
      RR.Save?.requestSave?.();
    },
  };

  const note = () => { const gs = RR.UIKit?.gameScene?.(); if (gs) fight = { scene: gs, t: gs.time.now }; };
  RR.bus.on('player:hurt', note);
  RR.bus.on('combat:hit', (e = {}) => { if (e.byPlayer) note(); });
  RR.bus.on('boss:start', (e = {}) => { boss = e.enemy || null; });
  RR.bus.on('boss:end', () => { boss = null; });
  RR.bus.on('world:ready', () => { boss = null; fight = null; });
  ['camp:built', 'beacon:lit', 'beacon:doused', 'stronghold:won', 'stronghold:lost', 'game:loaded', 'game:new'].forEach((e) => RR.bus.on(e, () => { catalog = null; }));
  RR.bus.on('bonfire:rest', ({ x, y, scene } = {}) => {
    const f = scene && fireAt(scene.scene.key, scene.isInterior ? scene.interiorId : null, x, y);
    if (!f || f.lit) return;
    state().lit[f.id] = true;
    RR.bus.emit('toast', { text: `${f.name}: you can now travel here from the atlas (M)`, color: RR.UIKit?.colors?.goldHi, icon: 'ui/icon_bonfire' });
  });
  // Saves from before v0.6 only remember the last fire.
  RR.bus.on('game:loaded', () => {
    const b = RR.state.player?.bonfire;
    const f = b && fireAt(b.scene, b.scene === 'Interior' ? RR.state.town?.restInterior : null, b.x, b.y);
    if (f) state().lit[f.id] = true;
  });
})();
