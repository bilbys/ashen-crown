// The key guide (v1.3): a framed card of the important keys, shown once the first time you step out of the Last
// Lantern (RR.ns('tips').keys), and again from Settings > Controls or the admin Testing page: RR.KeyGuide.show().
// Keys are read from RR.Keys, so rebinds show as they are. The check-mark button, Enter, E or Esc close it.
RR.KeyGuide = {
  show() { return RR.openScreen('KeyGuide'); },
  // left column, then right column: [name, actions or fixed text]
  ROWS: [
    [['Move', ['up', 'left', 'down', 'right']], ['Attack', 'L-Mouse'], ['Heavy, block, bow', 'R-Mouse'], ['Roll', ['roll']], ['Weapon art', ['art']], ['Talk, open, use', ['interact']], ['Spells', ['spell1', 'spell2']], ['Potions and items', ['hot1', 'hot2', 'hot3', 'hot4']]],
    [['Satchel', ['inventory']], ['Atlas', ['atlas']], ['Quest book', ['quests']], ['Skills', ['skills']], ['Companion', ['companion']], ['Quest tracker', ['tracker']], ['Pause and settings', 'Esc']],
  ],
};
RR.KeyGuideScreen = RR.registerScene(class KeyGuide extends Phaser.Scene {
  constructor() { super('KeyGuide'); }

  create() {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    RR.Screens.backdrop(this, 0.5);
    const W = 340, H = 204, x = Math.round((RR.VIEW_W - W) / 2), y = Math.round((RR.VIEW_H - H) / 2) - 4;
    K.panel(this, x, y, W, H, { style: 'gold' });
    this.add.image(x + W / 2, y - 2, 'ui/ornament').setOrigin(0.5, 0.5);
    K.text(this, x + W / 2, y + 11, 'The Ways of the Road', { font: 'title', color: C.goldHi, align: 'center', fx: 'outline' });
    K.text(this, x + W / 2, y + 28, 'WHAT EVERY WANDERER SHOULD KNOW', { font: 'small', color: C.muted, align: 'center', letterSpacing: 1 });
    K.nine(this, x + 12, y + 38, W - 24, 5, 'ui/rule');
    const colW = (W - 36) / 2;
    RR.KeyGuide.ROWS.forEach((rows, col) => rows.forEach(([name, keys], i) => {
      const rx = x + 14 + col * (colW + 8), ry = y + 48 + i * 16;
      K.text(this, rx, ry + 2, name, { color: C.bone });
      const caps = typeof keys === 'string' ? [keys] : keys.map((a) => RR.Keys.label(a));
      let kx = rx + colW;
      for (let j = caps.length - 1; j >= 0; j--) { const cap = K.keycap(this, 0, ry, caps[j]); kx -= cap.w; cap.x = kx; kx -= 2; }
    }));
    // the check-mark button: an iron plate with a gold seal and a tick
    const bw = 104, bh = 20, bx = x + (W - bw) / 2, by = y + H - 28;
    this.btn = { x: bx, y: by, w: bw, h: bh };
    this.g = this.add.graphics();
    this.label = K.text(this, bx + 28, by + 6, 'Understood', { color: C.goldHi });
    const z = this.add.zone(bx, by, bw, bh).setOrigin(0).setInteractive();
    z.on('pointerover', () => { K.setCursor('hand'); RR.bus.emit('ui:hover', {}); this.paint(true); });
    z.on('pointerout', () => { K.setCursor('default'); this.paint(false); });
    z.on('pointerup', () => this.close());
    this.paint(false);
    this.input.keyboard.on('keydown', (e) => {
      if (['Enter', 'NumpadEnter', 'Escape', 'Space'].includes(e.code) || RR.Keys.is('interact', e)) this.close();
    });
    RR.Screens.popIn(this);
  }

  paint(hot) {
    const C = RR.UIKit.colors, b = this.btn, g = this.g;
    g.clear();
    g.fillStyle(C.ink, 1).fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
    for (let i = 0; i < b.h; i++) g.fillStyle(Phaser.Display.Color.GetColor(...[0x2a, 0x22, 0x2c].map((v) => Math.round(v * (hot ? 1.4 : 1) * (1.15 - i / b.h * 0.5)))), 1).fillRect(b.x, b.y + i, b.w, 1);
    g.lineStyle(1, hot ? C.goldHi : C.gold, 1).strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
    // the seal: a gold disc with a dark tick
    const sx = b.x + 14, sy = b.y + b.h / 2;
    g.fillStyle(C.ink, 1).fillCircle(sx, sy, 7);
    g.fillStyle(hot ? C.goldHi : C.gold, 1).fillCircle(sx, sy, 6);
    g.fillStyle(0x3a2810, 1);
    [[-3, 0], [-2, 1], [-1, 2], [0, 1], [1, 0], [2, -1], [3, -2]].forEach(([dx, dy]) => g.fillRect(sx + dx - 0.5, sy + dy - 0.5, 2, 2));
    this.label.setTint(hot ? 0xffffff : 0xffe8b0);
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    RR.bus.emit('ui:click', {});
    RR.UIKit.setCursor('default');
    RR.closeScreen('KeyGuide');
  }
});

// Shown once: the first time you walk out of the Last Lantern, as soon as the street is on screen.
RR.bus.on('interior:exit', ({ id } = {}) => {
  const tips = RR.ns('tips', {});
  if (id !== 'last_lantern' || tips.keys) return;
  tips.keys = true;
  let tries = 0;
  const wait = () => {
    const w = RR.game?.scene.getScene('World');
    if (++tries > 40) return;
    if (!w?.sys.isActive() || !w.player || w.sys.isPaused() || RR.UIKit.stack.length || w.cameras.main.fadeEffect?.isRunning) { setTimeout(wait, 250); return; }
    setTimeout(() => { if (!RR.UIKit.stack.length) RR.KeyGuide.show(); }, 500);
  };
  setTimeout(wait, 400);
});
