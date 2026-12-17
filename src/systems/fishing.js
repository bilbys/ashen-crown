// Fishing (CODEX). With a rod in the bag, stand still by water (or on the ice) and press E.
// cast -> wait (striking early scares it) -> bite (strike in time) -> reel (stop the mark in the gold a few times) -> land.
// E, Space or the left mouse button does everything. Walking away reels in; being hit breaks the line.
//
//   RR.Fishing.hasRod() / giveRod()
//   RR.Fishing.log(id)            -> {n, best} or null     RR.Fishing.count() -> {species, total, catches}
//   RR.Fishing.notes()            -> bottle messages found: [{id, text}]
//   RR.Fishing.session            -> the cast in progress ({phase, ...}) or null
//   RR.Fishing.waterAt(scene, x, y) -> 'lake' | 'bog' | 'sea' | 'ice' | 'dark' | null
// Events: fish:caught {id, name, size, record, first}; fish:treasure {kind, id}; fish:cast, fish:bite, fish:strike {hit},
//   fish:lost {why}. fish:caught's id is the item id ('fish_bog_eel').
// Items are built here from RR.FISH (src/data/fish.js): type 'material', so they sell and serve in recipes; they can also be eaten.
// State: RR.ns('fishing') = {log: {fishId: {n, best}}, bottles: [secretId], catches, relic}.
(() => {
  const S = () => RR.ns('fishing', { log: {}, bottles: [], catches: 0, relic: false });
  const KIND = { water: 'lake', bog: 'bog', sea: 'sea', surf: 'sea', ice: 'ice' };
  const ICON = (f) => f.icon;
  // Timing bar per difficulty (1-4): zone = width of the gold (0..1), sweep = ms for one pass, need = good pulls.
  const REEL = [null, { zone: 0.3, sweep: 1150, need: 2 }, { zone: 0.25, sweep: 1000, need: 3 }, { zone: 0.21, sweep: 880, need: 3 }, { zone: 0.18, sweep: 780, need: 4 }];
  const STRAIN = 3;        // misses that snap the line
  const REEL_MS = 13000;   // a fish that is not landed by then gets away
  const BITE_MS = 750;     // time to answer a bite
  const SOUND = { cast: ['swing', { pitch: 1.5, vol: 0.4 }], bite: ['slime_squelch', { pitch: 1.6, vol: 0.5 }], good: ['ui_click', { pitch: 1.4 }], bad: ['ui_close', { pitch: 0.7 }], land: ['pickup_rare', { vol: 0.6 }], snap: ['hit_bone', { pitch: 1.6, vol: 0.4 }] };
  const sound = (k) => { try { RR.Audio?.play?.(...SOUND[k]); } catch (e) { /* audio is optional */ } };

  // ---------------------------------------------------------------- items
  Object.values(RR.FISH).forEach((f) => {
    RR.ITEMS[f.item] = { id: f.item, name: f.name, type: 'material', rarity: f.rarity, icon: f.icon, stack: 10, stats: {}, price: f.price, lore: f.lore, use: f.use, fish: f.id };
  });
  RR.ITEMS.fishing_rod = { id: 'fishing_rod', name: 'Keeper\'s Rod', type: 'key', rarity: 'uncommon', icon: 'codex/fishing_rod', stack: 1, stats: {}, price: 0, noSell: true,
    lore: 'Ash wood, mended twice. Stand still beside water and cast. It has outlasted two keepers and one lighthouse.' };
  RR.ITEMS.tidecallers_eye = { id: 'tidecallers_eye', name: 'Tidecaller\'s Eye', type: 'relic', rarity: 'rare', icon: 'codex/tidecallers_eye', stack: 1, price: 300, spell: 'frost_lance',
    stats: { spellPower: 8, maxMana: 12, manaRegen: 0.3 }, lore: 'A glass eye in a brass ring, lost overboard by someone who saw too much with it. It still follows the tide.' };
  // Pell sells a rod too, for those who never meet the lighthouse keeper.
  const pell = RR.SHOPS?.merchant?.stock;
  if (pell && !pell.some((s) => s.id === 'fishing_rod')) pell.push({ id: 'fishing_rod', price: 60 });

  const F = {
    session: null,

    hasRod: () => !!RR.Inventory?.has?.('fishing_rod'),
    giveRod() {
      if (this.hasRod()) return false;
      if (!RR.Inventory?.add?.('fishing_rod')) { RR.bus.emit('toast', { text: 'No room for the rod. Come back with a lighter bag' }); return false; }
      RR.bus.emit('toast', { text: 'Received: Keeper\'s Rod. Stand still by water to cast', color: RR.UIKit?.colors?.goldHi, icon: 'ui/icon_quest' });
      return true;
    },
    log: (id) => S().log[id] || null,
    count() { const l = S().log; return { species: Object.keys(l).filter((id) => RR.FISH[id]).length, total: Object.keys(RR.FISH).length, catches: S().catches }; },
    notes() { const all = this.secrets(); return S().bottles.map((id) => ({ id, text: this.noteText(id, all[id]) })); },

    // ---------------------------------------------------------------- water
    waterAt(scene, x, y) {
      const ch = scene.world?.rows?.[Math.floor(y / RR.TILE)]?.[Math.floor(x / RR.TILE)];
      const kind = KIND[RR.LEGEND[ch]?.tile];
      return kind && scene.scene.key === 'Dungeon' ? 'dark' : kind || null;
    },
    // Where a cast from the player would land: the aimed side first, then whichever side has water. -> {x, y, kind} or null
    findSpot(scene, p) {
      let best = null, bestDot = -2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), fy = p.y + 1;
        const kind = this.waterAt(scene, p.x + dx * 18, fy + dy * 18);
        if (!kind) continue;
        let r = 18;
        while (r < 46 && this.waterAt(scene, p.x + dx * (r + 8), fy + dy * (r + 8))) r += 4;
        const dot = Math.cos(a - p.aimAngle);
        if (dot > bestDot) { bestDot = dot; best = { x: Math.round(p.x + dx * r), y: Math.round(fy + dy * r), kind }; }
      }
      return best;
    },
    // Fishing never takes the E key from anything else, and waits until no foe is near.
    ready(scene) {
      const p = scene.player;
      if (this.session || !p?.active || !p.canAct?.() || !this.hasRod() || RR.Interact.locked) return false;
      if (scene._fishStill < 250) return false;
      if (RR.Combat?.enemiesNear?.(scene, p.x, p.y, 100).some((e) => e.def?.dmg !== 0)) return false; // harmless things (a trial's sigil) may stand by
      return !RR.Interact.list.some((e) => e !== scene._fishEntry && e.scene === scene && e.target.active
        && Phaser.Math.Distance.Between(p.x, p.y, e.target.x, e.target.y) < e.range && e.enabled());
    },

    // ---------------------------------------------------------------- what bites
    place: (scene, x, y) => (scene.scene.key === 'Dungeon' ? scene.dungeonId : RR.regionAt?.(x, y)) || scene.currentRegion,
    pickFish(kind, place, phase = RR.TimeOfDay?.phase || 'day') {
      const pool = Object.values(RR.FISH).filter((f) => f.water === kind).map((f) => {
        const w = f.places[place] ?? f.places[`#${kind}`] ?? 0;
        return [f, w * (kind === 'dark' ? 1 : f.time?.[phase] ?? 1)];
      }).filter(([, w]) => w > 0);
      let r = Math.random() * pool.reduce((t, e) => t + e[1], 0);
      for (const [f, w] of pool) { r -= w; if (r <= 0) return f; }
      return pool[0]?.[0] || null;
    },
    pickTreasure(kind) {
      const T = RR.FISH_TREASURE, s = S();
      if (s.catches < 2 || Math.random() > T.chance) return null;
      const pool = [['gear', T.weights.gear]];
      if (this.unreadBottle()) pool.push(['bottle', T.weights.bottle]);
      if (!s.relic && s.catches >= T.relic.after && T.relic.water.includes(kind)) pool.push(['relic', T.weights.relic]);
      let r = Math.random() * pool.reduce((t, e) => t + e[1], 0);
      for (const [k, w] of pool) { r -= w; if (r <= 0) return k; }
      return 'gear';
    },

    // ---------------------------------------------------------------- bottle messages
    secrets() { // every secret in every map: id -> {sec, mapName}
      const out = {};
      [RR.regions, RR.dungeons, RR.interiors].forEach((maps) => Object.values(maps || {}).forEach((m) => (m.secrets || []).forEach((sec) => { if (sec.id) out[sec.id] = { sec, map: m }; })));
      return out;
    },
    unreadBottle() {
      const found = RR.state.secrets?.found || {}, read = S().bottles;
      const ids = Object.keys(this.secrets()).filter((id) => !found[id] && !read.includes(id));
      const written = ids.filter((id) => RR.BOTTLES[id]);
      return Phaser.Utils.Array.GetRandom(written.length ? written : ids) || null;
    },
    noteText(id, at) {
      if (RR.BOTTLES[id]) return RR.BOTTLES[id];
      if (!at) return 'The ink has run. Whatever it said, it said it to the sea.';
      const { sec, map } = at;
      const near = (map.places || []).map((p) => ({ p, d: Math.hypot(p.tx - sec.tx, p.ty - sec.ty) })).sort((a, b) => a.d - b.d)[0]?.p;
      const how = { fake: 'one wall there is no wall at all', cracked: 'a wall there is cracked, and would not stand a heavy blow', cache: 'something is buried there' }[sec.kind] || 'something there is hidden';
      return `Most of the page is gone. What is left reads: ${map.name}${near ? `, near ${near.name.replace(/^The /, 'the ')}` : ''}... ${how}.`;
    },

    // ---------------------------------------------------------------- the cast
    start(scene) {
      const p = scene.player, spot = this.findSpot(scene, p);
      if (!spot || this.session) return false;
      const place = this.place(scene, spot.x, spot.y), treasure = this.pickTreasure(spot.kind);
      const fish = treasure ? null : this.pickFish(spot.kind, place);
      if (!treasure && !fish) return false;
      const s = this.session = { scene, spot, fish, treasure, phase: 'cast', t: 0, age: 0, wait: Phaser.Math.Between(1500, 4600), nibble: 900, hard: fish?.hard || 2, good: 0, strain: 0, reel: 0 };
      s.size = fish ? Math.round(Phaser.Math.Linear(fish.size[0], fish.size[1], Math.pow(Math.random(), 1.6))) : 0;
      RR.Interact.locked = true;
      p.setState('fish'); p.setVelocity(0, 0); p.buffered = null;
      p.aimAngle = Phaser.Math.Angle.Between(p.x, p.y, spot.x, spot.y); p.mouseAim = true;
      p.weapon?.setVisible(false);
      s.left = spot.x < p.x;
      s.rod = scene.add.image(p.x + (s.left ? -3 : 3), p.y - 3, 'codex/rod_held').setOrigin(s.left ? 0.95 : 0.05, 0.85).setFlipX(s.left).setDepth(p.y + 2);
      s.line = scene.add.graphics().setDepth(p.y + 3);
      if (spot.kind === 'ice') s.hole = scene.add.image(spot.x, spot.y, 'codex/ice_hole').setDepth(3);
      s.bob = scene.add.image(p.x, p.y - 14, 'codex/bobber').setDepth(spot.y + 2);
      RR.bus.emit('fish:cast', { kind: spot.kind });
      sound('cast');
      return true;
    },

    press() {
      const s = this.session;
      if (!s || s.age < 200 || s.scene.sys.isPaused()) return;
      if (s.phase === 'wait') this.lose('early');
      else if (s.phase === 'bite') this.startReel();
      else if (s.phase === 'reel') this.pull();
    },
    startReel() {
      const s = this.session, R = REEL[s.hard];
      Object.assign(s, { phase: 'reel', t: 0, sweepT: 0, need: R.need, zoneW: R.zone, sweep: R.sweep });
      this.moveZone();
      this.splash(5);
      this.buildHud();
      sound('good');
    },
    moveZone() { const s = this.session, at = s.zone; do s.zone = Phaser.Math.FloatBetween(0.04, 0.96 - s.zoneW); while (at !== undefined && Math.abs(s.zone - at) < 0.15); },
    mark() { const s = this.session, u = (s.sweepT / s.sweep) % 2; return u < 1 ? u : 2 - u; },
    pull() {
      const s = this.session, m = this.mark(), hit = m >= s.zone - 0.015 && m <= s.zone + s.zoneW + 0.015;
      RR.bus.emit('fish:strike', { hit });
      s.flash = { hit, at: s.age };
      if (hit) {
        s.good++; s.sweep *= 0.94; s.zoneW *= 0.95;
        sound('good'); this.splash(3);
        if (s.good >= s.need) { this.land(); return; }
        this.moveZone();
      } else {
        s.strain++;
        sound('bad');
        RR.FX.shake(s.scene, 0.002, 80);
        if (s.strain >= STRAIN) this.lose('snap');
      }
    },

    // ---------------------------------------------------------------- endings
    land() {
      const s = this.session, st = S(), scene = s.scene, p = scene.player;
      s.phase = 'done'; s.t = 0; s.hold = 1500;
      this.splash(9);
      sound('land');
      st.catches++;
      let icon, title, sub;
      if (s.fish) {
        const f = s.fish, old = st.log[f.id], first = !old, record = !old || s.size > old.best;
        st.log[f.id] = { n: (old?.n || 0) + 1, best: Math.max(old?.best || 0, s.size) };
        this.give(f.item);
        icon = ICON(f); title = f.name; sub = `${s.size} cm${first ? '   first catch' : record ? '   new record' : ''}`;
        RR.bus.emit('fish:caught', { id: f.item, name: f.name, size: s.size, record, first });
      } else {
        ({ icon, title, sub } = this.landTreasure(s.treasure));
      }
      s.catchImg = scene.add.image(s.spot.x, s.spot.y, icon).setDepth(p.y + 30);
      const from = { x: s.spot.x, y: s.spot.y }, o = { u: 0 }, img = s.catchImg;
      scene.tweens.add({ targets: o, u: 1, duration: 420, onUpdate: () => {
        if (!img.active) return;
        img.setPosition(Math.round(from.x + (p.x - from.x) * o.u), Math.round(from.y + (p.y - 20 - from.y) * o.u - Math.sin(o.u * Math.PI) * 18));
      } });
      s.bob.setVisible(false); s.line.clear();
      this.showResult(icon, title, sub);
    },
    landTreasure(kind) {
      const st = S(), scene = this.session.scene;
      if (kind === 'bottle') {
        const id = this.unreadBottle();
        if (id) {
          st.bottles.push(id);
          RR.bus.emit('fish:treasure', { kind, id });
          return { icon: 'codex/bottle', title: 'A message in a bottle', sub: 'Read it in your quest book (J)' };
        }
      }
      if (kind === 'relic') {
        st.relic = true;
        this.give('tidecallers_eye');
        RR.bus.emit('fish:treasure', { kind, id: 'tidecallers_eye' });
        return { icon: 'codex/tidecallers_eye', title: 'Tidecaller\'s Eye', sub: 'Something old looks back' };
      }
      const tier = RR.Loot?.tierOf?.(scene, this.session.spot.x, this.session.spot.y) || 1;
      const id = RR.Loot?.resolve?.('@gear', tier, {}, scene) || 'worn_boots', it = RR.ITEMS[id];
      this.give(id, RR.Inventory?.rollAffixes?.(id, tier));
      RR.bus.emit('fish:treasure', { kind: 'gear', id });
      return { icon: it.icon, title: it.name, sub: 'Someone lost this' };
    },
    // Into the bag, or onto the ground at the player's feet when it is full.
    give(id, affixes) {
      const p = this.session.scene.player;
      if (RR.Inventory?.add?.(id, 1, { affixes })) return;
      RR.bus.emit('toast', { text: 'Inventory full' });
      RR.Loot?.drop?.(this.session.scene, p.x, p.y, id, { affixes });
    },
    lose(why) {
      const s = this.session;
      if (!s || s.phase === 'done') return;
      s.phase = 'done'; s.t = 0; s.hold = 800;
      s.line.clear(); s.bob.setVisible(false);
      const text = { early: 'Too soon. It is gone', late: 'It took the bait and left', snap: 'The line snaps', tired: 'It slips the hook' }[why];
      if (why !== 'early') this.splash(4);
      sound(why === 'snap' ? 'snap' : 'bad');
      this.showResult(null, text);
      RR.bus.emit('fish:lost', { why });
    },
    // Ends the session at once and gives the player back. `keep`: the hit that broke it already set the player's state.
    stop(keep) {
      const s = this.session;
      if (!s) return;
      this.session = null;
      [s.rod, s.line, s.hole, s.bob, s.catchImg, s.hud].forEach((o) => o?.destroy());
      const p = s.scene.player;
      if (p?.active && p.state !== 'dead') {
        p.weapon?.setVisible(true);
        p.buffered = null;
        if (!keep && p.state === 'fish') p.setState('idle');
      }
      if (RR.Interact && !RR.UIKit?.stack?.length) RR.Interact.locked = false;
      s.scene._fishStill = -600; // a short rest before the prompt returns
    },
    splash(n) {
      const { scene, spot } = this.session;
      RR.FX.ring(scene, spot.x, spot.y, { r0: 2, r1: 7 + n, color: 0xa8c8d8, ms: 420 });
      RR.FX.burst(scene, spot.x, spot.y, 'fx/spark', { count: n, speed: 34, life: 320, gravity: 120, tint: 0xc8e0f0 });
    },

    // ---------------------------------------------------------------- per frame (from the world plugin)
    update(scene, time, delta) {
      const s = this.session, p = scene.player;
      if (p.state !== 'fish') { this.stop(true); return; } // hurt, dead or moved by something else
      p._extAt = time; p.buffered = null; // the player's own guard ends unknown states after 800 ms
      p.setVelocity(0, 0);
      RR.Interact.locked = true;
      s.t += delta; s.age += delta;
      const move = p.moveInput();
      if ((move.dx || move.dy) && s.age > 250 && (s.phase === 'cast' || s.phase === 'wait')) { this.stop(); return; }

      let dip = Math.round(Math.sin(s.age / 260) * 0.8);
      if (s.phase === 'cast') {
        const u = Math.min(1, s.t / 420);
        s.bob.setPosition(Math.round(p.x + (s.spot.x - p.x) * u), Math.round(p.y - 14 + (s.spot.y - p.y + 14) * u - Math.sin(u * Math.PI) * 16));
        if (u >= 1) { s.phase = 'wait'; s.t = 0; this.splash(3); }
      } else if (s.phase === 'wait') {
        if (s.t > s.nibble && s.t < s.wait - 500) { // nibbles: the float twitches but does not go under
          s.nibble = s.t + Phaser.Math.Between(600, 1300); s.twitch = s.age + 130;
          RR.FX.ring(scene, s.spot.x, s.spot.y, { r0: 1, r1: 5, color: 0x8aa8b8, ms: 300 });
        }
        if (s.age < (s.twitch || 0)) dip = 2;
        if (s.t >= s.wait) {
          s.phase = 'bite'; s.t = 0;
          this.splash(6);
          RR.FX.callout(scene, p.x, p.y - 20, 'STRIKE!', 0xf0c060);
          RR.bus.emit('fish:bite', {});
          sound('bite');
        }
      } else if (s.phase === 'bite') {
        dip = 4;
        if (s.t > BITE_MS) { this.lose('late'); return; }
      } else if (s.phase === 'reel') {
        s.sweepT += delta;
        dip = 2 + Math.round(Math.sin(s.age / 50));
        if (Math.floor(s.t / 600) !== s.ripple) { s.ripple = Math.floor(s.t / 600); RR.FX.ring(scene, s.spot.x, s.spot.y, { r0: 2, r1: 8, color: 0x8aa8b8, ms: 350 }); }
        if (s.t > REEL_MS) { this.lose('tired'); return; }
        this.drawReel();
      } else if (s.t > s.hold) { this.stop(); return; }

      if (s.phase !== 'cast' && s.phase !== 'done') {
        const pullX = s.phase === 'reel' ? Math.round(Math.sin(s.age / 170) * 3) : 0;
        s.bob.setPosition(s.spot.x + pullX, s.spot.y + dip);
      }
      const bend = s.phase === 'reel' || s.phase === 'bite';
      s.rod.setRotation((s.left ? -1 : 1) * (bend ? 0.35 + Math.sin(s.age / 60) * 0.05 : s.phase === 'done' ? -0.5 : 0));
      if (s.phase !== 'done') this.drawLine(bend);
    },
    drawLine(tight) {
      const s = this.session, r = s.rod, a = r.rotation, side = s.left ? -1 : 1;
      const lx = 18 * side, ly = -9, x0 = r.x + lx * Math.cos(a) - ly * Math.sin(a), y0 = r.y + lx * Math.sin(a) + ly * Math.cos(a);
      const x1 = s.bob.x, y1 = s.bob.y - 2, sag = tight ? 0 : 7;
      s.line.clear().lineStyle(1, 0xd8d0c0, 0.75).beginPath().moveTo(x0, y0);
      for (let i = 1; i <= 6; i++) { const u = i / 6; s.line.lineTo(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag); }
      s.line.strokePath();
    },

    // ---------------------------------------------------------------- HUD (drawn in the UI scene, above the hotbar)
    hudScene() { const ui = RR.game?.scene?.getScene('UI'); return ui?.sys.isActive() ? ui : null; },
    buildHud() {
      const s = this.session, ui = this.hudScene(), K = RR.UIKit;
      s.hud?.destroy(); s.hud = null; s.bar = null;
      if (!ui || !K) return null;
      s.hud = ui.add.container(0, 0).setDepth(140);
      const W = 168, x = (RR.VIEW_W - W) / 2, y = 186;
      s.hud.add([K.panel(ui, x, y, W, 34, { style: 'iron' }), K.text(ui, RR.VIEW_W / 2, y + 23, 'E or click in the gold', { font: 'small', color: K.colors.boneDim, align: 'center' })]);
      s.bar = ui.add.graphics();
      s.hud.add(s.bar);
      s.barBox = { x: x + 10, y: y + 8, w: W - 20, h: 9 };
      this.drawReel();
      return s.hud;
    },
    drawReel() {
      const s = this.session, g = s.bar;
      if (!g?.active) return;
      const { x, y, w, h } = s.barBox, lit = s.flash && s.age - s.flash.at < 160 ? s.flash : null;
      g.clear();
      g.fillStyle(0x120e16, 1).fillRect(x - 1, y - 1, w + 2, h + 2);
      g.fillStyle(lit && !lit.hit ? 0x5a1c18 : 0x1c3040, 1).fillRect(x, y, w, h);
      const zx = Math.round(x + s.zone * w), zw = Math.round(s.zoneW * w);
      g.fillStyle(0x8a6a28, 1).fillRect(zx, y, zw, h).fillStyle(lit?.hit ? 0xfff0c0 : 0xd8a840, 1).fillRect(zx + 1, y + 1, zw - 2, h - 2);
      const mx = Math.round(x + this.mark() * (w - 1));
      g.fillStyle(0x120e16, 1).fillRect(mx - 2, y - 3, 5, h + 6).fillStyle(0xf8f0e0, 1).fillRect(mx - 1, y - 2, 3, h + 4);
      // pips: pulls made (gold, left), strain on the line (red, right)
      for (let i = 0; i < s.need; i++) g.fillStyle(0x120e16, 1).fillRect(x + i * 7, y + 15, 5, 5).fillStyle(i < s.good ? 0xe0b050 : 0x3a3440, 1).fillRect(x + 1 + i * 7, y + 16, 3, 3);
      for (let i = 0; i < STRAIN; i++) g.fillStyle(0x120e16, 1).fillRect(x + w - 5 - i * 7, y + 15, 5, 5).fillStyle(i < s.strain ? 0xd04030 : 0x3a3440, 1).fillRect(x + w - 4 - i * 7, y + 16, 3, 3);
    },
    showResult(icon, title, sub) {
      const s = this.session, ui = this.hudScene(), K = RR.UIKit;
      s.hud?.destroy(); s.hud = null; s.bar = null;
      if (!ui || !K) return;
      const tw = Math.max(K.textWidth(ui, title, 'body'), sub ? K.textWidth(ui, sub, 'small') : 0), W = tw + (icon ? 44 : 24), H = sub ? 32 : 22;
      const x = Math.round((RR.VIEW_W - W) / 2), y = 188, tx = x + (icon ? 32 : 12);
      s.hud = ui.add.container(0, 0).setDepth(140);
      s.hud.add([K.panel(ui, x, y, W, H, { style: 'iron' }), K.text(ui, tx, y + 7, title, { color: icon ? K.colors.goldHi : K.colors.bone })]);
      if (sub) s.hud.add(K.text(ui, tx, y + 19, sub, { font: 'small', color: K.colors.boneDim }));
      if (icon) s.hud.add(K.icon(ui, x + 18, y + H / 2, icon));
    },

    // ---------------------------------------------------------------- eating fish (right click in the satchel)
    installEating() {
      const inv = RR.Inventory;
      if (!inv || inv._codexEat) return;
      inv._codexEat = true;
      const use = inv.use;
      inv.use = function (ref) {
        const i = typeof ref === 'number' ? ref : this.grid.findIndex((x) => x && x.id === ref);
        const it = this.def(this.grid[i]?.id);
        if (!it?.fish || !it.use || it.type === 'consumable') return use.call(this, ref);
        if (Date.now() < (this._cool || 0) || !this.apply(it)) return false;
        this._cool = Date.now() + 350;
        this.removeAt(i, 1);
        RR.bus.emit('item:used', { id: it.id, item: it });
        return true;
      };
    },
  };
  RR.Fishing = F;

  RR.addWorldPlugin({
    name: 'fishing',
    create(scene) {
      F.session = null;
      F.installEating();
      scene._fishStill = 0;
      scene._fishScan = 0;
      const spot = scene._fishSpot = scene.add.zone(-999, -999, 2, 2);
      scene._fishEntry = RR.Interact.add(scene, spot, { label: 'Fish', range: 30, enabled: () => !!scene._fishHere && F.ready(scene), onUse: () => F.start(scene) });
      const key = (e) => { if (!e?.repeat) F.press(); };
      scene.input.keyboard.on('keydown-E', key);
      scene.input.keyboard.on('keydown-SPACE', key);
      scene.input.on('pointerdown', (p) => { if (p.leftButtonDown()) F.press(); });
    },
    update(scene, time, delta) {
      const p = scene.player;
      if (!p?.active) return;
      if (F.session) { F.update(scene, time, delta); return; }
      scene._fishStill = p.state === 'idle' ? scene._fishStill + delta : Math.min(0, scene._fishStill);
      if (time < scene._fishScan) return;
      scene._fishScan = time + 150;
      scene._fishHere = p.state === 'idle' && F.hasRod() ? F.findSpot(scene, p) : null;
      const h = scene._fishHere;
      if (h) { const a = Phaser.Math.Angle.Between(p.x, p.y, h.x, h.y); scene._fishSpot.setPosition(p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 16); }
    },
    shutdown() { F.stop(true); },
  });
  // Any wound breaks the cast, even one that leaves the player standing (poison, fire).
  RR.bus.on('player:hurt', () => { if (F.session) { RR.bus.emit('toast', { text: 'The line is lost' }); RR.bus.emit('fish:lost', { why: 'hurt' }); F.stop(); } });
})();
