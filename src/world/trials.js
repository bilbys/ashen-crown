// Trials of the legendary blades (LEGENDS). An altar (src/world/shrines.js) stays sealed until its trial is done.
// A trial runs through up to three stages; finished stages are saved, so a lost fight only repeats that fight:
//   parts     things to do around the region or dungeon: braziers and relics are defended by an ambush,
//             frost sigils must all be broken within a time limit
//   waves     fights at the altar, one after another (each cleared wave is a checkpoint)
//   guardian  a mini-boss at the altar (src/entities/guardians.js)
// Stormbrand has no altar: its guardian waits at the Field of Spears while Brann's quest needs a Storm Heart.
// Dying, leaving the area or resting at a fire ends a fight: the arena empties and the fight can be started again.
//
// State: RR.ns('trials') = {[blade]: {parts: {id: true}, waves: n, done: bool}}. A blade already taken counts as done.
// Quest flags (src/data/quests.js): 'trial_<blade>_parts' and 'trial_<blade>_done'.
// API: RR.Trials.done(id), count(id) -> {have, need}, next(id) -> atlas target, complete(id) (finishes a trial by script),
//      altarLabel(scene, id), useAltar(scene, id).
// Events: 'trial:progress' {id, have, need}, 'trial:complete' {id}, 'trial:start' {id, stage}, 'trial:reset' {id, why}.
// Tile coordinates (tx, ty) are relative to the region or dungeon, like `places`.
RR.TRIALS = {
  brisingr: {
    place: 'ashen_wood', quest: 'blue_fire', altar: [6, 13], color: 0x5aa8ff, guardian: 'guardian_flame',
    partsLabel: (n, of) => `Sealed: ${n} of ${of} braziers burn`,
    hint: 'Three blue braziers must burn in the Ashen Wood',
    ready: 'The braziers burn. Something stirs at the altar',
    call: 'Wake the Cinder Warden',
    look: { off: 'guardians/brazier_cold', on: 'props/brazier_blue', verb: 'Kindle the cold brazier', ambush: 'The dead smell the flame' },
    parts: [
      { id: 'emberfall', name: 'Emberfall', tx: 24, ty: 9 },
      { id: 'cinder_pool', name: 'the Cinder Pool', tx: 21, ty: 24 },
      { id: 'wraith_hollow', name: 'Wraith Hollow', tx: 37, ty: 23 },
    ],
    // The nth brazier lit calls the nth ambush, in any order. 'type!' is an elite.
    ambushes: [['skeleton', 'skeleton', 'ghoul'], ['ghoul', 'ghoul', 'skeleton', 'bat'], ['skeleton', 'skeleton', 'ghoul', 'skeleton!']],
  },
  rimeheart: {
    place: 'frostfang', quest: 'frozen_heart', altar: [24, 3], color: 0xa8dcff, guardian: 'guardian_ice',
    partsLabel: () => 'Sealed: the frost sigils hold',
    hint: 'Break the three frost sigils of Frostfang before the cold reseals them',
    ready: 'The sigils are broken. The summit groans',
    call: 'Wake the Rime Sentinel',
    kind: 'sigils', limit: 45000,
    parts: [
      { id: 'glass_mere', name: 'the Glass Mere', tx: 8, ty: 6 },
      { id: 'west_drift', name: 'the western drifts', tx: 14, ty: 18 },
      { id: 'lodge_road', name: "the Hunter's Lodge road", tx: 36, ty: 14 },
    ],
  },
  grave_oath: {
    place: 'bone_fields', quest: 'oath_beneath', altar: [12, 21], color: 0x6ac070, guardian: 'guardian_oath', escort: ['skeleton', 'skeleton'],
    call: 'Face the Oathbound Champion',
    waveVerb: 'Speak the oath',
    waves: [['skeleton', 'skeleton', 'skeleton', 'ghoul'], ['skeleton', 'skeleton', 'ghoul', 'ghoul', 'barrow_wight']],
  },
  soulthirst: {
    place: 'drowned_crypt', quest: 'fen_swallowed', altar: [41, 25], color: 0x40e0c8,
    partsLabel: () => "Sealed: it thirsts for the Healer's Chalice",
    hint: "The altar wants the Healer's Chalice, kept in the crypt's north-west chamber",
    ready: 'The chalice is heavy. Carry it to the altar',
    look: { off: 'guardians/chalice', on: 'guardians/plinth', verb: "Take the Healer's Chalice", ambush: 'The drowned want it back', relic: true },
    parts: [{ id: 'chalice', name: 'the north-west chamber', tx: 4, ty: 5 }],
    ambushes: [['drowned_sailor', 'drowned_sailor', 'ghoul']],
    waveVerb: 'Pour out the chalice',
    waves: [['ghoul', 'ghoul', 'drowned_sailor'], ['drowned_sailor!', 'wraith', 'wraith']],
  },
  duskreaver: {
    place: 'duskhold_cathedral', quest: 'last_cathedral', altar: [40, 5], color: 0xa860e0,
    partsLabel: (n, of) => `Sealed: ${n} of ${of} vesper candles burn`,
    hint: 'Two vesper candles must burn: one in the west chapel, one in the east hall',
    ready: 'Both candles burn. The altar keeps the last hour',
    look: { off: 'guardians/vesper_cold', on: 'guardians/vesper_lit', verb: 'Light the vesper candle', ambush: 'The dark objects' },
    parts: [
      { id: 'west_chapel', name: 'the west chapel', tx: 6, ty: 17 },
      { id: 'east_hall', name: 'the east hall', tx: 37, ty: 18 },
    ],
    ambushes: [['wraith', 'cultist', 'cultist'], ['wraith', 'wraith', 'cultist', 'cultist']],
    waveVerb: 'Keep the last hour',
    waves: [['cultist', 'cultist', 'wraith'], ['blight_knight', 'wraith', 'wraith']],
  },
  stormbrand: {
    place: 'bone_fields', quest: 'storms_edge', color: 0xa8c0ff, guardian: 'guardian_storm', kind: 'storm', spear: [35, 23], item: 'storm_heart',
    call: 'Call down the storm',
  },
};

RR.Trials = {
  FLEE: 310,        // px from the arena's centre: further away, the fight is over
  SPAWN_MS: 750,    // portal time before a wave appears

  // ---------------------------------------------------------------- saved progress
  S(id) {
    const all = RR.ns('trials', {});
    return all[id] || (all[id] = { parts: {}, waves: 0, done: false });
  },
  owned(id) {
    return !!(RR.state.world?.legendariesTaken?.[id] || RR.state.quests?.seen?.blades?.[id] || RR.Inventory?.has?.(id));
  },
  done(id) { return !RR.TRIALS[id] || this.S(id).done || this.owned(id); },
  count(id) {
    const p = RR.TRIALS[id]?.parts || [], s = this.S(id);
    return { have: this.done(id) ? p.length : p.filter((x) => s.parts[x.id]).length, need: p.length };
  },
  partsDone(id) { const c = this.count(id); return c.have >= c.need; },
  // Where to go next, for quest targets: the first unfinished part, else the altar (or the spear).
  next(id) {
    const d = RR.TRIALS[id], s = this.S(id);
    const p = !this.partsDone(id) && d.parts.find((x) => !s.parts[x.id]);
    const [tx, ty] = p ? [p.tx, p.ty] : d.spear || d.altar;
    return { region: d.place, tx, ty };
  },

  // Quest flags follow the saved state. Quests re-check only when something changed.
  syncFlags() {
    const flags = RR.ns('flags', {});
    let changed = false;
    const set = (k) => { if (!flags[k]) { flags[k] = true; changed = true; } };
    Object.keys(RR.TRIALS).forEach((id) => {
      const done = this.done(id);
      if (done) set(`trial_${id}_done`);
      if (done || (RR.TRIALS[id].parts && this.partsDone(id))) set(`trial_${id}_parts`);
    });
    if (changed) RR.Quests?.evaluateAll?.();
  },
  progress(id) {
    RR.bus.emit('trial:progress', { id, ...this.count(id) });
    this.syncFlags();
    const q = RR.TRIALS[id].quest; // refresh the HUD tracker's count
    if (RR.Quests?.progressState?.(q) === 'active') RR.bus.emit('quest:progress', { id: q, quest: RR.Quests.get(q) });
    if (RR.Save?.ready) RR.Save.requestSave?.();
  },
  complete(id) {
    const s = this.S(id), d = RR.TRIALS[id];
    (d.parts || []).forEach((p) => { s.parts[p.id] = true; });
    s.waves = (d.waves || []).length;
    s.done = true;
    this.progress(id);
    RR.bus.emit('trial:complete', { id });
  },

  // ---------------------------------------------------------------- the altar's prompt (called by shrines.js)
  altarLabel(scene, id) {
    const d = RR.TRIALS[id], c = this.count(id);
    if (c.have < c.need) return d.partsLabel(c.have, c.need);
    const wave = this.S(id).waves;
    if (wave < (d.waves || []).length) return wave ? `${d.waveVerb} (wave ${wave + 1})` : d.waveVerb;
    return d.call;
  },
  useAltar(scene, id) {
    const d = RR.TRIALS[id], T = scene._trials;
    if (!T || T.enc) return;
    const at = this.px(scene, d, ...d.altar);
    if (!this.partsDone(id)) { RR.bus.emit('toast', { text: d.hint }); RR.worldMessage(scene, at.x, at.y - 30, 'The ward holds', '#a3201c'); return; }
    const s = this.S(id), all = d.waves || [];
    const waves = all.slice(s.waves);
    if (d.guardian) waves.push([d.guardian, ...(d.escort || [])]);
    if (!waves.length) { this.complete(id); return; } // a save from an interrupted finish
    this.begin(scene, {
      id, x: at.x, y: at.y + 24, waves, total: all.length + (d.guardian ? 1 : 0), base: s.waves,
      onWave: () => { if (s.waves < all.length) { s.waves++; this.progress(id); } },
      onWin: () => this.complete(id),
    });
  },

  // ---------------------------------------------------------------- placing things
  // Pixel centre of a place-relative tile.
  px(scene, d, tx, ty) {
    let ox = 0, oy = 0;
    if (!scene.isDungeon) {
      const { regionW: W, regionH: H, layout } = RR.WORLD, row = layout.findIndex((r) => r.includes(d.place));
      ox = layout[row].indexOf(d.place) * W; oy = row * H;
    }
    return { x: (ox + tx) * RR.TILE + RR.TILE / 2, y: (oy + ty) * RR.TILE + RR.TILE / 2 };
  },
  here(scene, d) {
    if (scene.isDungeon) return scene.dungeonId === d.place;
    return RR.WORLD.layout.some((r) => r.includes(d.place));
  },

  create(scene) {
    scene._trials = null;
    if (!scene.isDungeon && scene.scene.key !== 'World') return;
    const T = scene._trials = { enc: null, hunt: null, sigils: {}, redress: [], hud: null, nextCheck: 0 };
    Object.entries(RR.TRIALS).forEach(([id, d]) => {
      if (!this.here(scene, d)) return;
      if (d.look) d.parts.forEach((p) => this.buildPart(scene, id, p));
      if (d.kind === 'storm') this.buildSpear(scene, id);
      if (d.kind === 'sigils') T.sigilId = id;
    });
    const onKill = ({ enemy }) => {
      if (!enemy || enemy.scene !== scene) return;
      enemy._trialKilled = true;
      if (enemy.opts?.trialPart) this.sigilBroken(scene, enemy.opts.trialPart);
    };
    const onProgress = () => T.redress.forEach((f) => f());
    RR.bus.on('enemy:killed', onKill);
    RR.bus.on('trial:progress', onProgress);
    scene.events.once('shutdown', () => { RR.bus.off('enemy:killed', onKill); RR.bus.off('trial:progress', onProgress); scene._trials = null; });
  },

  // A solid little prop standing on its tile.
  prop(scene, at, key) {
    const spr = scene.add.sprite(at.x, at.y + 7, key).setOrigin(0.5, 1).setDepth(at.y + 7);
    const foot = scene.add.zone(at.x, at.y + 4, 10, 6);
    scene.physics.add.existing(foot, true);
    scene.physics.add.collider(scene.player, foot);
    this.dress(scene, spr, key);
    return spr;
  },
  dress(scene, spr, key) {
    spr.anims.stop();
    spr.setTexture(key);
    if (scene.anims.exists(key)) spr.play(key);
  },

  // A brazier, candle or relic: E starts its ambush, winning finishes the part.
  buildPart(scene, id, p) {
    const d = RR.TRIALS[id], at = this.px(scene, d, p.tx, p.ty), T = scene._trials;
    const spr = this.prop(scene, at, d.look.off);
    const isDone = () => this.done(id) || !!this.S(id).parts[p.id];
    const light = RR.Lights.add(scene, { x: at.x, y: at.y - 4 }, { radius: 26, color: d.color, intensity: 0.5, flicker: 'magic' });
    const paint = () => {
      const on = isDone(), bright = d.look.relic ? !on : on; // a relic's glow leaves with it, a flame's glow arrives
      this.dress(scene, spr, on ? d.look.on : d.look.off);
      light.set({ radius: bright ? 70 : 26, intensity: bright ? 1 : 0.5 });
    };
    paint();
    T.redress.push(paint);
    RR.Interact.add(scene, spr, {
      label: d.look.verb, range: 26, enabled: () => !T.enc && !isDone(),
      onUse: () => {
        const n = Math.min(this.count(id).have, d.ambushes.length - 1);
        RR.worldMessage(scene, at.x, at.y - 18, d.look.ambush, '#a3201c');
        this.begin(scene, { id, x: at.x, y: at.y, waves: [d.ambushes[n]], total: 1, base: 0, onWin: () => this.partDone(scene, id, p.id) });
      },
    });
  },
  partDone(scene, id, partId) {
    const d = RR.TRIALS[id];
    this.S(id).parts[partId] = true;
    this.progress(id);
    const c = this.count(id);
    RR.bus.emit('toast', { text: c.have < c.need ? d.partsLabel(c.have, c.need).replace('Sealed: ', '') : d.ready });
  },

  // The humming spear at the Field of Spears. The storm answers while Brann's quest needs its heart.
  buildSpear(scene, id) {
    const d = RR.TRIALS[id], at = this.px(scene, d, ...d.spear), T = scene._trials;
    const spr = this.prop(scene, at, 'guardians/storm_spear');
    RR.Lights.add(scene, { x: at.x, y: at.y - 14 }, { radius: 52, color: d.color, intensity: 0.8, flicker: 'magic' });
    const wanted = () => RR.Quests?.progressState?.(d.quest) === 'active' && !RR.Loot?.owned?.(d.item, scene);
    RR.Interact.add(scene, spr, {
      label: () => (wanted() ? d.call : 'A spear, still humming'), range: 28,
      enabled: () => !T.enc && !this.owned(id),
      onUse: () => {
        if (!wanted()) {
          RR.worldMessage(scene, at.x, at.y - 30, RR.Inventory?.has?.(d.item) ? 'The storm has gone out of it' : 'Brann would know what storm lives in this', '#c8d0ff');
          return;
        }
        RR.playOnce(scene, 'fx/lightning_strike', at.x, at.y - 22, { fps: 14, depth: at.y + 40, scale: 1.5 });
        RR.FX.shake(scene, 0.006, 300);
        this.begin(scene, { id, x: at.x, y: at.y + 20, waves: [[d.guardian]], total: 1, base: 0, onWin: () => this.complete(id) });
      },
    });
  },

  // ---------------------------------------------------------------- fights
  // enc: {id, x, y, waves: [[type...]], total, base, onWave, onWin}. One fight at a time per scene.
  begin(scene, enc) {
    const T = scene._trials;
    if (!T || T.enc) return false;
    T.enc = Object.assign(enc, { i: 0, list: [], spawning: true });
    RR.bus.emit('trial:start', { id: enc.id, stage: RR.ENEMY_TYPES[enc.waves[0][0]]?.guardian ? 'guardian' : 'wave' });
    this.spawnWave(scene, enc);
    return true;
  },

  // `n` tile centres near (x, y) that the player can walk to, spread out and not on top of the player.
  // Enemies chase in straight lines, so spots with a clear line to the player come first (never behind a wall).
  spots(scene, x, y, n) {
    const T = RR.TILE, p = scene.player, key = (a, b) => `${a},${b}`;
    const open = (a, b) => { const t = scene.solids.getTileAt(a, b); return !!t && !t.collides; };
    const start = [Math.floor(p.x / T), Math.floor(p.y / T)], seen = new Set([key(...start)]), q = [start], out = [];
    while (q.length) {
      const [a, b] = q.shift(), cx = a * T + T / 2, cy = b * T + T / 2;
      if (Math.hypot(cx - x, cy - y) < 92 && Math.hypot(cx - p.x, cy - p.y) > 30) out.push({ x: cx, y: cy });
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const k = key(a + dx, b + dy);
        if (seen.has(k) || Math.abs(a + dx - start[0]) > 12 || Math.abs(b + dy - start[1]) > 12 || !open(a + dx, b + dy)) return;
        seen.add(k); q.push([a + dx, b + dy]);
      });
    }
    const clear = (o) => { const steps = Math.ceil(Math.hypot(o.x - p.x, o.y - p.y) / 6); for (let i = 1; i < steps; i++) if (!open(Math.floor((o.x + (p.x - o.x) * i / steps) / T), Math.floor((o.y + (p.y - o.y) * i / steps) / T))) return false; return true; };
    Phaser.Utils.Array.Shuffle(out);
    const near = out.filter(clear), list = near.length >= n ? near : near.concat(out.filter((o) => !near.includes(o)));
    const picked = [];
    for (const gap of [36, 20, 0]) for (const o of list) {
      if (picked.length >= n) break;
      if (!picked.includes(o) && picked.every((k) => Math.hypot(k.x - o.x, k.y - o.y) >= gap)) picked.push(o);
    }
    while (picked.length < n) picked.push({ x: p.x, y: p.y });
    return picked;
  },

  spawnWave(scene, enc) {
    const types = enc.waves[enc.i], color = RR.TRIALS[enc.id].color;
    const spots = this.spots(scene, enc.x, enc.y, types.length);
    enc.spawning = true;
    enc.list = [];
    spots.forEach((s) => {
      RR.playOnce(scene, 'fx/shadow_portal', s.x, s.y - 4, { fps: 6 / (this.SPAWN_MS / 1000), depth: s.y - 1, tint: color });
      RR.FX.burst(scene, s.x, s.y - 4, 'fx/spark', { count: 6, speed: 24, life: 600, tint: color });
    });
    scene.time.delayedCall(this.SPAWN_MS, () => {
      if (scene._trials?.enc !== enc) return;
      types.forEach((t, i) => {
        const type = t.replace('!', ''), guardian = RR.ENEMY_TYPES[type]?.guardian;
        const e = RR.spawnEnemy(scene, type, spots[i].x, spots[i].y, guardian ? {} : { noLoot: true, summoned: true, elite: t.endsWith('!') });
        if (!e) return;
        if (guardian) enc.boss = e;
        else { e.home = { x: enc.x, y: enc.y }; e.target = scene.player; e.setState('chase'); }
        enc.list.push(e);
      });
      enc.spawning = false;
    });
  },

  update(scene, time) {
    const T = scene._trials, p = scene.player;
    if (!T || !p) return;
    const enc = T.enc;
    if (enc) {
      // A guardian's death ends its escort.
      if (enc.boss?._trialKilled) enc.list.forEach((e) => { if (e.active && !e.dead) e.die(false); });
      if (!enc.spawning && enc.list.every((e) => e._trialKilled)) this.waveCleared(scene, enc);
      else if (p.state === 'dead') this.fail(scene, 'died');
      else if (Math.hypot(p.x - enc.x, p.y - enc.y) > this.FLEE) this.fail(scene, 'fled');
      else if (enc.list.some((e) => !e.active && !e._trialKilled)) this.fail(scene, 'rested');
      else if (enc.boss) { // a guardian that gave up the chase also ends the fight
        if (enc.boss.engaged) enc.engaged = true; else if (enc.engaged) this.fail(scene, 'fled');
      }
    }
    if (T.sigilId) this.updateSigils(scene, time);
    this.hud(scene);
  },

  waveCleared(scene, enc) {
    const T = scene._trials;
    enc.onWave?.();
    if (++enc.i < enc.waves.length) {
      enc.spawning = true;
      enc.list = [];
      RR.worldMessage(scene, scene.player.x, scene.player.y - 24, 'They are not finished', '#a3201c');
      scene.time.delayedCall(1800, () => { if (scene._trials?.enc === enc) this.spawnWave(scene, enc); });
      return;
    }
    T.enc = null;
    this.flare(scene, enc.x, enc.y, RR.TRIALS[enc.id].color);
    enc.onWin?.();
  },

  // The fight is lost or abandoned: the arena empties, saved stages stay.
  fail(scene, why) {
    const T = scene._trials, enc = T.enc;
    if (!enc) return;
    T.enc = null;
    const clear = () => enc.list.forEach((e) => [e, ...(e.summons || [])].forEach((x) => this.vanish(scene, x)));
    if (why === 'died') scene.time.delayedCall(900, clear);
    else { clear(); RR.bus.emit('toast', { text: 'The trial falls silent' }); }
    RR.bus.emit('trial:reset', { id: enc.id, why });
  },
  vanish(scene, e) {
    if (!e?.active || e.dead) return;
    RR.playOnce(scene, 'fx/death_smoke', e.x, e.y - 6, { fps: 14, depth: e.y + 2 });
    e.destroy();
  },
  flare(scene, x, y, color) {
    RR.FX.ring(scene, x, y, { r0: 6, r1: 60, color, ms: 600 });
    RR.FX.burst(scene, x, y - 6, 'fx/blue_ember', { count: 20, speed: 70, life: 800, tint: color });
    RR.FX.screenFlash(scene, color, 0.1, 500);
  },

  // ---------------------------------------------------------------- frost sigils: all three within the time limit
  // The first one broken starts the clock. They stand as enemies, so every weapon, spell and ally can break them.
  updateSigils(scene, time) {
    const T = scene._trials, id = T.sigilId, d = RR.TRIALS[id], p = scene.player;
    const now = scene.time.now;
    if (T.hunt && (now > T.hunt.until || p.state === 'dead' || scene.currentRegion !== d.place)) {
      T.hunt = null;
      if (p.state !== 'dead') RR.bus.emit('toast', { text: 'The cold reseals the sigils' });
      RR.bus.emit('trial:reset', { id, why: 'time' });
    }
    if (time < T.nextCheck) return;
    T.nextCheck = time + 400;
    if (this.partsDone(id)) { Object.values(T.sigils).forEach((e) => this.vanish(scene, e)); T.sigils = {}; return; }
    if (scene.currentRegion !== d.place || p.state === 'dead') return;
    d.parts.forEach((part) => { // also brings them back after a rest at a fire
      const e = T.sigils[part.id];
      if (T.hunt?.broken[part.id] || (e?.active && !e.dead)) return;
      const at = this.px(scene, d, part.tx, part.ty);
      T.sigils[part.id] = RR.spawnEnemy(scene, 'trial_sigil', at.x, at.y + 4, { noLoot: true, trialPart: part.id });
    });
  },
  sigilBroken(scene, partId) {
    const T = scene._trials, id = T.sigilId, d = RR.TRIALS[id], p = d.parts.find((x) => x.id === partId);
    if (this.partsDone(id)) return;
    if (!T.hunt) T.hunt = { broken: {}, until: scene.time.now + d.limit };
    T.hunt.broken[partId] = true;
    const n = Object.keys(T.hunt.broken).length, at = this.px(scene, d, p.tx, p.ty);
    RR.playOnce(scene, 'fx/ice_shatter', at.x, at.y - 10, { fps: 14, depth: at.y + 20, scale: 1.4 });
    this.flare(scene, at.x, at.y, d.color);
    if (n < d.parts.length) {
      const left = d.parts.filter((x) => !T.hunt.broken[x.id]).map((x) => x.name);
      RR.bus.emit('toast', { text: `Sigil broken. Left: ${left.join(', ')}` });
      RR.bus.emit('trial:progress', { id, have: n, need: d.parts.length });
      return;
    }
    T.hunt = null;
    d.parts.forEach((x) => { this.S(id).parts[x.id] = true; });
    RR.bus.emit('toast', { text: d.ready });
    this.progress(id);
  },

  // One line under the top edge: the sigil clock, or the wave count. Hidden while a boss bar is up.
  hud(scene) {
    const T = scene._trials, enc = T.enc;
    let str = '';
    if (T.hunt) str = `Sigils ${Object.keys(T.hunt.broken).length}/3   ${Math.max(0, Math.ceil((T.hunt.until - scene.time.now) / 1000))}s`;
    else if (enc && !enc.boss) {
      const left = enc.list.filter((e) => !e._trialKilled).length;
      str = enc.total > 1 ? `Wave ${enc.base + enc.i + 1} of ${enc.total}` : 'Hold your ground';
      if (left) str += `   ${left} left`;
    }
    if (!str) { T.hud?.setVisible(false); return; }
    if (!T.hud) {
      const x = RR.VIEW_W / 2, y = 12, color = '#e8d8b0';
      T.hud = RR.UIKit?.text ? RR.UIKit.text(scene, x, y, str, { font: 'body', color, align: 'center', fx: 'outline' })
        : scene.add.text(x, y, str, { fontFamily: 'monospace', fontSize: '9px', color, stroke: '#07060a', strokeThickness: 2 }).setOrigin(0.5, 0);
      T.hud.setScrollFactor(0).setDepth(1e6 + 8);
      T.hudStr = str;
    }
    T.hud.setVisible(true);
    if (str !== T.hudStr) { T.hud.setText(str); T.hudStr = str; }
  },
};

RR.ns('trials', {});
RR.addWorldPlugin({
  name: 'trials',
  create: (scene) => RR.Trials.create(scene),
  update: (scene, time) => RR.Trials.update(scene, time),
});
// Blades that a save already holds need no trial: their quest flags are set as soon as the save is known.
['game:loaded', 'world:ready', 'legendary:taken'].forEach((ev) => RR.bus.on(ev, () => RR.Trials.syncFlags()));
RR.bus.on('item:added', ({ id } = {}) => { if (RR.TRIALS[id]) RR.Trials.syncFlags(); });
