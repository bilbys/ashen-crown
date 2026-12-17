// Atlas (M): the old, burnt, hand-inked map of Arnhollow, drawn from the region tiles by RR.AtlasMap (src/ui/atlas.js).
// Three cameras: the table (static), the map sheet (pans and zooms) and the overlay (names, markers, hints),
// so names and markers stay crisp at every zoom. Opened with RR.openScreen('Atlas') by the HUD; M / Esc close it there.
RR.AtlasScene = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('Atlas'); }

  create() {
    const K = RR.UIKit, A = RR.AtlasMap, W = RR.VIEW_W, H = RR.VIEW_H;
    K.init(this);
    this.map = A.build(this);
    this.ZOOMS = [0.5, 1, 2, 3];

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

    this.buildMarks();
    this.buildOverlay();

    // start on the player (or the middle of the sheet), at 1:1
    const me = this.playerPos();
    this.zi = 1;
    this.cx = me ? me.x : this.map.W / 2; this.cy = me ? me.y : this.map.H / 2;
    this.applyView(true);

    // ---- input: drag, wheel, keys
    this.drag = null;
    this.input.on('pointerdown', (p) => { this.drag = { x: p.x, y: p.y, cx: this.cx, cy: this.cy, moved: false }; });
    this.input.on('pointerup', () => { if (this.drag) K.setCursor('default'); this.drag = null; });
    this.input.on('pointermove', (p) => {
      if (this.drag && p.isDown) {
        const z = this.ZOOMS[this.zi];
        if (Math.abs(p.x - this.drag.x) + Math.abs(p.y - this.drag.y) > 2) { this.drag.moved = true; K.setCursor('hand'); this.hideTip(); }
        this.cx = this.drag.cx - (p.x - this.drag.x) / z; this.cy = this.drag.cy - (p.y - this.drag.y) / z;
        this.applyView();
      } else this.hover(p.x, p.y);
    });
    this.input.on('wheel', (p, over, dx, dy) => this.zoomTo(this.zi + (dy > 0 ? -1 : 1), p.x, p.y));
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    this.input.keyboard.on('keydown', (e) => {
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') this.zoomTo(this.zi + 1);
      else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') this.zoomTo(this.zi - 1);
      // Lead: I/Tab (inventory) and J/L (quest book) swap the atlas for that screen.
      else if (e.code === 'KeyI' || e.code === 'Tab' || e.code === 'KeyJ' || e.code === 'KeyL') {
        const next = (e.code === 'KeyJ' || e.code === 'KeyL') ? 'QuestBook' : 'Inventory';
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
    const K = RR.UIKit, A = RR.AtlasMap, st = A.state(), { regionW, regionH, layout } = RR.WORLD;
    const RUBRIC = 0x8a2a18, INK = K.colors.parchmentInk;
    this.marks = [];
    const mark = (o) => { this.marks.push(o); (o.objs || []).forEach((g) => this.uiL.add(g)); return o; };
    // region names: once visited
    layout.forEach((row, ry) => row.forEach((id, rx) => {
      if (!id || !st.visited[id] || !RR.regions[id]) return;
      const name = RR.regions[id].name || id;
      const mx = A.M + (rx + 0.5) * regionW * A.S, my = A.M + (ry + 0.36) * regionH * A.S;
      const big = K.text(this, 0, 0, name.toUpperCase(), { font: 'scriptTitle', color: RUBRIC, fx: 'halo', align: 'center', letterSpacing: 2 });
      const small = K.text(this, 0, 0, name.toUpperCase().replace(/ /g, '\n'), { font: 'script', color: RUBRIC, fx: 'halo', align: 'center' });
      mark({ kind: 'region', mx, my, objs: [big, small], big, small });
    }));
    // discovered landmarks
    A.places().forEach((p) => {
      if (!st.places[p.id]) return;
      const { x, y } = A.px(p.wx, p.wy);
      const dot = this.add.image(0, 0, this.textures.exists('ui/atlas/marker_place') ? 'ui/atlas/marker_place' : 'ui/icon_quest');
      const label = K.text(this, 0, 0, p.name, { font: 'script', color: INK, fx: 'halo', align: 'center' });
      mark({ kind: 'place', mx: x, my: y, objs: [dot, label], dot, label, tip: [p.name, this.tierLine(p.region, 'Landmark')], minZoom: 1 });
    });
    // discovered bonfires
    A.bonfires(this.map.rows).forEach((b) => {
      const { x, y } = A.px(b.wx, b.wy);
      const region = RR.regionAt(b.wx * RR.TILE, b.wy * RR.TILE);
      mark({ kind: 'bonfire', mx: x, my: y, objs: [this.add.image(0, 0, 'ui/icon_bonfire')], tip: ['Bonfire', this.tierLine(region, RR.regions[region]?.name)] });
    });
    // tracked quest targets: {region, tx, ty}
    let quests = [];
    try { quests = RR.Quests?.tracked?.() || []; } catch (e) { quests = []; }
    quests.forEach((q) => {
      const t = q.target || RR.Quests?.get?.(q.id)?.target;
      if (!t || q.done || (t.region && !A.regionPos(t.region))) return;
      const { wx, wy } = A.toWorld(t.region, t.tx ?? 0, t.ty ?? 0);
      const { x, y } = A.px(wx, wy);
      const img = this.add.image(0, 0, this.textures.exists('ui/atlas/marker_quest') ? 'ui/atlas/marker_quest' : 'ui/icon_quest');
      this.tweens.add({ targets: img, scale: 1.35, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      mark({ kind: 'quest', mx: x, my: y, objs: [img], tip: [q.title || q.id, q.objective || 'Quest'] });
    });
    // the player
    const me = this.playerPos();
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
    // hint plate (bottom right)
    const hints = this.add.container(0, 0);
    let x = 0;
    [['Drag', 'Pan'], ['Wheel', 'Zoom'], ['M', 'Close']].forEach(([k, label]) => {
      const cap = K.keycap(this, x, 0, k);
      const t = K.text(this, x + cap.w + 3, 3, label, { font: 'small', color: C.boneDim, fx: 'outline' });
      hints.add([cap, t]);
      x += cap.w + t.width + 9;
    });
    const plateW = x + 4;
    const plate = K.panel(this, W - plateW - 10, H - 22, plateW + 6, 18, { style: 'pill' });
    hints.setPosition(W - plateW - 6, H - 19);
    // region readout (bottom left) + zoom (top right)
    this.readout = this.add.container(6, H - 22); this.readStr = null;
    this.zoomText = K.text(this, W - 8, 6, '', { font: 'small', color: C.boneDim, fx: 'outline', align: 'right' });
    this.tip = this.add.container(0, 0).setVisible(false);
    this.uiL.add([plate, hints, this.readout, this.zoomText, this.tip]);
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
    this.zoomText.setText(z < 1 ? 'x1/2' : `x${z}`);
    this.marks.forEach((m) => {
      const sx = Math.round((m.mx - cx) * z + W / 2), sy = Math.round((m.my - cy) * z + H / 2);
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
  }

  // ------------------------------------------------------------ hover tooltips
  hover(sx, sy) {
    const A = RR.AtlasMap, z = this.ZOOMS[this.zi];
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
    const { regionW, regionH, layout } = RR.WORLD;
    const id = tx >= 0 && ty >= 0 ? layout[Math.floor(ty / regionH)]?.[Math.floor(tx / regionW)] : null;
    if (!id) this.setReadout(tx >= 0 && ty >= 0 && layout[Math.floor(ty / regionH)] && tx < layout[0].length * regionW ? 'The Wilds' : '');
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
    const dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (dx || dy) {
      const v = (260 / z) * (delta / 1000);
      this.cx += dx * v; this.cy += dy * v;
      this.applyView();
      this.hideTip();
    }
  }
});
