// Atlas (M): the old, burnt, hand-inked map of Arnhollow, drawn from the region tiles by RR.AtlasMap (src/ui/atlas.js).
// Three cameras: the table (static), the map sheet (pans and zooms) and the overlay (names, markers, hints),
// so names and markers stay crisp at every zoom. Opened with RR.openScreen('Atlas') by the HUD; M / Esc close it there.
// Fast travel (RR.Travel): click a lit bonfire, or press T and the arrows; Enter travels. H hides the faction standing (RR.Rep).
RR.AtlasScene = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('Atlas'); }

  create() {
    const K = RR.UIKit, A = RR.AtlasMap, W = RR.VIEW_W, H = RR.VIEW_H;
    K.init(this);
    this.map = A.build(this);
    this.ZOOMS = [1 / 3, 0.5, 1, 2, 3]; // the first shows the whole realm

    this.bgL = this.add.layer(); this.mapL = this.add.layer(); this.uiL = this.add.layer();
    this.mapCam = this.cameras.add(0, 0, W, H);
    this.uiCam = this.cameras.add(0, 0, W, H);
    this.cameras.main.ignore([this.mapL, this.uiL]);
    this.mapCam.ignore([this.bgL, this.uiL]);
    this.uiCam.ignore([this.bgL, this.mapL]);
    this.cameras.main.setBackgroundColor('#120b07');

    if (this.textures.exists('ui/atlas/table')) this.bgL.add(this.add.tileSprite(0, 0, W, H, 'ui/atlas/table').setOrigin(0));
    this.full = this.add.image(0, 0, this.map.key).setOrigin(0);
    this.half = this.add.image(0, 0, this.map.half).setOrigin(0).setScale(2);
    this.mapL.add([this.half, this.full]);
    this.uiL.add(this.add.image(0, 0, K.vignetteKey(this, [10, 5, 2], 90, 210)).setOrigin(0));

    this.routeG = this.add.graphics(); // the way to the tracked quest, under every name and marker
    this.uiL.add(this.routeG);
    this.buildMarks();
    this.pick = null; this.panel = null; this.buttons = [];
    this.buildOverlay();
    this.buildStanding();

    // start on the player (or the middle of the sheet), at 1:1
    const me = this.playerPos();
    this.zi = 2;
    this.cx = me ? me.x : this.map.W / 2; this.cy = me ? me.y : this.map.H / 2;
    this.applyView(true);

    // ---- input: drag, wheel, keys
    this.drag = null;
    this.input.on('pointerdown', (p) => { if (this.overPanel(p.x, p.y)) return; if (p.rightButtonDown()) { this.togglePin(p.x, p.y); return; } this.drag = { x: p.x, y: p.y, cx: this.cx, cy: this.cy, moved: false }; });
    this.input.on('pointerup', (p) => {
      const d = this.drag;
      this.drag = null;
      if (!d) { if (this.overPanel(p.x, p.y)) this.clickPanel(p.x, p.y); return; }
      K.setCursor('default');
      if (!d.moved && !this.standingAt(p.x, p.y)) this.select(this.fireNear(p.x, p.y));
    });
    this.input.on('pointermove', (p) => {
      if (this.drag && p.isDown) {
        const z = this.ZOOMS[this.zi];
        if (Math.abs(p.x - this.drag.x) + Math.abs(p.y - this.drag.y) > 2) { this.drag.moved = true; K.setCursor('hand'); this.hideTip(); }
        this.cx = this.drag.cx - (p.x - this.drag.x) / z; this.cy = this.drag.cy - (p.y - this.drag.y) / z;
        this.applyView();
      } else if (this.overPanel(p.x, p.y)) { this.hideTip(); this.paintButtons(p.x, p.y); } else this.hover(p.x, p.y);
    });
    this.input.on('wheel', (p, over, dx, dy) => this.zoomTo(this.zi + (dy > 0 ? -1 : 1), p.x, p.y));
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    this.input.keyboard.on('keydown', (e) => {
      if (e.code === 'KeyT') { this.cycle(e.shiftKey ? -1 : 1); return; }
      if (e.code === 'KeyH') { this.toggleStanding(); return; }
      if (this.pick) {
        if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyE') { this.travel(); return; }
        if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { this.cycle(1); return; }
        if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') { this.cycle(-1); return; }
      }
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') this.zoomTo(this.zi + 1);
      else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') this.zoomTo(this.zi - 1);
      // Lead: I/Tab (inventory) and J/L (quest book) swap the atlas for that screen.
      else if (RR.Keys.is('inventory', e) || RR.Keys.is('quests', e)) {
        const next = RR.Keys.is('quests', e) ? 'QuestBook' : 'Inventory';
        if (!RR.game.scene.getScene(next)) return;
        e.preventDefault?.();
        RR.closeScreen('Atlas');
        setTimeout(() => RR.openScreen(next), 30);
      }
    });

    [this.cameras.main, this.mapCam, this.uiCam].forEach((c) => c.setAlpha(0));
    this.tweens.add({ targets: [this.cameras.main, this.mapCam, this.uiCam], alpha: 1, duration: 140, ease: 'Quad.easeOut' });
    this.events.once('shutdown', () => K.setCursor('default'));
  }

  // Where the player is, in map px: live in the overworld, else the last overworld spot (inside a building or dungeon).
  playerPos() {
    const A = RR.AtlasMap, gs = RR.UIKit.gameScene();
    let x = null, y = null;
    const back = gs?.returnTo || gs?.sceneData?.returnTo; // inside a building: its door outside
    if (gs?.scene.key === 'World' && gs.player) { x = gs.player.x; y = gs.player.y; }
    else if (gs?.scene.key === 'Interior' && back && typeof back.x === 'number') ({ x, y } = back);
    else if (A.state().last) ({ x, y } = A.state().last);
    if (x === null) return null;
    return A.px(x / RR.TILE - 0.5, y / RR.TILE - 0.5);
  }

  // ------------------------------------------------------------ names and markers (overlay camera)
  buildMarks() {
    const K = RR.UIKit, A = RR.AtlasMap, st = A.state(), { regionW, regionH } = RR.WORLD;
    const RUBRIC = 0x8a2a18, INK = K.colors.parchmentInk;
    this.marks = [];
    const mark = (o) => { this.marks.push(o); (o.objs || []).forEach((g) => this.uiL.add(g)); return o; };
    // region names: once visited
    RR.eachRegion((id, o) => {
      if (!st.visited[id]) return;
      const name = RR.regions[id].name || id;
      const mx = A.M + (o.tx + 0.5 * regionW) * A.S, my = A.M + (o.ty + 0.36 * regionH) * A.S;
      const big = K.text(this, 0, 0, name.toUpperCase(), { font: 'scriptTitle', color: RUBRIC, fx: 'halo', align: 'center', letterSpacing: 2 });
      const small = K.text(this, 0, 0, name.toUpperCase().replace(/ /g, '\n'), { font: 'script', color: RUBRIC, fx: 'halo', align: 'center' });
      mark({ kind: 'region', mx, my, objs: [big, small], big, small });
    });
    // discovered landmarks
    A.places().forEach((p) => {
      if (!st.places[p.id]) return;
      const { x, y } = A.px(p.wx, p.wy);
      const dot = this.add.image(0, 0, this.textures.exists('ui/atlas/marker_place') ? 'ui/atlas/marker_place' : 'ui/icon_quest');
      const label = K.text(this, 0, 0, p.name, { font: 'script', color: INK, fx: 'halo', align: 'center' });
      mark({ kind: 'place', mx: x, my: y, objs: [dot, label], dot, label, tip: [p.name, this.tierLine(p.region, 'Landmark')], minZoom: 1 });
    });
    // bonfires: rested at (lit, can be travelled to) and merely seen (cold)
    this.ring = this.add.image(0, 0, 'ways/fire_pick').setVisible(false);
    this.uiL.add(this.ring);
    this.tweens.add({ targets: this.ring, scale: 1.2, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    (RR.Travel?.all() || []).forEach((f) => {
      if (!f.lit && (f.interior || !A.explored(f.wx, f.wy))) return;
      const { x, y } = A.px(f.wx, f.wy);
      mark({ kind: 'bonfire', fire: f, mx: x, my: y, oy: f.interior ? -8 : 0, objs: [this.add.image(0, 0, f.lit ? 'ways/fire_lit' : 'ways/fire_cold')],
        tip: [f.name, f.lit ? 'Click to travel here' : 'Rest here once to travel to it'] });
    });
    // where the tracked quest leads: {region, tx, ty} (a finished one points to whoever it is handed in to)
    let quests = [];
    try { quests = [RR.Quests?.current?.()].filter(Boolean); } catch (e) { quests = []; }
    quests.forEach((q) => {
      const t = q.target || RR.Quests?.get?.(q.id)?.target;
      if (!t || (t.region && !RR.regionOrigin(t.region))) return;
      const { wx, wy } = A.toWorld(t.region, t.tx ?? 0, t.ty ?? 0);
      const { x, y } = A.px(wx, wy);
      const img = this.add.image(0, 0, this.textures.exists('ui/atlas/marker_quest') ? 'ui/atlas/marker_quest' : 'ui/icon_quest');
      this.tweens.add({ targets: img, scale: 1.35, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      mark({ kind: 'quest', mx: x, my: y, objs: [img], tip: [q.title || q.id, q.objective || 'Quest'] });
    });
    // the wandering merchant (src/systems/world_events.js)
    const gs0 = RR.UIKit.gameScene(), outside = gs0?.scene.key === 'World' && gs0.player;
    if (outside) {
      const ped = gs0.peddler || null, ev = RR.WorldEvents?.active();
      const at = ped?.active ? ped : ev?.id === 'peddler' ? ev.at : null;
      if (at) { const { x, y } = A.px(at.x / RR.TILE - 0.5, at.y / RR.TILE - 0.5); mark({ kind: 'merchant', mx: x, my: y, objs: [this.add.image(0, 0, 'ui/atlas/marker_merchant')], tip: ['Vesk, a wandering merchant', 'Here for a few minutes'] }); }
    }
    // your camp (the old ruin until the rubble is cleared)
    if (RR.Camp) {
      const s = RR.Camp.site(), { x, y } = A.px(s.tx, s.ty), img = this.add.image(0, 0, 'ui/atlas/marker_place');
      const label = K.text(this, 0, 0, RR.Camp.built('clear') ? 'Your Camp' : 'Old Ruin', { font: 'script', color: INK, fx: 'halo', align: 'center' });
      mark({ kind: 'place', mx: x, my: y, objs: [img, label], dot: img, label, tip: [RR.Camp.built('clear') ? 'Your Camp' : 'The Old Ruin', RR.Camp.built('clear') ? 'Rest, store and build here' : 'Someone could make a home of this'], minZoom: 1 });
    }
    // the player
    const me = this.playerPos(), wx = me && (me.x - A.M) / A.S * RR.TILE, wy = me && (me.y - A.M) / A.S * RR.TILE;
    this.route = me ? RR.Route.toQuest(wx, wy).map((p) => A.px(p.wx, p.wy)) : [];
    this.buildPin();
    if (me) {
      const key = this.textures.exists('ui/atlas/marker_player') ? 'ui/atlas/marker_player' : 'ui/icon_player';
      const img = this.add.image(0, 0, key).setOrigin(0.5, 1);
      this.tweens.add({ targets: img, alpha: 0.45, duration: 480, yoyo: true, repeat: -1 });
      const gs = RR.UIKit.gameScene(), away = gs && gs.scene.key !== 'World';
      mark({ kind: 'player', mx: me.x, my: me.y + 1, objs: [img], tip: ['You', away ? 'Last seen here' : 'are here'] });
    }
  }

  tierLine(region, fallback) {
    const tier = RR.AtlasMap.tierOf(region), name = RR.regions[region]?.name;
    return tier ? `${name || fallback || ''}  -  Tier ${tier}`.trim() : (fallback || name || '');
  }

  buildOverlay() {
    const K = RR.UIKit, C = K.colors, W = RR.VIEW_W, H = RR.VIEW_H;
    // hints (bottom right): one small, quiet line of keys and what they do
    const hints = this.add.container(0, 0).setAlpha(0.8);
    let x = 0;
    [['Drag', 'pan'], ['Wheel', 'zoom'], ['RMB', 'pin'], ['T', 'travel'], ['H', 'standing'], [RR.Keys.label('atlas'), 'close']].forEach(([k, label]) => {
      const kt = K.text(this, x, 0, k, { font: 'small', color: C.goldHi, fx: 'outline' });
      const t = K.text(this, x + kt.width + 2, 0, label, { font: 'small', color: C.boneDim, fx: 'outline' });
      hints.add([kt, t]);
      x += kt.width + t.width + 7;
    });
    hints.setPosition(W - x - 2, H - 10);
    // region readout (bottom left) + zoom (top right)
    this.readout = this.add.container(6, H - 22); this.readStr = null;
    this.zoomText = K.text(this, W - 8, 6, '', { font: 'small', color: C.boneDim, fx: 'outline', align: 'right' });
    this.tip = this.add.container(0, 0).setVisible(false);
    this.uiL.add([hints, this.readout, this.zoomText, this.tip]);
    this.setReadout('');
  }

  setReadout(str) {
    if (this.readStr === str) return;
    const K = RR.UIKit;
    this.readStr = str;
    this.readout.removeAll(true);
    if (!str) return;
    const t = K.text(this, 6, 5, str, { color: K.colors.bone });
    this.readout.add([K.panel(this, 0, 0, t.width + 13, 18, { style: 'pill' }), t]);
  }

  // ------------------------------------------------------------ view
  zoomTo(i, sx = RR.VIEW_W / 2, sy = RR.VIEW_H / 2) {
    i = Math.max(0, Math.min(this.ZOOMS.length - 1, i));
    if (i === this.zi) return;
    const z0 = this.ZOOMS[this.zi], z1 = this.ZOOMS[i];
    const mx = this.cx + (sx - RR.VIEW_W / 2) / z0, my = this.cy + (sy - RR.VIEW_H / 2) / z0;
    this.cx = mx - (sx - RR.VIEW_W / 2) / z1; this.cy = my - (sy - RR.VIEW_H / 2) / z1;
    this.zi = i;
    RR.bus.emit('ui:click', {});
    this.applyView(true);
    this.hideTip();
  }

  applyView(force) {
    const z = this.ZOOMS[this.zi], W = RR.VIEW_W, H = RR.VIEW_H, mw = this.map.W, mh = this.map.H;
    const clamp = (v, size, view) => (size * z <= view ? size / 2 : Math.max(view / 2 / z - 16, Math.min(size - view / 2 / z + 16, v)));
    this.cx = clamp(this.cx, mw, W); this.cy = clamp(this.cy, mh, H);
    const cx = Math.round(this.cx * z) / z, cy = Math.round(this.cy * z) / z;
    if (!force && cx === this.vx && cy === this.vy) return;
    this.vx = cx; this.vy = cy;
    this.mapCam.setZoom(z).centerOn(cx, cy);
    this.full.setVisible(z >= 1); this.half.setVisible(z < 1);
    this.zoomText.setText(z < 1 ? `x1/${Math.round(1 / z)}` : `x${z}`);
    this.drawRoute(cx, cy, z);
    this.marks.forEach((m) => {
      const sx = Math.round((m.mx - cx) * z + W / 2), sy = Math.round((m.my - cy) * z + H / 2) + (m.oy || 0);
      const on = sx > -80 && sy > -30 && sx < W + 80 && sy < H + 30 && z >= (m.minZoom || 0);
      m.sx = sx; m.sy = sy; m.on = on;
      if (m.kind === 'region') {
        m.big.setVisible(on && z >= 1).setPosition(sx, sy - 7);
        m.small.setVisible(on && z < 1).setPosition(sx, sy - 4);
      } else if (m.kind === 'place') {
        m.dot.setVisible(on).setPosition(sx, sy);
        m.label.setVisible(on).setPosition(sx, sy + 4);
      } else m.objs.forEach((o) => o.setVisible(on).setPosition(sx, sy));
    });
    const on = !!this.pick?.on;
    this.ring.setVisible(on);
    if (on) this.ring.setPosition(this.pick.sx, this.pick.sy);
  }

  // Small red dashes along the route: 4 px on, 3 px off, measured along the line so they keep their place while panning.
  // The pin's route is drawn the same way in gold.
  drawRoute(cx, cy, z) {
    this.routeG.clear();
    this.dashes(this.pinRoute || [], 0xe0b040, cx, cy, z);
    this.dashes(this.route, 0xd01818, cx, cy, z);
  }
  dashes(route, color, cx, cy, z) {
    const g = this.routeG, W = RR.VIEW_W, H = RR.VIEW_H, w = z >= 2 ? 2 : 1;
    if (!route.length) return;
    g.fillStyle(color, 1);
    let run = 0;
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i], len = Math.hypot(b.x - a.x, b.y - a.y) * z, n = Math.max(1, Math.ceil(len));
      for (let k = 0; k < n; k++) {
        const t = k / n, at = run + len * t;
        if (at % (7 * w) >= 4 * w) continue;
        const x = Math.round((a.x + (b.x - a.x) * t - cx) * z + W / 2), y = Math.round((a.y + (b.y - a.y) * t - cy) * z + H / 2);
        if (x > -2 && y > -2 && x < W && y < H) g.fillRect(x, y, w, w);
      }
      run += len;
    }
  }

  // The player's own pin (right click) and the gold line to it.
  buildPin() {
    const A = RR.AtlasMap, pin = A.state().pin, me = this.playerPos();
    this.marks = this.marks.filter((m) => { if (m.kind !== 'pin') return true; m.objs.forEach((o) => o.destroy()); return false; });
    this.pinRoute = me ? RR.Route.toPin((me.x - A.M) / A.S * RR.TILE, (me.y - A.M) / A.S * RR.TILE).map((p) => A.px(p.wx, p.wy)) : [];
    if (!A.state().pin) return;
    const { x, y } = A.px(pin.wx, pin.wy), key = this.textures.exists('ui/atlas/marker_pin') ? 'ui/atlas/marker_pin' : 'ui/icon_quest';
    const img = this.add.image(0, 0, key).setOrigin(0.5, 1);
    this.uiL.add(img);
    this.marks.push({ kind: 'pin', mx: x, my: y, objs: [img], tip: ['Your pin', 'Right click it to take it away'] });
  }

  // Right click: put the pin there, or take it away when clicking on it.
  togglePin(sx, sy) {
    const A = RR.AtlasMap, st = A.state(), z = this.ZOOMS[this.zi], old = this.marks.find((m) => m.kind === 'pin');
    if (old && Math.hypot(old.sx - sx, old.sy - 5 - sy) < 9) st.pin = null;
    else {
      const mx = this.vx + (sx - RR.VIEW_W / 2) / z, my = this.vy + (sy - RR.VIEW_H / 2) / z;
      const wx = (mx - A.M) / A.S - 0.5, wy = (my - A.M) / A.S - 0.5, n = RR.Realm.SIZE;
      if (wx < 0 || wy < 0 || wx >= n || wy >= n) return;
      st.pin = { wx, wy };
    }
    RR.bus.emit('ui:click', {});
    this.buildPin();
    this.applyView(true);
  }

  // ------------------------------------------------------------ fast travel
  fireNear(sx, sy) {
    let best = null, bd = 10;
    this.marks.forEach((m) => { if (!m.fire || !m.on) return; const d = Math.hypot(m.sx - sx, m.sy - sy); if (d < bd) { bd = d; best = m; } });
    return best;
  }
  cycle(d) {
    const lit = this.marks.filter((m) => m.fire?.lit);
    if (!lit.length) { this.setReadout('Rest at a bonfire first. Then you can travel back to it.'); return; }
    const i = lit.indexOf(this.pick), m = lit[i < 0 ? (d > 0 ? 0 : lit.length - 1) : (i + d + lit.length) % lit.length];
    this.cx = m.mx; this.cy = m.my;
    this.select(m);
  }
  select(m) {
    const K = RR.UIKit, C = K.colors;
    if (!m && !this.pick) return;
    this.pick = m;
    this.hideTip();
    this.panel?.destroy(); this.panel = null; this.buttons = [];
    RR.bus.emit('ui:click', {});
    this.applyView(true);
    if (!m) return;
    const c = RR.Travel.check(m.fire.id), gold = RR.Inventory?.gold || 0, w = 148, P = this.panel = this.add.container(RR.VIEW_W - w - 8, 24);
    const title = K.text(this, 10, 9, m.fire.name, { color: C.goldHi, maxWidth: w - 20 });
    const sub = K.text(this, 10, 11 + title.height, m.fire.sub.toUpperCase(), { font: 'small', color: C.muted });
    const parts = [title, sub];
    let y = sub.y + 12;
    if (m.fire.lit) {
      const cost = K.text(this, 10, y, `Cost: ${c.cost}`, { color: gold >= c.cost ? C.bone : C.danger });
      parts.push(cost, this.add.image(10 + cost.width + 8, y + 4, 'ui/icon_coin'), K.text(this, w - 10, y + 1, `YOU HAVE ${gold}`, { font: 'small', color: C.muted, align: 'right' }));
      y += 14;
    }
    if (c.reason) { const t = K.text(this, 10, y, c.reason, { color: 0xc88040, maxWidth: w - 20 }); parts.push(t); y += t.height + 5; }
    const button = (x, label, onPress, main) => {
      const bg = K.panel(this, x, y, 60, 18, { style: 'pill' }), t = K.text(this, x + 30, y + 5, label, { align: 'center' });
      this.buttons.push({ x: P.x + x, y: P.y + y, t, onPress, main });
      parts.push(bg, t);
    };
    if (c.ok) button(10, 'Travel', () => this.travel(), true);
    button(c.ok ? 78 : 44, c.ok ? 'Cancel' : 'Close', () => this.select(null), false);
    P.add([K.panel(this, 0, 0, w, y + 27), ...parts]);
    P.box = { w, h: y + 27 };
    this.uiL.add(P);
    this.paintButtons(-1, -1);
  }
  travel() { if (this.pick && RR.Travel.check(this.pick.fire.id).ok) RR.Travel.go(this.pick.fire.id); } // closes the atlas
  overPanel(x, y) { const P = this.panel; return !!P && x >= P.x && y >= P.y && x < P.x + P.box.w && y < P.y + P.box.h; }
  buttonAt(x, y) { return this.buttons.find((b) => x >= b.x && y >= b.y && x < b.x + 60 && y < b.y + 18); }
  clickPanel(x, y) { const b = this.buttonAt(x, y); if (b) { RR.UIKit.setCursor('default'); b.onPress(); } }
  paintButtons(x, y) {
    const K = RR.UIKit, hot = this.buttonAt(x, y);
    this.buttons.forEach((b) => b.t.setTextColor(b === hot ? K.colors.goldHi : b.main ? K.colors.gold : K.colors.boneDim));
    K.setCursor(hot ? 'hand' : 'default');
  }
  handleEsc() { if (!this.pick) return false; this.select(null); return true; }

  // ------------------------------------------------------------ faction standing: ink on the parchment (no panel), fixed in the bottom
  // right corner of the screen on the overlay camera, so it stays crisp and in view at every zoom. H hides it.
  buildStanding() {
    const K = RR.UIKit, C = K.colors, A = RR.AtlasMap, ids = Object.keys(RR.Rep ? RR.FACTIONS : {}), INK = C.parchmentInk, RUBRIC = 0x8a2a18;
    const w = 124, h = ids.length * 25 + 16;
    // An inset printed on the sheet, like the legend of a real map: a lighter panel of the same paper with an inked
    // double rule, in the bottom left corner inside the border. It stays put and sharp while the map moves and zooms.
    this.standing = this.add.container(20, RR.VIEW_H - h - 20);
    this.uiL.add(this.standing);
    this.standing.box = { w, h };
    const g = this.add.graphics(), bx = -7, by = -6, bw = w + 10, bh = h + 9;
    g.fillStyle(0x000000, 0.12).fillRect(bx + 2, by + 2, bw, bh); // it sits a hair above the sheet
    g.fillStyle(0xe6d6ae, 1).fillRect(bx, by, bw, bh);
    g.lineStyle(1, INK, 0.9).strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    g.lineStyle(1, INK, 0.45).strokeRect(bx + 2.5, by + 2.5, bw - 5, bh - 5);
    [[bx + 2, by + 2], [bx + bw - 5, by + 2], [bx + 2, by + bh - 5], [bx + bw - 5, by + bh - 5]].forEach(([x, y]) => g.fillStyle(RUBRIC, 1).fillRect(x, y, 3, 3)); // red corner stops
    this.standing.add(g);
    this.standing.add(K.text(this, 0, 0, 'STANDING', { font: 'script', color: RUBRIC, fx: 'halo', letterSpacing: 1 }));
    ids.forEach((id, i) => {
      const f = RR.FACTIONS[id], t = RR.Rep.tierInfo(id), v = RR.Rep.get(id), y = 14 + i * 25, x0 = 20, bw = 100;
      const bar = this.add.graphics(), mid = x0 + bw / 2, len = Math.round(Math.abs(v) / 100 * (bw / 2));
      bar.fillStyle(INK, 0.35).fillRect(x0, y + 20, bw, 1).fillStyle(INK, 1).fillRect(mid, y + 18, 1, 4); // a ruled line and its middle
      bar.fillStyle(t.color, 1).fillRect(v < 0 ? mid - len : mid, y + 19, len, 2);
      this.standing.add([this.add.image(8, y + 9, f.crest).setAlpha(0.9), K.text(this, x0, y, f.name, { font: 'script', color: INK, fx: 'halo' }),
        K.text(this, x0, y + 11, t.name, { font: 'small', color: INK }), bar]);
    });
    this.standing.setVisible(ids.length > 0 && !RR.AtlasScene.hideStanding);
  }
  toggleStanding() {
    RR.AtlasScene.hideStanding = !RR.AtlasScene.hideStanding;
    this.standing.setVisible(!RR.AtlasScene.hideStanding);
    this.hideTip();
    RR.bus.emit('ui:click', {});
  }
  // The faction row under the cursor, shaped like a map mark so showTip can draw it.
  standingAt(sx, sy) {
    const S = this.standing, ids = Object.keys(RR.FACTIONS || {}), mx = sx, my = sy, i = Math.floor((my - S.y - 14) / 25);
    if (!S.visible || mx < S.x || mx >= S.x + S.box.w || my < S.y + 12 || my >= S.y + S.box.h) return null;
    const id = ids[Math.max(0, Math.min(ids.length - 1, i))], pct = Math.round((RR.Rep.tierInfo(id).price - 1) * 100);
    this.repTips = this.repTips || {};
    return this.repTips[id] = this.repTips[id] || { kind: 'faction', tip: [`${RR.FACTIONS[id].name}: ${RR.Rep.get(id)}`, `${RR.FACTIONS[id].about} ${pct ? `Their prices: ${pct > 0 ? '+' : ''}${pct}%.` : ''}`.trim()] };
  }

  // ------------------------------------------------------------ hover tooltips
  hover(sx, sy) {
    const A = RR.AtlasMap, z = this.ZOOMS[this.zi];
    const row = this.standingAt(sx, sy);
    if (row) { this.showTip(row, sx, sy); this.setReadout(''); return; }
    let best = null, bd = 8;
    this.marks.forEach((m) => {
      if (!m.on || !m.tip) return;
      const d = Math.hypot(m.sx - sx, m.sy - (m.kind === 'player' ? sy + 4 : sy));
      if (d < bd) { bd = d; best = m; }
    });
    if (best) this.showTip(best, sx, sy); else this.hideTip();
    // region readout under the cursor
    const mx = (sx - RR.VIEW_W / 2) / z + this.cx, my = (sy - RR.VIEW_H / 2) / z + this.cy;
    const tx = Math.floor((mx - A.M) / A.S), ty = Math.floor((my - A.M) / A.S);
    const id = RR.Realm.ownerAt(tx, ty);
    if (!id) this.setReadout('');
    else if (RR.Realm.isSea(tx, ty) && id !== 'drowned_city') this.setReadout('The Grey Sea');
    else if (A.state().visited[id]) this.setReadout(this.tierLine(id, RR.regions[id]?.name));
    else this.setReadout(A.explored(tx, ty) ? 'Uncharted' : 'Unexplored');
  }

  showTip(m, sx, sy) {
    if (this.tipFor === m) return;
    const K = RR.UIKit, C = K.colors;
    this.tipFor = m;
    this.tip.removeAll(true);
    const t1 = K.text(this, 6, 4, m.tip[0], { color: m.kind === 'quest' ? C.goldHi : C.bone });
    const t2 = m.tip[1] ? K.text(this, 6, 15, m.tip[1], { font: 'small', color: C.muted, maxWidth: 160 }) : null;
    const w = Math.max(t1.width, t2 ? t2.width : 0) + 12, h = t2 ? 15 + t2.height + 4 : 16;
    this.tip.add([K.panel(this, 0, 0, w, h, { style: 'pill' }), t1]);
    if (t2) this.tip.add(t2);
    this.tip.setPosition(Math.min(RR.VIEW_W - w - 2, Math.max(2, Math.round(sx + 8))), Math.min(RR.VIEW_H - h - 26, Math.max(2, Math.round(sy - h - 4))));
    this.tip.setVisible(true);
    RR.bus.emit('ui:hover', {});
  }

  hideTip() { this.tipFor = null; this.tip.setVisible(false); }

  update(time, delta) {
    const k = this.keys, z = this.ZOOMS[this.zi];
    const arrows = !this.pick; // with a bonfire picked, the arrows step through the fires
    const dx = (k.D.isDown || (arrows && k.RIGHT.isDown) ? 1 : 0) - (k.A.isDown || (arrows && k.LEFT.isDown) ? 1 : 0);
    const dy = (k.S.isDown || (arrows && k.DOWN.isDown) ? 1 : 0) - (k.W.isDown || (arrows && k.UP.isDown) ? 1 : 0);
    if (dx || dy) {
      const v = (260 / z) * (delta / 1000);
      this.cx += dx * v; this.cy += dy * v;
      this.applyView();
      this.hideTip();
    }
  }
});
