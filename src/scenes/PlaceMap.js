// PlaceMap: M away from the overworld. The map of the building, dungeon or realm you are in, made exactly like the Atlas
// (v0.39): the same burnt parchment and ink (RR.AtlasMap.place paints it with the Atlas painter), the same table, vignette,
// markers, script labels, zoom readout and hint line. Buildings are shown whole; other places are charted as you walk
// (RR.PlaceMap keeps the charted tiles). Drag to pan, wheel, +/- or WASD, M or Esc closes.
// Marks: you, the way out, bonfires, bosses still alive, and the people there (on charted ground only).
RR.PlaceMapScene = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('PlaceMap'); }

  create() {
    const K = RR.UIKit, PM = RR.PlaceMap, W = RR.VIEW_W, H = RR.VIEW_H;
    K.init(this);
    const gs = this.gs = K.gameScene(), pl = this.pl = PM.place(gs);
    this.bgL = this.add.layer(); this.mapL = this.add.layer(); this.uiL = this.add.layer();
    this.mapCam = this.cameras.add(0, 0, W, H);
    this.uiCam = this.cameras.add(0, 0, W, H);
    this.cameras.main.ignore([this.mapL, this.uiL]);
    this.mapCam.ignore([this.bgL, this.uiL]);
    this.uiCam.ignore([this.bgL, this.mapL]);
    this.cameras.main.setBackgroundColor('#120b07');
    if (this.textures.exists('ui/atlas/table')) this.bgL.add(this.add.tileSprite(0, 0, W, H, 'ui/atlas/table').setOrigin(0));
    if (!pl) { this.uiL.add(K.text(this, W / 2, H / 2, 'No map of this place', { color: K.colors.bone, align: 'center' })); return; }
    PM.reveal(gs);
    const rows = gs.world.rows, w = gs.world.width, h = gs.world.height, c = pl.whole ? null : PM.bits(pl.id, w, h);
    this.map = RR.AtlasMap.place(this, { id: pl.id, name: pl.name, rows, whole: pl.whole, seen: (x, y) => PM.seen(c, x, y) });
    this.seen = (x, y) => pl.whole || PM.seen(c, x, y);
    this.full = this.add.image(0, 0, this.map.key).setOrigin(0);
    this.half = this.add.image(0, 0, this.map.half).setOrigin(0).setScale(2);
    this.mapL.add([this.half, this.full]);
    this.uiL.add(this.add.image(0, 0, K.vignetteKey(this, [10, 5, 2], 90, 210)).setOrigin(0));
    this.buildMarks();
    this.buildOverlay();

    // zoom steps like the Atlas: zoomed out only when the sheet is bigger than the screen, then 1:1 and closer
    const fit = Math.min((W - 24) / this.map.W, (H - 24) / this.map.H);
    this.ZOOMS = [fit < 0.5 ? 1 / 3 : null, fit < 1 ? 0.5 : null, 1, 2, 3].filter(Boolean);
    this.zi = this.ZOOMS.indexOf(1);
    const me = this.marks.find((m) => m.kind === 'player');
    this.cx = me ? me.mx : this.map.W / 2; this.cy = me ? me.my : this.map.H / 2;
    this.applyView(true);

    this.drag = null;
    this.input.on('pointerdown', (p) => { this.drag = { x: p.x, y: p.y, cx: this.cx, cy: this.cy }; });
    this.input.on('pointerup', () => { this.drag = null; K.setCursor('default'); });
    this.input.on('pointermove', (p) => {
      if (!this.drag || !p.isDown) return;
      const z = this.ZOOMS[this.zi];
      if (Math.abs(p.x - this.drag.x) + Math.abs(p.y - this.drag.y) > 2) K.setCursor('hand');
      this.cx = this.drag.cx - (p.x - this.drag.x) / z; this.cy = this.drag.cy - (p.y - this.drag.y) / z;
      this.applyView();
    });
    this.input.on('wheel', (p, over, dx, dy) => this.zoomTo(this.zi + (dy > 0 ? -1 : 1), p.x, p.y));
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    this.input.keyboard.on('keydown', (e) => {
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') this.zoomTo(this.zi + 1);
      else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') this.zoomTo(this.zi - 1);
    });
    [this.cameras.main, this.mapCam, this.uiCam].forEach((cam) => cam.setAlpha(0));
    this.tweens.add({ targets: [this.cameras.main, this.mapCam, this.uiCam], alpha: 1, duration: 140, ease: 'Quad.easeOut' });
    this.events.once('shutdown', () => K.setCursor('default'));
  }

  update(time, delta) {
    if (!this.map || !this.keys) return;
    const k = this.keys, sp = 0.25 * delta / this.ZOOMS[this.zi];
    const dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0), dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (dx || dy) { this.cx += dx * sp; this.cy += dy * sp; this.applyView(); }
  }

  // map-texture px of a world position
  px(wx, wy) { const m = this.map; return { x: m.M + (wx / RR.TILE - m.ox) * m.S, y: m.M + (wy / RR.TILE - m.oy) * m.S }; }

  buildMarks() {
    const K = RR.UIKit, INK = K.colors.parchmentInk, gs = this.gs, T = RR.TILE, rows = gs.world.rows;
    this.marks = [];
    const mark = (o) => { this.marks.push(o); (o.objs || []).forEach((g) => this.uiL.add(g)); return o; };
    const named = (key, wx, wy, name, minZoom) => {
      const { x, y } = this.px(wx, wy), dot = this.add.image(0, 0, key);
      const label = K.text(this, 0, 0, name, { font: 'script', color: INK, fx: 'halo', align: 'center' });
      return mark({ kind: 'place', mx: x, my: y, objs: [dot, label], dot, label, minZoom });
    };
    // the way out and the bonfires (from the map), seen ones only
    let exit = false;
    rows.forEach((r, ty) => { for (let tx = 0; tx < r.length; tx++) {
      if (!this.seen(tx, ty)) continue;
      if (r[tx] === '<' && !exit) { exit = true; named('ui/atlas/marker_place', tx * T + 8, ty * T + 8, 'Way out', 0.5); }
      if (RR.LEGEND[r[tx]]?.spawn === 'bonfire') { const { x, y } = this.px(tx * T + 8, ty * T + 8); mark({ kind: 'fire', mx: x, my: y, objs: [this.add.image(0, 0, 'ways/fire_lit')] }); }
    } });
    // bosses still alive
    (gs.enemies?.getChildren() || []).forEach((e) => {
      if (!e.boss || e.dead || !e.active || !this.seen(Math.floor(e.x / T), Math.floor(e.y / T))) return;
      const { x, y } = this.px(e.x, e.y);
      mark({ kind: 'boss', mx: x, my: y, objs: [this.add.image(0, 0, this.textures.exists('ui/atlas/marker_boss') ? 'ui/atlas/marker_boss' : 'ui/icon_quest')] });
    });
    // people, by name, where you have been
    gs.children.list.forEach((o) => {
      if (!o.npcId || !o.active || o.visible === false || !this.seen(Math.floor(o.x / T), Math.floor(o.y / T))) return;
      named('ui/atlas/marker_place', o.x, o.y, RR.NPCS[o.npcId]?.name || '', 1).npc = o.npcId;
    });
    // you
    if (gs.player) {
      const { x, y } = this.px(gs.player.x, gs.player.y);
      const img = this.add.image(0, 0, this.textures.exists('ui/atlas/marker_player') ? 'ui/atlas/marker_player' : 'ui/icon_player').setOrigin(0.5, 1);
      this.tweens.add({ targets: img, alpha: 0.45, duration: 480, yoyo: true, repeat: -1 });
      mark({ kind: 'player', mx: x, my: y + 1, objs: [img] });
    }
  }

  buildOverlay() {
    const K = RR.UIKit, C = K.colors, W = RR.VIEW_W, H = RR.VIEW_H;
    const hints = this.add.container(0, 0).setAlpha(0.8);
    let x = 0;
    [['Drag', 'pan'], ['Wheel', 'zoom'], [RR.Keys.label('atlas'), 'close']].forEach(([k, label]) => {
      const kt = K.text(this, x, 0, k, { font: 'small', color: C.goldHi, fx: 'outline' });
      const t = K.text(this, x + kt.width + 2, 0, label, { font: 'small', color: C.boneDim, fx: 'outline' });
      hints.add([kt, t]);
      x += kt.width + t.width + 7;
    });
    hints.setPosition(W - x - 2, H - 10);
    this.zoomText = K.text(this, W - 8, 6, '', { font: 'small', color: C.boneDim, fx: 'outline', align: 'right' });
    this.uiL.add([hints, this.zoomText]);
  }

  zoomTo(i, sx = RR.VIEW_W / 2, sy = RR.VIEW_H / 2) {
    i = Math.max(0, Math.min(this.ZOOMS.length - 1, i));
    if (i === this.zi) return;
    const z0 = this.ZOOMS[this.zi], z1 = this.ZOOMS[i];
    const mx = this.cx + (sx - RR.VIEW_W / 2) / z0, my = this.cy + (sy - RR.VIEW_H / 2) / z0;
    this.cx = mx - (sx - RR.VIEW_W / 2) / z1; this.cy = my - (sy - RR.VIEW_H / 2) / z1;
    this.zi = i;
    RR.bus.emit('ui:click', {});
    this.applyView(true);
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
    this.marks.forEach((m) => {
      const sx = Math.round((m.mx - cx) * z + W / 2), sy = Math.round((m.my - cy) * z + H / 2);
      const on = sx > -80 && sy > -30 && sx < W + 80 && sy < H + 30 && z >= (m.minZoom || 0);
      if (m.kind === 'place') { m.dot.setVisible(on).setPosition(sx, sy); m.label.setVisible(on).setPosition(sx, sy + 4); }
      else m.objs.forEach((o) => o.setVisible(on).setPosition(sx, sy));
    });
  }
});
