// Save / load (ITEMS team). Serializes ALL of RR.state plus the player's position in the overworld.
//   RR.Save.save(), load() -> bool, hasSave(), newGame(), exportFile(), importFile(), clear()
//   peek() -> the stored save without loading it; canNewGamePlus(), newGamePlus() -> bool
//   hasBackup(), restoreBackup() -> bool (swaps it with the current save, so neither is lost)
// Starting over keeps the furthest journey under BACKUP_KEY.
// Loading writes into the existing namespace objects (keeps their identity), so systems that
// grabbed RR.ns('x') at load time keep working. Autosaves on the contract events (throttled).
RR.Save = {
  KEY: 'rr-save-v1',
  BACKUP_KEY: 'rr-save-v1-backup',
  VERSION: 5,
  THROTTLE_MS: 4000,
  fresh: null,        // snapshot of every namespace's defaults, taken before the game starts
  pendingPos: null,   // position to restore when the next World starts
  lastSave: 0,
  _timer: null,

  hasSave() { try { return !!localStorage.getItem(this.KEY); } catch { return false; } },
  clear() { try { localStorage.removeItem(this.KEY); } catch { /* storage blocked */ } },

  snapshotDefaults() {
    if (!this.fresh) this.fresh = JSON.parse(JSON.stringify(RR.state));
  },

  // Position saved: the player's spot in World; inside a Dungeon or Interior, the overworld door it returns to.
  payload() {
    RR.PlaceMap?.flush();
    const sc = RR.Inventory?.scene?.();
    const st = sc?.sys?.settings.status;
    const live = st >= Phaser.Scenes.CREATING && st < Phaser.Scenes.SHUTDOWN; // never the spot of a scene that has ended
    const key = live ? sc.scene.key : null;
    const door = key && key !== 'World' && sc.returnTo && Number.isFinite(sc.returnTo.x) ? { scene: 'World', x: Math.round(sc.returnTo.x), y: Math.round(sc.returnTo.y) } : null;
    const pos = sc?.player && key === 'World' ? { scene: 'World', x: Math.round(sc.player.x), y: Math.round(sc.player.y) } : door || this.lastPos;
    if (pos) this.lastPos = pos;
    return { v: this.VERSION, savedAt: Date.now(), pos, state: RR.state };
  },

  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.payload()));
      this.lastSave = Date.now();
      RR.bus.emit('save:done', {});
      return true;
    } catch (e) { console.warn('save failed', e); return false; }
  },

  // Throttled save used by autosave events.
  requestSave() {
    const wait = this.lastSave + this.THROTTLE_MS - Date.now();
    if (wait <= 0) { this.save(); return; }
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.save(), wait);
  },

  // Replace RR.state with `state`, keeping namespace object identity and filling missing defaults.
  applyState(state) {
    this.snapshotDefaults();
    const names = new Set([...Object.keys(RR.state), ...Object.keys(state || {}), ...Object.keys(this.fresh)]);
    names.forEach((n) => {
      const src = JSON.parse(JSON.stringify((state && state[n]) ?? this.fresh[n] ?? {}));
      const def = this.fresh[n];
      const target = RR.state[n];
      if (target && typeof target === 'object' && !Array.isArray(target) && src && typeof src === 'object' && !Array.isArray(src)) {
        Object.keys(target).forEach((k) => delete target[k]);
        Object.assign(target, src);
        if (def && typeof def === 'object') Object.keys(def).forEach((k) => { if (!(k in target)) target[k] = JSON.parse(JSON.stringify(def[k])); });
      } else RR.state[n] = src;
    });
  },

  load() {
    let data;
    try { data = JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch { data = null; }
    if (!data || !data.state) return false;
    this.applyState(this.migrate(data).state);
    RR.Inventory?.normalize?.();
    this.pendingPos = data.pos && data.pos.scene === 'World' ? data.pos : null;
    this.lastPos = this.pendingPos;
    if (RR.Inventory) RR.Inventory.buffs = [];
    RR.bus.emit('game:loaded', {});
    RR.bus.emit('inventory:changed', {});
    RR.bus.emit('gold:changed', { gold: RR.Inventory?.gold || 0, delta: 0 });
    RR.EQUIP_SLOTS?.forEach((slot) => RR.bus.emit('equip:changed', { slot, item: RR.Inventory.itemOf(RR.Inventory.equipment[slot]) }));
    return true;
  },

  // Upgrade older save formats. v2 -> v3: the overworld changed shape (src/world/realm.js). v1 -> v2: equipment slot 'relic' became relic1/relic2, plus gloves and boots.
  migrate(data) {
    const inv = data.state?.inv;
    if ((data.v || 1) < 2 && inv?.equipment) {
      const eq = inv.equipment;
      if ('relic' in eq) { eq.relic1 = eq.relic1 || eq.relic || null; delete eq.relic; }
    }
    if (inv?.equipment) (RR.EQUIP_SLOTS || []).forEach((k) => { if (inv.equipment[k] === undefined) inv.equipment[k] = null; });
    if ((data.v || 1) < 3) RR.migrateRealm(data); // the round realm (v0.15): positions move with their region (straight to today's realm)
    else if (data.v < 4) RR.migrateRealm4(data); // the bigger realm (v0.29)
    if ((data.v || 1) < 5) RR.migratePasses?.(data); // the passes (v1.4): lands already visited stay open
    data.v = this.VERSION;
    return data;
  },

  // ---------- starting over
  read(key) { try { const d = JSON.parse(localStorage.getItem(key) || 'null'); return d && d.state ? d : null; } catch { return null; } },
  peek() { return this.read(this.KEY); },
  hasBackup() { return !!this.read(this.BACKUP_KEY); },
  // How far a save got: cycle, then level, then quests done.
  worth(d) {
    const p = d?.state?.progress || {};
    return (p.ngPlus || 0) * 1e6 + (p.level || 1) * 1e3 + Object.keys(d?.state?.quests?.done || {}).length;
  },
  // Keeps the current save as the backup, unless the backup got further (or `force`). False when storage refuses.
  backup(force) {
    const cur = this.peek(), old = this.read(this.BACKUP_KEY);
    if (!cur || (!force && old && this.worth(old) > this.worth(cur))) return true;
    try { localStorage.setItem(this.BACKUP_KEY, JSON.stringify(cur)); return true; } catch (e) { console.warn('backup failed', e); return false; }
  },
  restoreBackup() {
    const cur = this.peek(), old = this.read(this.BACKUP_KEY);
    if (!old) return false;
    try {
      localStorage.setItem(this.KEY, JSON.stringify(old));
      if (cur) localStorage.setItem(this.BACKUP_KEY, JSON.stringify(cur)); else localStorage.removeItem(this.BACKUP_KEY);
      return true;
    } catch (e) { console.warn('restore failed', e); return false; }
  },

  // New Game+ opens once Corrupted Isildur has fallen in the saved journey.
  canNewGamePlus() { const s = this.peek()?.state; return !!(s && (s.progress?.won || s.world?.bossesKilled?.boss_isildur)); },
  // Same hero (RR.NG_KEEP: gear, gold, level, perks, relics...), fresh world, stronger foes. The finished journey stays as the backup.
  // Returns false, and changes nothing, when there is no finished journey or it cannot be backed up.
  newGamePlus() {
    if (!this.canNewGamePlus() || !this.backup(true) || !this.load()) return false;
    const keep = {};
    (RR.NG_KEEP || []).forEach((n) => { if (RR.state[n]) keep[n] = JSON.parse(JSON.stringify(RR.state[n])); });
    this.applyState(keep);
    this.pendingPos = null;
    this.lastPos = null;
    RR.Progress.beginCycle();
    RR.ns('quests', { active: {}, done: {}, seen: {}, pinned: null }).migrated04 = true; // not an old save: the story starts at the beginning
    RR.bus.emit('game:loaded', {});
    RR.bus.emit('inventory:changed', {});
    RR.bus.emit('game:ngplus', { cycle: RR.Progress.ngPlus });
    return this.save();
  },

  newGame() {
    this.backup();
    this.applyState({});
    this.pendingPos = null;
    this.lastPos = null;
    RR.Inventory?.startingKit();
    RR.bus.emit('game:new', {});
    this.save();
  },

  exportFile() {
    const blob = new Blob([JSON.stringify(this.payload(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ashen-crown-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  },

  // Opens a file picker; a valid save is written to storage and the page reloads.
  importFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const f = input.files && input.files[0];
      if (!f) return;
      f.text().then((txt) => {
        let data;
        try { data = JSON.parse(txt); } catch { data = null; }
        if (!data || !data.state || !data.v) { RR.bus.emit('toast', { text: 'That is not a Ashen Crown save' }); return; }
        this.ready = false; // keep pagehide from overwriting the imported save
        localStorage.setItem(this.KEY, JSON.stringify(data));
        location.reload();
      });
    };
    input.click();
  },
};

// Autosave triggers (contract).
['bonfire:rest', 'region:enter', 'quest:completed', 'legendary:taken', 'boss:end', 'level:up'].forEach((ev) => RR.bus.on(ev, () => {
  if (RR.EDITOR || !RR.Save.ready) return;
  RR.Save.requestSave();
}));
// And every two minutes of play (not on the title screen, not while dead).
setInterval(() => {
  const gs = RR.Save.ready && !RR.EDITOR && RR.UIKit?.gameScene?.(), p = gs?.player;
  if (p?.active && p.state !== 'dead' && p.hp > 0 && !gs._dying) RR.Save.requestSave();
}, 120000);

// Boot: runs after every script has loaded but before Phaser boots (Phaser waits for DOMContentLoaded too).
// Without a title screen (RR.START_SCENE === 'World') we load the save or start a new game here;
// a Menu scene calls RR.Save.load() / newGame() itself.
document.addEventListener('DOMContentLoaded', () => {
  RR.Save.snapshotDefaults();
  if (RR.EDITOR || RR.START_SCENE !== 'World') return;
  if (!(RR.Save.hasSave() && RR.Save.load())) RR.Save.newGame();
});

// Restore the saved overworld position once, and allow autosaves from then on.
RR.addWorldPlugin({
  name: 'save',
  create(scene) {
    const pos = RR.Save.pendingPos;
    if (pos && scene.scene.key === 'World' && scene.player && !scene.sceneData?.spawnAt) {
      scene.player.setPosition(pos.x, pos.y);
      scene.cameras.main.centerOn(pos.x, pos.y);
    }
    RR.Save.pendingPos = null;
    RR.Save.ready = true;
  },
});
window.addEventListener('pagehide', () => { if (RR.Save.ready && !RR.EDITOR) RR.Save.save(); });
