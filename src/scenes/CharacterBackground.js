// Character creator, second screen (v1.2): Menu -> CharacterCreator (the look) -> here (background and difficulty) -> begin.
// Six big cards show each background's garments (assets/ui/creator/bg_<id>.png, tools/make-background-art.js); a small
// difficulty picker sits under them and a forged Begin button at the bottom.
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

  // ------------------------------------------------------------ the six cards
  buildCards() {
    const K = RR.UIKit, C = K.colors, n = this.ids.length, w = 72, gap = 4, x0 = Math.round((RR.VIEW_W - (n * w + (n - 1) * gap)) / 2), y = 30, h = 142;
    this.cardG = this.add.graphics().setDepth(11);
    this.cards = this.ids.map((id, i) => {
      const x = x0 + i * (w + gap), c = this.add.container(x, y).setDepth(12);
      const key = `ui/creator/bg_${id}`;
      const art = this.textures.exists(key) ? this.add.image(w / 2, 4, key).setOrigin(0.5, 0) : this.add.rectangle(w / 2, 4, 64, 96, 0x201a24).setOrigin(0.5, 0);
      const name = K.text(this, w / 2, 103, RR.Appearance.OUTFITS[id].toUpperCase(), { align: 'center', color: C.bone, letterSpacing: 1 });
      const text = K.text(this, w / 2, 115, RR.BACKGROUND_TEXT[id] || '', { font: 'small', color: C.lore, align: 'center', maxWidth: w - 6 });
      c.add([art, name, text]);
      const z = this.add.zone(x, y, w, h).setOrigin(0).setInteractive().setDepth(13);
      z.on('pointerover', () => { K.setCursor('hand'); if (this.app.outfit !== id) RR.bus.emit('ui:hover', {}); this.row = 0; this.pick(id, false); });
      z.on('pointerout', () => K.setCursor('default'));
      z.on('pointerup', () => this.pick(id, true));
      return { id, x, y, w, h, c, art, name, text };
    });
    // a soft light that rises behind the chosen card
    this.cardGlow = this.add.image(0, y + 60, 'ui/glow').setScale(1.6, 3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35).setDepth(10.5);
    this.tweens.add({ targets: this.cardGlow, alpha: 0.5, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  pick(id, click) {
    if (click) RR.bus.emit('ui:click', {});
    if (this.app.outfit === id) { this.paint(); return; }
    this.app.outfit = id;
    this.refresh();
  }

  // ------------------------------------------------------------ difficulty: a small row under the cards
  buildDifficulty() {
    const K = RR.UIKit, C = K.colors, y = 180, w = 64, gap = 4, n = this.diffs.length, x0 = Math.round((RR.VIEW_W - (n * w + (n - 1) * gap)) / 2);
    this.diffLabel = K.text(this, x0 - 6, y + 4, 'DIFFICULTY', { font: 'small', color: C.gold, align: 'right' }).setDepth(12);
    this.diffBtns = this.diffs.map((id, i) => {
      const b = K.button(this, x0 + i * (w + gap), y, RR.DIFFICULTIES[id].name, () => { this.app.difficulty = id; this.row = 1; this.refresh(); }, { w, h: 15 });
      b.setDepth(12);
      b.bg.on('pointerover', () => { this.row = 1; this.paint(); });
      return b;
    });
    this.diffText = K.text(this, RR.VIEW_W / 2, y + 20, '', { font: 'small', color: C.muted, align: 'center', maxWidth: 360 }).setDepth(12);
  }

  // ------------------------------------------------------------ Back, and the forged Begin button
  buildButtons() {
    const K = RR.UIKit, C = K.colors;
    this.backB = K.button(this, 14, 242, 'Back', () => this.back(), { w: 56, h: 17 }).setDepth(12);
    this.backB.bg.on('pointerover', () => { this.row = 2; this.btn = 0; this.paint(); });
    // Begin: an iron plate with gilded corners and an ember glow behind
    const bw = 170, bh = 26, bx = Math.round((RR.VIEW_W - bw) / 2), by = 236;
    this.begin = { x: bx, y: by, w: bw, h: bh, hot: false };
    this.beginGlow = this.add.image(bx + bw / 2, by + bh / 2, 'ui/glow').setScale(3.4, 1.1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3).setDepth(11);
    this.tweens.add({ targets: this.beginGlow, alpha: 0.55, scaleX: 3.7, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.beginG = this.add.graphics().setDepth(12);
    this.beginT = K.text(this, bx + bw / 2, by + 8, 'BEGIN THE JOURNEY', { font: 'title', color: C.goldHi, align: 'center', fx: 'outline', letterSpacing: 1 }).setDepth(13);
    if (this.beginT.height > 14) this.beginT.setText('BEGIN').setY(by + 6);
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
    this.paint();
  }

  paint() {
    const K = RR.UIKit, C = K.colors, g = this.cardG;
    g.clear();
    this.cards.forEach((c) => {
      const on = c.id === this.app.outfit, focus = on && this.row === 0, lift = on ? -3 : 0;
      c.c.y = c.y + lift;
      g.fillStyle(C.ink, 1).fillRect(c.x - 1, c.y + lift - 1, c.w + 2, c.h + 2);
      g.fillStyle(on ? 0x1e1820 : 0x121016, 1).fillRect(c.x, c.y + lift, c.w, c.h);
      g.fillStyle(on ? 0x2a2026 : 0x18141c, 1).fillRect(c.x + 3, c.y + lift + 3, c.w - 6, 98); // the niche behind the garments
      g.lineStyle(1, focus ? C.goldHi : on ? C.gold : C.iron, 1).strokeRect(c.x + 0.5, c.y + lift + 0.5, c.w - 1, c.h - 1);
      if (on) g.fillStyle(C.gold, 1).fillRect(c.x + c.w / 2 - 8, c.y + lift + c.h - 2, 16, 1);
      c.art.setAlpha(on ? 1 : 0.55);
      c.name.setTextColor(on ? C.goldHi : C.boneDim);
      c.text.setAlpha(on ? 1 : 0.5);
      if (on) this.cardGlow.setX(c.x + c.w / 2);
    });
    this.diffBtns.forEach((b, i) => { b.setFocus(this.diffs[i] === this.app.difficulty); });
    this.diffLabel.setTextColor(this.row === 1 ? C.goldHi : C.gold);
    this.backB.setFocus(this.row === 2 && this.btn === 0);
    this.paintBegin(this.row === 2 && this.btn === 1);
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
