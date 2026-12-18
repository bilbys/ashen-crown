// The camp stash (v0.23): RR.openScreen('Stash'). Left: the stash (RR.Camp.stash(), 40 slots). Right: your satchel.
// Click an item to move it across (whole stacks). Key items stay with you. Esc leaves (HUD).
RR.StashScreen = RR.registerScene(class Stash extends Phaser.Scene {
  constructor() { super('Stash'); }

  create() {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    this.input.mouse?.disableContextMenu();
    RR.Screens.backdrop(this);
    const P = { x: 24, y: 10, w: 432, h: 250 };
    K.panel(this, P.x, P.y, P.w, P.h);
    K.text(this, 38, 21, 'The Stash', { font: 'title', color: C.bone });
    K.text(this, 38, 40, 'CLICK AN ITEM TO MOVE IT ACROSS', { font: 'small', color: C.muted });
    K.nine(this, 34, 50, 412, 5, 'ui/rule');
    K.text(this, 36, 60, 'STASH', { font: 'small', color: C.gold });
    this.stashCount = K.text(this, 266, 60, '', { font: 'small', color: C.muted, align: 'right' });
    this.left = [];
    for (let i = 0; i < RR.Camp.STASH_SIZE; i++) this.left.push(K.slot(this, 36 + (i % 8) * 29, 70 + Math.floor(i / 8) * 29, { size: 26 }));
    const g = this.add.graphics();
    g.fillStyle(C.ink, 1).fillRect(278, 60, 1, 180); g.fillStyle(C.goldDark, 0.7).fillRect(279, 60, 1, 180);
    const bagLabel = K.text(this, 290, 60, '', { font: 'small', color: C.gold });
    this.bagCount = K.text(this, 434, 60, '', { font: 'small', color: C.muted, align: 'right' });
    this.bag = []; this.bagScroll = 0; this.bagMax = 0;
    this.cats = RR.Screens.catBar(this, 290, 68, 142, bagLabel, () => { this.bagScroll = 0; this.refresh(); });
    this.bagBarG = this.add.graphics();
    for (let i = 0; i < 30; i++) this.bag.push({ index: i, ui: K.slot(this, 290 + (i % 6) * 24, 84 + Math.floor(i / 6) * 24, { size: 22 }), set(n) { this.index = n; } });
    this.tip = RR.Screens.tooltip(this);
    const hit = (list, x, y, s) => list.findIndex((u) => u.visible && x >= u.x && y >= u.y && x < u.x + s && y < u.y + s);
    this.input.on('pointermove', (p) => {
      const li = hit(this.left, p.x, p.y, 26), bi = this.bag.findIndex((b) => b.ui.visible && p.x >= b.ui.x && p.y >= b.ui.y && p.x < b.ui.x + 22 && p.y < b.ui.y + 22);
      const obj = li >= 0 ? RR.Camp.stash()[li] : bi >= 0 ? RR.Inventory.grid[this.bag[bi].index] : null;
      if (!obj) { this.tip.hide(); return; }
      const u = li >= 0 ? this.left[li] : this.bag[bi].ui;
      this.tip.show(obj, u.x, u.y, { anchorW: li >= 0 ? 26 : 22, side: li >= 0 ? 'right' : 'left', hints: [li >= 0 ? 'CLICK  TAKE' : 'CLICK  STORE'] });
    });
    this.input.on('pointerup', (p) => {
      const li = hit(this.left, p.x, p.y, 26);
      if (li >= 0) { if (RR.Camp.withdraw(li)) RR.bus.emit('ui:click', {}); this.tip.hide(); return; }
      const b = this.bag.find((x) => x.ui.visible && p.x >= x.ui.x && p.y >= x.ui.y && p.x < x.ui.x + 22 && p.y < x.ui.y + 22);
      if (b && RR.Inventory.grid[b.index]) { if (RR.Camp.deposit(b.index)) RR.bus.emit('ui:click', {}); this.tip.hide(); }
    });
    this.input.on('wheel', (p, o, dx, dy) => { if (p.x > 279) { const to = Phaser.Math.Clamp(this.bagScroll + Math.sign(dy), 0, this.bagMax); if (to !== this.bagScroll) { this.bagScroll = to; this.refresh(); } } });
    this.input.keyboard.on('keydown', (e) => { if (e.code === 'KeyQ' || e.code === 'KeyE') { this.cats.step(e.code === 'KeyE' ? 1 : -1); } });
    RR.Screens.listen(this, 'inventory:changed', () => this.refresh());
    this.refresh();
  }

  refresh() {
    const C = RR.UIKit.colors, inv = RR.Inventory, st = RR.Camp.stash();
    this.left.forEach((u, i) => u.setItem(st[i] || null));
    this.stashCount.setText(`${st.length}/${RR.Camp.STASH_SIZE}`).setTextColor(st.length >= RR.Camp.STASH_SIZE ? C.danger : C.muted);
    this.bagMax = RR.Screens.layoutBag(this.bag, this.cats.cat, this.bagScroll);
    this.bagScroll = Math.min(this.bagScroll, this.bagMax);
    RR.Screens.bagBar(this.bagBarG, 435, 84, 118, this.bagScroll, this.bagMax, 5);
    this.cats.paint();
    this.bag.forEach((b) => b.ui.setItem(inv.grid[b.index]));
    const used = inv.grid.filter(Boolean).length;
    this.bagCount.setText(`${used}/${inv.grid.length}`).setTextColor(used >= inv.grid.length ? C.danger : C.muted);
  }
});
