// Shop screen (SCREENS team): RR.openScreen('Shop', {shopId}). Stock from RR.SHOPS (src/data/shops.js).
// Click a ware to buy it; click an item in your satchel to sell it (rare and better ask first). Esc closes (HUD).
// Prices: the shop's price, never below the item's base value (RR.ShopPrice), then up to 15% up or down for standing with
// the faction that runs the shop (RR.Rep), which also puts extra wares on the shelf. Legendaries are never sold here.
// A blacksmith shop (npc 'blacksmith') also has a Reforge page: +1..+5 on weapons and armor for gold.
RR.ShopPrice = (entry) => {
  const it = RR.ITEMS?.[entry.id];
  return Math.max(entry.price || 0, it?.price || 0);
};
RR.ShopScreen = RR.registerScene(class Shop extends Phaser.Scene {
  constructor() { super('Shop'); }

  create(data = {}) {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    this.input.mouse?.disableContextMenu();
    this.shopId = data.shopId;
    const shop = this.shop = RR.SHOPS?.[data.shopId];
    if (!shop) { this.time.delayedCall(0, () => RR.closeScreen('Shop')); return; }
    const npc = RR.NPCS?.[shop.npc] || {};
    const rep = RR.Rep;
    this.wares = [...(shop.stock || []), ...(rep?.stock(this.shopId) || [])].filter((s) => { const it = RR.ITEMS?.[s.id]; return it && !it.legendary && it.rarity !== 'legendary'; })
      .map((s) => ({ ...s, price: rep ? rep.price(RR.ShopPrice(s), this.shopId) : RR.ShopPrice(s) }));
    this.stock = this.wares;
    this.mode = 'buy';
    this.canReforge = shop.npc === 'blacksmith' || data.shopId === 'blacksmith' || !!shop.reforge;
    this.scroll = 0;
    this.ROWS = 9;

    RR.Screens.backdrop(this);
    const P = this.P = { x: 24, y: 10, w: 432, h: 250 };
    K.panel(this, P.x, P.y, P.w, P.h);

    // header: portrait, shop name, merchant
    const pk = npc.portrait && this.textures.exists(npc.portrait) ? npc.portrait : null;
    if (pk) this.add.image(38, 22, pk).setOrigin(0);
    this.add.image(36, 20, 'ui/portrait_frame').setOrigin(0);
    K.text(this, 80, 21, shop.name, { font: 'title', color: C.bone });
    K.text(this, 80, 40, `${npc.name || ''}${npc.title ? ', ' + npc.title : ''}`.toUpperCase(), { font: 'small', color: C.muted });
    const faction = rep?.shopFaction(this.shopId);
    if (faction) {
      const t = rep.tierInfo(faction), pct = Math.round((t.price - 1) * 100);
      K.text(this, 80, 50, `${RR.FACTIONS[faction].name}: ${t.name}${pct ? `   prices ${pct > 0 ? '+' : ''}${pct}%` : ''}`.toUpperCase(), { font: 'small', color: t.color });
    }
    this.goldIcon = this.add.image(0, 27, 'ui/icon_coin');
    this.goldText = K.text(this, P.x + P.w - 14, 23, '', { color: C.goldHi, align: 'right' });
    K.nine(this, 34, 60, 412, 5, 'ui/rule');

    // wares (left)
    this.waresHead = K.text(this, 36, 68, 'WARES', { font: 'small', color: C.gold });
    K.text(this, 268, 68, 'PRICE', { font: 'small', color: C.muted, align: 'right' });
    if (this.canReforge) {
      this.modeBtn = K.button(this, P.x + P.w - 94, 38, 'Reforge', () => this.setMode(this.mode === 'buy' ? 'reforge' : 'buy'), { w: 80, h: 16 });
    }
    this.rowsC = this.add.container(0, 0);
    this.rows = [];
    for (let i = 0; i < this.ROWS; i++) this.rows.push(this.makeRow(34, 76 + i * 19, 236));
    const g = this.add.graphics();
    g.fillStyle(C.ink, 1).fillRect(278, 68, 1, 170); g.fillStyle(C.goldDark, 0.7).fillRect(279, 68, 1, 170);
    this.scrollHint = K.text(this, 152, 247, '', { font: 'small', color: C.muted, align: 'center' });

    // satchel (right)
    K.text(this, 290, 68, 'YOUR SATCHEL', { font: 'small', color: C.gold });
    this.bagCount = K.text(this, 434, 68, '', { font: 'small', color: C.muted, align: 'right' });
    this.bag = [];
    for (let i = 0; i < (RR.GRID_SIZE || 30); i++) {
      const ui = K.slot(this, 290 + (i % 6) * 24, 78 + Math.floor(i / 6) * 24, { size: 22 });
      this.bag.push({ index: i, ui });
    }
    K.text(this, 362, 202, 'Click an item to sell it', { font: 'small', color: 0x4e4852, align: 'center' });
    this.saleText = K.text(this, 362, 214, '', { align: 'center', color: C.goldHi });

    // footer
    let hx = 290;
    [['LMB', 'Buy / Sell'], ['Esc', 'Leave']].forEach(([k, t]) => {
      const cap = K.keycap(this, hx, 236, k); hx += cap.w + 3;
      const tt = K.text(this, hx, 239, t, { font: 'small', color: C.muted }); hx += tt.width + 10;
    });

    this.tip = RR.Screens.tooltip(this);
    this.setupInput();
    ['inventory:changed', 'gold:changed', 'equip:changed'].forEach((e) => RR.Screens.listen(this, e, () => this.refresh()));
    this.refresh();
    RR.Screens.popIn(this);
  }

  makeRow(x, y, w) {
    const K = RR.UIKit, C = K.colors;
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    const slot = K.slot(this, 0, 0, { size: 18 });
    const name = K.text(this, 23, 1, '', {});
    const type = K.text(this, 23, 11, '', { font: 'small', color: C.muted });
    const price = K.text(this, w - 2, 4, '', { align: 'right' });
    const coin = this.add.image(0, 8, 'ui/icon_coin');
    c.add([bg, slot, name, type, price, coin]);
    const zone = this.add.zone(0, 0, w, 18).setOrigin(0).setInteractive();
    c.add(zone);
    const row = { c, bg, slot, name, type, price, coin, zone, w, x, y, entry: null, hover: false };
    zone.on('pointerover', () => { row.hover = true; this.paintRow(row); if (row.entry) { RR.bus.emit('ui:hover'); K.setCursor('hand'); this.tipRow(row); } });
    zone.on('pointerout', () => { row.hover = false; this.paintRow(row); K.setCursor('default'); this.tip.hide(); });
    zone.on('pointerup', () => { if (row.entry) this.buy(row); });
    return row;
  }

  // Wares <-> Reforge (blacksmith only).
  setMode(mode) {
    this.mode = mode;
    this.scroll = 0;
    this.modeBtn?.setLabel(mode === 'buy' ? 'Reforge' : 'Wares');
    this.waresHead.setText(mode === 'buy' ? 'WARES' : 'REFORGE YOUR GEAR');
    this.tip.hide();
    this.refresh();
  }
  // Reforge rows: equipped gear first, then weapons and armor in the satchel.
  reforgeList() {
    const inv = RR.Inventory;
    if (!inv) return [];
    const out = [];
    RR.EQUIP_SLOTS.forEach((slot) => { const o = inv.equipment[slot]; if (o && inv.canUpgrade({ ...o, up: 0 })) out.push({ ref: { area: 'equip', slot }, equipped: true }); });
    inv.grid.forEach((o, index) => { if (o && inv.canUpgrade({ ...o, up: 0 })) out.push({ ref: { area: 'grid', index } }); });
    return out;
  }
  paintReforge(row) {
    const K = RR.UIKit, C = K.colors, inv = RR.Inventory, e = row.entry, obj = inv.get(e.ref);
    if (!obj) { row.c.setVisible(false); return; }
    const it = inv.itemOf(obj), max = (obj.up || 0) >= RR.MAX_UPGRADE, cost = inv.upgradeCost(obj), ok = !max && inv.gold >= cost;
    row.bg.clear();
    if (row.hover) { row.bg.fillStyle(ok ? 0x2a2218 : 0x22161a, 1).fillRect(-2, -1, row.w + 4, 20); row.bg.fillStyle(ok ? C.gold : C.blood, 1).fillRect(-2, -1, 1, 20); }
    row.slot.setItem(obj).setAlpha(1);
    row.name.setText(it.name).setTextColor(K.rarity(it.rarity).color);
    const gain = inv.upgradeStats(RR.ITEMS[obj.id], (obj.up || 0) + 1), now = inv.upgradeStats(RR.ITEMS[obj.id], obj.up || 0);
    const what = Object.entries(gain).map(([k, v]) => `${RR.STAT_INFO[k].label} +${v - (now[k] || 0)}`).join(' ');
    row.type.setText(max ? 'MASTERWORK' : `${e.equipped ? 'EQUIPPED   ' : ''}${what}`.toUpperCase());
    row.price.setText(max ? '-' : String(cost)).setTextColor(max ? C.muted : ok ? C.goldHi : C.danger);
    row.coin.setVisible(!max).setX(row.w - 2 - row.price.width - 6);
  }

  paintRow(row) {
    const K = RR.UIKit, C = K.colors, e = row.entry;
    row.c.setVisible(!!e);
    if (!e) return;
    if (e.ref) { this.paintReforge(row); return; }
    row.coin.setVisible(true);
    const it = RR.ITEMS[e.id];
    const ok = (RR.Inventory?.gold ?? 0) >= e.price;
    row.bg.clear();
    if (row.hover) { row.bg.fillStyle(ok ? 0x2a2218 : 0x22161a, 1).fillRect(-2, -1, row.w + 4, 20); row.bg.fillStyle(ok ? C.gold : C.blood, 1).fillRect(-2, -1, 1, 20); }
    row.slot.setItem(e.id).setAlpha(ok ? 1 : 0.5);
    row.name.setText(it.name).setTextColor(ok ? K.rarity(it.rarity).color : 0x5a5450);
    const owned = RR.Inventory?.count?.(e.id) || 0;
    row.type.setText(`${e.tier ? 'KEPT FOR FRIENDS   ' : ''}${RR.ITEM_TYPES?.[it.type] || it.type}${owned ? `   OWNED ${owned}` : ''}`.toUpperCase());
    row.price.setText(String(e.price)).setTextColor(ok ? C.goldHi : C.danger);
    row.coin.setX(row.w - 2 - row.price.width - 6);
  }

  tipRow(row) {
    const e = row.entry;
    if (e.ref) {
      const inv = RR.Inventory, obj = inv.get(e.ref);
      if (!obj) return;
      const max = (obj.up || 0) >= RR.MAX_UPGRADE, cost = inv.upgradeCost(obj);
      this.tip.show(obj, row.x, row.y, { anchorW: row.w + 2, price: max ? null : { label: `REFORGE TO +${(obj.up || 0) + 1}`, value: cost, ok: inv.gold >= cost },
        hints: [max ? 'ALREADY A MASTERWORK' : inv.gold >= cost ? 'CLICK  REFORGE' : 'NOT ENOUGH GOLD'] });
      return;
    }
    const ok = (RR.Inventory?.gold ?? 0) >= e.price;
    this.tip.show({ id: e.id, qty: 1 }, row.x, row.y, { compare: true, anchorW: row.w + 2, price: { label: 'PRICE', value: e.price, ok }, hints: [ok ? 'CLICK  BUY' : 'NOT ENOUGH GOLD'] });
  }

  refresh() {
    const K = RR.UIKit, C = K.colors, inv = RR.Inventory;
    this.stock = this.mode === 'reforge' ? this.reforgeList() : this.wares;
    this.goldText.setText(String(inv?.gold ?? 0));
    this.goldIcon.setX(this.goldText.x - this.goldText.width - 6);
    this.rows.forEach((r, i) => { r.entry = this.stock[i + this.scroll] || null; this.paintRow(r); });
    const more = this.stock.length - this.ROWS;
    this.scrollHint.setText(more > 0 ? 'SCROLL FOR MORE' : '');
    if (!inv) return;
    this.bag.forEach((b) => b.ui.setItem(inv.grid[b.index]));
    const used = inv.grid.filter(Boolean).length;
    this.bagCount.setText(`${used}/${inv.grid.length}`).setTextColor(used >= inv.grid.length ? C.danger : C.muted);
    if (this.hoverBag) this.tipBag(this.hoverBag);
    const hr = this.rows.find((r) => r.hover && r.entry);
    if (hr) this.tipRow(hr);
  }

  buy(row) {
    const e = row.entry, inv = RR.Inventory;
    if (!inv || this.blocked()) return;
    if (e.ref) {
      const obj = inv.get(e.ref);
      if (!obj || (obj.up || 0) >= RR.MAX_UPGRADE) { RR.bus.emit('ui:hover'); return; }
      const cost = inv.upgradeCost(obj);
      if (inv.upgrade(e.ref)) { RR.bus.emit('ui:click'); RR.bus.emit('shop:reforge', { id: obj.id, up: obj.up }); this.flash(`Reforged ${inv.itemOf(obj).name}`, -cost); }
      else RR.bus.emit('ui:hover');
      return;
    }
    if (inv.gold < e.price) { RR.bus.emit('ui:hover'); RR.bus.emit('toast', { text: 'Not enough gold', color: RR.UIKit.colors.danger }); return; }
    if (inv.buy(e.id, e.price)) {
      RR.bus.emit('ui:click');
      this.flash(`Bought ${RR.ITEMS[e.id].name}`, -e.price);
    }
  }

  // ---- satchel: hover + click to sell
  bagAt(x, y) { return this.bag.find((b) => x >= b.ui.x && y >= b.ui.y && x < b.ui.x + 22 && y < b.ui.y + 22) || null; }
  blocked() { return !!(this.confirmBox && this.confirmBox.active); }

  setupInput() {
    this.input.on('pointermove', (p) => {
      if (this.blocked()) return;
      const b = this.bagAt(p.x, p.y);
      if (b === this.hoverBag) return;
      if (this.hoverBag) this.hoverBag.ui.setHighlight(false);
      this.hoverBag = b;
      if (b) { b.ui.setHighlight(true); if (RR.Inventory?.grid[b.index]) RR.bus.emit('ui:hover'); this.tipBag(b); } else if (!this.rows.some((r) => r.hover)) this.tip.hide();
    });
    this.input.on('pointerdown', (p) => { this.pressBag = this.blocked() ? null : this.bagAt(p.x, p.y); });
    this.input.on('pointerup', (p) => {
      const b = this.bagAt(p.x, p.y), pressed = this.pressBag;
      this.pressBag = null;
      if (!this.blocked() && b && b === pressed) this.sell(b);
    });
    this.input.on('wheel', (p, o, dx, dy) => {
      const max = Math.max(0, this.stock.length - this.ROWS);
      const n = Phaser.Math.Clamp(this.scroll + Math.sign(dy), 0, max);
      if (n !== this.scroll) { this.scroll = n; this.refresh(); }
    });
  }

  tipBag(b) {
    const obj = RR.Inventory?.grid[b.index];
    if (!obj) { this.tip.hide(); return; }
    const v = RR.Inventory.sellValue(obj);
    this.tip.show(obj, b.ui.x, b.ui.y, { compare: true, anchorW: 22, side: 'left', price: v ? { label: 'SELLS FOR', value: v } : null, hints: [v ? 'CLICK  SELL' : 'CANNOT BE SOLD'] });
  }

  sell(b) {
    const inv = RR.Inventory, obj = inv?.grid[b.index];
    if (!obj) return;
    const v = inv.sellValue(obj), it = inv.itemOf(obj);
    if (!v) { RR.bus.emit('ui:hover'); RR.bus.emit('toast', { text: `${this.shop.name.replace(/'s .*/, '')} won't take that`, color: RR.UIKit.colors.muted }); return; }
    const doSell = () => {
      if (inv.grid[b.index] !== obj) return;
      const got = inv.sell(b.index);
      if (got) { RR.bus.emit('ui:click'); this.flash(`Sold ${it.name}`, got); }
    };
    if ((RR.RARITY?.[it.rarity]?.order ?? 0) >= 2 || obj.affixes) {
      this.tip.hide();
      this.confirmBox = RR.UIKit.confirm(this, `Sell ${it.name} for ${v} gold?`, () => { this.confirmBox = null; doSell(); }, () => { this.confirmBox = null; }, { yes: 'Sell', no: 'Keep' });
    } else doSell();
  }

  // Short line under the satchel: "Sold X  +12".
  flash(text, delta) {
    const C = RR.UIKit.colors;
    this.saleText.setText(`${text}  ${delta > 0 ? '+' : ''}${delta}`).setTextColor(delta > 0 ? C.goldHi : C.boneDim).setAlpha(1);
    this.tweens.killTweensOf(this.saleText);
    this.tweens.add({ targets: this.saleText, alpha: 0, delay: 1400, duration: 400 });
  }

  handleEsc() {
    if (this.blocked()) { this.confirmBox.cancel(); return true; }
    return false;
  }
});
