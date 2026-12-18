// PlaceMap: M away from the overworld. An inked sheet of the building, dungeon or realm you are in (data: RR.PlaceMap).
// Drag to pan, wheel or +/- to zoom, M or Esc closes. Marks: you, the way out, bonfires, bosses still alive, people.
RR.PlaceMapScene = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('PlaceMap'); }

  create() {
    const K = RR.UIKit, C = K.colors, PM = RR.PlaceMap, W = RR.VIEW_W, H = RR.VIEW_H;
    K.init(this);
    const gs = this.gs = K.gameScene(), pl = this.pl = PM.place(gs);
    this.cameras.main.setBackgroundColor('#120b07');
    this.bg = this.textures.exists('ui/atlas/table') ? this.add.tileSprite(0, 0, W, H, 'ui/atlas/table').setOrigin(0) : this.add.rectangle(0, 0, W, H, 0x120b07).setOrigin(0);
    if (!pl) { this.add.text(W / 2, H / 2, 'No map of this place', {}).setOrigin(0.5); return; }
    PM.reveal(gs);
    const rows = gs.world.rows, w = gs.world.width, h = gs.world.height;
    const P = this.P = Math.max(1, Math.min(4, Math.floor(4096 / Math.max(w, h)))); // texture px per tile
    this.drawSheet(rows, w, h, pl);

    // view: fit the sheet, centred on you
    const fit = Math.min((W - 40) / this.sheetW, (H - 56) / this.sheetH, 8 / P);
    this.ZOOMS = [fit, fit * 1.6, fit * 2.6, fit * 4].filter((z, i) => i === 0 || z * P <= 12);
    this.zi = 0;
    const p = gs.player, me = p ? this.at(p.x, p.y) : [this.sheetW / 2, this.sheetH / 2];
    this.cx = me[0]; this.cy = me[1];
    this.mapCam = this.cameras.add(0, 0, W, H); // the table stays on the main camera, unzoomed
    this.mapObjs = [this.sheet, this.markG];

    // title and hints, on their own camera so they stay put
    const ui = this.add.layer();
    const title = K.text(this, W / 2, 6, pl.name, { font: 'script', color: C.goldHi, align: 'center', fx: 'outline' });
    const hint = K.text(this, W - 6, H - 11, 'DRAG PAN  WHEEL ZOOM  ' + RR.Keys.label('atlas') + ' CLOSE', { font: 'small', color: C.muted, align: 'right', fx: 'outline' });
    ui.add([title, hint]);
    if (!pl.whole) ui.add(K.text(this, 6, H - 11, 'CHARTED AS YOU WALK', { font: 'small', color: C.muted, fx: 'outline' }));
    this.uiCam = this.cameras.add(0, 0, W, H);
    this.uiCam.ignore([this.bg, ...this.mapObjs]);
    this.mapCam.ignore([this.bg, ui]);
    this.cameras.main.ignore([ui, ...this.mapObjs]);
    this.applyView();

    this.input.on('pointerdown', (q) => { this.drag = { x: q.x, y: q.y, cx: this.cx, cy: this.cy }; });
    this.input.on('pointerup', () => { this.drag = null; });
    this.input.on('pointermove', (q) => {
      if (!this.drag || !q.isDown) return;
      const z = this.ZOOMS[this.zi];
      this.cx = this.drag.cx - (q.x - this.drag.x) / z; this.cy = this.drag.cy - (q.y - this.drag.y) / z;
      this.applyView();
    });
    this.input.on('wheel', (q, o, dx, dy) => this.zoomTo(this.zi + (dy > 0 ? -1 : 1)));
    this.input.keyboard.on('keydown', (e) => {
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') this.zoomTo(this.zi + 1);
      else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') this.zoomTo(this.zi - 1);
    });
  }

  zoomTo(i) {
    const n = Phaser.Math.Clamp(i, 0, this.ZOOMS.length - 1);
    if (n === this.zi) return;
    this.zi = n; this.applyView();
    RR.bus.emit('ui:click', {});
  }
  applyView() {
    const z = this.ZOOMS[this.zi], cam = this.mapCam, sw = this.sheetW, sh = this.sheetH;
    const vw = RR.VIEW_W / z, vh = RR.VIEW_H / z;
    // keep the sheet on screen; small sheets sit in the middle
    this.cx = sw <= vw ? sw / 2 : Phaser.Math.Clamp(this.cx, vw / 2 - 12, sw - vw / 2 + 12);
    this.cy = sh <= vh ? sh / 2 : Phaser.Math.Clamp(this.cy, vh / 2 - 20, sh - vh / 2 + 20);
    cam.setZoom(z).centerOn(this.cx, this.cy);
    cam.roundPixels = true;
    if (this.markG) this.drawMarks();
  }

  // The sheet: paper, the charted floor, inked walls where they meet the floor, water and lava washes, then the marks.
  drawSheet(rows, w, h, pl) {
    const PM = RR.PlaceMap, P = this.P, c = pl.whole ? null : PM.bits(pl.id, w, h), key = 'placemap_sheet';
    const seen = (x, y) => (pl.whole ? x >= 0 && y >= 0 && x < w && y < h : PM.seen(c, x, y));
    const kinds = rows.map((r) => Array.from({ length: w }, (_, x) => PM.kind(r[x])));
    const k = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? kinds[y][x] : null);
    // the sheet covers the walkable part of the map (and a rim), not the rock around it
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (kinds[y][x] === 'floor' || kinds[y][x] === 'water' || kinds[y][x] === 'lava') { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 < x0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w - 1, x1 + 2); y1 = Math.min(h - 1, y1 + 2);
    this.box = { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    const M = 6 * P, cw = this.box.w * P + 2 * M, ch = this.box.h * P + 2 * M;
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.createCanvas(key, cw, ch), g = tex.getContext(), img = g.createImageData(cw, ch), d = img.data;
    const put = (px, py, [r, gg, b]) => { const o = (py * cw + px) * 4; d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255; };
    const hash = (x, y) => { let q = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967295; };
    for (let py = 0; py < ch; py++) for (let px = 0; px < cw; px++) { const n = hash(px >> 1, py >> 1) * 10; put(px, py, [206 + n, 186 + n, 140 + n * 0.8]); }
    const COL = { floor: [236, 222, 184], water: [120, 150, 166], lava: [190, 86, 40], void: [196, 214, 226] };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!seen(x, y)) continue;
      let kind = kinds[y][x];
      if (kind === 'wall') {
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => { const o = k(x + dx, y + dy); return o && o !== 'wall'; });
        if (!edge) continue;
      }
      for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) {
        const px = M + (x - x0) * P + i, py = M + (y - y0) * P + j;
        if (kind === 'wall') put(px, py, [52, 36, 22]);
        else if (kind && COL[kind]) put(px, py, (i + j) % 4 === 0 && kind === 'water' ? [98, 128, 146] : COL[kind]);
      }
    }
    g.putImageData(img, 0, 0);
    // a double ink rule around the sheet
    g.strokeStyle = 'rgba(42,28,16,0.9)'; g.lineWidth = 1; g.strokeRect(1.5, 1.5, cw - 3, ch - 3);
    g.strokeStyle = 'rgba(42,28,16,0.4)'; g.strokeRect(4.5, 4.5, cw - 9, ch - 9);
    tex.refresh();
    this.sheetW = cw; this.sheetH = ch;
    this.sheet = this.add.image(0, 0, key).setOrigin(0);

    // marks
    const T = RR.TILE, at = (wx, wy) => [M + (wx / T - x0) * P, M + (wy / T - y0) * P], gs = this.gs, marks = this.marks = [];
    rows.forEach((r, y) => { for (let x = 0; x < w; x++) {
      if (!seen(x, y)) continue;
      if (r[x] === '<') marks.push({ at: at(x * T + 8, y * T + 8), kind: 'exit' });
      if (RR.LEGEND[r[x]]?.spawn === 'bonfire') marks.push({ at: at(x * T + 8, y * T + 8), kind: 'fire' });
    } });
    (gs.enemies?.getChildren() || []).forEach((e) => {
      if (!e.boss || e.dead || !e.active || !seen(Math.floor(e.x / T), Math.floor(e.y / T))) return;
      marks.push({ at: at(e.x, e.y), kind: 'boss' });
    });
    gs.children.list.forEach((o) => { if (o.npcId && o.active && o.visible !== false && seen(Math.floor(o.x / T), Math.floor(o.y / T))) marks.push({ at: at(o.x, o.y), kind: 'npc' }); });
    if (gs.player) marks.push({ at: at(gs.player.x, gs.player.y), kind: 'you' });
    this.markG = this.add.graphics();
    this.at = at;
  }

  // Marks keep their size on screen at every zoom.
  drawMarks() {
    const g = this.markG.clear(), s = 1 / this.ZOOMS[this.zi], INK = 0x2a1c10;
    const dot = (x, y, r, col) => { g.fillStyle(INK, 1).fillCircle(x, y, (r + 1) * s); g.fillStyle(col, 1).fillCircle(x, y, r * s); };
    this.marks.forEach(({ at: [x, y], kind }) => {
      if (kind === 'exit') { const r = 3.5 * s; g.fillStyle(INK, 1).fillTriangle(x - r - s, y + r + s, x + r + s, y + r + s, x, y - r - 2 * s); g.fillStyle(0x3a9a5a, 1).fillTriangle(x - r, y + r, x + r, y + r, x, y - r); }
      else if (kind === 'fire') dot(x, y, 2.5, 0xf0a030);
      else if (kind === 'boss') { dot(x, y, 3.5, 0x8a2a18); g.lineStyle(s, 0x8a2a18, 1).strokeCircle(x, y, 6 * s); }
      else if (kind === 'npc') dot(x, y, 2, 0x4a7ab0);
      else if (kind === 'you') { dot(x, y, 3, 0xd02818); g.lineStyle(s, 0xfff4c8, 1).strokeCircle(x, y, 5.5 * s); }
    });
  }
});
