// The tide of the Drowned Cathedral (DROWNED): bells set the water to 0 low, 1 middle or 2 high, and that opens or drowns
// the tiles Ж Л П Ф of the map (see the legend in src/world/regions/drowned_city.js). Also the three Voices, the lever and both gates.
// The water layer of src/world/water.js is baked once from the map text, so the moving water here is its own overlay (0.97-0.98).
//   RR.Tide.S()             saved state {level, voices: {'tx,ty': true}, gate}      RR.Tide.set(scene, level, from)
//   RR.Tide.open(ch, level) -> bool for one tide character
// Events: tide:changed {level, scene}, tide:voice {count}.
(() => {
const T = 16, DUNGEON = 'drowned_cathedral', NAMES = ['The water falls', 'The water settles', 'The water climbs'];
const OPEN = { Ж: (l) => l === 0, Л: (l) => l <= 1, П: (l) => l >= 1, Ф: (l) => l === 2 };
const say = (scene, at, text, color = '#a8fff0') => RR.worldMessage(scene, at.x, at.y - 26, text, color);
// cells of assets/drowned/tide.png: 0 dry pit, 1-2 shallows, 3-4 deep, 5 raft afloat, 6 raft on the bottom
const frameOf = (ch, l, alt) => {
  if (ch === 'Ж') return l === 0 ? 0 : 3 + alt;
  if (ch === 'Л') return l === 0 ? null : (l === 1 ? 1 : 3) + alt;
  return OPEN[ch](l) ? 5 : 6;
};

RR.Tide = {
  S() {
    const s = RR.ns('drowned', { level: 1, voices: {}, gate: false });
    if (![0, 1, 2].includes(s.level)) s.level = 1;
    s.voices = s.voices || {};
    return s;
  },
  open: (ch, level) => !OPEN[ch] || OPEN[ch](level),
  voices() { return Object.keys(this.S().voices).length; },

  setSolid(scene, tx, ty, solid) {
    const t = scene.world.layer.getTileAt(tx, ty);
    if (t) t.setCollision(solid, solid, solid, solid, false);
  },
  // Collision and pictures for the current level.
  apply(scene) {
    const st = scene._tide, S = this.S();
    if (!st) return;
    st.cells.forEach((c) => {
      this.setSolid(scene, c.tx, c.ty, !OPEN[c.ch](S.level));
      const f = frameOf(c.ch, S.level, c.alt);
      c.img.setVisible(f !== null);
      if (f !== null) c.img.setFrame(f);
      c.under?.setFrame(S.level === 0 ? 0 : 3 + c.alt);
    });
    st.gate.forEach((c) => this.setSolid(scene, c.tx, c.ty, !S.gate));
    st.queen.forEach((c) => this.setSolid(scene, c.tx, c.ty, this.voices() < 3));
    scene.world.layer.calculateFacesWithin(0, 0, scene.world.width, scene.world.height);
  },

  // Moves anything that the new water would trap to dry ground. `to`: where the player goes (beside the bell).
  rescue(scene, to) {
    const rows = scene.world.rows, p = scene.player, cell = (v) => Math.floor(v / T);
    const near = (x, y) => {
      for (let r = 1; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = cell(x) + dx, ty = cell(y) + dy, ch = rows[ty]?.[tx], q = { x: (tx + 0.5) * T, y: (ty + 0.5) * T };
        if (ch && !OPEN[ch] && RR.LEGEND[ch] && !RR.LEGEND[ch].solid && ch !== 'G' && RR.openAt(scene, q.x, q.y)) return q;
      }
      return null;
    };
    const wet = (o) => [[0, 0], [5, 2], [-5, 2], [0, 3], [0, -2]].some(([dx, dy]) => OPEN[rows[cell(o.y + dy)]?.[cell(o.x + dx)]] && !RR.openAt(scene, o.x + dx, o.y + dy));
    if (p?.body && wet(p)) { const q = to || near(p.x, p.y); if (q) p.body.reset(q.x, q.y); }
    scene.enemies?.getChildren().slice().forEach((e) => {
      if (!e.active || e.dead || !e.body || !wet(e)) return;
      const q = e.home && RR.openAt(scene, e.home.x, e.home.y) ? e.home : near(e.x, e.y);
      if (!q) return;
      if (e.state === 'windup') e.endWindup?.();
      e.body.reset(q.x, q.y); e.target = null; e.setState?.('idle');
    });
    (scene.loot || []).forEach((l) => { if (l.done || l.x == null || !wet(l)) return; const q = near(l.x, l.y); if (q) { l.x = q.x; l.y = q.y; } });
  },

  set(scene, level, from) {
    const S = this.S(), st = scene._tide;
    if (!st || st.busy) return false;
    if (S.level === level) { if (from) say(scene, from, 'The water already stands here'); return false; }
    st.busy = true;
    RR.FX.shake(scene, 0.004, 700);
    RR.Audio?.play?.('wave_crash', { vol: 0.7, pitch: level > S.level ? 0.8 : 1.1 });
    st.cells.forEach((c, i) => {
      if (OPEN[c.ch](level) === OPEN[c.ch](S.level)) return;
      scene.tweens.add({ targets: c.img, alpha: 0.25, duration: 260, yoyo: true });
      if (i % 3 === 0) RR.FX.burst(scene, c.img.x + 8, c.img.y + 8, 'fx/spark', { count: 3, speed: 30, life: 500, tint: 0x88c8d8, gravity: 60 });
    });
    scene.time.delayedCall(260, () => {
      S.level = level;
      st.busy = false;
      this.apply(scene);
      this.rescue(scene, from ? { x: from.x, y: from.y + T } : null);
      if (from) say(scene, from, NAMES[level]);
      RR.bus.emit('tide:changed', { level, scene });
      RR.Save?.requestSave?.();
    });
    return true;
  },

  // Gate pictures: gone when open.
  gates(scene) {
    const st = scene._tide;
    if (!st) return;
    [[st.gateImg, this.S().gate], [st.queenImg, this.voices() >= 3]].forEach(([img, open]) => {
      if (!img?.active || !open || img._opening) return;
      img._opening = true;
      if (scene.time.now < st.born + 400) { img.setVisible(false); return; }
      scene.tweens.add({ targets: img, y: img.y - 20, alpha: 0, duration: 900, ease: 'Quad.in', onComplete: () => img.setVisible(false) });
    });
  },
};

const prop = (scene, s, key) => scene.add.sprite(s.x, s.y + 8, key, 0).setOrigin(0.5, 1).setDepth(s.y + 8);
const bell = (level, label, color) => (scene, s) => {
  const spr = prop(scene, s, 'drowned/tide_bell').setTint([0xb8c8ff, 0xffffff, 0xa8fff0][level]);
  RR.Lights.add(scene, { x: s.x, y: s.y - 12 }, { radius: 46, color, intensity: 0.7, flicker: 'magic' });
  RR.Interact.add(scene, spr, { label, range: 34, enabled: () => !scene._tide?.busy, onUse: () => {
    scene.tweens.add({ targets: spr, angle: 5, duration: 90, yoyo: true, repeat: 2, onComplete: () => spr.setAngle(0) });
    RR.FX.ring(scene, s.x, s.y - 10, { r0: 4, r1: 80, color, ms: 700 });
    RR.Audio?.play?.('bell', { vol: 0.6, pitch: [0.6, 0.85, 1.15][level] });
    RR.Tide.set(scene, level, s);
  } });
  return spr;
};
RR.spawners.dr_bell_low = bell(0, 'Ring the low bell (drain the water)', 0x6a8aff);
RR.spawners.dr_bell_mid = bell(1, 'Ring the middle bell (half water)', 0x8ac8d8);
RR.spawners.dr_bell_high = bell(2, 'Ring the high bell (raise the water)', 0x40e0c8);

// A Voice: a brass mouth that holds one of the three chains of the Queen's gate.
RR.spawners.dr_voice = (scene, s) => {
  const key = `${s.tx},${s.ty}`, spr = prop(scene, s, 'drowned/voice'), done = () => !!RR.Tide.S().voices[key];
  const light = RR.Lights.add(scene, { x: s.x, y: s.y - 14 }, { radius: 44, color: 0x40e0c8, intensity: done() ? 0.25 : 0.95, flicker: 'magic' });
  if (done()) spr.setTint(0x707a80);
  RR.Interact.add(scene, spr, { label: 'Free the Voice', range: 32, enabled: () => !done(), onUse: () => {
    RR.Tide.S().voices[key] = true;
    const n = RR.Tide.voices();
    spr.setTint(0x707a80); light.set({ intensity: 0.25 });
    RR.FX.burst(scene, s.x, s.y - 14, 'fx/wisp', { count: 8, speed: 40, life: 900, tint: 0x40e0c8 });
    RR.Audio?.play?.('bell', { vol: 0.5, pitch: 0.5 + n * 0.2 });
    say(scene, s, n < 3 ? `A chain falls from the Queen's gate (${n} of 3)` : "The Queen's gate is open");
    RR.bus.emit('tide:voice', { count: n });
    RR.Tide.apply(scene); RR.Tide.gates(scene);
    RR.Save?.requestSave?.();
  } });
  return spr;
};
RR.spawners.dr_lever = (scene, s) => {
  const spr = prop(scene, s, 'drowned/lever'), done = () => RR.Tide.S().gate;
  spr.setFlipX(done());
  RR.Interact.add(scene, spr, { label: 'Pull the lever', range: 28, enabled: () => !done(), onUse: () => {
    RR.Tide.S().gate = true; spr.setFlipX(true);
    RR.FX.shake(scene, 0.003, 300); say(scene, s, 'The way back to the nave is open');
    RR.Tide.apply(scene); RR.Tide.gates(scene);
    RR.Save?.requestSave?.();
  } });
  return spr;
};
Object.assign(RR.SPAWN_SPRITES, { dr_bell_low: 'drowned/tide_bell', dr_bell_mid: 'drowned/tide_bell', dr_bell_high: 'drowned/tide_bell', dr_voice: 'drowned/voice', dr_lever: 'drowned/lever', dr_altar: 'drowned/altar' });

RR.addWorldPlugin({
  name: 'drowned_tide',
  create(scene) {
    scene._tide = null;
    if (!scene.isDungeon || scene.dungeonId !== DUNGEON) return;
    const st = scene._tide = { cells: [], gate: [], queen: [], busy: false, next: 0, born: scene.time.now };
    const add = (tx, ty, f, d) => { const i = scene.add.image(tx * T, ty * T, 'drowned/tide', f).setOrigin(0).setDepth(d); i.noShadow = true; return i; };
    scene.world.rows.forEach((row, ty) => [...row].forEach((ch, tx) => {
      if (OPEN[ch]) st.cells.push({ ch, tx, ty, alt: (tx + ty) % 2, under: ch === 'П' || ch === 'Ф' ? add(tx, ty, 3, 0.97) : null, img: add(tx, ty, 0, 0.98) });
      if (ch === 'Ь') st.gate.push({ tx, ty });
      if (ch === 'Щ') st.queen.push({ tx, ty });
    }));
    const gate = (cells) => { if (!cells.length) return null; const x = (cells[0].tx + cells.length / 2) * T, y = (cells[0].ty + 1) * T; return scene.add.image(x, y, 'drowned/gate').setOrigin(0.5, 1).setDepth(y); };
    const read = (img, label, shut, text, color) => { if (img) { const at = { x: img.x, y: img.y }; RR.Interact.add(scene, img, { label, range: 40, enabled: shut, onUse: () => say(scene, at, text(), color) }); } };
    st.gateImg = gate(st.gate);
    st.queenImg = gate(st.queen)?.setTint(0xa8fff0);
    read(st.queenImg, "Read the Queen's gate", () => RR.Tide.voices() < 3, () => `Three Voices hold it shut. ${RR.Tide.voices()} of 3 are free`);
    read(st.gateImg, 'Try the gate', () => !RR.Tide.S().gate, () => 'It opens from the other side', '#d8cdb4');
    // now, and again once Dungeon.decorate() has painted the floor and every body exists
    const start = () => { if (scene._tide !== st) return; RR.Tide.apply(scene); RR.Tide.gates(scene); RR.Tide.rescue(scene, null); };
    start();
    scene.events.once('update', start);
  },
  update(scene, time) {
    const st = scene._tide;
    if (!st || time < st.next) return;
    st.next = time + 520;
    const l = RR.Tide.S().level;
    st.cells.forEach((c) => { c.alt ^= 1; const f = frameOf(c.ch, l, c.alt); if (f !== null) c.img.setFrame(f); if (l > 0) c.under?.setFrame(3 + c.alt); });
  },
  shutdown(scene) { scene._tide = null; },
});
})();
