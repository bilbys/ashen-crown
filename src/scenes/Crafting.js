// Crafting screen (CRAFT team): RR.openScreen('Crafting', {station: 'forge'|'alchemy'}).
// Left: the station's recipes by category. Right: the chosen recipe with its stats, ingredients (have / need) and button.
// Mouse: click a tab, a recipe, the button; wheel scrolls. Keys: A/D tabs, W/S recipes, Enter/Space/E craft, Esc leaves (HUD).
RR.CraftingScreen = RR.registerScene(class Crafting extends Phaser.Scene {
  constructor() { super('Crafting'); }

  create(data = {}) {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    this.input.mouse?.disableContextMenu();
    this.station = RR.CRAFT_STATIONS[data.station] ? data.station : 'forge';
    const S = this.def = RR.CRAFT_STATIONS[this.station];
    this.tab = 0; this.sel = 0; this.scroll = 0; this.ROWS = 8;
    this.hover = null;

    RR.Screens.backdrop(this);
    const P = { x: 24, y: 10, w: 432, h: 250 };
    K.panel(this, P.x, P.y, P.w, P.h);
    K.text(this, 38, 21, S.name, { font: 'title', color: C.bone });
    K.text(this, 38, 40, S.sub.toUpperCase(), { font: 'small', color: C.muted });
    this.goldIcon = this.add.image(0, 27, 'ui/icon_coin');
    this.goldText = K.text(this, P.x + P.w - 14, 23, '', { color: C.goldHi, align: 'right' });
    this.learnedText = K.text(this, P.x + P.w - 14, 40, '', { font: 'small', color: C.muted, align: 'right' });
    K.nine(this, 34, 50, 412, 5, 'ui/rule');

    // category tabs
    this.tabs = [];
    let tx = 36;
    S.cats.forEach(([, label], i) => {
      const t = K.text(this, tx, 60, label, {});
      const zone = this.add.zone(tx - 3, 56, t.width + 6, 15).setOrigin(0).setInteractive();
      zone.on('pointerover', () => { K.setCursor('hand'); RR.bus.emit('ui:hover'); });
      zone.on('pointerout', () => K.setCursor('default'));
      zone.on('pointerup', () => { RR.bus.emit('ui:click'); this.setTab(i); });
      this.tabs.push({ t, x: tx, w: t.width });
      tx += t.width + 14;
    });
    this.tabLine = this.add.graphics();

    // recipe rows
    this.rows = [];
    for (let i = 0; i < this.ROWS; i++) this.rows.push(this.makeRow(34, 78 + i * 19, 208, i));
    this.scrollHint = K.text(this, 242, 62, '', { font: 'small', color: C.muted, align: 'right' });
    const g = this.add.graphics();
    g.fillStyle(C.ink, 1).fillRect(250, 60, 1, 170); g.fillStyle(C.goldDark, 0.7).fillRect(251, 60, 1, 170);

    // keys
    let hx = 36;
    [['W', ''], ['S', 'Choose'], ['A', ''], ['D', 'Category'], ['E', S.verb], ['Esc', 'Leave']].forEach(([k, t]) => {
      const cap = K.keycap(this, hx, 236, k); hx += cap.w + 2;
      if (t) { const tt = K.text(this, hx + 1, 239, t, { font: 'small', color: C.muted }); hx += tt.width + 9; }
    });

    this.detail = this.add.container(0, 0);
    this.button = K.button(this, 354, 231, S.verb, () => this.make(), { w: 90, h: 18 });
    this.note = K.text(this, 262, 237, '', { font: 'small', color: C.danger, maxWidth: 88 });
    this.tip = RR.Screens.tooltip(this);

    this.input.on('wheel', (p, o, dx, dy) => this.scrollBy(Math.sign(dy)));
    this.input.keyboard.on('keydown', (e) => this.onKey(e));
    ['inventory:changed', 'gold:changed', 'craft:learned'].forEach((ev) => RR.Screens.listen(this, ev, () => { this.dirty = true; }));
    this.setTab(0);
    RR.Screens.popIn(this);
  }

  // Crafting changes the satchel several times in one go: repaint once, on the next frame.
  update() { if (this.dirty) { this.dirty = false; this.refresh(); } }

  get recipe() { return this.list[this.sel] || null; }

  setTab(i) {
    const n = this.def.cats.length;
    this.tab = (i + n) % n; this.sel = 0; this.scroll = 0;
    this.refresh();
  }
  select(i) {
    if (!this.list.length) return;
    const n = Phaser.Math.Clamp(i, 0, this.list.length - 1);
    if (n === this.sel) return;
    this.sel = n;
    this.scroll = Phaser.Math.Clamp(this.scroll, Math.max(0, n - this.ROWS + 1), n);
    RR.bus.emit('ui:hover');
    this.refresh();
  }
  scrollBy(d) {
    const n = Phaser.Math.Clamp(this.scroll + d, 0, Math.max(0, this.list.length - this.ROWS));
    if (n !== this.scroll) { this.scroll = n; this.refresh(); }
  }
  onKey(e) {
    const k = e.code;
    if (k === 'KeyW' || k === 'ArrowUp') this.select(this.sel - 1);
    else if (k === 'KeyS' || k === 'ArrowDown') this.select(this.sel + 1);
    else if (e.repeat) return;
    else if (k === 'KeyA' || k === 'ArrowLeft') { RR.bus.emit('ui:hover'); this.setTab(this.tab - 1); }
    else if (k === 'KeyD' || k === 'ArrowRight') { RR.bus.emit('ui:hover'); this.setTab(this.tab + 1); }
    else if (k === 'KeyE' || k === 'Enter' || k === 'NumpadEnter' || k === 'Space') this.make();
  }

  makeRow(x, y, w, i) {
    const K = RR.UIKit, C = K.colors, c = this.add.container(x, y);
    const bg = this.add.graphics(), slot = K.slot(this, 0, 0, { size: 18 });
    const name = K.text(this, 23, 1, '', {}), sub = K.text(this, 23, 11, '', { font: 'small', color: C.muted });
    const zone = this.add.zone(0, 0, w, 18).setOrigin(0).setInteractive();
    c.add([bg, slot, name, sub, zone]);
    const row = { c, bg, slot, name, sub, w, hover: false };
    zone.on('pointerover', () => { row.hover = true; this.paintRow(row, i); if (c.visible) { K.setCursor('hand'); RR.bus.emit('ui:hover'); } });
    zone.on('pointerout', () => { row.hover = false; this.paintRow(row, i); K.setCursor('default'); });
    zone.on('pointerup', () => { if (this.list[i + this.scroll]) { RR.bus.emit('ui:click'); this.select(i + this.scroll); } });
    return row;
  }
  paintRow(row, i) {
    const K = RR.UIKit, C = K.colors, n = i + this.scroll, r = this.list[n];
    row.c.setVisible(!!r);
    if (!r) return;
    const on = n === this.sel, known = RR.Craft.known(r.id), ok = known && RR.Craft.can(r.id).ok, it = RR.ITEMS[r.out];
    row.bg.clear();
    if (on || row.hover) { row.bg.fillStyle(on ? 0x2a2218 : 0x1e1a1e, 1).fillRect(-2, -1, row.w + 4, 20); if (on) row.bg.fillStyle(C.gold, 1).fillRect(-2, -1, 1, 20); }
    if (!known) {
      row.slot.setItem(null).setAlpha(0.5);
      row.name.setText('Unwritten recipe').setTextColor(0x5a5450);
      row.sub.setText('FOUND ON A SCROLL').setTextColor(0x4e4852);
      return;
    }
    row.slot.setItem({ id: r.out, qty: r.qty }).setAlpha(ok ? 1 : 0.55);
    row.name.setText(it.name).setTextColor(ok ? K.rarity(it.rarity).color : C.muted);
    row.sub.setText(ok ? 'READY' : 'MISSING MATERIALS').setTextColor(ok ? C.up : C.muted);
    if (!ok && RR.Craft.can(r.id).reason === 'Not enough gold') row.sub.setText('NOT ENOUGH GOLD');
  }

  refresh() {
    const K = RR.UIKit, C = K.colors, inv = RR.Inventory, cats = this.def.cats;
    this.list = RR.Craft.list(this.station, cats[this.tab][0]);
    this.sel = Math.min(this.sel, Math.max(0, this.list.length - 1));
    this.goldText.setText(String(inv?.gold ?? 0));
    this.goldIcon.setX(this.goldText.x - this.goldText.width - 6);
    const all = RR.Craft.list(this.station);
    this.learnedText.setText(`${all.filter((r) => RR.Craft.known(r.id)).length} / ${all.length} RECIPES KNOWN`);
    this.tabLine.clear();
    this.tabs.forEach((t, i) => {
      t.t.setTextColor(i === this.tab ? C.goldHi : C.muted);
      if (i === this.tab) this.tabLine.fillStyle(C.gold, 1).fillRect(t.x, 71, t.w, 1);
    });
    this.rows.forEach((r, i) => this.paintRow(r, i));
    this.scrollHint.setText(this.list.length > this.ROWS ? `${this.sel + 1} / ${this.list.length}` : '');
    this.paintDetail();
  }

  paintDetail() {
    const K = RR.UIKit, C = K.colors, S = RR.Screens, inv = RR.Inventory, D = this.detail, r = this.recipe;
    D.removeAll(true);
    this.tip.hide();
    const X = 262, R = 444, add = (o) => { D.add(o); return o; };
    const known = !!r && RR.Craft.known(r.id);
    this.button.setVisible(known);
    this.note.setText('');
    if (!r) return;
    if (!known) {
      add(K.text(this, X, 62, 'Unwritten recipe', { color: C.boneDim }));
      add(K.text(this, X, 78, 'Someone wrote this down once. Look for scrolls in chests and on the strongest of your foes; the darker the land, the rarer the recipe.', { color: C.lore, maxWidth: R - X }));
      return;
    }
    const it = RR.ITEMS[r.out], rar = K.rarity(it.rarity), gear = RR.GEAR_TYPES.includes(it.type);
    const slot = add(K.slot(this, X, 60, { size: 24, onHover: (over) => (over ? this.tip.show({ id: r.out, qty: 1 }, X, 60, { compare: gear, anchorW: 24, side: 'left' }) : this.tip.hide()) }));
    slot.setItem({ id: r.out, qty: r.qty });
    add(K.text(this, X + 30, 61, it.name, { color: rar.color, maxWidth: R - X - 30 }));
    const owned = inv.count(r.out);
    add(K.text(this, X + 30, 74, `${rar.name} ${RR.ITEM_TYPES[it.type]}${r.qty > 1 ? `   MAKES ${r.qty}` : ''}${owned ? `   OWNED ${owned}` : ''}`.toUpperCase(), { font: 'small', color: C.muted }));
    let y = 90;
    // stats against what is worn, or what the brew does
    const cmp = gear ? inv.compare({ id: r.out, qty: 1 }) : {};
    Object.keys(it.stats || {}).slice(0, 5).forEach((k) => {
      add(K.text(this, X, y, RR.STAT_INFO[k]?.label || k, { color: C.boneDim }));
      let right = R;
      if (cmp[k]) { const d = add(K.text(this, right, y, S.fmtDelta(k, cmp[k]), { color: cmp[k] > 0 ? C.up : C.down, align: 'right' })); right -= d.width + 5; }
      add(K.text(this, right, y, S.fmtStat(k, it.stats[k], it), { color: C.bone, align: 'right' }));
      y += 11;
    });
    const u = it.use || {}, secs = (u.buff?.duration || 0) / 1000;
    [u.desc, u.heal && `Restores ${u.heal} health`, u.mana && `Restores ${u.mana} mana`, u.stamina && `Restores ${u.stamina} stamina`,
      u.buff?.regen && `+${u.buff.regen} health/s for ${secs}s`,
      ...Object.entries(u.buff?.stats || {}).map(([k, v]) => `${S.fmtStat(k, v)} ${RR.STAT_INFO[k]?.label || k} for ${secs}s`)].filter(Boolean)
      .forEach((s) => { const t = add(K.text(this, X, y, s, { color: C.goldHi, maxWidth: R - X })); y += t.height + 1; });

    // ingredients
    y = Math.max(y + 4, 148);
    add(K.text(this, X, y, 'INGREDIENTS', { font: 'small', color: C.gold }));
    add(K.text(this, R, y, 'HAVE / NEED', { font: 'small', color: C.muted, align: 'right' }));
    y += 9;
    const lines = r.needs.length + 1, step = Math.min(15, Math.floor((229 - y) / lines));
    r.needs.forEach(([id, n]) => {
      const m = RR.ITEMS[id], have = inv.count(id), ok = have >= n;
      add(K.icon(this, X + 7, y + 6, m.icon));
      const worn = !ok && RR.GEAR_TYPES.includes(m.type) && RR.EQUIP_SLOTS.some((s) => inv.equipment[s]?.id === id);
      add(K.text(this, X + 18, y + 2, worn ? `${m.name} (worn)` : m.name, { color: ok ? C.bone : C.muted }));
      add(K.text(this, R, y + 2, `${have} / ${n}`, { color: ok ? C.up : C.danger, align: 'right' }));
      y += step;
    });
    const rich = inv.gold >= r.gold;
    add(this.add.image(X + 7, y + 6, 'ui/icon_coin'));
    add(K.text(this, X + 18, y + 2, 'Gold', { color: rich ? C.bone : C.muted }));
    add(K.text(this, R, y + 2, String(r.gold), { color: rich ? C.goldHi : C.danger, align: 'right' }));

    const can = RR.Craft.can(r.id);
    this.button.setEnabled(can.ok);
    this.note.setText(can.ok ? '' : can.reason).setTextColor(C.danger);
  }

  make() {
    const r = this.recipe;
    if (!r || !RR.Craft.known(r.id)) { RR.bus.emit('ui:hover'); return; }
    const can = RR.Craft.can(r.id);
    if (!can.ok || !RR.Craft.craft(r.id)) { RR.bus.emit('ui:hover'); if (can.ok) this.note.setText('Inventory full'); return; }
    this.dirty = false;
    this.refresh();
    this.note.setText(`Made ${RR.ITEMS[r.out].name}`).setTextColor(RR.UIKit.colors.goldHi);
    const f = this.add.rectangle(262, 60, 24, 24, 0xffe0a0, 0.8).setOrigin(0);
    this.tweens.add({ targets: f, alpha: 0, duration: 320, onComplete: () => f.destroy() });
  }
});
