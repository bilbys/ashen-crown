// The bounty board screen (v0.22): RR.openScreen('Bounties'), from the board in Reeve's Hall. Today's three bounties
// (RR.Bounties) with progress, the reward, and a Claim button once done. Esc leaves (HUD). Click Claim, or 1-3.
RR.BountiesScreen = RR.registerScene(class Bounties extends Phaser.Scene {
  constructor() { super('Bounties'); }

  create() {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    RR.Screens.backdrop(this);
    const P = { x: 70, y: 40, w: 340, h: 190 };
    K.panel(this, P.x, P.y, P.w, P.h);
    K.text(this, P.x + 14, P.y + 11, 'Bounties of Hollowmere', { font: 'title', color: C.bone });
    K.text(this, P.x + 14, P.y + 30, 'POSTED BY REEVE ALDRIC. NEW ONES EACH DAY.', { font: 'small', color: C.muted });
    K.nine(this, P.x + 10, P.y + 40, P.w - 20, 5, 'ui/rule');
    this.rows = RR.Bounties.list().map((b, i) => this.row(P.x + 14, P.y + 52 + i * 42, P.w - 28, i));
    K.text(this, P.x + P.w / 2, P.y + P.h - 14, 'Kills count from the moment a bounty is posted.  Esc leaves', { font: 'small', color: C.boneDim, align: 'center' });
    this.input.keyboard.on('keydown', (e) => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0) this.claim(i); });
    this.refresh();
  }

  row(x, y, w, i) {
    const K = RR.UIKit, C = K.colors, b = RR.Bounties.list()[i];
    const g = this.add.graphics();
    g.fillStyle(C.ink, 0.5).fillRect(x, y, w, 36);
    g.lineStyle(1, b.boss ? 0x8a2a18 : C.goldDark, 0.8).strokeRect(x + 0.5, y + 0.5, w - 1, 35);
    const icon = this.add.image(x + 16, y + 18, b.boss ? 'ui/atlas/marker_boss' : 'ui/icon_quest').setScale(b.boss ? 2 : 1);
    const name = K.text(this, x + 34, y + 5, b.boss ? `Slay ${b.name}` : `Slay ${b.n} ${b.name}${b.n > 1 && !/s$/.test(b.name) ? 's' : ''}`, { color: b.boss ? 0xe06a50 : C.bone });
    const prog = K.text(this, x + 34, y + 20, '', { font: 'small', color: C.muted });
    const pay = K.text(this, x + w - 86, y + 5, `${b.gold} gold`, { color: C.goldHi, align: 'right' });
    const rep = K.text(this, x + w - 86, y + 20, `Hollowmere +${b.rep}`, { font: 'small', color: C.muted, align: 'right' });
    const btn = K.button(this, x + w - 78, y + 9, 'Claim', () => this.claim(i), { w: 72, h: 18 });
    return { b, name, prog, pay, rep, btn, icon };
  }

  claim(i) {
    if (!RR.Bounties.claim(i)) return;
    RR.bus.emit('ui:click', {});
    this.refresh();
  }

  refresh() {
    const C = RR.UIKit.colors;
    this.rows.forEach((r) => {
      const b = r.b, done = b.got >= b.n;
      r.prog.setText(b.claimed ? 'Paid. Thank you, hunter.' : done ? 'Done. Claim your pay.' : `${b.got} / ${b.n}${b.elite ? '   Elites are bigger and tougher' : ''}`)
        .setTextColor(b.claimed ? C.muted : done ? C.up : C.muted);
      r.btn.setEnabled(done && !b.claimed).setLabel(b.claimed ? 'Paid' : 'Claim');
      r.btn.setVisible(done || b.claimed);
    });
  }
});
