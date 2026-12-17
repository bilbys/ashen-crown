// Title screen of Ashen Crown: a slow pan over the realm at night with ash falling, the logo, "Press any key", then the main menu.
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
    this.glow = add(this.add.image(RR.VIEW_W / 2, 52, 'ui/glow').setScale(2.6, 1.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45));
    this.tweens.add({ targets: this.glow, alpha: 0.7, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.logo = add(this.add.image(RR.VIEW_W / 2, 22, 'ui/logo').setOrigin(0.5, 0));
    this.press = add(K.text(this, RR.VIEW_W / 2, 186, 'PRESS ANY KEY', { color: C.bone, align: 'center', fx: 'outline', letterSpacing: 1 }));
    this.tweens.add({ targets: this.press, alpha: 0.25, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    add(K.text(this, RR.VIEW_W - 5, RR.VIEW_H - 10, 'v0.17', { font: 'small', color: C.muted, align: 'right', fx: 'outline' }));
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

  // ------------------------------------------------------------ night-time realm behind the title
  buildBackdrop() {
    const K = RR.UIKit;
    const cam = this.cameras.main;
    cam.setBackgroundColor('#07060a');
    let world = null;
    try { world = RR.buildWorld(this, RR.composeWorld(false)); } catch (e) { console.warn('[Menu] backdrop world failed', e); }
    // The camera stays still (so menus need no scroll factors); the world itself slides underneath.
    this.bg = [];
    if (world) {
      this.bg.push(world.layer);
      const fires = world.spawns.filter((s) => s.type === 'bonfire');
      const start = world.spawns.find((s) => s.type === 'player') || fires[0] || { x: world.pixelW / 2, y: world.pixelH / 2 };
      fires.forEach((f) => {
        const s = this.add.sprite(f.x, f.y, 'props/bonfire').setOrigin(0.5, 0.75).setDepth(f.y);
        if (this.anims.exists('props/bonfire')) s.play('props/bonfire');
        const g = this.add.image(f.x, f.y - 2, 'ui/glow').setScale(1.3, 2.6).setBlendMode(Phaser.BlendModes.ADD).setDepth(5e5).setAlpha(0.8);
        this.bg.push(s, g);
        this.tweens.add({ targets: g, alpha: 0.6, duration: 140 + Math.random() * 90, yoyo: true, repeat: -1 });
      });
      this.bg.forEach((o) => { o.bx = o.x; o.by = o.y; });
      this.view = { x: start.x - 140 - RR.VIEW_W / 2, y: start.y - 30 - RR.VIEW_H / 2, maxX: world.pixelW - RR.VIEW_W, maxY: world.pixelH - RR.VIEW_H };
      this.tweens.add({ targets: this.view, x: this.view.x + 280, y: this.view.y + 40, duration: 60000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // night: cold blue wash, then a dark vignette
    this.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x0a0c20, 0.62).setOrigin(0).setDepth(4e5);
    this.add.image(0, 0, K.vignetteKey(this, [5, 3, 8], 110, 235)).setOrigin(0).setDepth(9e5);
    // ash drifting down, embers rising
    const ash = this.add.particles(0, 0, 'fx/ash', {
      x: { min: -20, max: RR.VIEW_W + 20 }, y: -4, lifespan: 14000, speedY: { min: 7, max: 16 }, speedX: { min: -8, max: 3 },
      frequency: this.lowFx ? 400 : 110, alpha: { start: 0.9, end: 0 }, maxAliveParticles: this.lowFx ? 25 : 90,
    }).setDepth(9.5e5);
    ash.fastForward?.(8000);
    if (!this.lowFx) {
      this.add.particles(0, 0, 'fx/ember', {
        x: { min: 120, max: 360 }, y: RR.VIEW_H + 4, lifespan: 6000, speedY: { min: -26, max: -12 }, speedX: { min: -6, max: 6 },
        frequency: 260, alpha: { start: 1, end: 0 }, blendMode: 'ADD', maxAliveParticles: 30,
      }).setDepth(9.6e5);
    }
  }

  update() {
    if (!this.view) return;
    const v = this.view;
    const x = Math.round(Phaser.Math.Clamp(v.x, 0, Math.max(0, v.maxX))), y = Math.round(Phaser.Math.Clamp(v.y, 0, Math.max(0, v.maxY)));
    this.bg.forEach((o) => o.setPosition(o.bx - x, o.by - y));
  }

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
    if (RR.Feats) items.push({ label: `Feats  ${RR.Feats.count().have}/${RR.Feats.count().need}`, onSelect: () => this.openFeats() });
    if (RR.Save?.hasBackup?.()) items.push({ label: 'Earlier Journey', onSelect: () => this.confirmRestore() });
    if (RR.Save?.exportFile) items.push({ label: 'Export Save', disabled: !hasSave, onSelect: () => { RR.Save.exportFile(); this.flash('Save exported'); } });
    if (RR.Save?.importFile) items.push({ label: 'Import Save', onSelect: () => RR.Save.importFile() });
    this.menu = K.menu(this, RR.VIEW_W / 2, 0, items, { spacing: items.length > 6 ? 13 : 15, fx: 'outline' });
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
    const c = this.page = this.add.container(RR.VIEW_W / 2, RR.VIEW_H / 2), rows = Math.ceil(list.length / 3);
    c.add([K.panel(this, -W / 2, -H / 2, W, H), ...K.header(this, 0, -H / 2 + 8, 'FEATS')]);
    c.add(K.text(this, W / 2 - 14, -H / 2 + 12, `${n.have} / ${n.need}`, { color: C.goldHi, align: 'right' }));
    list.forEach((f, i) => {
      const x = -W / 2 + 12 + Math.floor(i / rows) * 146, y = -H / 2 + 33 + (i % rows) * 21;
      c.add(this.add.image(x + 8, y + 8, f.earned ? 'growth/feat_medal' : 'growth/feat_locked'));
      c.add(K.text(this, x + 20, y, f.name, { color: f.earned ? C.goldHi : C.muted }));
      const more = !f.earned && f.need > 1 ? ` ${f.have}/${f.need}` : '';
      c.add(K.text(this, x + 20, y + 10, f.text + more, { font: 'small', color: f.earned ? C.boneDim : 0x5b5864 }));
    });
    c.add(K.button(this, -36, H / 2 - 24, 'Back', () => this.back(), { w: 72, h: 17 }));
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
    const note = K.text(this, 0, -14, A.on ? 'Admin mode is on.' : A.earned() ? 'You beat the game: no password needed.' : 'Password', { color: C.boneDim, align: 'center' });
    c.add(note);
    if (A.on) {
      c.add(K.text(this, 0, 2, 'In the game, F8 or ` opens the menu.', { color: C.muted, align: 'center' }));
      c.add(K.button(this, -86, H / 2 - 26, 'Turn off', () => { A.lock(); this.back(); this.flash('Admin mode is off'); }, { w: 80, h: 17 }));
      c.add(K.button(this, 6, H / 2 - 26, 'Back', () => this.back(), { w: 80, h: 17 }));
    } else if (A.earned()) {
      c.add(K.button(this, -86, H / 2 - 26, 'Turn on', () => { A.start(); this.back(); this.flash('Admin mode is on. In the game, press F8 or `'); }, { w: 80, h: 17 }));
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
