// Title screen of Ashen Crown: a painted night in parallax layers (a knight by a fire below the black keep), the logo, "Press any key", then the main menu on the left.
// New Game opens the CharacterCreator scene, which starts the game itself. New Game+ appears once the saved journey is finished;
// starting over never loses the old journey: RR.Save keeps it as a backup, offered here as "Earlier Journey".
RR.START_SCENE = 'Menu';

RR.Menu = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    K.stack = [];
    if (RR.Interact) RR.Interact.locked = false;
    this.subs = [];
    this.lowFx = RR.LOW_FX || RR.Settings.get().lowFx;
    this.buildBackdrop();

    // ---- title layer
    this.hud = this.add.container(0, 0).setDepth(2e6);
    const add = (o) => { this.hud.add(o); return o; };
    const MX = this.MX = Math.round(RR.VIEW_W / 2); // the title column, in the middle (v1.2)
    this.glow = add(this.add.image(MX, 52, 'ui/glow').setScale(2.6, 1.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45));
    this.tweens.add({ targets: this.glow, alpha: 0.7, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.logo = add(this.add.image(MX, 22, 'ui/logo').setOrigin(0.5, 0));
    this.press = add(K.text(this, MX, 186, 'PRESS ANY KEY', { color: C.bone, align: 'center', fx: 'outline', letterSpacing: 1 }));
    this.tweens.add({ targets: this.press, alpha: 0.25, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    add(K.text(this, RR.VIEW_W - 5, RR.VIEW_H - 10, 'v1.5.0', { font: 'small', color: C.muted, align: 'right', fx: 'outline' }));
    this.buildSeal(add);
    this.menuBox = null;
    this.settings = null;
    this.dialog = null;
    this.page = null;
    this.awake = false;
    this.leaving = false;

    // logo and prompt rise out of the dark
    [this.logo, this.press].forEach((o, i) => { o.setAlpha(0); this.tweens.add({ targets: o, alpha: 1, duration: 1600, delay: 400 + i * 900 }); });

    const wake = () => {
      if (this.awake || this.leaving) return;
      this.awake = true;
      RR.bus.emit('ui:click', {}); // first gesture: lets the audio system unlock
      this.tweens.killTweensOf(this.press);
      this.tweens.add({ targets: this.press, alpha: 0, duration: 200 });
      this.showMenu();
    };
    this.input.keyboard.on('keydown', (e) => {
      if (e.code === 'Escape') { this.back(); return; }
      if (this.typed) { this.typed(e); return; }
      wake();
    });
    this.input.on('pointerdown', wake);
    this.listen('game:loaded', () => { if (this.menuBox) this.showMenu(); this.flash('Save imported'); });
    this.events.once('shutdown', () => { this.subs.forEach(([e, f]) => RR.bus.off(e, f)); K.setCursor('default'); });
  }

  listen(e, f) { RR.bus.on(e, f); this.subs.push([e, f]); }

  // ------------------------------------------------------------ the backdrop: a painted night in parallax layers
  // Art: assets/ui/menu/{sky,far,mid,near,fog}.png (tools/make-menu-art.js). A knight rests by a fire below the black keep;
  // the layers drift at their own pace, fog rolls between them, ash falls and embers rise from the fire.
  buildBackdrop() {
    const K = RR.UIKit, W = RR.VIEW_W, H = RR.VIEW_H;
    this.cameras.main.setBackgroundColor('#07060a');
    if (!this.textures.exists('ui/menu/near')) { this.add.image(0, 0, K.vignetteKey(this, [5, 3, 8], 110, 235)).setOrigin(0); return; }
    const FIRE = { x: 404, y: 236 };
    this.add.image(0, 0, 'ui/menu/sky').setOrigin(0);
    // a few stars that breathe
    for (let i = 0; i < (this.lowFx ? 4 : 10); i++) {
      const st = this.add.image(20 + Math.random() * 300, 10 + Math.random() * 110, 'ui/glow').setScale(0.08).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      this.tweens.add({ targets: st, alpha: 0.9, duration: 900 + Math.random() * 900, yoyo: true, repeat: -1, delay: Math.random() * 4000, repeatDelay: 2000 + Math.random() * 5000 });
    }
    // [texture, resting offset, drift] - nearer layers drift further
    this.layers = [['far', 60, 18], ['mid', 100, 34], ['near', 112, 60]].map(([k, base, amp], n) => {
      const img = this.add.image(-base, 0, 'ui/menu/' + k).setOrigin(0);
      let fog = null;
      if (k !== 'far' && this.textures.exists('ui/menu/fog')) fog = this.add.tileSprite(0, k === 'mid' ? 176 : 196, W, 60, 'ui/menu/fog').setOrigin(0).setAlpha(k === 'mid' ? 0.8 : 0.55);
      return { img, base, amp, fog, speed: 3 + n * 4 };
    });
    // the camp fire on the near layer
    const near = this.layers[2];
    this.fire = this.add.sprite(0, 0, 'props/bonfire').setOrigin(0.5, 0.75);
    if (this.anims.exists('props/bonfire')) this.fire.play('props/bonfire');
    this.fireGlow = this.add.image(0, 0, 'ui/glow').setScale(2.4, 1.8).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55).setTint(0xffa040);
    this.tweens.add({ targets: this.fireGlow, alpha: 0.4, scaleX: 2.2, duration: 160, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    near.fire = FIRE;
    if (!this.lowFx) {
      this.embers = this.add.particles(0, 0, 'fx/ember', {
        x: { min: -4, max: 4 }, y: 0, lifespan: 3200, speedY: { min: -30, max: -14 }, speedX: { min: -8, max: 10 },
        frequency: 140, alpha: { start: 1, end: 0 }, scale: { start: 1, end: 0.4 }, blendMode: 'ADD', maxAliveParticles: 24,
      });
    }
    this.add.image(0, 0, K.vignetteKey(this, [5, 3, 8], 120, 235)).setOrigin(0);
    // the middle darkens softly under the title and menu
    const shade = this.add.graphics(), half = 150;
    for (let d = -half; d < half; d += 2) shade.fillStyle(0x07060a, 0.5 * (1 - Math.abs(d) / half) ** 1.6).fillRect(W / 2 + d, 0, 2, H);
    const ash = this.add.particles(0, 0, 'fx/ash', {
      x: { min: -20, max: W + 20 }, y: -4, lifespan: 14000, speedY: { min: 7, max: 16 }, speedX: { min: -8, max: 3 },
      frequency: this.lowFx ? 400 : 130, alpha: { start: 0.8, end: 0 }, maxAliveParticles: this.lowFx ? 25 : 70,
    });
    ash.fastForward?.(8000);
    this.placeLayers(0);
  }

  placeLayers(time) {
    if (!this.layers) return;
    const t = time / 1000;
    this.layers.forEach((L) => {
      const x = -Math.round(L.base + Math.sin(t / 26) * L.amp);
      L.img.x = x;
      if (L.fog) L.fog.tilePositionX = t * L.speed - x * 0.2;
      if (L.fire) {
        const fx = x + L.fire.x, fy = L.fire.y;
        this.fire.setPosition(fx, fy); this.fireGlow.setPosition(fx, fy - 6);
        this.embers?.setPosition(fx, fy - 6);
      }
    });
  }

  update(time) { this.placeLayers(time); }

  // ------------------------------------------------------------ main menu
  showMenu() {
    const K = RR.UIKit;
    if (this.menuBox) this.menuBox.destroy();
    const hasSave = !!RR.Save?.hasSave?.();
    const items = [];
    if (hasSave) items.push({ label: 'Continue', onSelect: () => this.start(true) });
    if (RR.Save?.canNewGamePlus?.()) items.push({ label: 'New Game+', onSelect: () => this.confirmNewPlus() });
    items.push({ label: 'New Game', onSelect: () => (hasSave ? this.confirmNew() : this.createCharacter()) });
    items.push({ label: 'Settings', onSelect: () => this.openSettings() });
    if (RR.Feats) items.push({ label: 'Feats', onSelect: () => this.openFeats() });
    if (RR.Save?.hasBackup?.()) items.push({ label: 'Earlier Journey', onSelect: () => this.confirmRestore() });
    if (RR.Save?.exportFile) items.push({ label: 'Export Save', disabled: !hasSave, onSelect: () => { RR.Save.exportFile(); this.flash('Save exported'); } });
    if (RR.Save?.importFile) items.push({ label: 'Import Save', onSelect: () => RR.Save.importFile() });
    this.menu = K.menu(this, this.MX, 0, items, { spacing: items.length > 6 ? 13 : 15, fx: 'outline' });
    this.menuBox = this.menu.container;
    const step = items.length > 6 ? 13 : 15;
    this.menuBox.y = Math.max(118, Math.round(184 - (items.length * step) / 2));
    this.hud.add(this.menuBox);
    this.menuBox.setAlpha(0);
    this.tweens.add({ targets: this.menuBox, alpha: 1, duration: 400 });
  }

  ask(text, onYes, yes) {
    this.menu.setActive(false);
    this.dialog = RR.UIKit.confirm(this, text, () => { this.dialog = null; onYes(); }, () => { this.dialog = null; this.menu.setActive(true); }, { yes, no: 'Cancel' });
    this.hud.add(this.dialog);
  }

  confirmNew() { this.ask('Begin anew? This replaces your current journey.', () => this.createCharacter(), 'Begin'); }

  confirmNewPlus() {
    this.ask('Begin again with your gear and skills? The story restarts and foes grow stronger. Your finished journey is kept.', () => this.startPlus(), 'Begin');
  }

  confirmRestore() {
    const d = RR.Save.read(RR.Save.BACKUP_KEY)?.state?.progress, lv = d?.level ? ` (level ${d.level}${d.ngPlus ? ', New Game+' : ''})` : '';
    this.ask(`Return to your earlier journey${lv}? It trades places with the current one.`, () => {
      const ok = RR.Save.restoreBackup();
      this.showMenu();
      this.flash(ok ? 'Journey restored' : 'Could not restore it');
    }, 'Return');
  }

  startPlus() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(700, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      let ok = false;
      try { ok = RR.Save.newGamePlus(); } catch (e) { console.warn('[Menu] New Game+ failed', e); }
      if (!ok) { // nothing was changed: back to the menu
        this.leaving = false;
        this.cameras.main.fadeIn(300, 0, 0, 0);
        this.showMenu();
        this.flash('New Game+ could not be started');
        return;
      }
      const start = RR.NEW_GAME_START;
      if (start?.scene && this.scene.get(start.scene)) this.scene.start(start.scene, start.data); else this.scene.start('World');
    });
  }

  // ------------------------------------------------------------ feats page: two columns of medals
  openFeats() {
    const K = RR.UIKit, C = K.colors, W = 456, H = 256, list = RR.Feats.list(), n = RR.Feats.count();
    this.menu.setActive(false);
    this.tweens.add({ targets: [this.menuBox, this.logo, this.glow], alpha: 0, duration: 120 });
    const c = this.page = this.add.container(RR.VIEW_W / 2, RR.VIEW_H / 2), rows = 9, per = rows * 2, pages = Math.ceil(list.length / per); // two columns of nine to a page
    c.add([K.panel(this, -W / 2, -H / 2, W, H), ...K.header(this, 0, -H / 2 + 8, 'FEATS')]);
    const sheets = Array.from({ length: pages }, (_, k) => c.add(this.add.container(0, 0).setVisible(!k)).last);
    list.forEach((f, n0) => {
      const i = n0 % per, on = sheets[Math.floor(n0 / per)];
      const x = -W / 2 + 12 + Math.floor(i / rows) * 218, y = -H / 2 + 33 + (i % rows) * 21;
      on.add(this.add.image(x + 8, y + 8, f.earned ? 'growth/feat_medal' : 'growth/feat_locked'));
      on.add(K.text(this, x + 20, y, f.name, { color: f.earned ? C.goldHi : C.muted }));
      const more = !f.earned && f.need > 1 ? ` ${f.have}/${f.need}` : '';
      on.add(K.text(this, x + 20, y + 10, f.text + more, { font: 'small', color: f.earned ? C.boneDim : 0x5b5864 }));
    });
    c.add(K.button(this, -36, H / 2 - 24, 'Back', () => this.back(), { w: 72, h: 17 }));
    let at = 0;
    if (pages > 1) c.add(K.button(this, W / 2 - 84, H / 2 - 24, 'More', () => { at = (at + 1) % pages; sheets.forEach((s, k) => s.setVisible(k === at)); }, { w: 72, h: 17 }));
    this.hud.add(c);
    K.popIn(this, c);
  }

  // ------------------------------------------------------------ the seal in the corner: admin mode (src/ui/admin.js)
  buildSeal(add) {
    const K = RR.UIKit, s = add(this.add.image(14, RR.VIEW_H - 14, 'admin/seal').setAlpha(0.75).setInteractive());
    s.on('pointerover', () => { s.setTexture('admin/seal_hover').setAlpha(1); K.setCursor('hand'); });
    s.on('pointerout', () => { s.setTexture('admin/seal').setAlpha(0.75); K.setCursor('default'); });
    s.on('pointerup', () => { if (this.menu && !this.leaving && !this.page && !this.settings && !this.dialog) this.openAdmin(); });
  }

  openAdmin() {
    const K = RR.UIKit, C = K.colors, A = RR.Admin, W = 220, H = 104;
    RR.bus.emit('ui:click', {});
    this.menu.setActive(false);
    this.tweens.add({ targets: [this.menuBox, this.logo, this.glow], alpha: 0, duration: 120 });
    const c = this.page = this.add.container(RR.VIEW_W / 2, RR.VIEW_H / 2);
    c.add([K.panel(this, -W / 2, -H / 2, W, H), ...K.header(this, 0, -H / 2 + 8, 'ADMIN')]);
    const note = K.text(this, 0, -14, A.on ? 'Admin mode is on.' : 'Password', { color: C.boneDim, align: 'center' });
    c.add(note);
    if (A.on) {
      c.add(K.text(this, 0, 2, 'In the game, F8 or ` opens the menu.', { color: C.muted, align: 'center' }));
      c.add(K.button(this, -86, H / 2 - 26, 'Turn off', () => { A.lock(); this.back(); this.flash('Admin mode is off'); }, { w: 80, h: 17 }));
      c.add(K.button(this, 6, H / 2 - 26, 'Back', () => this.back(), { w: 80, h: 17 }));
    } else {
      let word = '';
      const g = this.add.graphics(), dots = K.text(this, 0, 4, '', { color: C.goldHi, align: 'center' });
      g.fillStyle(C.ink, 1).fillRect(-70, 0, 140, 16).lineStyle(1, C.goldDark, 1).strokeRect(-69.5, 0.5, 139, 15);
      c.add([g, dots]);
      const enter = () => {
        if (A.unlock(word)) { this.back(); this.flash('Admin mode is on. In the game, press F8 or `'); return; }
        word = ''; dots.setText('');
        note.setText('That is not the password').setTextColor(C.down);
        RR.bus.emit('ui:error', {});
      };
      const typed = (e) => {
        if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (!e.repeat) { this.typed = () => {}; this.time.delayedCall(1, () => { this.typed = typed; enter(); }); } return; } // a frame later: this same key press must not reach the menu behind
        if (e.code === 'Backspace') word = word.slice(0, -1);
        else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && word.length < 24) word += e.key;
        dots.setText('•'.repeat(word.length));
      };
      this.typed = typed;
      c.add(K.button(this, -86, H / 2 - 26, 'Enter', enter, { w: 80, h: 17 }));
      c.add(K.button(this, 6, H / 2 - 26, 'Back', () => this.back(), { w: 80, h: 17 }));
    }
    this.hud.add(c);
    K.popIn(this, c);
  }

  openSettings() {
    this.menu.setActive(false);
    this.tweens.add({ targets: [this.menuBox, this.logo, this.glow], alpha: 0, duration: 120 });
    this.settings = RR.UIKit.settingsPanel(this, RR.VIEW_W / 2, RR.VIEW_H / 2, () => this.back());
    this.hud.add(this.settings);
  }

  // Esc / Back: closes the dialog, the settings panel or the feats page
  back() {
    if (this.dialog) { this.dialog.cancel(); return; }
    if (!this.settings && !this.page) return;
    RR.bus.emit('ui:click', {});
    this.settings?.destroy(); this.settings = null;
    this.page?.destroy(); this.page = null;
    this.typed = null;
    this.tweens.add({ targets: [this.menuBox, this.logo], alpha: 1, duration: 160 });
    this.tweens.add({ targets: this.glow, alpha: 0.45, duration: 160 });
    this.menu.setActive(true);
  }

  flash(text) {
    const K = RR.UIKit;
    const t = K.text(this, RR.VIEW_W / 2, RR.VIEW_H - 22, text, { color: K.colors.goldHi, align: 'center', fx: 'outline' });
    this.hud.add(t);
    this.tweens.add({ targets: t, alpha: 0, delay: 1600, duration: 600, onComplete: () => t.destroy() });
  }

  // New Game: fade into the character creator (the old save is only replaced when the new character begins).
  createCharacter() {
    if (!this.scene.get('CharacterCreator')) { this.start(false); return; }
    if (this.leaving) return;
    this.leaving = true;
    this.menu?.setActive(false);
    this.cameras.main.fadeOut(500, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('CharacterCreator'));
  }

  start(cont) {
    if (this.leaving) return;
    this.leaving = true;
    this.menu?.setActive(false);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      try {
        if (cont) RR.Save?.load?.();
        else RR.Save?.newGame?.();
      } catch (e) { console.warn('[Menu] save system error', e); }
      this.scene.start('World');
    });
  }
});
