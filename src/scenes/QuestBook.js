// Quest book screen (STORY-B): a leather-bound journal with two parchment pages and six ribbon tabs.
// Opened with J / L (src/ui/questbook.js) through RR.openScreen('QuestBook', {tab?, id?}), so the world pauses.
// Left page: the tab's entries (main quests grouped by act). Right page: the selected quest or lore entry.
// Keys: Up/Down (W/S) select, Left/Right (A/D) switch tab, Enter/Space track, PgUp/PgDn scroll the right page, J/L/Esc close.
// Mouse: click ribbons and entries, wheel scrolls the page under the pointer, click the round mark beside a quest (or the seal) to track it.
// Art: assets/questbook/ (tools/make-questbook-art.js) and two ribbons in assets/codex/ (tools/make-codex-art.js). Data: RR.QuestBook (src/ui/questbook.js).
(() => {
  const INK = 0x2a1c10, SOFT = 0x6a5034, FAINT = 0x9a8058, RED = 0x8a2a18, WASH = 0x7a5a30;
  const BOOK = { x: 14, y: 24, w: 452, h: 238 };
  const GUT = 240;
  const PAGE = { y: 31, h: 221, lx: 22, rx: 239, w: 219 };
  const LEFT = { x: 42, w: 180, y: 64, h: 168 };    // scrolling list
  const RIGHT = { x: 258, w: 180, y: 40, h: 182 };  // scrolling detail
  const TAB_W = 72, TAB_STEP = 65; // ribbons lap over each other a little, centred on the book; the open one lies on top
  const tabX = (i, n) => Math.round(GUT - ((n - 1) * TAB_STEP + TAB_W) / 2) + i * TAB_STEP;
  const FLIP_MS = 120;

  RR.QuestBookScene = RR.registerScene(class QuestBook extends Phaser.Scene {
    constructor() { super('QuestBook'); }

    create(data = {}) {
      const K = RR.UIKit, QB = RR.QuestBook;
      this.K = K; this.QB = QB;
      K.init(this);
      const tabs = QB.tabs();
      if (data.tab && tabs.some((t) => t.id === data.tab)) QB.view.tab = data.tab;
      if (data.id) QB.view.sel[QB.view.tab] = data.id;
      this.tab = QB.view.tab;
      this.leftScroll = 0; this.rightScroll = 0; this.flipping = false;

      this.buildBook();
      this.leftLayer = this.add.container(0, 0).setDepth(10);
      this.rightLayer = this.add.container(0, 0).setDepth(10);
      this.flipLayer = this.add.container(0, 0).setDepth(50);
      this.refresh();
      this.openMotion();
      this.bindInput();

      this.subs = [];
      const re = () => this.refresh(true);
      ['quest:started', 'quest:progress', 'quest:completed', 'lore:unlocked', 'bestiary:stage', 'fish:caught'].forEach((ev) => { RR.bus.on(ev, re); this.subs.push([ev, re]); });
      this.events.once('shutdown', () => { this.subs.forEach(([e, f]) => RR.bus.off(e, f)); this.subs = []; K.setCursor('default'); });
      RR.bus.emit('questbook:open', { tab: this.tab });
    }

    // Esc is routed by the HUD (K.handleEsc); returning false lets it close the book.
    handleEsc() { return false; }
    close() { RR.bus.emit('questbook:close', {}); RR.closeScreen('QuestBook'); }

    // ------------------------------------------------------------ static book
    buildBook() {
      const K = this.K;
      this.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x07050a, 0.86).setOrigin(0).setInteractive();
      this.add.image(0, 0, K.vignetteKey(this, [6, 3, 8], 90, 230)).setOrigin(0);
      // ribbons first, so the cover hides their tails
      this.ribbons = this.QB.tabs().map((t, i, all) => {
        const x = tabX(i, all.length);
        const img = this.add.image(x, 0, t.ribbon).setOrigin(0).setInteractive({ useHandCursor: false });
        const label = K.text(this, 0, 0, t.label); label.x = Math.round(x + (TAB_W - label.width) / 2);
        img.on('pointerover', () => { img.hover = true; this.paintTabs(); K.setCursor('hand'); });
        img.on('pointerout', () => { img.hover = false; this.paintTabs(); K.setCursor('default'); });
        img.on('pointerdown', () => this.setTab(t.id));
        return { tab: t, img, label };
      });
      K.nine(this, BOOK.x, BOOK.y, BOOK.w, BOOK.h, 'questbook/cover');
      // page block edges under the pages
      const g = this.add.graphics();
      [[PAGE.y + PAGE.h, 0xb8a078], [PAGE.y + PAGE.h + 1, 0x6a5034], [PAGE.y + PAGE.h + 2, 0xa88a5c], [PAGE.y + PAGE.h + 3, 0x4a3420]]
        .forEach(([y, c], i) => g.fillStyle(c, 1).fillRect(PAGE.lx + 2 + i, y, PAGE.rx + PAGE.w - PAGE.lx - 4 - i * 2, 1));
      K.nine(this, PAGE.lx, PAGE.y, PAGE.w + 2, PAGE.h, 'questbook/page');
      K.nine(this, PAGE.rx, PAGE.y, PAGE.w, PAGE.h, 'questbook/page');
      this.add.image(GUT - 20, PAGE.y, 'questbook/gutter').setOrigin(0).setDisplaySize(40, PAGE.h);
      K.nine(this, PAGE.lx + 7, PAGE.y + 5, PAGE.w - 12, PAGE.h - 10, 'questbook/border');
      K.nine(this, PAGE.rx + 6, PAGE.y + 5, PAGE.w - 13, PAGE.h - 10, 'questbook/border');
      // corner flourishes on the outer corners of each page
      const fl = (x, y, fx, fy) => this.add.image(x, y, 'questbook/flourish').setOrigin(fx ? 1 : 0, fy ? 1 : 0).setFlip(fx, fy);
      fl(PAGE.lx + 10, PAGE.y + 8, false, false); fl(PAGE.lx + 10, PAGE.y + PAGE.h - 8, false, true);
      fl(PAGE.rx + PAGE.w - 10, PAGE.y + 8, true, false); fl(PAGE.rx + PAGE.w - 10, PAGE.y + PAGE.h - 8, true, true);
      // brass corners
      const bc = (x, y, fx, fy) => this.add.image(x, y, 'questbook/corner').setOrigin(fx ? 1 : 0, fy ? 1 : 0).setFlip(fx, fy);
      bc(BOOK.x - 1, BOOK.y - 1, false, false); bc(BOOK.x + BOOK.w + 1, BOOK.y - 1, true, false);
      bc(BOOK.x - 1, BOOK.y + BOOK.h + 1, false, true); bc(BOOK.x + BOOK.w + 1, BOOK.y + BOOK.h + 1, true, true);
      this.paintTabs();
    }

    paintTabs() {
      const C = this.K.colors;
      this.ribbons.forEach((r) => {
        const on = r.tab.id === this.tab;
        const y = on ? -5 : r.img.hover ? -1 : 1;
        r.img.y = y;
        r.label.y = y + 9;
        r.label.setTextColor(on ? C.goldHi : r.img.hover ? C.bone : C.boneDim);
      });
    }

    // ------------------------------------------------------------ data -> rows
    // A row: {h, sel?, entry?, draw(y) -> [gameObjects]}. Pages scroll by whole rows.
    leftRows() {
      const K = this.K, X = LEFT.x, W = LEFT.w;
      const rows = [];
      this.QB.entries(this.tab).forEach((e) => {
        if (e.kind === 'act') {
          if (rows.length) rows.push({ h: 5, draw: () => [] });
          rows.push({ h: 13, head: true, draw: (y) => [this.ink(X, y, e.title, { font: 'script', color: RED })] });
          this.wrap(e.blurb, 'small', W - 4).forEach((ln) => rows.push({ h: 8, head: true, draw: (y) => [this.ink(X + 2, y, ln, { font: 'small', color: SOFT })] }));
          rows.push({ h: 3, head: true, draw: () => [] });
        } else if (e.kind === 'group') {
          if (rows.length) rows.push({ h: 5, draw: () => [] });
          rows.push({ h: 14, head: true, draw: (y) => {
            const t = this.ink(X, y, e.title, { font: 'script', color: RED });
            const c = e.count ? [this.ink(X + W, y + 3, e.count, { font: 'small', color: SOFT, align: 'right' })] : [];
            const g = this.add.graphics().fillStyle(FAINT, 1).fillRect(X + t.width + 4, y + 6, Math.max(0, W - t.width - 6 - (c.length ? c[0].width + 4 : 0)), 1);
            return [t, g, ...c];
          } });
        } else if (['quest', 'lore', 'beast', 'fish', 'note', 'land'].includes(e.kind)) {
          rows.push({ h: 12, sel: true, entry: e, draw: (y) => this.entryRow(e, X, y, W) });
        } else if (e.kind === 'empty') {
          rows.push({ h: 8, draw: () => [] });
          this.wrap(e.text, 'body', W - 8).forEach((ln) => rows.push({ h: 11, draw: (y) => [this.ink(X + W / 2, y, ln, { color: FAINT, align: 'center' })] }));
        }
      });
      return rows;
    }

    entryRow(e, X, y, W) {
      const K = this.K, out = [];
      const selected = this.selId === e.id;
      if (selected) out.push(this.add.graphics().fillStyle(WASH, 0.22).fillRect(X - 4, y - 1, W + 6, 12).fillStyle(RED, 1).fillRect(X - 4, y - 1, 1, 12));
      const done = e.state === 'done';
      let icon = null;
      if (e.kind === 'quest' && done) icon = 'questbook/check';
      if (icon) out.push(this.add.image(X + 1, y + 1, icon).setOrigin(0));
      if (e.kind !== 'quest') out.push(this.ink(X + 2, y + 1, e.locked ? '•' : '◆', { font: 'small', color: e.locked ? FAINT : RED }));
      const tracked = e.kind === 'quest' && !done && this.QB.isTracked(e.id);
      // one mark in both quest pages can be filled: a wax dot for the tracked quest, an empty ring for the others
      const canTrack = e.kind === 'quest' && !done && this.QB.canTrack(e.id);
      if (canTrack) {
        const g = this.add.graphics(), cx = X + 4, cy = y + 5;
        g.fillStyle(tracked ? INK : SOFT, 1).fillRect(cx - 2, cy - 4, 5, 9).fillRect(cx - 4, cy - 2, 9, 5).fillRect(cx - 3, cy - 3, 7, 7);
        g.fillStyle(tracked ? RED : 0xd8c49a, 1).fillRect(cx - 2, cy - 3, 5, 7).fillRect(cx - 3, cy - 2, 7, 5);
        if (tracked) g.fillStyle(0xd06a48, 1).fillRect(cx - 2, cy - 2, 2, 1).fillRect(cx - 2, cy - 1, 1, 1);
        out.push(g);
      }
      const right = e.right || (e.state === 'ready' ? 'Return' : tracked ? 'Tracked' : '');
      const rw = right ? K.textWidth(this, right, 'small') + 4 : 0;
      const col = e.locked ? FAINT : selected ? RED : done ? SOFT : INK;
      out.push(this.ink(X + 12, y + 1, this.fit(e.title, 'body', W - 14 - rw), { color: col }));
      if (right) out.push(this.ink(X + W, y + 3, right, { font: 'small', color: e.state === 'ready' ? RED : SOFT, align: 'right' }));
      // hit zone
      const z = this.add.zone(X - 4, y - 1, W + 6, 12).setOrigin(0).setInteractive();
      z.on('pointerover', () => this.K.setCursor('hand'));
      z.on('pointerout', () => this.K.setCursor('default'));
      z.on('pointerdown', () => this.select(e.id, true));
      out.push(z);
      if (canTrack) {
        const m = this.add.zone(X - 4, y - 1, 15, 12).setOrigin(0).setInteractive();
        m.on('pointerover', () => this.K.setCursor('hand'));
        m.on('pointerout', () => this.K.setCursor('default'));
        m.on('pointerdown', () => { this.select(e.id, true); this.toggleTrack(); });
        out.push(m);
      }
      return out;
    }

    rightRows(d) {
      const K = this.K, X = RIGHT.x, W = RIGHT.w, CX = X + W / 2;
      const rows = [];
      if (!d) {
        rows.push({ h: 70, draw: () => [] });
        rows.push({ h: 11, draw: (y) => [this.add.image(Math.round(CX), y, 'questbook/rule').setOrigin(0.5, 0).setAlpha(0.5)] });
        return rows;
      }
      // title: the calligraphic hand, falling back to the smaller script when it would need three lines
      let tf = 'scriptTitle', tl = this.wrap(d.title, tf, W);
      if (tl.length > 2) { tf = 'script'; tl = this.wrap(d.title, tf, W); }
      tl.forEach((ln) => rows.push({ h: tf === 'script' ? 12 : 15, draw: (y) => [this.ink(CX, y, ln, { font: tf, color: d.locked ? FAINT : INK, align: 'center' })] }));
      const meta = d.kind !== 'quest' ? d.group : [d.giverName && `Given by ${d.giverName}`, d.act && `Act ${['', 'I', 'II', 'III', 'IV'][d.act] || d.act}`].filter(Boolean).join('  -  ');
      if (meta) rows.push({ h: 9, draw: (y) => [this.ink(CX, y + 1, meta, { font: 'small', color: SOFT, align: 'center' })] });
      if (d.kind === 'quest') {
        const st = { active: 'In progress', ready: 'Ready to hand in', done: 'Completed' }[d.state];
        if (st) rows.push({ h: 9, draw: (y) => [this.ink(CX, y + 1, st, { font: 'small', color: d.state === 'done' ? SOFT : RED, align: 'center' })] });
      }
      rows.push({ h: 12, draw: (y) => [this.add.image(Math.round(CX), y + 3, 'questbook/rule').setOrigin(0.5, 0)] });
      if (d.kind === 'beast' && !d.locked) return this.beastRows(rows, d);
      if (d.icon && this.textures.exists(d.icon)) rows.push({ h: 38, draw: (y) => [this.add.image(Math.round(CX), y + 17, d.icon).setScale(2)] });
      this.wrap(d.text, 'body', W).forEach((ln) => rows.push({ h: 10, draw: (y) => [this.ink(X, y, ln, { color: d.locked ? FAINT : INK })] }));
      if (d.facts) {
        rows.push({ h: 6, draw: () => [] });
        d.facts.forEach(([k, v]) => this.wrap(v, 'body', W - 44).forEach((ln, i) => rows.push({ h: 11, draw: (y) => [...(i ? [] : [this.ink(X, y, k, { color: RED })]), this.ink(X + 44, y, ln)] })));
      }
      if (d.kind !== 'quest' && d.kind !== 'land') return rows;

      const steps = d.steps || [];
      if (steps.length) {
        rows.push({ h: 6, draw: () => [] });
        rows.push({ h: 13, draw: (y) => [this.ink(X, y, d.stepsTitle || 'Objectives', { font: 'script', color: RED })] });
        steps.forEach((s) => {
          const pw = s.progress ? K.textWidth(this, s.progress, 'body') + 4 : 0;
          this.wrap(s.text, 'body', W - 11 - pw).forEach((ln, i) => rows.push({ h: 10, draw: (y) => {
            const out = [this.ink(X + 11, y, ln, { color: s.done ? SOFT : INK })];
            if (i === 0) {
              out.push(this.add.image(X, y + 1, s.done ? 'questbook/check' : 'questbook/box').setOrigin(0));
              if (s.progress) out.push(this.ink(X + W, y, s.progress, { color: RED, align: 'right' }));
            }
            return out;
          } }));
        });
      }
      const rewards = d.rewards || [];
      if (rewards.length) {
        rows.push({ h: 6, draw: () => [] });
        rows.push({ h: 13, draw: (y) => [this.ink(X, y, 'Rewards', { font: 'script', color: RED })] });
        rewards.forEach((r) => rows.push({ h: r.gold ? 11 : 17, draw: (y) => {
          const out = [];
          const key = r.gold ? 'ui/icon_coin' : r.icon || RR.ITEMS?.[r.id]?.icon;
          if (key) out.push(K.icon(this, X + 7, y + (r.gold ? 5 : 8), key));
          out.push(this.ink(X + 18, y + (r.gold ? 1 : 4), this.fit(r.text, 'body', W - 18), { color: INK }));
          return out;
        } }));
      }
      return rows;
    }

    // A bestiary page: the ink sketch, then what has been learned so far, then what is still missing.
    beastRows(rows, d) {
      const K = this.K, X = RIGHT.x, W = RIGHT.w, CX = Math.round(X + W / 2);
      const sketch = this.sketch(d.tex);
      if (sketch) {
        const h = this.textures.get(sketch).getSourceImage().height;
        rows.push({ h: h + 4, draw: (y) => [this.add.image(CX, y, sketch).setOrigin(0.5, 0)] });
      }
      const para = (t, color = INK, inset = 0) => this.wrap(t, 'body', W - inset).forEach((ln) => rows.push({ h: 10, draw: (y) => [this.ink(X + inset, y, ln, { color })] }));
      const head = (t) => rows.push({ h: 5, draw: () => [] }, { h: 13, draw: (y) => [this.ink(X, y, t, { font: 'script', color: RED })] });
      if (d.lore) para(d.lore);
      if (d.attacks?.length) { head('How it fights'); d.attacks.forEach((a) => { para(a.name, RED); para(a.text, INK, 6); }); }
      if (d.weak) { head('Weaknesses'); d.weak.forEach((w) => para(w)); }
      if (d.drops?.length) {
        head('It carries');
        d.drops.forEach((r) => rows.push({ h: r.icon ? 17 : 11, draw: (y) => [...(r.icon ? [K.icon(this, X + 8, y + 8, r.icon)] : [this.ink(X + 5, y + 1, '◆', { font: 'small', color: RED })]), this.ink(X + 20, y + (r.icon ? 4 : 0), this.fit(r.text, 'body', W - 20))] }));
      }
      rows.push({ h: 5, draw: () => [] });
      if (d.stage >= 4) para('Mastered. You deal 5% more damage to it.', RED);
      else {
        const left = d.need[d.stage - 1] - d.kills, next = ['', 'its story', 'how it fights', 'its weaknesses'][d.stage];
        para(d.boss ? ['', 'Stand against it to learn more.', 'Its ways are learned the hard way: survive it, or fall to it.', 'Defeat it to learn its weaknesses.'][d.stage] : `Defeat ${left} more to learn ${next}.`, SOFT);
      }
      return rows;
    }

    // The first frame of an enemy sheet redrawn in ink: dark outline, hatching for the shadows, bare parchment for the lights.
    sketch(key) {
      if (!key || !this.textures.exists(key)) return null;
      const out = `codex/sketch/${key}`;
      if (this.textures.exists(out)) return out;
      const src = this.textures.get(key).getSourceImage(), h = src.height, w = Math.round(src.width / RR.frameCount(this.textures.get(key)));
      const read = document.createElement('canvas'); read.width = w; read.height = h;
      const rc = read.getContext('2d', { willReadFrequently: true });
      rc.drawImage(src, 0, 0, w, h, 0, 0, w, h);
      const px = rc.getImageData(0, 0, w, h).data;
      const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] > 60;
      const light = (x, y) => { const o = (y * w + x) * 4; return (px[o] * 0.3 + px[o + 1] * 0.59 + px[o + 2] * 0.11) / 255; };
      let x0 = w, x1 = 0, y0 = h, y1 = 0, sum = 0, n = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); const l = light(x, y); if (l > 0.12) { sum += l; n++; } }
      if (x1 < x0) return null;
      const mean = n ? sum / n : 0.4, Z = h >= 40 ? 2 : 3; // pixels per sprite pixel
      const tex = this.textures.createCanvas(out, (x1 - x0 + 1) * Z, (y1 - y0 + 1) * Z), c = tex.getContext();
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!solid(x, y)) continue;
        const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1), k = light(x, y) / mean;
        for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) {
          const u = (x - x0) * Z + i, v = (y - y0) * Z + j;
          const ink = edge || k < 0.4 || (k < 0.8 && (u + v) % 3 === 0) || (k < 0.6 && (u - v + 300) % 3 === 0) || (k < 1.1 && (u + v) % 6 === 0);
          c.fillStyle = ink ? '#2a1c10' : k < 0.8 ? 'rgba(106,80,52,0.35)' : 'rgba(240,224,184,0.35)';
          c.fillRect(u, v, 1, 1);
        }
      }
      tex.refresh();
      return out;
    }

    // ------------------------------------------------------------ rendering
    refresh(keepScroll) {
      this.rowsL = this.leftRows();
      const sel = this.rowsL.filter((r) => r.sel);
      const want = this.QB.view.sel[this.tab];
      this.selId = (sel.find((r) => r.entry.id === want) || sel[0])?.entry.id || null;
      this.QB.view.sel[this.tab] = this.selId;
      if (!keepScroll) { this.leftScroll = 0; this.rightScroll = 0; }
      this.ensureVisible();
      this.renderLeft();
      this.renderRight(keepScroll);
    }

    renderLeft() {
      const L = this.leftLayer;
      L.removeAll(true);
      const tab = this.QB.tabs().find((t) => t.id === this.tab);
      const cx = Math.round(PAGE.lx + PAGE.w / 2 + 2);
      L.add(this.ink(cx, PAGE.y + 9, tab.label, { font: 'scriptTitle', color: RED, align: 'center' }));
      L.add(this.add.image(cx, PAGE.y + 25, 'questbook/rule').setOrigin(0.5, 0));
      this.drawRows(L, this.rowsL, LEFT, this.leftScroll);
      L.add(this.ink(cx, PAGE.y + PAGE.h - 19, ['main', 'side'].includes(this.tab) ? '↑↓ choose   Enter track   ←→ ribbon   J close' : '↑↓ choose    ←→ ribbon    J close', { font: 'small', color: FAINT, align: 'center' }));
    }

    renderRight(keepScroll) {
      const R = this.rightLayer;
      R.removeAll(true);
      const row = this.rowsL.find((r) => r.sel && r.entry.id === this.selId);
      this.detail = row ? this.QB.detail(row.entry) : null;
      this.rowsR = this.rightRows(this.detail);
      if (!keepScroll) this.rightScroll = 0;
      this.rightScroll = Math.min(this.rightScroll, this.maxScroll(this.rowsR, RIGHT.h));
      this.drawRows(R, this.rowsR, RIGHT, this.rightScroll);
      this.drawFooter(R, this.detail);
    }

    // Draws the rows that fit from `first` on; adds scroll marks when more lies above or below.
    drawRows(layer, rows, box, first) {
      let y = 0, last = first;
      for (let i = first; i < rows.length; i++) {
        if (y + rows[i].h > box.h) break;
        layer.add(rows[i].draw(box.y + y));
        y += rows[i].h; last = i;
      }
      const mx = box.x + box.w + 6;
      if (first > 0) layer.add(this.ink(mx, box.y - 2, '▲', { font: 'small', color: RED, align: 'right' }));
      if (last < rows.length - 1) layer.add(this.ink(mx, box.y + box.h - 6, '▼', { font: 'small', color: RED, align: 'right' }));
    }

    drawFooter(layer, d) {
      if (!d || d.kind !== 'quest') return;
      const X = RIGHT.x, y = PAGE.y + PAGE.h - 28;
      const done = d.state === 'done', can = this.QB.canTrack(d.id), on = done || (can && this.QB.isTracked(d.id));
      if (!done && !can) return;
      const seal = this.add.image(X, y, on ? 'questbook/seal' : 'questbook/seal_off').setOrigin(0);
      const label = done ? 'Sealed and done' : on ? 'Tracked on your path' : 'Track this quest';
      const t = this.ink(X + 21, y + 4, label, { color: on ? RED : SOFT });
      layer.add([seal, t]);
      if (done) return;
      layer.add(this.ink(RIGHT.x + RIGHT.w - 4, y + 6, 'Enter', { font: 'small', color: FAINT, align: 'right' }));
      const z = this.add.zone(X, y, t.x + t.width - X + 2, 17).setOrigin(0).setInteractive();
      z.on('pointerover', () => this.K.setCursor('hand'));
      z.on('pointerout', () => this.K.setCursor('default'));
      z.on('pointerdown', () => this.toggleTrack());
      layer.add(z);
    }

    // ------------------------------------------------------------ scrolling and selection
    maxScroll(rows, h) {
      let sum = 0, i = rows.length;
      while (i > 0 && sum + rows[i - 1].h <= h) { sum += rows[i - 1].h; i--; }
      return i;
    }
    scrollLeft(d) {
      const n = Phaser.Math.Clamp(this.leftScroll + d, 0, this.maxScroll(this.rowsL, LEFT.h));
      if (n !== this.leftScroll) { this.leftScroll = n; this.renderLeft(); }
    }
    scrollRight(d) {
      const n = Phaser.Math.Clamp(this.rightScroll + d, 0, this.maxScroll(this.rowsR, RIGHT.h));
      if (n !== this.rightScroll) { this.rightScroll = n; this.rightLayer.removeAll(true); this.drawRows(this.rightLayer, this.rowsR, RIGHT, n); this.drawFooter(this.rightLayer, this.detail); }
    }
    // Keeps the selected row on the page (with its act or group heading when there is room).
    ensureVisible() {
      const i = this.rowsL.findIndex((r) => r.sel && r.entry.id === this.selId);
      if (i < 0) return;
      if (i < this.leftScroll) {
        this.leftScroll = i;
        while (this.leftScroll > 0 && (this.rowsL[this.leftScroll - 1].head || this.rowsL[this.leftScroll - 1].h <= 5)) this.leftScroll--;
      }
      const fits = (s) => this.rowsL.slice(s, i + 1).reduce((t, r) => t + r.h, 0) <= LEFT.h;
      while (!fits(this.leftScroll) && this.leftScroll < i) this.leftScroll++;
      this.leftScroll = Math.min(this.leftScroll, this.maxScroll(this.rowsL, LEFT.h));
    }

    select(id, byMouse) {
      if (!id || id === this.selId) return;
      this.selId = id;
      this.QB.view.sel[this.tab] = id;
      if (!byMouse) this.ensureVisible();
      this.renderLeft();
      this.renderRight(false);
      this.rightLayer.setAlpha(0.35);
      this.tweens.add({ targets: this.rightLayer, alpha: 1, duration: 90 });
      RR.bus.emit('ui:hover');
    }
    step(d) {
      const ids = this.rowsL.filter((r) => r.sel).map((r) => r.entry.id);
      if (!ids.length) return;
      const i = ids.indexOf(this.selId);
      this.select(ids[Phaser.Math.Clamp(i + d, 0, ids.length - 1)]);
    }

    setTab(id) {
      if (id === this.tab || this.flipping) return;
      const tabs = this.QB.tabs(), from = tabs.findIndex((t) => t.id === this.tab), to = tabs.findIndex((t) => t.id === id);
      this.tab = id; this.QB.view.tab = id;
      this.paintTabs();
      this.refresh(false);
      this.flip(to > from ? -1 : 1);
      RR.bus.emit('questbook:page', { tab: id });
    }
    cycleTab(d) {
      const tabs = this.QB.tabs(), i = tabs.findIndex((t) => t.id === this.tab);
      this.setTab(tabs[(i + d + tabs.length) % tabs.length].id);
    }

    toggleTrack() {
      const d = this.detail;
      if (!d || d.kind !== 'quest' || !this.QB.canTrack(d.id)) return;
      this.QB.toggleTrack(d.id);
      RR.bus.emit('ui:click');
      this.refresh(true);
    }

    // ------------------------------------------------------------ motion
    openMotion() {
      const cam = this.cameras.main;
      cam.setZoom(0.96).setAlpha(0);
      this.tweens.add({ targets: cam, zoom: 1, alpha: 1, duration: 120, ease: 'Quad.easeOut', onComplete: () => cam.setZoom(1) });
      this.flip(-1, 70);
    }

    // A page turns over the gutter. dir -1: right to left (forward), +1: left to right (back).
    // The page that is about to be covered keeps hidden content until the turning page lands on it.
    flip(dir, delay = 0) {
      this.flipLayer.removeAll(true);
      this.tweens.killTweensOf([this.leftLayer, this.rightLayer]);
      const hide = dir < 0 ? this.leftLayer : this.rightLayer, show = dir < 0 ? this.rightLayer : this.leftLayer;
      hide.setAlpha(0); show.setAlpha(1);
      if (RR.LOW_FX || RR.Settings?.get?.().lowFx) { hide.setAlpha(1); return; }
      this.flipping = true;
      const K = this.K, h = PAGE.h;
      const startX = dir < 0 ? 1 : 0, endX = dir < 0 ? 0 : 1; // origin x on the way up / down
      const page = K.nine(this, GUT, PAGE.y, PAGE.w, h, 'questbook/page').setOrigin(startX, 0);
      const shade = this.add.rectangle(GUT, PAGE.y, PAGE.w, h, 0x1a1008, 0).setOrigin(startX, 0);
      this.flipLayer.add([page, shade]);
      const both = [page, shade];
      this.tweens.add({
        targets: both, scaleX: 0, delay, duration: FLIP_MS, ease: 'Quad.easeIn',
        onUpdate: () => shade.setAlpha((1 - page.scaleX) * 0.45),
        onComplete: () => {
          both.forEach((o) => o.setOrigin(endX, 0));
          this.tweens.add({
            targets: both, scaleX: 1, duration: FLIP_MS, ease: 'Quad.easeOut',
            onUpdate: () => shade.setAlpha((1 - page.scaleX) * 0.45),
            onComplete: () => {
              this.flipLayer.removeAll(true);
              this.flipping = false;
              this.tweens.add({ targets: hide, alpha: 1, duration: 90 });
            },
          });
        },
      });
    }

    // ------------------------------------------------------------ input
    bindInput() {
      const kb = this.input.keyboard;
      kb.addCapture('UP,DOWN,LEFT,RIGHT,SPACE,PAGE_UP,PAGE_DOWN');
      kb.on('keydown', (e) => {
        switch (e.code) {
          case 'ArrowUp': case 'KeyW': this.step(-1); break;
          case 'ArrowDown': case 'KeyS': this.step(1); break;
          case 'ArrowLeft': case 'KeyA': this.cycleTab(-1); break;
          case 'ArrowRight': case 'KeyD': this.cycleTab(1); break;
          case 'Enter': case 'Space': this.toggleTrack(); break;
          case 'PageUp': this.scrollRight(-3); break;
          case 'PageDown': this.scrollRight(3); break;
          case 'Escape': if (!this.scene.isActive('UI')) this.close(); break; // otherwise the HUD routes Esc here
          default: if (RR.Keys.is('quests', e) && !e.repeat) this.close();
        }
      });
      this.input.on('wheel', (p, over, dx, dy) => {
        const d = dy > 0 ? 2 : -2;
        if (p.x < GUT) this.scrollLeft(d); else this.scrollRight(d);
      });
    }

    // ------------------------------------------------------------ text helpers
    // Ink on parchment (no shadow). Centred / right-aligned text is placed on whole pixels (Canvas garbles half-pixel glyphs).
    ink(x, y, str, o = {}) {
      const { align, ...rest } = o;
      const t = this.K.text(this, x, y, str, { fx: 'none', color: INK, ...rest });
      if (align === 'center') t.x = Math.round(x - t.width / 2);
      else if (align === 'right') t.x = Math.round(x - t.width);
      return t;
    }
    wrap(str, font, width) {
      const out = [];
      String(str || '').split('\n').forEach((para) => {
        let cur = '';
        para.split(/\s+/).filter(Boolean).forEach((w) => {
          const t = cur ? `${cur} ${w}` : w;
          if (cur && this.K.textWidth(this, t, font) > width) { out.push(cur); cur = w; } else cur = t;
        });
        if (cur) out.push(cur);
      });
      return out;
    }
    fit(str, font, width) {
      str = String(str || '');
      if (this.K.textWidth(this, str, font) <= width) return str;
      while (str.length > 1 && this.K.textWidth(this, str + '...', font) > width) str = str.slice(0, -1);
      return str.trimEnd() + '...';
    }
  });
})();
