// The Endless Crypt (SANDS): a dungeon that is different on every run. Entered from the Buried Court in the Hollow Sea.
// Floors come from RR.SandsGen (src/world/sands_gen.js); this file runs them.
//   - Every floor restarts the Dungeon scene. `map`, `name` and `tier` below are getters over the current floor.
//   - A run lives in memory only (RR.SandsCrypt.run). Saved in RR.ns('crypt') = {best: deepest floor, runs, opened: {floor: true}}.
//   - Every 5th floor: the Crypt Warden bars the stairs. The reliquaries of floors 5 and 10 hold set pieces and ask for grave seals,
//     which are carried by one marked elite on each ordinary floor.
//   - Leaving by any stairs keeps everything. Dying ends the run and keeps the loot; you wake at the last bonfire.
//   event: 'crypt:floor' {floor, scene} on arriving at each floor
{
const ID = 'endless_crypt', T = 16;
const SOUL = 0x40e0c8, BONE = '#e8dcc0';

const C = RR.SandsCrypt = {
  ID, run: null, _idle: null,
  MILESTONES: { 5: { piece: 'dunestalker_helm', seals: 3 }, 10: { piece: 'dunestalker_chest', seals: 5 } },
  state() { return RR.ns('crypt', { best: 0, runs: 0, opened: {} }); },
  deepest() { try { return RR.state ? this.state().best || 0 : 0; } catch (e) { return 0; } },
  make(depth, seed) { return { seed, depth, floor: RR.SandsGen.floor(seed, depth), wardenDead: false }; },
  // The floor shown when nobody is inside (map scans, tests): always the same one.
  current() { return this.run || (this._idle = this._idle || this.make(1, 7)); },
  begin(depth = 1) {
    this.run = this.make(depth, (Math.random() * 0xffffffff) >>> 0);
    const st = this.state();
    st.runs = (st.runs || 0) + 1;
  },
  end() { this.run = null; },
  fade(scene, fn) {
    if (scene._cryptLeaving) return;
    scene._cryptLeaving = true;
    RR.Interact.locked = true;
    scene.cameras.main.fadeOut(450, 0, 0, 0);
    scene.cameras.main.once('camerafadeoutcomplete', () => { RR.Interact.locked = false; fn(); });
  },
  descend(scene) {
    const r = this.current();
    if (r.floor.warden && !r.wardenDead) { RR.worldMessage(scene, scene.player.x, scene.player.y - 18, 'The Warden holds this stair shut', '#a3201c'); return; }
    this.fade(scene, () => {
      this.run = this.make(r.depth + 1, r.seed);
      scene.scene.start('Dungeon', { id: ID, returnTo: scene.returnTo });
    });
  },

  // ---------------------------------------------------------------- one floor
  populate(scene) {
    if (!this.run) this.run = this.current();
    const { depth, floor: f } = this.run, st = this.state();
    if (depth > (st.best || 0)) st.best = depth;
    RR.Cond.flags()[`crypt_floor_${depth}`] = true;
    RR.Quests?.evaluateAll?.();
    const at = (p) => ({ x: p.tx * T + 8, y: p.ty * T + 8 });
    const bell = RR.Cond.flags().sands_bell_broken ? 0.85 : 1; // the dead are freer since the Warden's bell was broken
    const deep = Math.max(0, depth - 4);
    const harden = (e) => {
      if (!e) return e;
      e.maxHp = Math.round(e.maxHp * (1 + 0.12 * deep) * bell); e.hp = e.maxHp; e.dmg *= Math.min(2.2, 1 + 0.05 * deep);
      return e;
    };
    f.spawns.forEach((s) => {
      const type = RR.ENEMY_TYPES[s.type] ? s.type : 'skeleton', p = at(s);
      const e = harden(RR.spawnEnemy(scene, type, p.x, p.y, { elite: s.elite }));
      if (e && s.seal) { e._seal = true; RR.Lights?.add?.(scene, e, { radius: 30, color: SOUL, intensity: 0.7, flicker: 'magic' }); }
    });
    if (f.wardenAt && !this.run.wardenDead) { const p = at(f.wardenAt); harden(RR.spawnEnemy(scene, 'crypt_warden', p.x, p.y, {})); }
    f.urns.forEach((u) => this.urn(scene, at(u)));
    if (f.reliquary) this.reliquary(scene, at(f.reliquary), depth, f.warden);
    RR.bus.emit('toast', { text: f.warden ? `Floor ${depth}: the Warden is listening` : `Floor ${depth}`, color: BONE });
  },

  thing(scene, p, key, opts) {
    const s = scene.add.image(p.x, p.y + 7, key).setOrigin(0.5, 1).setDepth(p.y + 7);
    RR.Shadows?.add?.(scene, { x: p.x, y: p.y + 6, w: s.width * 0.8, obj: s });
    RR.Interact.add(scene, s, opts(s));
    return s;
  },
  urn(scene, p) {
    this.thing(scene, p, 'sands/urn', (s) => ({ label: 'Break', range: 20, onUse: () => {
      RR.FX.burst(scene, s.x, s.y - 6, 'fx/bone_chip', { count: 8, speed: 50, life: 500, tint: 0xc8903c });
      RR.Audio?.play?.('chest_open', { vol: 0.4, pitch: 1.4 });
      RR.Loot.drop(scene, s.x, s.y - 4, 'crypt_urn', { tier: RR.dungeons[ID].tier });
      s.destroy();
    } }));
  },
  reliquary(scene, p, depth, warden) {
    const run = this.run, m = warden && this.MILESTONES[depth], tier = RR.dungeons[ID].tier;
    RR.Lights?.add?.(scene, { x: p.x, y: p.y - 4 }, { radius: 40, color: SOUL, intensity: 0.7, flicker: 'magic' });
    const say = (text) => RR.worldMessage(scene, p.x, p.y - 20, text, '#a8fff0');
    this.thing(scene, p, 'sands/reliquary', (s) => ({ label: () => (m && this.wants(m) ? `Offer ${m.seals} grave seals` : 'Open the reliquary'), range: 26, enabled: () => !s._open, onUse: () => {
      if (warden && !run.wardenDead) { say('Its lid is tied to the Warden\'s bell'); return; }
      const ask = m && this.wants(m), have = RR.Inventory.count('grave_seal');
      if (ask && have < m.seals) { say(`It asks for ${m.seals} grave seals. You carry ${have}`); return; }
      if (ask) RR.Inventory.remove('grave_seal', m.seals);
      s._open = true;
      s.setTexture('sands/reliquary_open');
      RR.FX.ring(scene, p.x, p.y, { r0: 4, r1: 34, color: SOUL, ms: 500 });
      RR.Audio?.play?.('chest_open');
      if (ask) { const st = this.state(); (st.opened = st.opened || {})[depth] = true; RR.Loot.drop(scene, p.x, p.y + 10, m.piece, { tier }); }
      RR.Loot.drop(scene, p.x, p.y + 12, warden ? 'crypt_reliquary_deep' : depth >= 4 ? 'crypt_reliquary' : 'chest', { tier });
      // deeper floors pay better
      RR.Loot.drop(scene, p.x, p.y + 12, 'gold', { qty: 12 + depth * 9 });
      for (let i = 0; i < Math.min(3, Math.floor(depth / 4)); i++) RR.Loot.drop(scene, p.x + (i - 1) * 10, p.y + 14, { rolls: 1, chance: 1, rarityBonus: Math.min(4, 1 + depth / 4), entries: [['@gear', 1]] }, { tier });
    } }));
  },
  wants(m) { return !!RR.ITEMS[m.piece] && !RR.Loot.owned(m.piece); },
};

RR.dungeons[ID] = {
  get name() { const d = C.deepest(); return C.run ? `The Endless Crypt, Floor ${C.run.depth}` : d ? `the Endless Crypt (deepest floor: ${d})` : 'the Endless Crypt'; },
  get map() { return C.current().floor.map; },
  get tier() { return Math.min(4, 2 + Math.floor(((C.run ? C.run.depth : 1) + 1) / 3)); },
  exit: { region: 'hollow_sea' },
  ambient: 'ash',
  darkness: 0.8,
  grade: { gain: [1.12, 1.03, 0.92], sat: 0.85 },
};

// Its walls and floors: our own sheets, under the names the dungeon painter looks for.
['walls', 'floor', 'pillar'].forEach((n) => { if (RR.ASSETS?.[`sands/crypt_${n}`] && !RR.ASSETS[`dungeon/${ID}/${n}`]) RR.ASSETS[`dungeon/${ID}/${n}`] = RR.ASSETS[`sands/crypt_${n}`]; });

// Coming in from the desert always starts a new run.
const enter = RR.enterDungeon;
RR.enterDungeon = (scene, id, returnTo) => { if (id === ID) C.begin(); return enter(scene, id, returnTo); };

// Death in the crypt ends the run: wake at the last bonfire, or outside the door.
if (RR.Respawn?.respawn) {
  const base = RR.Respawn.respawn;
  RR.Respawn.respawn = function (scene, player) {
    if (scene.dungeonId !== ID || scene.scene.key !== 'Dungeon') return base.call(this, scene, player);
    const floor = C.run?.depth || 1, b = this.bonfire();
    C.end();
    setTimeout(() => RR.bus.emit('toast', { text: `The crypt lets you go. Floor ${floor} reached, deepest ${C.deepest()}`, color: BONE }), 1800);
    if (b && b.scene !== 'Dungeon') return base.call(this, scene, player);
    scene._dying = false;
    RR.ns('player').hp = null;
    const once = (s) => { if (s.scene.key !== 'World') return; RR.bus.off('world:ready', once); RR.bus.emit('player:respawned', { x: s.player.x, y: s.player.y }); };
    RR.bus.on('world:ready', once);
    scene.scene.start('World', scene.returnTo ? { spawnAt: scene.returnTo } : {});
  };
}

const stairs = (key, label, color, use) => (scene, s) => {
  const img = scene.add.image(s.x, s.y, key).setDepth(3);
  img.noShadow = true;
  RR.Lights?.add?.(scene, { x: s.x, y: s.y }, { radius: 40, color, intensity: 0.75, flicker: 'magic' });
  if (scene.dungeonId === ID) RR.Interact.add(scene, img, { label, range: 22, onUse: () => use(scene) });
  return img;
};
RR.spawners.crypt_down = stairs('sands/crypt_down', () => `Descend to floor ${C.current().depth + 1}`, SOUL, (scene) => C.descend(scene));
RR.spawners.crypt_leave = stairs('sands/crypt_leave', 'Climb out', 0xffa858, (scene) => { if (!scene._cryptLeaving) { scene._cryptLeaving = true; scene.leaveDungeon(); } });

const inside = (scene) => scene.scene.key === 'Dungeon' && scene.dungeonId === ID;
RR.addWorldPlugin({
  name: 'endless_crypt',
  create(scene) {
    scene._cryptLeaving = false;
    if (inside(scene)) C.populate(scene); else C.end();
  },
});
RR.bus.on('world:ready', (scene) => { if (scene?.scene && inside(scene) && C.run) RR.bus.emit('crypt:floor', { floor: C.run.depth, scene }); });

RR.bus.on('enemy:killed', ({ enemy, scene, x, y } = {}) => {
  if (enemy?._seal && scene && RR.FX.alive(scene)) RR.Loot?.drop?.(scene, x, y, 'grave_seal');
});
}
