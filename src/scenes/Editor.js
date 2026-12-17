// Map editor: open AshenCrown.html?editor
// Left-drag paint, right-click pick, WASD/arrows pan, mouse wheel zoom, Ctrl+Z undo, F flood-fill.
// Edits are kept as drafts in this browser (localStorage). "Play drafts" tests them,
// "Export" downloads the region's .js file: drop it into src/world/regions/ and run build.bat.
RR.Editor = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('Editor'); }

  create() {
    this.rows = RR.composeWorld(true).map((r) => [...r]);
    this.world = RR.buildWorld(this, this.rows.map((r) => r.join('')));
    this.drafts = RR.loadDrafts();
    this.brush = '.';
    this.undo = [];
    this.markers = {};

    const cam = this.cameras.main;
    cam.setBackgroundColor('#07060a');
    cam.setBounds(-200, -200, this.world.pixelW + 400, this.world.pixelH + 400);
    const start = this.world.spawns.find((s) => s.type === 'player');
    cam.centerOn(start ? start.x : this.world.pixelW / 2, start ? start.y : this.world.pixelH / 2);

    this.world.spawns.forEach((s) => this.setMarker(s.tx, s.ty, s.ch));
    this.drawRegionGrid();
    this.cursor = this.add.rectangle(0, 0, RR.TILE, RR.TILE).setOrigin(0).setStrokeStyle(1, 0xffe08a).setDepth(1e6);

    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT,F,Z,CTRL');
    this.input.mouse.disableContextMenu();
    this.input.on('pointerdown', (p) => this.onPointer(p, true));
    this.input.on('pointermove', (p) => this.onPointer(p, false));
    this.input.on('pointerup', () => this.endStroke());
    this.input.on('wheel', (p, objs, dx, dy) => cam.setZoom(Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.8 : 1.25), 0.25, 4)));
    this.input.keyboard.on('keydown-Z', (e) => { if (e.ctrlKey) this.doUndo(); });
    this.input.keyboard.on('keydown-F', () => this.floodFill());

    this.buildPanel();
  }

  // ---------- painting ----------
  tileUnder(p) {
    const wp = this.cameras.main.getWorldPoint(p.x, p.y);
    const tx = Math.floor(wp.x / RR.TILE), ty = Math.floor(wp.y / RR.TILE);
    return tx >= 0 && ty >= 0 && ty < this.rows.length && tx < this.rows[0].length ? { tx, ty } : null;
  }

  onPointer(p, down) {
    const t = this.tileUnder(p);
    if (t) {
      this.cursor.setPosition(t.tx * RR.TILE, t.ty * RR.TILE);
      const region = RR.regionAt(t.tx * RR.TILE, t.ty * RR.TILE);
      this.status.textContent = `${region || '(filler)'}  x${t.tx % RR.WORLD.regionW} y${t.ty % RR.WORLD.regionH}  '${this.rows[t.ty][t.tx]}'`;
    }
    if (!t || !p.isDown) return;
    if (p.rightButtonDown()) { this.selectBrush(this.rows[t.ty][t.tx]); return; }
    if (down) this.stroke = [];
    if (this.stroke) this.paint(t.tx, t.ty, this.brush);
  }

  paint(tx, ty, ch, record = true) {
    const old = this.rows[ty][tx];
    if (old === ch || !RR.regionAt(tx * RR.TILE, ty * RR.TILE)) return;
    if (record && this.stroke) this.stroke.push({ tx, ty, ch: old });
    this.rows[ty][tx] = ch;
    this.world.layer.putTileAt(RR.charInfo(ch).index, tx, ty);
    this.setMarker(tx, ty, ch);
    this.markDirty(tx, ty);
  }

  endStroke() {
    if (this.stroke && this.stroke.length) { this.undo.push(this.stroke); this.saveDrafts(); }
    this.stroke = null;
  }

  doUndo() {
    const s = this.undo.pop();
    if (!s) return;
    s.reverse().forEach(({ tx, ty, ch }) => this.paint(tx, ty, ch, false));
    this.saveDrafts();
  }

  floodFill() {
    const p = this.input.activePointer, t = this.tileUnder(p);
    if (!t) return;
    const target = this.rows[t.ty][t.tx], region = RR.regionAt(t.tx * RR.TILE, t.ty * RR.TILE);
    if (target === this.brush || !region) return;
    this.stroke = [];
    const stack = [[t.tx, t.ty]];
    while (stack.length && this.stroke.length < 5000) {
      const [x, y] = stack.pop();
      if (this.rows[y]?.[x] !== target || RR.regionAt(x * RR.TILE, y * RR.TILE) !== region) continue;
      this.paint(x, y, this.brush);
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    this.endStroke();
  }

  // Spawn characters (player, bonfire, enemies) show their sprite on top of the tile.
  setMarker(tx, ty, ch) {
    const k = tx + ',' + ty;
    if (this.markers[k]) { this.markers[k].destroy(); delete this.markers[k]; }
    const spawn = (RR.LEGEND[ch] || {}).spawn;
    if (!spawn) return;
    this.markers[k] = this.add.image(tx * RR.TILE + 8, ty * RR.TILE + 8, RR.SPAWN_SPRITES[spawn] || 'tiles/missing', 0).setAlpha(0.85).setDepth(10);
  }

  drawRegionGrid() {
    const g = this.add.graphics().setDepth(1e5);
    const { regionW, regionH, layout } = RR.WORLD;
    const pw = regionW * RR.TILE, ph = regionH * RR.TILE;
    layout.forEach((row, ry) => row.forEach((id, rx) => {
      g.lineStyle(2, id ? 0xffe08a : 0x444444, id ? 0.6 : 0.3).strokeRect(rx * pw, ry * ph, pw, ph);
      if (id) this.add.text(rx * pw + 6, ry * ph + 4, id, { fontFamily: 'monospace', fontSize: '12px', color: '#ffe08a', stroke: '#000', strokeThickness: 3 }).setDepth(1e5);
    }));
  }

  // ---------- drafts / export ----------
  markDirty(tx, ty) {
    const id = RR.regionAt(tx * RR.TILE, ty * RR.TILE);
    if (id) (this.dirty = this.dirty || new Set()).add(id);
  }

  regionRows(id) {
    const { regionW: W, regionH: H, layout } = RR.WORLD;
    const ry = layout.findIndex((r) => r.includes(id)), rx = layout[ry].indexOf(id);
    return this.rows.slice(ry * H, ry * H + H).map((r) => r.slice(rx * W, rx * W + W).join(''));
  }

  saveDrafts() {
    (this.dirty || []).forEach((id) => { this.drafts[id] = this.regionRows(id); });
    this.dirty = null;
    try { localStorage.setItem(RR.DRAFTS_KEY, JSON.stringify(this.drafts)); } catch (e) { console.warn('could not save drafts', e); }
    this.refreshDraftList();
  }

  regionFile(id) {
    const r = RR.regions[id] || {};
    return `// ${r.name || id} (exported from the map editor).\n` +
      `// Each character is one 16x16 tile; legend in src/world/tiles.js. Size must stay ${RR.WORLD.regionW}x${RR.WORLD.regionH}.\n` +
      `RR.regions.${id} = {\n  name: ${JSON.stringify(r.name || id)},\n  ambient: ${JSON.stringify(r.ambient || 'ash')},\n  map: \`\n${this.regionRows(id).join('\n')}\n\`,\n};\n`;
  }

  exportRegion(id) {
    const blob = new Blob([this.regionFile(id)], { type: 'text/javascript' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${id}.js`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------- HTML side panel ----------
  buildPanel() {
    const panel = document.createElement('div');
    panel.id = 'rr-editor';
    panel.innerHTML = `
      <style>
        #rr-editor { position: fixed; left: 0; top: 0; bottom: 0; width: 220px; overflow-y: auto; background: #120f16ee;
          color: #d8cdb4; font: 12px monospace; padding: 8px; box-sizing: border-box; border-right: 1px solid #6a5a40; z-index: 10; }
        #rr-editor h3 { margin: 8px 0 4px; color: #ffe08a; font: bold 12px monospace; }
        #rr-editor .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
        #rr-editor .t { background: #000; border: 2px solid #333; cursor: pointer; text-align: center; padding: 2px; position: relative; }
        #rr-editor .t.sel { border-color: #ffe08a; }
        #rr-editor .t img { width: 32px; height: 32px; image-rendering: pixelated; display: block; margin: auto; }
        #rr-editor .t img.over { position: absolute; left: 50%; top: 2px; transform: translateX(-50%); object-fit: none; object-position: 0 0; width: 16px; height: 16px; zoom: 2; }
        #rr-editor button { background: #2a2230; color: #d8cdb4; border: 1px solid #6a5a40; margin: 2px 0; padding: 3px 6px; font: 11px monospace; cursor: pointer; width: 100%; text-align: left; }
        #rr-editor button:hover { background: #3a3044; }
        #rr-editor .status { color: #9f9; min-height: 14px; }
        #rr-editor .help { color: #7a7268; line-height: 1.5; }
      </style>
      <div class="status"></div>
      <h3>Tiles (click to pick)</h3><div class="tiles"></div>
      <h3>Regions</h3><div class="regions"></div>
      <h3>Drafts</h3><div class="drafts"></div>
      <button class="play">&#9654; Play with drafts</button>
      <button class="discard">Discard all drafts</button>
      <div class="help">
        Left drag: paint<br>Right click: pick tile<br>F: flood fill<br>Ctrl+Z: undo<br>WASD: pan &middot; wheel: zoom<br><br>
        Export downloads <i>region.js</i>.<br>Move it into <i>src/world/regions/</i><br>then run <i>build.bat</i>.
      </div>`;
    document.body.appendChild(panel);
    this.events.once('shutdown', () => panel.remove());
    this.status = panel.querySelector('.status');

    const tilesEl = panel.querySelector('.tiles');
    this.tileButtons = {};
    Object.entries(RR.LEGEND).forEach(([ch, def]) => {
      const b = document.createElement('div');
      b.className = 't';
      b.title = `'${ch}' ${def.tile}${def.solid ? ' (solid)' : ''}${def.spawn ? ' + ' + def.spawn : ''}`;
      b.innerHTML = `<img src="${RR.ASSETS['tiles/' + def.tile] || RR.ASSETS['tiles/missing']}">` +
        (def.spawn ? `<img class="over" src="${RR.ASSETS[RR.SPAWN_SPRITES[def.spawn]] || ''}">` : '') + ch;
      b.onclick = () => this.selectBrush(ch);
      tilesEl.appendChild(b);
      this.tileButtons[ch] = b;
    });
    this.selectBrush(this.brush);

    const regionsEl = panel.querySelector('.regions');
    RR.WORLD.layout.flat().filter(Boolean).forEach((id) => {
      const b = document.createElement('button');
      b.textContent = `Export ${id}.js`;
      b.onclick = () => this.exportRegion(id);
      regionsEl.appendChild(b);
    });
    this.refreshDraftList();

    panel.querySelector('.play').onclick = () => window.open(location.pathname + '?drafts', '_blank');
    panel.querySelector('.discard').onclick = () => {
      if (!confirm('Discard every unsaved map edit in this browser?')) return;
      localStorage.removeItem(RR.DRAFTS_KEY);
      this.scene.restart();
    };

    // Shift the game canvas right so the panel does not cover it.
    this.game.canvas.parentElement.style.marginLeft = '220px';
    this.game.canvas.parentElement.style.width = 'calc(100% - 220px)';
    this.scale.refresh();
  }

  selectBrush(ch) {
    this.brush = ch;
    Object.entries(this.tileButtons || {}).forEach(([c, b]) => b.classList.toggle('sel', c === ch));
  }

  refreshDraftList() {
    const el = document.querySelector('#rr-editor .drafts');
    if (el) el.textContent = Object.keys(this.drafts).join(', ') || '(none: maps match the source files)';
  }

  update(time, delta) {
    const k = this.keys, cam = this.cameras.main;
    const s = (delta * 0.5) / cam.zoom;
    cam.scrollX += ((k.D.isDown || k.RIGHT.isDown) - (k.A.isDown || k.LEFT.isDown)) * s;
    cam.scrollY += ((k.S.isDown || k.DOWN.isDown) - (k.W.isDown || k.UP.isDown)) * s;
  }
});

