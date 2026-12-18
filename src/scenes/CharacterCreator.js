// Character creator (CHARACTER team): Menu -> New Game -> here -> RR.NEW_GAME_START (or World).
// A candle-lit plinth with a live 4x preview on the left; option rows with < > arrows and colour swatches on the right.
// Keyboard: Up/Down (W/S) pick a row, Left/Right (A/D) change it, type on the Name row, R randomizes, Enter begins, Esc goes back.
RR.CharacterCreator = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('CharacterCreator'); }

  create() {
    const K = RR.UIKit, C = K.colors, A = RR.Appearance;
    K.init(this);
    K.stack = [];
    if (RR.Interact) RR.Interact.locked = false;
    this.lowFx = RR.LOW_FX || RR.Settings?.get().lowFx;
    this.leaving = false;
    this.app = { ...A.DEFAULT, name: '', difficulty: RR.Difficulty.DEFAULT };
    this.focus = 1;   // row index; 0 = name, ROWS.length + 1 = the button row
    this.btnFocus = 2; // Back, Randomize, Begin
    this.walking = false;

    const cam = this.cameras.main;
    cam.setBackgroundColor('#07060a');
    cam.fadeIn(500, 0, 0, 0);
    this.buildBackdrop();
    this.buildPreview();
    this.buildPanel();
    this.buildButtons();
    this.bindKeys();
    this.refresh();
    this.events.once('shutdown', () => K.setCursor('default'));
  }

  // ------------------------------------------------------------ option rows
  get ROWS() {
    const A = RR.Appearance;
    const names = (o) => Object.entries(o).map(([id, v]) => ({ id, name: typeof v === 'string' ? v : v.name, ramp: v.ramp }));
    return [
      { key: 'race', label: 'Race', opts: names(A.RACES) },
      { key: 'body', label: 'Body', opts: names(A.BODIES) },
      { key: 'outfit', label: 'Attire', opts: names(A.OUTFITS) },
      { key: 'skin', label: 'Skin', opts: names(A.SKIN), swatch: true },
      { key: 'hairStyle', label: 'Hair', opts: names(A.HAIR_STYLES) },
      { key: 'hairColor', label: 'Hair Colour', opts: names(A.HAIR), swatch: true },
      { key: 'beard', label: 'Beard', opts: names(A.BEARDS) },
      { key: 'eyeColor', label: 'Eyes', opts: names(A.EYES), swatch: true },
      { key: 'difficulty', label: 'Difficulty', opts: Object.entries(RR.DIFFICULTIES).map(([id, d]) => ({ id, name: `${d.name} (${d.tag})` })) },
    ];
  }

  // ------------------------------------------------------------ backdrop: dark hall, warm glow, falling ash
  buildBackdrop() {
    const K = RR.UIKit;
    const g = this.add.graphics().setDepth(0);
    // flagstone floor fading into the dark
    for (let y = 196; y < RR.VIEW_H; y += 8) {
      const a = Math.min(0.5, (y - 196) / 120 + 0.12);
      for (let x = ((y / 8) % 2) * 12 - 12; x < 250; x += 24) {
        g.fillStyle(0x1c1820, a).fillRect(x + 1, y + 1, 22, 6);
        g.fillStyle(0x0b090e, a).fillRect(x, y, 24, 1);
      }
    }
    this.add.image(124, 150, 'ui/glow').setScale(2.6, 4.2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.32).setDepth(1);
    this.add.image(0, 0, K.vignetteKey(this, [5, 3, 8], 110, 235)).setOrigin(0).setDepth(5);
    if (this.textures.exists('fx/ash')) {
      this.add.particles(0, 0, 'fx/ash', {
        x: { min: -20, max: RR.VIEW_W + 20 }, y: -4, lifespan: 14000, speedY: { min: 6, max: 14 }, speedX: { min: -6, max: 3 },
        frequency: this.lowFx ? 500 : 160, alpha: { start: 0.7, end: 0 }, maxAliveParticles: this.lowFx ? 20 : 60,
      }).setDepth(6).fastForward?.(8000);
    }
    if (!this.lowFx && this.textures.exists('fx/ember')) {
      this.add.particles(0, 0, 'fx/ember', {
        x: { min: 60, max: 190 }, y: 236, lifespan: 4200, speedY: { min: -22, max: -10 }, speedX: { min: -5, max: 5 },
        frequency: 380, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', maxAliveParticles: 14,
      }).setDepth(6);
    }
    K.header(this, RR.VIEW_W / 2, 6, 'Forge Your Wanderer').forEach((o) => o.setDepth(10));
  }

  // ------------------------------------------------------------ preview: plinth, candles, 4x figure, name
  buildPreview() {
    const K = RR.UIKit, C = K.colors;
    const cx = 124, feet = 206;
    const ped = 'characters/parts/scene/pedestal', candle = 'characters/parts/scene/candle';
    if (this.textures.exists(ped)) this.add.image(cx, feet - 17, ped).setOrigin(0.5, 0).setScale(2).setDepth(2);
    [cx - 74, cx + 74].forEach((x, i) => {
      if (!this.textures.exists(candle)) return;
      const s = this.add.sprite(x, 234, candle, 0).setOrigin(0.5, 1).setScale(2).setDepth(3);
      if (this.anims.exists(candle)) s.play({ key: candle, frameRate: 7 + i, startFrame: i * 2 });
      const glow = this.add.image(x, 234 - 22, 'ui/glow').setScale(0.9, 1.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setDepth(4);
      this.tweens.add({ targets: glow, alpha: 0.42, scaleX: 0.8, duration: 160 + i * 70, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
    RR.Appearance.build(this, this.app, { apply: false });
    this.figure = this.add.sprite(cx, feet, 'characters/custom_idle', 0).setOrigin(0.5, 1).setScale(4).setDepth(3);
    this.figure.setInteractive({ useHandCursor: false });
    this.figure.on('pointerover', () => K.setCursor('hand'));
    this.figure.on('pointerout', () => K.setCursor('default'));
    this.figure.on('pointerup', () => { this.figure.setFlipX(!this.figure.flipX); RR.bus.emit('ui:click', {}); });
    // true size, for judging the pixels
    this.tiny = this.add.sprite(26, 252, 'characters/custom_idle', 0).setOrigin(0.5, 1).setDepth(10);
    K.text(this, 34, 245, '1x', { font: 'small', color: C.muted }).setDepth(10);
    // idle for a while, then walk for a while
    this.time.addEvent({ delay: 2800, loop: true, callback: () => { this.walking = !this.walking; this.playFigure(); } });
    this.nameText = K.text(this, cx, 90, '', { font: 'title', align: 'center' }).setDepth(10);
    this.subText = K.text(this, cx, 107, '', { font: 'small', color: C.boneDim, align: 'center' }).setDepth(10);
    this.caption = K.text(this, cx, 248, '', { font: 'small', color: C.muted, align: 'center' }).setDepth(10);
  }

  playFigure() {
    const key = this.walking ? 'characters/custom_walk' : 'characters/custom_idle';
    [this.figure, this.tiny].forEach((s) => { if (this.anims.exists(key) && s.anims.currentAnim?.key !== key) s.play(key); });
  }

  // ------------------------------------------------------------ option panel
  buildPanel() {
    const K = RR.UIKit, C = K.colors;
    const P = { x: 244, y: 34, w: 226, h: 200 };
    const panel = K.panel(this, P.x, P.y, P.w, P.h).setDepth(10);
    const ix = panel.inner.x, iw = panel.inner.w;
    const vx0 = ix + 64, vx1 = ix + iw - 2; // value area
    this.valueCx = Math.round((vx0 + vx1) / 2);
    this.hl = this.add.graphics().setDepth(11);
    this.rowObjs = [];
    const rowY = (i) => P.y + 8 + i * 13;
    this.rowY = rowY;
    this.rowX = { ix, iw, vx0, vx1 };

    // name field
    const ny = rowY(0);
    const nameLabel = K.text(this, ix + 2, ny + 2, 'Name', { color: C.boneDim }).setDepth(12);
    const box = this.add.graphics().setDepth(11);
    box.fillStyle(C.ink, 1).fillRect(vx0, ny, vx1 - vx0, 13);
    box.lineStyle(1, C.ironHi, 1).strokeRect(vx0 + 0.5, ny + 0.5, vx1 - vx0 - 1, 12);
    this.nameField = K.text(this, vx0 + 4, ny + 2, '', { color: C.bone, fx: 'none' }).setDepth(12);
    this.caret = this.add.rectangle(0, ny + 3, 1, 8, C.goldHi).setOrigin(0).setDepth(12);
    this.tweens.add({ targets: this.caret, alpha: 0, duration: 420, yoyo: true, repeat: -1, ease: 'Stepped' });
    this.rowObjs.push({ label: nameLabel });
    this.hitRow(0, () => this.setFocus(0));

    this.ROWS.forEach((row, n) => {
      const i = n + 1, y = rowY(i);
      const label = K.text(this, ix + 2, y + 2, row.label, { color: C.boneDim }).setDepth(12);
      const left = this.add.image(vx0 + 3, y + 3, 'ui/arrow').setOrigin(0.5, 0).setFlipX(true).setDepth(12);
      const right = this.add.image(vx1 - 3, y + 3, 'ui/arrow').setOrigin(0.5, 0).setDepth(12);
      [[left, -1], [right, 1]].forEach(([img, d]) => {
        img.setInteractive(new Phaser.Geom.Rectangle(-3, -4, 12, 15), Phaser.Geom.Rectangle.Contains);
        img.on('pointerover', () => { K.setCursor('hand'); this.setFocus(i); });
        img.on('pointerout', () => K.setCursor('default'));
        img.on('pointerup', () => this.step(row, d));
      });
      const o = { label, left, right, row };
      if (row.swatch) {
        o.sw = this.add.graphics().setDepth(12);
        const n2 = row.opts.length, pitch = 11, x0 = this.valueCx - Math.floor((n2 * pitch - 2) / 2);
        o.swX = row.opts.map((_, k) => x0 + k * pitch);
        row.opts.forEach((opt, k) => {
          const z = this.add.zone(o.swX[k] - 1, y, 11, 13).setOrigin(0).setInteractive().setDepth(13);
          z.on('pointerover', () => { K.setCursor('hand'); this.setFocus(i); this.setCaption(`${row.label}: ${opt.name}`); });
          z.on('pointerout', () => { K.setCursor('default'); this.setCaption(); });
          z.on('pointerup', () => this.choose(row, opt.id));
        });
      } else {
        o.value = K.text(this, this.valueCx, y + 2, '', { align: 'center' }).setDepth(12);
      }
      this.rowObjs.push(o);
      this.hitRow(i, () => this.step(row, 1));
    });

    // race description
    const dy = rowY(this.ROWS.length + 1) + 3;
    this.add.image(P.x + P.w / 2, dy, 'ui/rule').setOrigin(0.5, 0).setDepth(12).setDisplaySize(iw - 20, this.textures.get('ui/rule').getSourceImage().height);
    this.raceTitle = K.text(this, ix + 2, dy + 6, '', { color: C.goldHi }).setDepth(12);
    this.raceBonus = K.text(this, ix + 2, dy + 17, '', { font: 'small', color: C.ember }).setDepth(12);
    this.raceText = K.text(this, ix + 2, dy + 26, '', { font: 'small', color: C.lore, maxWidth: iw - 4 }).setDepth(12);
  }

  // invisible hit area over a whole row: hover focuses, click / wheel changes it
  hitRow(i, onClick) {
    const { ix, iw } = this.rowX;
    const z = this.add.zone(ix, this.rowY(i) - 1, iw, 13).setOrigin(0).setInteractive().setDepth(11.5);
    z.on('pointerover', () => this.setFocus(i));
    z.on('pointerup', onClick);
    z.on('wheel', (p, dx, dy) => { if (i > 0) this.step(this.ROWS[i - 1], dy > 0 ? 1 : -1); });
  }

  buildButtons() {
    const K = RR.UIKit;
    const y = 240;
    this.buttons = [
      K.button(this, 244, y, 'Back', () => this.back(), { w: 56 }),
      K.button(this, 306, y, 'Randomize', () => this.randomize(), { w: 80 }),
      K.button(this, 392, y, 'Begin', () => this.begin(), { w: 78 }),
    ];
    this.buttons.forEach((b, i) => {
      b.setDepth(12);
      b.bg.on('pointerover', () => { this.focus = this.ROWS.length + 1; this.btnFocus = i; this.paintFocus(); });
    });
  }

  // ------------------------------------------------------------ input
  bindKeys() {
    const rows = this.ROWS, last = rows.length + 1;
    this.input.keyboard.on('keydown', (e) => {
      if (this.leaving) return;
      const k = e.code;
      const typing = this.focus === 0;
      if (k === 'Escape') { if (typing) this.setFocus(1); else this.back(); return; }
      if (k === 'ArrowUp' || (!typing && k === 'KeyW')) { this.setFocus((this.focus + last) % (last + 1)); return; }
      if (k === 'ArrowDown' || k === 'Tab' || (!typing && k === 'KeyS')) { e.preventDefault?.(); this.setFocus((this.focus + 1) % (last + 1)); return; }
      if (typing) {
        if (k === 'Backspace') { this.app.name = this.app.name.slice(0, -1); this.refresh(); return; }
        if (k === 'Enter' || k === 'NumpadEnter') { this.setFocus(1); return; }
        if (e.key && e.key.length === 1 && /[A-Za-z0-9 '\-]/.test(e.key) && this.app.name.length < 16) {
          if (e.key === ' ' && (!this.app.name || this.app.name.endsWith(' '))) return;
          const ch = !this.app.name || this.app.name.endsWith(' ') ? e.key.toUpperCase() : e.key;
          this.app.name += ch; RR.bus.emit('ui:hover', {}); this.refresh();
        }
        return;
      }
      const d = k === 'ArrowLeft' || k === 'KeyA' ? -1 : k === 'ArrowRight' || k === 'KeyD' ? 1 : 0;
      if (this.focus === last) {
        if (d) { this.btnFocus = (this.btnFocus + d + 3) % 3; RR.bus.emit('ui:hover', {}); this.paintFocus(); }
        if (k === 'Enter' || k === 'Space' || k === 'KeyE' || k === 'NumpadEnter') this.buttons[this.btnFocus].press();
        return;
      }
      if (d) { this.step(rows[this.focus - 1], d); return; }
      if (k === 'KeyR') { this.randomize(); return; }
      if (k === 'Enter' || k === 'NumpadEnter') { this.focus = last; this.btnFocus = 2; RR.bus.emit('ui:hover', {}); this.paintFocus(); }
    });
  }

  setFocus(i) {
    if (this.focus === i) return;
    this.focus = i;
    RR.bus.emit('ui:hover', {});
    this.describe();
    this.paintFocus();
    this.setCaption();
  }

  step(row, d) {
    const ids = row.opts.map((o) => o.id);
    const i = Math.max(0, ids.indexOf(this.app[row.key]));
    this.choose(row, ids[(i + d + ids.length) % ids.length]);
  }

  choose(row, id) {
    if (this.app[row.key] === id) return;
    this.app[row.key] = id;
    if (row.key === 'race') Object.assign(this.app, RR.Appearance.raceDefaults(id));
    RR.bus.emit('ui:click', {});
    this.refresh();
    this.setCaption();
  }

  randomize() {
    this.app = { ...RR.Appearance.random(this.app.name), difficulty: this.app.difficulty };
    RR.bus.emit('ui:click', {});
    // a little flourish: the figure dips into the glow and returns
    this.tweens.add({ targets: this.figure, alpha: 0.2, duration: 90, yoyo: true });
    this.refresh();
    this.setCaption();
  }

  // ------------------------------------------------------------ drawing
  refresh() {
    const K = RR.UIKit, C = K.colors, A = RR.Appearance;
    A.build(this, this.app, { apply: false });
    this.playFigure();
    const R = A.RACES[this.app.race];
    this.nameText.setText(this.app.name || 'Wanderer').setTextColor(this.app.name ? C.bone : C.boneDim);
    this.subText.setText(`${R.name}, ${A.OUTFITS[this.app.outfit].toLowerCase()}`);
    this.nameField.setText(this.app.name || (this.focus === 0 ? '' : 'Wanderer')).setTextColor(this.app.name ? C.bone : C.muted);
    this.rowObjs.forEach((o) => {
      if (!o.row) return;
      const id = this.app[o.row.key];
      if (o.value) o.value.setText(o.row.opts.find((x) => x.id === id)?.name || id);
      if (o.sw) this.drawSwatches(o, id);
    });
    this.describe();
    this.paintFocus();
  }

  // the text under the rows: the race, or the difficulty while that row has the focus
  describe() {
    const R = RR.Appearance.RACES[this.app.race], D = this.ROWS[this.focus - 1]?.key === 'difficulty' && RR.DIFFICULTIES[this.app.difficulty];
    this.raceTitle.setText(D ? `${D.name}: ${D.tag}` : R.name);
    this.raceBonus.setText(D ? (D.hp === 1 ? 'Foes as they always were' : `Foes +${Math.round((D.hp - 1) * 100)}% health, +${Math.round((D.dmg - 1) * 100)}% damage`) : R.bonus);
    this.raceText.setText(D ? D.text : R.text);
  }

  drawSwatches(o, sel) {
    const K = RR.UIKit, C = K.colors, g = o.sw;
    const y = this.rowY(this.rowObjs.indexOf(o)) + 2;
    const num = (h) => parseInt(h.slice(1), 16);
    g.clear();
    o.row.opts.forEach((opt, k) => {
      const x = o.swX[k], r = opt.ramp;
      const on = opt.id === sel;
      g.fillStyle(on ? C.goldHi : C.ink, 1).fillRect(x - 1, y - 1, 10, 10);
      g.fillStyle(num(r[2]), 1).fillRect(x, y, 8, 8);
      g.fillStyle(num(r[3]), 1).fillRect(x, y, 8, 2).fillRect(x, y, 2, 6);
      g.fillStyle(num(r[1]), 1).fillRect(x + 1, y + 6, 7, 2).fillRect(x + 6, y + 2, 2, 6);
      g.fillStyle(num(r[0]), 1).fillRect(x + 7, y + 7, 1, 1);
      if (on) g.fillStyle(C.ink, 1).fillRect(x + 3, y + 3, 2, 2);
    });
  }

  paintFocus() {
    const K = RR.UIKit, C = K.colors;
    const last = this.ROWS.length + 1;
    const { ix, iw } = this.rowX;
    this.hl.clear();
    if (this.focus < last) {
      const y = this.rowY(this.focus) - 1;
      this.hl.fillStyle(C.goldDark, 0.28).fillRect(ix, y, iw, 13);
      this.hl.fillStyle(C.gold, 0.8).fillRect(ix, y, 1, 13);
    }
    this.rowObjs.forEach((o, i) => o.label.setTextColor(i === this.focus ? C.goldHi : C.boneDim));
    this.buttons?.forEach((b, i) => b.setFocus(this.focus === last && i === this.btnFocus));
    const typing = this.focus === 0;
    this.caret.setVisible(typing);
    if (typing) this.caret.x = this.nameField.x + (this.app.name ? this.nameField.width + 1 : 0);
    if (!this.app.name) this.nameField.setText(typing ? '' : 'Wanderer');
  }

  setCaption(text) {
    if (text === undefined) {
      const row = this.ROWS[this.focus - 1];
      if (row) text = `${row.label}: ${row.opts.find((o) => o.id === this.app[row.key])?.name || ''}`;
      else text = this.focus === 0 ? 'Type a name (16 letters at most)' : 'Click the figure to turn it';
    }
    this.caption.setText(text);
  }

  // ------------------------------------------------------------ leave
  back() {
    if (this.leaving) return;
    this.leaving = true;
    RR.bus.emit('ui:click', {});
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
  }

  begin() {
    if (this.leaving) return;
    this.leaving = true;
    RR.bus.emit('ui:click', {});
    this.buttons.forEach((b) => b.setEnabled(false));
    this.cameras.main.fadeOut(700, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      try { RR.Save?.newGame?.(); } catch (e) { console.warn('[CharacterCreator] new game failed', e); }
      const { difficulty, ...look } = this.app;
      RR.Difficulty.set(difficulty);
      RR.Appearance.set(look);
      try { RR.Save?.save?.(); } catch (e) { console.warn('[CharacterCreator] save failed', e); }
      const start = RR.NEW_GAME_START;
      if (start && start.scene && this.scene.get(start.scene)) this.scene.start(start.scene, start.data);
      else this.scene.start('World');
    });
  }
});
