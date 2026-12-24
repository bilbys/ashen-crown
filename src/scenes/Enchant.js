// The enchanting screen (v1.4): RR.openScreen('Enchant'), from Brann. Left: everything you wear and every piece of gear in the
// satchel. Right: the chosen piece, its places, and what may be set in them (src/systems/enchant.js). Esc leaves (HUD).
RR.EnchantScreen = RR.registerScene(class Enchant extends Phaser.Scene {
  constructor() { super('Enchant'); }

  create() {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    RR.Screens.backdrop(this);
    K.panel(this, 24, 10, 432, 250);
    K.text(this, 38, 21, 'Crown and Steel', { font: 'title', color: C.bone });
    K.text(this, 38, 40, 'SET CROWN-SPLINTERS INTO YOUR GEAR', { font: 'small', color: C.muted });
    K.nine(this, 34, 50, 412, 5, 'ui/rule');
    this.add.image(414, 28, 'items/materials/crown_splinter');
    this.have = K.text(this, 426, 25, '', { color: C.goldHi });
    K.text(this, 38, 60, 'WORN', { font: 'small', color: C.gold });
    K.text(this, 38, 126, 'SATCHEL', { font: 'small', color: C.gold });
    this.more = K.text(this, 190, 126, '', { font: 'small', color: C.muted, align: 'right' });
    const cell = (i, y) => K.slot(this, 38 + (i % 6) * 26, y + Math.floor(i / 6) * 26, { size: 24, onClick: (c) => { if (c.obj) { this.pick = c.obj; this.refresh(); } } });
    this.worn = RR.EQUIP_SLOTS.map((k, i) => cell(i, 69));
    this.bag = Array.from({ length: 24 }, (_, i) => cell(i, 135));
    const g = this.add.graphics();
    g.fillStyle(C.ink, 1).fillRect(202, 60, 1, 186); g.fillStyle(C.goldDark, 0.7).fillRect(203, 60, 1, 186);
    this.mark = this.add.graphics();
    this.top = 0; this.made = [];
    this.input.on('wheel', (p, o, dx, dy) => { if (p.x < 200) { this.top = Math.max(0, this.top + Math.sign(dy)); this.refresh(); } });
    RR.Screens.listen(this, 'inventory:changed', () => this.refresh());
    this.pick = RR.Inventory.equipment.weapon || RR.EQUIP_SLOTS.map((k) => RR.Inventory.equipment[k]).find(Boolean) || null;
    this.refresh();
  }

  refresh() {
    const K = RR.UIKit, C = K.colors, X = RR.Enchant, inv = RR.Inventory;
    this.have.setText(String(inv.count(X.ITEM)));
    const gear = inv.grid.filter((s) => s && X.room(s));
    this.top = Math.min(this.top, Math.max(0, Math.ceil(gear.length / 6) - 4));
    this.more.setText(gear.length > 24 ? `${this.top + 1}/${Math.ceil(gear.length / 6) - 3}` : '');
    const put = (c, s) => { c.obj = s || null; c.setItem(s || null); };
    this.worn.forEach((c, i) => put(c, inv.equipment[RR.EQUIP_SLOTS[i]]));
    this.bag.forEach((c, i) => put(c, gear[this.top * 6 + i]));
    this.mark.clear();
    const at = [...this.worn, ...this.bag].find((c) => c.obj && c.obj === this.pick);
    if (at) this.mark.lineStyle(1, C.goldHi, 1).strokeRect(at.x + 0.5, at.y + 0.5, 23, 23);
    this.made.forEach((o) => o.destroy()); this.made = [];
    const add = (o) => { this.made.push(o); return o; }, s = this.pick;
    if (!s) { add(K.text(this, 324, 130, 'Choose a piece of gear', { color: C.muted, align: 'center' })); return; }
    const it = inv.itemOf(s), R = K.rarity(it.rarity), room = X.room(s);
    add(K.text(this, 214, 60, it.name, { color: R.color, maxWidth: 228 }));
    add(K.text(this, 214, 82, `HOLDS ${room} ENCHANTMENT${room > 1 ? 'S' : ''}${room < 3 ? '. FINER GEAR HOLDS MORE' : ''}`, { font: 'small', color: C.muted }));
    for (let n = 0; n < room; n++) this.row(add, s, n, 92 + n * 51);
  }

  row(add, s, n, y) {
    const K = RR.UIKit, C = K.colors, X = RR.Enchant, e = s.ench?.[n], x = 212, w = 234;
    const g = add(this.add.graphics());
    g.fillStyle(C.ink, 0.5).fillRect(x, y, w, 47);
    g.lineStyle(1, e ? 0xa860d8 : C.goldDark, 0.8).strokeRect(x + 0.5, y + 0.5, w - 1, 46);
    if (e) {
      const d = RR.ENCHANTS[e.id];
      add(K.text(this, x + 6, y + 5, `${d.name} ${X.NUM[e.rank]}`, { color: C.goldHi }));
      const say = add(K.text(this, x + 6, y + 19, d.desc(e.rank), { font: 'small', color: C.bone, maxWidth: 154 }));
      if (e.rank < X.MAX) { // pointing at Raise shows what the next rank does
        const up = add(K.button(this, x + w - 70, y + 5, `Raise (${X.cost(e.rank + 1)})`, () => X.raise(s, n), { w: 65, h: 17 })).setEnabled(RR.Inventory.count(X.ITEM) >= X.cost(e.rank + 1));
        up.bg.on('pointerover', () => say.setText(d.desc(e.rank + 1)).setTextColor(C.up)).on('pointerout', () => say.setText(d.desc(e.rank)).setTextColor(C.bone));
      }
      add(K.button(this, x + w - 70, y + 25, 'Scrape off', () => X.scrape(s, n), { w: 65, h: 17 }));
      return;
    }
    const say = add(K.text(this, x + 6, y + 29, 'Choose one, for one splinter.', { font: 'small', color: C.muted, maxWidth: w - 12 }));
    X.offers(s, n).forEach((id, i) => {
      const b = add(K.button(this, x + 5 + i * 75, y + 6, RR.ENCHANTS[id].name, () => X.set(s, n, id), { w: 74, h: 17 }));
      b.bg.on('pointerover', () => say.setText(RR.ENCHANTS[id].desc(1)));
      b.setEnabled(RR.Inventory.count(X.ITEM) >= 1);
    });
  }
});
