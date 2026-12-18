// The camp's planning desk (v0.23): RR.openScreen('Camp'). Every project with its cost (gold and materials, have/need)
// and a Build button (RR.Camp.build). Esc leaves (HUD); the camp rebuilds itself when you are back in the room.
RR.CampScreen = RR.registerScene(class Camp extends Phaser.Scene {
  constructor() { super('Camp'); }

  create() {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    RR.Screens.backdrop(this);
    const P = { x: 40, y: 12, w: 400, h: 246 };
    K.panel(this, P.x, P.y, P.w, P.h);
    K.text(this, P.x + 14, P.y + 11, 'Plans for the Camp', { font: 'title', color: C.bone });
    K.text(this, P.x + 14, P.y + 30, 'BUILD ONE PROJECT AT A TIME. CLEAR THE RUBBLE FIRST.', { font: 'small', color: C.muted });
    this.goldIcon = this.add.image(0, P.y + 17, 'ui/icon_coin');
    this.goldText = K.text(this, P.x + P.w - 14, P.y + 13, '', { color: C.goldHi, align: 'right' });
    K.nine(this, P.x + 10, P.y + 40, P.w - 20, 5, 'ui/rule');
    this.rows = Object.keys(RR.CAMP_PROJECTS).map((id, i) => this.row(P.x + 12, P.y + 50 + i * 31, P.w - 24, id));
    K.text(this, P.x + P.w / 2, P.y + P.h - 12, 'Materials come from foes, gathering spots and shops.  Esc leaves', { font: 'small', color: C.boneDim, align: 'center' });
    ['inventory:changed', 'gold:changed'].forEach((e) => RR.Screens.listen(this, e, () => this.refresh()));
    this.refresh();
    RR.Screens.popIn?.(this);
  }

  row(x, y, w, id) {
    const K = RR.UIKit, C = K.colors, p = RR.CAMP_PROJECTS[id];
    const g = this.add.graphics();
    const name = K.text(this, x + 6, y + 3, p.name, { color: C.bone });
    const text = K.text(this, x + 6, y + 15, p.text, { font: 'small', color: C.muted, maxWidth: 210 });
    const cost = K.text(this, x + w - 84, y + 3, '', { font: 'small', color: C.bone, align: 'right' });
    const mats = K.text(this, x + w - 84, y + 13, '', { font: 'small', color: C.muted, align: 'right' });
    const btn = K.button(this, x + w - 76, y + 5, 'Build', () => { if (RR.Camp.build(id)) { RR.bus.emit('ui:click', {}); this.refresh(); } }, { w: 70, h: 18 });
    return { id, g, x, y, w, name, text, cost, mats, btn };
  }

  refresh() {
    const K = RR.UIKit, C = K.colors, inv = RR.Inventory;
    this.goldText.setText(String(inv.gold));
    this.goldIcon.setX(this.goldText.x - this.goldText.width - 6);
    this.rows.forEach((r) => {
      const p = RR.CAMP_PROJECTS[r.id], done = RR.Camp.built(r.id), can = RR.Camp.canBuild(r.id);
      r.g.clear().fillStyle(C.ink, done ? 0.25 : 0.5).fillRect(r.x, r.y, r.w, 28).lineStyle(1, done ? 0x4a6a3a : C.goldDark, 0.7).strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, 27);
      r.name.setTextColor(done ? C.up : C.bone);
      r.cost.setText(done ? 'BUILT' : `${p.gold} GOLD`).setTextColor(done ? C.up : inv.gold >= p.gold ? C.goldHi : C.danger);
      r.mats.setText(done ? '' : Object.entries(p.mats).map(([m, n]) => `${RR.ITEMS[m]?.name || m} ${Math.min(inv.count(m), n)}/${n}`).join('  '))
        .setTextColor(Object.entries(p.mats).every(([m, n]) => inv.count(m) >= n) ? C.muted : C.danger);
      r.btn.setVisible(!done).setEnabled(can.ok).setLabel(can.ok ? 'Build' : (p.needs && !RR.Camp.built(p.needs)) ? 'Later' : 'Build');
    });
  }
});
