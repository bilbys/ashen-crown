// Character creator, second screen (v1.2): Menu -> CharacterCreator (the look) -> here (background and difficulty) -> begin.
// Big portrait cards (three at a time, arrows scroll through all six) show two wanderers of different races in each
// background's clothes; a small difficulty picker sits under them and a forged Begin button at the bottom.
// Keyboard: Left/Right choose, Up/Down move between cards, difficulty and the buttons, Enter begins, Esc goes back.
RR.BACKGROUND_TEXT = {
  vagabond: 'Every road in Arnhollow, and nothing else.',
  warrior: 'You held the wall until it fell.',
  bandit: 'You robbed the north road. Now you walk it.',
  seer: 'You read the ash. Now it reads you.',
  penitent: 'A vow, a censer, a sin unnamed.',
  wretch: 'You crawled out of the war with nothing.',
};
RR.CharacterBackground = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('CharacterBackground'); }

  create(data) {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    K.stack = [];
    this.lowFx = RR.LOW_FX || RR.Settings?.get().lowFx;
    this.leaving = false;
    this.app = { ...RR.Appearance.DEFAULT, difficulty: RR.Difficulty.DEFAULT, ...(data?.app || {}) };
    this.ids = Object.keys(RR.Appearance.OUTFITS);
    this.diffs = Object.keys(RR.DIFFICULTIES);
    this.row = 0; // 0 cards, 1 difficulty, 2 buttons (Back, Begin)
    this.btn = 1;
    const cam = this.cameras.main;
    cam.setBackgroundColor('#07060a');
    cam.fadeIn(400, 0, 0, 0);

    // backdrop: the same dark hall, ash falling
    this.add.image(RR.VIEW_W / 2, 120, 'ui/glow').setScale(6, 3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.18);
    this.add.image(0, 0, K.vignetteKey(this, [5, 3, 8], 110, 235)).setOrigin(0).setDepth(5);
    if (this.textures.exists('fx/ash')) {
      this.add.particles(0, 0, 'fx/ash', {
        x: { min: -20, max: RR.VIEW_W + 20 }, y: -4, lifespan: 14000, speedY: { min: 6, max: 14 }, speedX: { min: -6, max: 3 },
        frequency: this.lowFx ? 500 : 180, alpha: { start: 0.6, end: 0 }, maxAliveParticles: this.lowFx ? 20 : 50,
      }).setDepth(6);
    }
    K.header(this, RR.VIEW_W / 2, 6, 'Choose Your Background').forEach((o) => o.setDepth(10));

    this.buildCards();
    this.buildDifficulty();
    this.buildButtons();
    this.bindKeys();
    this.refresh();
    this.events.once('shutdown', () => K.setCursor('default'));
  }

  // ------------------------------------------------------------ the cards: three on screen, arrows scroll through all six
  // Each card is a painted portrait of two wanderers in that background's clothes (assets/ui/creator/card_<id>.png,
  // 124x152, tools/make-card-art.js) with a name plate at the bottom, like a hall of portraits.
  buildCards() {
    const K = RR.UIKit, C = K.colors, w = 124, h = 152, gap = 6, y = 22, x0 = Math.round((RR.VIEW_W - (3 * w + 2 * gap)) / 2);
    this.CARD = { w, h, gap, y, x0 };
    this.view = Math.max(0, Math.min(this.ids.length - 3, this.ids.indexOf(this.app.outfit) - 1));
    this.cards = this.ids.map((id, i) => {
      const slot = i - this.view, c = this.add.container(x0 + slot * (w + gap), y).setDepth(12).setAlpha(slot >= 0 && slot < 3 ? 1 : 0);
      const key = `ui/creator/card_${id}`;
      const art = this.textures.exists(key) ? this.add.image(0, 0, key).setOrigin(0) : this.add.rectangle(0, 0, w, h, 0x15121a).setOrigin(0);
      const g = this.add.graphics();
      const name = K.text(this, w / 2, h - 13, RR.Appearance.OUTFITS[id], { align: 'center', color: C.bone, letterSpacing: 1 });
      c.add([art, g, name]);
      const z = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive();
      c.add(z);
      z.on('pointerover', () => { if (c.alpha < 0.5) return; K.setCursor('hand'); this.hover = id; this.paint(); });
      z.on('pointerout', () => { K.setCursor('default'); this.hover = null; this.paint(); });
      z.on('pointerup', () => { if (c.alpha < 0.5) return; this.row = 0; this.pick(id, true); });
      return { id, i, c, g, art, name, w, h };
    });
    // the arrows at the sides, and a thin track under the cards that shows where you are in the row
    const ay = y + h / 2;
    this.arrows = [-1, 1].map((d) => {
      const x = d < 0 ? x0 - 16 : x0 + 3 * w + 2 * gap + 16;
      const t = this.add.graphics({ x, y: ay }).setDepth(13); // a gold chevron with a dark edge
      const draw = (col) => { t.clear(); for (let k = 0; k < 7; k++) { const dx = d * (k < 4 ? k : 6 - k) - d * 2; t.fillStyle(C.ink, 1).fillRect(dx - 1, k * 2 - 7, 4, 3); } for (let k = 0; k < 7; k++) { const dx = d * (k < 4 ? k : 6 - k) - d * 2; t.fillStyle(col, 1).fillRect(dx, k * 2 - 6, 2, 2); } };
      draw(C.gold); t.setTint = (c) => draw(c === 0xffffff ? C.goldHi : C.gold); t.clearTint = () => draw(C.gold);
      const z = this.add.zone(x - 12, ay - 22, 24, 44).setOrigin(0).setInteractive().setDepth(14);
      z.on('pointerover', () => { K.setCursor('hand'); t.setTint(0xffffff); });
      z.on('pointerout', () => { K.setCursor('default'); t.clearTint(); });
      z.on('pointerup', () => { const i = this.ids.indexOf(this.app.outfit); this.pick(this.ids[Math.max(0, Math.min(this.ids.length - 1, i + d))], true); });
      return t;
    });
    this.track = this.add.graphics().setDepth(12);
    this.lore = K.text(this, RR.VIEW_W / 2, y + h + 6, '', { font: 'small', color: C.lore, align: 'center', maxWidth: 380 }).setDepth(12);
    // a soft light that rises behind the chosen card
    this.cardGlow = this.add.image(0, y + h / 2, 'ui/glow').setScale(2.6, 4.2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.22).setDepth(10.5);
    this.tweens.add({ targets: this.cardGlow, alpha: 0.34, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // slide the row so the chosen card stays in view (centred when it can be)
  scrollTo(i) {
    const { w, gap, x0 } = this.CARD, v = Math.max(0, Math.min(this.ids.length - 3, i - 1));
    if (v === this.view && this.cards[0].c.x === x0 + (0 - v) * (w + gap)) return;
    this.view = v;
    this.cards.forEach((c) => {
      const slot = c.i - v;
      this.tweens.killTweensOf(c.c);
      this.tweens.add({ targets: c.c, x: x0 + slot * (w + gap), alpha: slot >= 0 && slot < 3 ? 1 : 0, duration: 260, ease: 'Cubic.easeOut', onUpdate: () => this.paintGlow() });
    });
  }

  pick(id, click) {
    if (click) RR.bus.emit('ui:click', {});
    if (this.app.outfit === id) { this.paint(); return; }
    this.app.outfit = id;
    this.scrollTo(this.ids.indexOf(id));
    this.refresh();
  }

  // ------------------------------------------------------------ difficulty: a small row under the cards
  buildDifficulty() {
    const K = RR.UIKit, C = K.colors, y = 196, w = 64, gap = 4, n = this.diffs.length, x0 = Math.round((RR.VIEW_W - (n * w + (n - 1) * gap)) / 2);
    this.diffLabel = K.text(this, x0 - 6, y + 4, 'DIFFICULTY', { font: 'small', color: C.gold, align: 'right' }).setDepth(12);
    this.diffBtns = this.diffs.map((id, i) => {
      const b = K.button(this, x0 + i * (w + gap), y, RR.DIFFICULTIES[id].name, () => { this.app.difficulty = id; this.row = 1; this.refresh(); }, { w, h: 15 });
      b.setDepth(12);
      b.bg.on('pointerover', () => { this.row = 1; this.paint(); });
      return b;
    });
    this.diffText = K.text(this, RR.VIEW_W / 2, y + 18, '', { font: 'small', color: C.muted, align: 'center', maxWidth: 360 }).setDepth(12);
  }

  // ------------------------------------------------------------ Back, and the forged Begin button
  buildButtons() {
    const K = RR.UIKit, C = K.colors;
    this.backB = K.button(this, 14, 244, 'Back', () => this.back(), { w: 56, h: 17 }).setDepth(12);
    this.backB.bg.on('pointerover', () => { this.row = 2; this.btn = 0; this.paint(); });
    // Begin: an iron plate with gilded corners and an ember glow behind
    const bw = 170, bh = 24, bx = Math.round((RR.VIEW_W - bw) / 2), by = 238;
    this.begin = { x: bx, y: by, w: bw, h: bh, hot: false };
    this.beginGlow = this.add.image(bx + bw / 2, by + bh / 2, 'ui/glow').setScale(3.4, 1.1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3).setDepth(11);
    this.tweens.add({ targets: this.beginGlow, alpha: 0.55, scaleX: 3.7, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.beginG = this.add.graphics().setDepth(12);
    this.beginT = K.text(this, bx + bw / 2, by + 7, 'BEGIN THE JOURNEY', { font: 'title', color: C.goldHi, align: 'center', fx: 'outline', letterSpacing: 1 }).setDepth(13);
    if (this.beginT.height > 14) this.beginT.setText('BEGIN').setY(by + 5);
    const z = this.add.zone(bx, by, bw, bh).setOrigin(0).setInteractive().setDepth(14);
    z.on('pointerover', () => { K.setCursor('hand'); this.row = 2; this.btn = 1; RR.bus.emit('ui:hover', {}); this.paint(); });
    z.on('pointerout', () => K.setCursor('default'));
    z.on('pointerup', () => this.start());
    if (!this.lowFx && this.textures.exists('fx/ember')) {
      this.beginEmbers = this.add.particles(0, 0, 'fx/ember', {
        x: { min: bx + 10, max: bx + bw - 10 }, y: by + 2, lifespan: 1600, speedY: { min: -24, max: -10 }, speedX: { min: -6, max: 6 },
        frequency: 220, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', maxAliveParticles: 10,
      }).setDepth(11.5);
    }
  }

  paintBegin(hot) {
    const C = RR.UIKit.colors, b = this.begin, g = this.beginG;
    g.clear();
    g.fillStyle(C.ink, 1).fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
    for (let i = 0; i < b.h; i++) g.fillStyle(Phaser.Display.Color.GetColor(...[0x2a, 0x22, 0x2c].map((v) => Math.round(v * (hot ? 1.35 : 1) * (1.15 - i / b.h * 0.5)))), 1).fillRect(b.x, b.y + i, b.w, 1);
    g.lineStyle(1, hot ? C.goldHi : C.gold, 1).strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
    g.lineStyle(1, 0x000000, 0.5).strokeRect(b.x + 3.5, b.y + 3.5, b.w - 7, b.h - 7);
    [[b.x, b.y], [b.x + b.w - 6, b.y], [b.x, b.y + b.h - 6], [b.x + b.w - 6, b.y + b.h - 6]].forEach(([x, y]) => { // gilded corners
      g.fillStyle(hot ? C.goldHi : C.gold, 1).fillRect(x, y, 6, 2).fillRect(x + (x === b.x ? 0 : 4), y, 2, 6);
    });
    [b.x + 10, b.x + b.w - 12].forEach((x) => g.fillStyle(0xff8a3a, hot ? 1 : 0.7).fillRect(x, b.y + b.h / 2 - 1, 2, 2)); // two embers set in the iron
    this.beginT.setTint(hot ? 0xffffff : 0xffe8b0);
  }

  // ------------------------------------------------------------ input
  bindKeys() {
    this.input.keyboard.on('keydown', (e) => {
      if (this.leaving) return;
      const k = e.code, d = k === 'ArrowLeft' || k === 'KeyA' ? -1 : k === 'ArrowRight' || k === 'KeyD' ? 1 : 0;
      if (k === 'Escape') { this.back(); return; }
      if (k === 'ArrowUp' || k === 'KeyW') { this.row = Math.max(0, this.row - 1); RR.bus.emit('ui:hover', {}); this.paint(); return; }
      if (k === 'ArrowDown' || k === 'KeyS' || k === 'Tab') { e.preventDefault?.(); this.row = Math.min(2, this.row + 1); RR.bus.emit('ui:hover', {}); this.paint(); return; }
      if (d) {
        if (this.row === 0) { const i = this.ids.indexOf(this.app.outfit); this.pick(this.ids[(i + d + this.ids.length) % this.ids.length], true); }
        else if (this.row === 1) { const i = this.diffs.indexOf(this.app.difficulty); this.app.difficulty = this.diffs[Math.max(0, Math.min(this.diffs.length - 1, i + d))]; RR.bus.emit('ui:click', {}); this.refresh(); }
        else { this.btn = d < 0 ? 0 : 1; RR.bus.emit('ui:hover', {}); this.paint(); }
        return;
      }
      if (k === 'Enter' || k === 'NumpadEnter' || k === 'Space' || k === 'KeyE') {
        if (this.row === 2 && this.btn === 0) this.back(); else this.start();
      }
    });
  }

  // ------------------------------------------------------------ drawing
  refresh() {
    const D = RR.DIFFICULTIES[this.app.difficulty];
    this.diffText.setText(D ? `${D.tag}. ${D.text}` : '');
    this.lore.setText(RR.BACKGROUND_TEXT[this.app.outfit] || '');
    this.paint();
  }

  paint() {
    const C = RR.UIKit.colors;
    this.cards.forEach((c) => {
      const on = c.id === this.app.outfit, focus = on && this.row === 0, hot = on || this.hover === c.id, g = c.g, { w, h } = c;
      g.clear();
      // the name plate: a dark band with gold rules, like a museum label
      g.fillStyle(0x000000, 0.55).fillRect(10, h - 17, w - 20, 15);
      g.fillStyle(on ? C.gold : C.iron, 1).fillRect(14, h - 17, w - 28, 1).fillRect(14, h - 3, w - 28, 1);
      // the frame: ink, then iron or gold, then a dark inner line
      g.lineStyle(1, C.ink, 1).strokeRect(-0.5, -0.5, w + 1, h + 1);
      g.lineStyle(1, focus ? C.goldHi : on ? C.gold : hot ? C.boneDim : C.iron, 1).strokeRect(0.5, 0.5, w - 1, h - 1);
      g.lineStyle(1, 0x000000, 0.6).strokeRect(1.5, 1.5, w - 3, h - 3);
      if (on) [[0, 0], [w - 5, 0], [0, h - 5], [w - 5, h - 5]].forEach(([x, y]) => g.fillStyle(C.goldHi, 1).fillRect(x, y, 5, 1).fillRect(x + (x ? 4 : 0), y + (y ? 0 : 0), 1, 5)); // gilded corners
      if (!on) g.fillStyle(0x000000, hot ? 0.18 : 0.38).fillRect(2, 2, w - 4, h - 4); // the others sit in shadow
      c.name.setTextColor(on ? C.goldHi : C.boneDim);
    });
    // the track under the row: where the three shown cards sit among all six
    const { x0, w, gap, y, h } = this.CARD, tw = 3 * w + 2 * gap, n = this.ids.length;
    this.track.clear().fillStyle(C.iron, 0.5).fillRect(x0, y + h + 2, tw, 1);
    this.track.fillStyle(C.gold, 1).fillRect(x0 + Math.round(this.view / n * tw), y + h + 2, Math.round(3 / n * tw), 1);
    this.arrows[0].setAlpha(this.view > 0 ? 1 : 0.25);
    this.arrows[1].setAlpha(this.view < n - 3 ? 1 : 0.25);
    this.paintGlow();
    this.diffBtns.forEach((b, i) => { b.setFocus(this.diffs[i] === this.app.difficulty); });
    this.diffLabel.setTextColor(this.row === 1 ? C.goldHi : C.gold);
    this.backB.setFocus(this.row === 2 && this.btn === 0);
    this.paintBegin(this.row === 2 && this.btn === 1);
  }

  paintGlow() {
    const c = this.cards.find((k) => k.id === this.app.outfit);
    if (c) this.cardGlow.setX(c.c.x + c.w / 2).setVisible(c.c.alpha > 0.5);
  }

  // ------------------------------------------------------------ leave
  back() {
    if (this.leaving) return;
    this.leaving = true;
    RR.bus.emit('ui:click', {});
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('CharacterCreator', { app: this.app }));
  }

  start() {
    if (this.leaving) return;
    this.leaving = true;
    RR.bus.emit('ui:click', {});
    RR.FX?.flash?.(this.beginT, 120);
    this.cameras.main.fadeOut(900, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      try { RR.Save?.newGame?.(); } catch (e) { console.warn('[CharacterBackground] new game failed', e); }
      const { difficulty, ...look } = this.app;
      RR.Difficulty.set(difficulty);
      RR.Appearance.set(look);
      try { RR.Save?.save?.(); } catch (e) { console.warn('[CharacterBackground] save failed', e); }
      const start = RR.NEW_GAME_START;
      if (start && start.scene && this.scene.get(start.scene)) this.scene.start(start.scene, start.data);
      else this.scene.start('World');
    });
  }
});
