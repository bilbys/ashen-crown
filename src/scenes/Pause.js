// Pause (Esc): darkens and blurs the game under an iron panel. Resume / Settings / Skills / Save & Quit, with the level underneath.
// Opened with RR.openScreen('Pause') by the HUD; Esc is routed here through handleEsc().
RR.Pause = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('Pause'); }

  create() {
    const K = RR.UIKit;
    K.init(this);
    this.settings = null; this.blur = null;
    this.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x050308, 0.6).setOrigin(0).setInteractive();
    this.add.image(0, 0, K.vignetteKey(this, [5, 3, 8], 110, 235)).setOrigin(0);

    // blur the frozen game behind (WebGL only, skipped in low FX)
    const gs = K.gameScene();
    if (gs && gs.webgl && !RR.LOW_FX && !RR.Settings.get().lowFx) {
      try { this.blur = gs.cameras.main.postFX?.addBlur(0, 1, 1, 0.9); this.blurCam = gs.cameras.main; } catch (e) { this.blur = null; }
    }
    this.events.once('shutdown', () => {
      try { if (this.blur) this.blurCam.postFX.remove(this.blur); } catch (e) { /* camera already gone */ }
    });
    this.showMain();
  }

  showMain() {
    const K = RR.UIKit;
    const W = 168, H = 144;
    const c = this.add.container(RR.VIEW_W / 2, RR.VIEW_H / 2);
    c.add(K.panel(this, -W / 2, -H / 2, W, H));
    c.add(K.header(this, 0, -H / 2 + 10, 'PAUSED'));
    const items = [
      { label: 'Resume', onSelect: () => RR.closeScreen('Pause') },
      { label: 'Settings', onSelect: () => this.openSettings() },
      { label: 'Skills', onSelect: () => { RR.closeScreen('Pause'); RR.openScreen('SkillTree'); } },
      { label: RR.Save?.save ? 'Save & Quit' : 'Quit to Title', onSelect: () => this.quit() },
    ];
    this.menu = K.menu(this, 0, -H / 2 + 48, items, { spacing: 16 });
    c.add(this.menu.container);
    const P = RR.Progress;
    if (P) c.add(K.text(this, 0, H / 2 - 19, `${RR.Difficulty ? `${RR.Difficulty.def.name}  ` : ''}Level ${P.level}${P.ngPlus ? `  New Game+${P.ngPlus > 1 ? ` ${P.ngPlus}` : ''}` : ''}`, { font: 'small', color: K.colors.muted, align: 'center' }));
    this.main = c;
    K.popIn(this, c);
  }

  openSettings() {
    this.menu.setActive(false);
    this.main.setVisible(false);
    this.settings = RR.UIKit.settingsPanel(this, RR.VIEW_W / 2, RR.VIEW_H / 2, () => this.handleEsc());
  }

  // Called by the HUD before it closes this screen: step back out of the settings first.
  handleEsc() {
    if (!this.settings) return false;
    RR.bus.emit('ui:click', {});
    this.settings.destroy(); this.settings = null;
    this.main.setVisible(true);
    this.menu.setActive(true);
    RR.UIKit.popIn(this, this.main);
    return true;
  }

  quit() {
    try { RR.Save?.save?.(); } catch (e) { console.warn('[Pause] save failed', e); }
    const sm = this.game.scene;
    RR.UIKit.stack = [];
    if (RR.Interact) RR.Interact.locked = false;
    ['Inventory', 'Shop', 'Dialogue', 'SkillTree', 'UI', 'Dungeon', 'Interior', 'World'].forEach((k) => {
      const s = sm.getScene(k);
      if (s && (s.sys.isActive() || s.sys.isPaused() || s.sys.isSleeping())) sm.stop(k);
    });
    RR.bus.emit('ui:close', { name: 'Pause' });
    sm.start('Menu');
    sm.stop('Pause');
  }
});
