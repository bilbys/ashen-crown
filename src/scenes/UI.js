// HUD overlay (runs above World/Dungeon/Interior): vitals and mana, hotbar, spell slots (Q/R), set pips, gold,
// quest tracker, region and discovery banners, interaction prompt, toasts, boss bar, low-HP pulse and the death screen.
// It also owns the global keys: I/Tab (inventory), Esc (close top screen / pause), M (the Atlas scene), K (skill tree).
// Level badge, XP line above the hotbar, the level-up title and the feat pop-up also live here (data: RR.Progress, RR.Feats).
// Every outside system is optional: the HUD reads them guarded and falls back to defaults.
RR.UI = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('UI'); }

  create() {
    const K = RR.UIKit;
    K.init(this);
    this.subs = [];
    this.gs = null;
    this.hp = 100; this.maxHp = 100; this.sta = 100; this.maxSta = 100;
    this.dead = false;
    this.bossEnemy = null; this.promptTarget = null;

    this.mana = 0; this.maxMana = 0; this.hasMana = false;
    this.buildVitals();
    this.buildHotbar();
    this.buildSpells();
    this.buildLevel();
    this.setPips = this.add.container(0, 0);
    this.buildHints();
    this.questBox = this.add.container(0, 0);
    this.banner = this.add.container(RR.VIEW_W / 2, 50).setAlpha(0).setDepth(40);
    this.prompt = this.add.container(0, 0).setVisible(false).setDepth(150);
    this.toasts = [];
    this.buildBoss();
    this.buildVignette();
    this.buildDeath();
    this.discovery = this.add.container(RR.VIEW_W / 2, 78).setAlpha(0).setDepth(40);
    this.regionText = K.text(this, RR.VIEW_W - 6, 5, '', { font: 'small', color: K.colors.boneDim, align: 'right', fx: 'outline' });
    if (RR.DEBUG) this.fps = K.text(this, 4, RR.VIEW_H - 22, '', { font: 'small', color: 0x99ff99, fx: 'outline' }).setDepth(9999);

    // ---- events
    this.listen('world:ready', (s) => this.attach(s));
    this.listen('region:enter', (e) => this.showBanner(e?.name || e?.id));
    this.listen('player:hp', (e) => { if (e) { this.hp = e.hp; this.maxHp = e.maxHp ?? this.maxHp; } });
    this.listen('player:stamina', (e) => { if (e) { this.sta = e.stamina; this.maxSta = e.max ?? this.maxSta; } });
    this.listen('player:mana', (e) => { if (e) { this.mana = e.mana; this.maxMana = e.max ?? this.maxMana; this.showMana(true); } });
    this.listen('spell:fail', (e) => this.flashSpell(e, true));
    this.listen('spell:cast', (e) => this.flashSpell(e, false));
    this.setCounts = {};
    this.listen('set:changed', (e) => { if (e?.id) this.setCounts[e.id] = e.count; this.refreshSets(); });
    ['equip:changed', 'game:loaded', 'game:new'].forEach((ev) => this.listen(ev, () => this.refreshSets()));
    ['equip:changed', 'inventory:changed', 'game:loaded', 'game:new'].forEach((ev) => this.listen(ev, () => this.refreshSpells()));
    this.listen('place:discovered', (e) => this.showDiscovery(e?.name || e?.id));
    this.listen('player:died', () => this.showDeath());
    this.listen('player:respawned', () => this.hideDeath());
    this.listen('interact:focus', (e) => this.showPrompt(e));
    this.listen('interact:blur', () => this.hidePrompt());
    this.listen('ui:open', () => this.hidePrompt()); // no floating prompt over open screens
    this.listen('toast', (e) => this.toast(typeof e === 'string' ? { text: e } : e));
    this.listen('boss:start', (e) => this.showBoss(e));
    this.listen('boss:end', (e) => this.endBoss(e));
    ['inventory:changed', 'item:added', 'equip:changed', 'game:loaded', 'game:new'].forEach((ev) => this.listen(ev, () => this.refreshHotbar()));
    this.listen('item:used', (e) => this.flashHotbar(e?.id));
    ['gold:changed', 'game:loaded', 'game:new'].forEach((ev) => this.listen(ev, () => this.refreshGold()));
    ['quest:started', 'quest:progress', 'quest:completed', 'game:loaded', 'game:new'].forEach((ev) => this.listen(ev, () => this.refreshQuests()));
    this.listen('quest:tracked', () => this.refreshQuests());
    this.listen('quest:started', (e) => this.toast({ text: `New quest: ${e?.quest?.title || e?.quest?.name || e?.id}`, color: K.colors.goldHi, icon: 'ui/icon_quest' }));
    this.listen('quest:completed', (e) => this.toast({ text: `Quest complete: ${e?.quest?.title || e?.quest?.name || e?.id}`, color: K.colors.goldHi, icon: 'ui/icon_quest' }));
    this.listen('xp:gain', (e) => this.showXp(e?.n));
    this.listen('player:respawned', () => this.time.delayedCall(900, () => { // say where you woke up
      const gs = K.gameScene(), id = gs?.currentRegion || gs?.interiorId, name = (RR.regions[id] || RR.dungeons[id] || RR.interiors?.[id] || {}).name;
      if (name) this.toast({ text: `You wake in ${name}`, color: K.colors.boneDim, icon: 'ui/icon_bonfire' });
    }));
    this.listen('level:up', (e) => this.showLevelUp(e));
    ['perk:taken', 'perk:respec', 'game:loaded', 'game:new'].forEach((ev) => this.listen(ev, () => this.refreshLevel()));
    this.featQueue = []; this.featBox = null;
    this.listen('feat:earned', (e) => { if (e?.feat) { this.featQueue.push(e.feat); this.nextFeat(); } });
    // every save shows a small quiet mark in the bottom right corner
    this.savedMark = K.text(this, RR.VIEW_W - 6, RR.VIEW_H - 12, 'Saved', { font: 'small', color: K.colors.boneDim, align: 'right', fx: 'outline' }).setAlpha(0).setDepth(50);
    this.listen('save:done', () => {
      this.tweens.killTweensOf(this.savedMark);
      this.tweens.chain({ targets: this.savedMark, tweens: [{ alpha: 0.9, duration: 200 }, { alpha: 0, duration: 600, delay: 1400 }] });
    });
    this.events.once('shutdown', () => { this.subs.forEach(([e, f]) => RR.bus.off(e, f)); this.subs = []; K.setCursor('default'); });

    // ---- keys
    const kb = this.input.keyboard;
    kb.addCapture('TAB');
    const inv = () => {
      if (this.dead) return;
      const top = K.stack[K.stack.length - 1];
      if (top === 'Inventory') RR.closeScreen('Inventory');
      else if (!top) { if (!RR.openScreen('Inventory')) this.toast({ text: 'The satchel is not ready yet', color: K.colors.muted }); }
    };
    RR.Keys.on(this, 'inventory', inv);
    kb.on('keydown-ESC', () => {
      if (K.handleEsc()) return;
      if (RR.Admin?.open) { this.scene.get('ModMenu').toggle(false); return; }
      if (!this.dead && this.gs) RR.openScreen('Pause');
    });
    RR.Keys.on(this, 'atlas', () => {
      const top = K.stack[K.stack.length - 1];
      if (top === 'Atlas') RR.closeScreen('Atlas');
      else if (!top && !this.dead && this.gs && !RR.openScreen('Atlas')) this.toast({ text: 'The atlas is not ready yet', color: K.colors.muted });
    });

    RR.Keys.on(this, 'tracker', (e) => { // hide or show the quest tracker (Settings 'tracker')
      if (e.repeat || K.stack.length || this.dead) return;
      const on = !RR.Settings.get().tracker; RR.Settings.set('tracker', on); this.refreshQuests();
      this.toast({ text: on ? 'Quest tracker shown' : `Quest tracker hidden (${RR.Keys.label('tracker')} shows it)`, color: K.colors.muted });
    });
    RR.Keys.on(this, 'skills', () => {
      const top = K.stack[K.stack.length - 1];
      if (top === 'SkillTree') RR.closeScreen('SkillTree');
      else if (!top && !this.dead && this.gs) RR.openScreen('SkillTree');
    });

    this.attach(K.gameScene());
    this.refreshLevel();
    this.refreshHotbar(); this.refreshGold(); this.refreshQuests(); this.refreshSpells(); this.refreshSets();
    this.time.addEvent({ delay: 500, loop: true, callback: () => { this.refreshGold(); this.refreshSpells(); } });
  }

  listen(e, f) { RR.bus.on(e, f); this.subs.push([e, f]); }

  // The HUD follows whichever game scene (World, Dungeon or Interior) is running.
  attach(scene) {
    if (!scene || !scene.world) return;
    if (this.dead && scene.player?.state !== 'dead') this.hideDeath(); // new scene: never keep a stale death screen
    this.gs = scene;
    if (scene.currentRegion) this.showBanner((RR.regions[scene.currentRegion] || RR.dungeons[scene.currentRegion] || {}).name || scene.currentRegion);
  }

  player() {
    const g = this.gs;
    if (!g || !g.sys || !(g.sys.isActive() || g.sys.isPaused())) return null;
    return g.player && g.player.active !== false ? g.player : null;
  }

  // ------------------------------------------------------------ vitals (top-left)
  buildVitals() {
    const K = RR.UIKit, C = K.colors;
    // Health lives in the orb of the bottom dock (buildDock); this bar stays as the data holder, hidden.
    this.hpBar = K.bar(this, 26, 6, 116, 12, { frame: 'ui/bar_frame', color: C.hp, ghostColor: C.hpGhost });
    this.hpBar.setVisible?.(false); this.hpBar.container?.setVisible(false);
    this.staBar = K.bar(this, 26, 8, 100, 9, { frame: 'ui/bar_frame_small', color: C.stamina, ghostColor: 0xe8e0a8 });
    this.rollPips = this.add.graphics().setDepth(2); // above the dock plate (it used to hide them)
    this.portrait = this.add.image(17, 17, 'characters/player_idle', 0);
    this.portraitKey = 'characters/player_idle';
    this.framePortrait();
    this.hpText = K.text(this, 145, 9, '', { font: 'small', color: C.muted, fx: 'outline' }).setVisible(false);
    this.manaBar = K.bar(this, 26, 18, 80, 9, { frame: 'ui/bar_frame_small', color: C.mana, ghostColor: 0xa8c8f0 });
    this.manaBar.setVisible(false);
    this.coin = this.add.image(31, 20, 'ui/icon_coin').setOrigin(0);
    this.goldText = K.text(this, 41, 20, '0', { color: C.goldHi, fx: 'outline' });
    this.add.image(2, 2, 'ui/medallion').setOrigin(0);
    this.portrait.setDepth(1);
  }

  // Only the head and shoulders fit the medallion; dwarves carry theirs 4 px lower.
  framePortrait() {
    const p = this.portrait, h = p.frame.realHeight;
    if (h <= 16) { p.setCrop().setPosition(17, 17); return; }
    const low = this.portraitKey.startsWith('characters/custom') && RR.Appearance?.get?.()?.race === 'dwarf' ? 4 : 0;
    p.setCrop(p.frame.realWidth / 2 - 8, h - 22 + low, 16, 16).setPosition(17, 17 + h / 2 - (h - 14 + low));
  }

  // ------------------------------------------------------------ level badge (under the medallion) and XP line (above the hotbar)
  buildLevel() {
    const K = RR.UIKit, C = K.colors;
    this.add.image(17, 34, 'growth/level_badge').setDepth(2);
    this.levelText = K.text(this, 17, 32, '1', { font: 'small', color: C.goldHi, align: 'center', fx: 'none' }).setDepth(3);
    this.pointMark = K.text(this, 17, 41, 'K ▲', { font: 'small', color: C.goldHi, align: 'center', fx: 'outline' }).setDepth(3).setVisible(false);
    this.tweens.add({ targets: this.pointMark, alpha: 0.35, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.xpShown = -1; this.xpFlash = 0;
    this.xpText = K.text(this, Math.round(RR.VIEW_W / 2) - 26, RR.VIEW_H - 44, '', { font: 'small', color: C.goldHi, align: 'right', fx: 'outline' }).setAlpha(0);
    this.xpSum = 0;
    this.levelBanner = this.add.container(RR.VIEW_W / 2, RR.VIEW_H - 58).setAlpha(0).setDepth(45);
  }

  refreshLevel() {
    const P = RR.Progress;
    if (!P || !this.levelText) return;
    this.levelText.setText(String(P.level));
    this.pointMark.setVisible(P.points > 0);
    this.refreshSets();
  }

  // Gains close together add up into one number.
  showXp(n) {
    if (!n) return;
    this.xpSum += n;
    this.xpFlash = 1;
    this.xpText.setText(`+${this.xpSum} XP`).setAlpha(1);
    this.tweens.killTweensOf(this.xpText);
    this.tweens.add({ targets: this.xpText, alpha: 0, delay: 1300, duration: 500, onComplete: () => { this.xpSum = 0; } });
  }

  // XP: a thin gold ring around the health orb, filling clockwise from the top.
  drawXp(delta) {
    const P = RR.Progress;
    if (!P || !this.orb) return;
    const want = P.need ? P.xp / P.need : 1;
    if (this.xpShown < 0 || want < this.xpShown) this.xpShown = want; // fresh HUD, or a new level began
    if (this.xpShown === want && this.xpFlash <= 0 && this._xpDrawn) return;
    this.xpShown = Math.min(want, this.xpShown + delta / 1600);
    this.xpFlash = Math.max(0, this.xpFlash - delta / 600);
    this._xpDrawn = true;
    const D = this.dockGeom(), g = this.xpG.clear(), a0 = -Math.PI / 2;
    g.lineStyle(2, 0x1a1620, 0.9).beginPath().arc(D.cx + 0.5, D.oy + 0.5, 21.5, 0, Math.PI * 2).strokePath();
    if (this.xpShown > 0) g.lineStyle(2, this.xpFlash > 0 ? 0xfff4c8 : 0xe0b84a, 1).beginPath().arc(D.cx + 0.5, D.oy + 0.5, 21.5, a0, a0 + Math.PI * 2 * this.xpShown).strokePath();
  }

  showLevelUp(e) {
    const K = RR.UIKit, C = K.colors, b = this.levelBanner, P = RR.Progress;
    this.refreshLevel();
    this.tweens.killTweensOf(b);
    b.removeAll(true);
    // one quiet line above the XP bar
    b.add(K.text(this, 0, 0, `Level ${e?.level ?? P?.level}  -  skill point (K)`, { font: 'small', align: 'center', color: C.bone, fx: 'outline' }));
    b.setAlpha(0);
    this.tweens.chain({ targets: b, tweens: [{ alpha: 0.75, duration: 500 }, { alpha: 0, duration: 900, delay: 2000 }] });
    RR.Progress && (this.xpShown = 0);
  }

  // ------------------------------------------------------------ feat pop-up (slides up in the bottom right corner, one at a time)
  nextFeat() {
    if (this.featBox || !this.featQueue.length) return;
    const K = RR.UIKit, C = K.colors, f = this.featQueue.shift();
    const name = K.text(this, 28, 12, f.name, { color: C.goldHi }), cap = K.text(this, 28, 5, 'FEAT EARNED', { font: 'small', color: C.gold });
    const W = Math.max(name.width, cap.width) + 38, H = 27, x = RR.VIEW_W - W - 5;
    const c = this.featBox = this.add.container(x, RR.VIEW_H + 4).setDepth(400);
    c.add([K.panel(this, 0, 0, W, H, { style: 'pill' }), this.add.image(16, 13, 'growth/feat_medal'), cap, name]);
    this.tweens.chain({
      targets: c,
      tweens: [{ y: RR.VIEW_H - H - 34, duration: 320, ease: 'Quad.easeOut' }, { alpha: 0, delay: 3600, duration: 400 }],
      onComplete: () => { c.destroy(); this.featBox = null; this.nextFeat(); },
    });
  }

  // The mana bar only appears once the magic system reports mana; gold and the set pips move down under it.
  showMana(on) {
    if (on === this.hasMana) return;
    this.hasMana = on;
    this.manaBar.setVisible(on);
    const y = on ? 30 : 20;
    this.coin.y = y; this.goldText.y = y;
    this.refreshSets();
  }

  refreshGold() {
    const g = RR.Inventory?.gold ?? RR.state?.inv?.gold;
    const show = typeof g === 'number';
    this.coin.setVisible(show); this.goldText.setVisible(show);
    if (show && this.goldText.text !== String(g)) this.goldText.setText(String(g));
  }

  // ------------------------------------------------------------ the dock (bottom-centre): hotbar sockets | health orb | spell sockets
  // Art: assets/ui/dock/*.png (tools/make-dock-art.js). Keys sit on small tabs under each socket and follow RR.Keys.
  dockGeom() {
    const cx = Math.round(RR.VIEW_W / 2), H = RR.VIEW_H, SW = 20, gap = 2, S = 16; // SW: socket, S: the slot inside it
    return { cx, H, SW, gap, S, oy: H - 22, sy: H - 27, left: cx - 25 - (4 * SW + 3 * gap), right: cx + 25 };
  }
  keyTab(x, y, label) { // a small plate with the key, centred on x
    const K = RR.UIKit, t = K.text(this, 0, 0, label, { font: 'small', color: K.colors.goldHi, align: 'center', fx: 'none' });
    const w = Math.max(9, t.width + 5), c = this.add.container(Math.round(x - w / 2), y);
    t.setPosition(Math.floor(w / 2), 1);
    c.add([K.nine(this, 0, 0, w, 9, 'ui/dock/key_tab'), t]);
    c.label = t;
    return c;
  }
  buildHotbar() {
    const K = RR.UIKit, D = this.dockGeom();
    this.pipX = D.right + 2 * D.SW + D.gap + 4; // roll marks, right of the spells
    K.nine(this, D.left - 6, D.H - 30, this.pipX + 18 - (D.left - 6), 29, 'ui/dock/plate');
    this.rollTab = this.keyTab(this.pipX + 6.5, D.sy + 18, RR.Keys.label('roll')).setDepth(3);
    this.hotTabs = [];
    this.hot = [0, 1, 2, 3].map((i) => {
      const x = D.left + i * (D.SW + D.gap);
      K.nine(this, x, D.sy, D.SW, D.SW, 'ui/dock/socket');
      const s = K.slot(this, x + 2, D.sy + 2, { size: D.S });
      this.hotTabs.push(this.keyTab(x + D.SW / 2, D.sy + 18, RR.Keys.label(`hot${i + 1}`)));
      return s;
    });
    // the health orb
    const o = this.orb = { x: D.cx - 16, y: D.oy - 16 };
    this.add.image(o.x, o.y, 'ui/dock/orb_back').setOrigin(0);
    this.orbFill = this.add.image(o.x, o.y, 'ui/dock/orb_fill').setOrigin(0);
    this.add.image(o.x, o.y, 'ui/dock/orb_shine').setOrigin(0);
    this.add.image(D.cx - 21, D.oy - 21, 'ui/dock/orb_frame').setOrigin(0);
    this.xpG = this.add.graphics(); // the XP ring, just outside the frame
    this.orbText = K.text(this, D.cx, D.oy - 3, '', { font: 'small', color: K.colors.bone, align: 'center', fx: 'outline' });
    this.orbShown = -1;
    this.listen('keys:changed', () => {
      this.hotTabs.forEach((t, i) => t.destroy());
      this.rollTab.destroy(); this.rollTab = this.keyTab(this.pipX + 6.5, D.sy + 18, RR.Keys.label('roll')).setDepth(3);
      this.hotTabs = this.hot.map((s, i) => this.keyTab(s.x - 2 + D.SW / 2, D.sy + 18, RR.Keys.label(`hot${i + 1}`)));
      this.spellTabs?.forEach((t) => t.destroy());
      this.spellTabs = this.spells?.map((o, i) => { const t = this.keyTab(o.slot.x - 2 + D.SW / 2, D.sy + 18, RR.Keys.label(`spell${i + 1}`)); this.spellBox.add(t); return t; });
    });
  }

  // Health in the orb: the liquid drains from the top; it throbs when low.
  drawOrb(time, low) {
    const f = this.maxHp > 0 ? Math.max(0, Math.min(1, this.hp / this.maxHp)) : 0, h = Math.round(32 * f);
    if (h !== this.orbShown) { this.orbShown = h; this.orbFill.setCrop(0, 32 - h, 32, h); }
    this.orbFill.setAlpha(low ? 0.75 + 0.25 * Math.sin(time / 130) : 1);
    const str = String(Math.max(0, Math.ceil(this.hp)));
    if (this.orbText.text !== str) this.orbText.setText(str);
  }

  refreshHotbar() {
    const inv = RR.Inventory;
    this.hot.forEach((s, i) => {
      const id = inv?.hotbar?.[i];
      if (!id) { s.setItem(null); return; }
      s.setItem(id);
      s.setCount(inv.count ? inv.count(id) : 0);
      s.setAlpha(inv.count && inv.count(id) === 0 ? 0.5 : 1);
    });
  }

  flashHotbar(id) {
    const i = RR.Inventory?.hotbar?.indexOf(id);
    if (i === undefined || i < 0) return;
    const s = this.hot[i];
    s.setHighlight(true);
    this.time.delayedCall(160, () => s.setHighlight(false));
    this.refreshHotbar();
  }

  // ------------------------------------------------------------ spell slots Q / R (right of the hotbar)
  buildSpells() {
    const K = RR.UIKit, D = this.dockGeom();
    this.spellBox = this.add.container(0, 0).setVisible(false);
    this.spellTabs = [];
    this.spells = ['spell1', 'spell2'].map((act, i) => {
      const x = D.right + i * (D.SW + D.gap);
      const sock = K.nine(this, x, D.sy, D.SW, D.SW, 'ui/dock/socket');
      const slot = K.slot(this, x + 2, D.sy + 2, { size: D.S });
      const sweep = this.add.graphics().setPosition(slot.x, slot.y);
      const flash = this.add.graphics().setPosition(slot.x, slot.y);
      const tab = this.keyTab(x + D.SW / 2, D.sy + 18, RR.Keys.label(act));
      this.spellTabs.push(tab);
      this.spellBox.add([sock, slot, sweep, flash, tab]);
      return { slot, sweep, flash, cd: -1, def: null, dim: null };
    });
  }

  spellDef(i) {
    let s = null;
    try { s = RR.Magic?.spellIn?.(i); } catch (e) { s = null; }
    return typeof s === 'string' ? RR.SPELLS?.[s] || null : s || null;
  }

  refreshSpells() {
    if (!this.spells) return;
    const on = !!RR.Magic;
    this.spellBox.setVisible(on);
    if (!on) return;
    this.spells.forEach((sp, i) => {
      const def = this.spellDef(i);
      if (def === sp.def) return;
      sp.def = def;
      sp.slot.setIcon(def?.icon && this.textures.exists(def.icon) ? def.icon : null);
      sp.cd = -1;
    });
  }

  // Cooldown: a dark wedge over the slot that winds back to 12 o'clock. Icons dim while mana is short.
  drawSpells() {
    if (!this.spells || !this.spellBox.visible) return;
    this.spells.forEach((sp, i) => {
      let cd = 0;
      try { cd = Math.max(0, Math.min(1, RR.Magic?.cooldown?.(i) || 0)); } catch (e) { cd = 0; }
      cd = Math.round(cd * 48) / 48;
      const dim = !!sp.def && typeof sp.def.mana === 'number' && typeof RR.Magic?.mana === 'number' && RR.Magic.mana < sp.def.mana;
      if (cd === sp.cd && dim === sp.dim) return;
      sp.cd = cd; sp.dim = dim;
      const g = sp.sweep.clear();
      if (dim) g.fillStyle(0x0a1430, 0.55).fillRect(1, 1, 14, 14);
      if (cd <= 0) return;
      const c = 8, half = 7, pt = (t) => {
        const a = -Math.PI / 2 + t * Math.PI * 2, k = half / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
        return { x: c + Math.cos(a) * k, y: c + Math.sin(a) * k };
      };
      const t0 = 1 - cd, pts = [{ x: c, y: c }, pt(t0)];
      [1 / 8, 3 / 8, 5 / 8, 7 / 8].forEach((t) => { if (t > t0) pts.push(pt(t)); });
      pts.push(pt(1));
      g.fillStyle(0x07050a, 0.72).fillPoints(pts, true);
      g.lineStyle(1, 0xc8a040, 0.6).lineBetween(c, c, pts[1].x, pts[1].y);
    });
  }

  flashSpell(e, fail) {
    if (!this.spells || !this.spellBox.visible) return;
    let i = typeof e?.slot === 'number' ? e.slot : -1;
    if (i < 0 && e?.id) i = this.spells.findIndex((sp, k) => { const d = this.spellDef(k); return d && (d === RR.SPELLS?.[e.id] || d.id === e.id); });
    if (i < 0 && fail && e?.reason === 'none') i = this.spells.findIndex((sp) => !sp.def);
    const sp = this.spells[i];
    if (!sp) return;
    sp.flash.clear().lineStyle(1, fail ? 0xff4a3a : 0xf0d080, 1).strokeRect(0.5, 0.5, 15, 15);
    if (fail) sp.flash.fillStyle(0xa3201c, 0.35).fillRect(2, 2, 16, 16);
    sp.flash.setAlpha(1);
    this.tweens.killTweensOf(sp.flash);
    this.tweens.add({ targets: sp.flash, alpha: 0, delay: 90, duration: 260 });
    if (fail) {
      const x0 = sp.slot.x;
      this.tweens.add({ targets: [sp.slot, sp.sweep, sp.flash], x: '+=1', duration: 40, yoyo: true, repeat: 2, onComplete: () => { sp.slot.x = x0; sp.sweep.x = x0; sp.flash.x = x0; } });
    }
  }

  // Dodge rolls: one small mark each, beside the stamina bar. Spent marks fill up again while the roll recovers.
  drawRolls(p) {
    const max = p?.rollsMax || 0, left = p?.rollsLeft || 0;
    const fill = left < max ? Math.floor(5 * (1 - p.rollWait / RR.PLAYER_TUNING.roll.cooldown)) : 0;
    const key = `${max},${left},${fill}`;
    if (key === this._rollKey) return;
    this._rollKey = key;
    const C = RR.UIKit.colors, g = this.rollPips.clear();
    // a recess in the dock that holds them, so the roll reads as part of the bar even with a single mark
    const rows = Math.max(1, Math.ceil(max / 2)), top = RR.VIEW_H - 15 - rows * 4;
    g.fillStyle(C.ink, 1).fillRect(this.pipX - 3, RR.VIEW_H - 27, 19, 22).fillStyle(0x1c1820, 1).fillRect(this.pipX - 2, RR.VIEW_H - 26, 17, 20);
    for (let i = 0; i < max; i++) {
      const x = this.pipX + (max === 1 ? 3.5 : (i % 2) * 7) + 1, y = top + Math.floor(i / 2) * 8;
      g.fillStyle(C.ink, 1).fillRect(x - 1, y - 1, 6, 7);
      g.fillStyle(0x3a3440, 1).fillRect(x, y, 4, 5);
      if (i < left) g.fillStyle(C.stamina, 1).fillRect(x, y, 4, 5).fillStyle(0xe8e0a8, 1).fillRect(x, y, 4, 1);
      else if (fill) g.fillStyle(0x6f6a58, 1).fillRect(x, y + 5 - fill, 4, fill);
    }
  }

  // ------------------------------------------------------------ set-bonus pips (left, under the gold)
  refreshSets() {
    if (!this.setPips) return;
    const K = RR.UIKit, C = K.colors;
    this.setPips.removeAll(true);
    let act = null;
    try { act = RR.Sets?.active?.() || null; } catch (e) { act = null; }
    act = act || this.setCounts || {};
    let y = Math.max((this.hasMana ? 30 : 20) + 12, RR.Progress?.points > 0 ? 51 : 0); // clear of the skill point mark
    Object.entries(act).filter(([id, n]) => n > 0 && RR.SETS?.[id]).slice(0, 3).forEach(([id, n]) => {
      const set = RR.SETS[id], total = set.pieces?.length || 4;
      const steps = Object.keys(set.bonuses || {}).map(Number).filter((k) => k > 0);
      const on = set.legendary ? 0xf0a030 : C.goldHi, off = 0x3a3440;
      const g = this.add.graphics();
      for (let k = 0; k < total; k++) {
        const x = 6 + k * 6, filled = k < n, step = steps.includes(k + 1);
        g.fillStyle(C.ink, 1).fillRect(x - 1, y - 1, 6, 6);
        g.fillStyle(filled ? on : off, 1).fillRect(x, y, 4, 4);
        if (step) g.fillStyle(filled ? 0xfff4c8 : 0x5b5864, 1).fillRect(x + 1, y + 1, 2, 2);
      }
      const reached = steps.filter((k) => n >= k).length > 0;
      const t = K.text(this, 8 + total * 6, y - 1, set.name || id, { font: 'small', color: reached ? on : C.muted, fx: 'outline' });
      this.setPips.add([g, t]);
      y += 9;
    });
  }

  // ------------------------------------------------------------ "Discovered: X" (a landmark the atlas just charted)
  showDiscovery(name) {
    if (!name) return;
    const K = RR.UIKit, C = K.colors;
    this.tweens.killTweensOf(this.discovery);
    this.discovery.removeAll(true);
    const cap = K.text(this, 0, 0, 'DISCOVERED', { font: 'small', color: C.gold, align: 'center', fx: 'outline', letterSpacing: 1 });
    const t = K.text(this, 0, 8, String(name), { color: C.bone, align: 'center', fx: 'outline' });
    this.discovery.add([cap, t, this.add.image(0, 20, 'ui/rule').setOrigin(0.5, 0)]);
    this.discovery.setAlpha(0).y = 90;
    this.tweens.chain({ targets: this.discovery, tweens: [{ alpha: 1, y: 86, duration: 500, ease: 'Quad.easeOut' }, { alpha: 0, duration: 900, delay: 2400 }] });
  }

  // ------------------------------------------------------------ key hints (bottom left, small; fade after a while)
  buildHints() {
    const K = RR.UIKit, list = [['inventory', 'Satchel'], ['atlas', 'Atlas'], ['quests', 'Quests'], ['skills', 'Skills']];
    const c = this.add.container(4, RR.VIEW_H - 4 - list.length * 8).setAlpha(0.85);
    list.forEach(([act, label], i) => {
      const k = K.text(this, 0, i * 8, RR.Keys.label(act), { font: 'small', color: K.colors.goldHi, fx: 'outline' });
      c.add([k, K.text(this, 12, i * 8, label, { font: 'small', color: K.colors.muted, fx: 'outline' })]);
    });
    this.tweens.add({ targets: c, alpha: 0, delay: 30000, duration: 2000 });
  }

  // ------------------------------------------------------------ quest tracker (top right, under the region name): the one tracked quest
  refreshQuests() {
    const K = RR.UIKit, C = K.colors;
    this.questBox.removeAll(true);
    let q = null;
    try { q = RR.Quests?.current?.(); } catch (e) { q = null; }
    if (!q || RR.Settings.get().tracker === false) return;
    const x = RR.VIEW_W - 6, y = 16;
    const title = K.text(this, x, y, q.title || q.id, { color: C.goldHi, align: 'right', fx: 'outline' });
    this.questBox.add([title, this.add.image(x - title.width - 6, y + 4, 'ui/icon_quest')]);
    if (q.objective) this.questBox.add(K.text(this, x, y + 11, q.objective + (q.progress ? `  ${q.progress}` : ''), { font: 'small', color: C.bone, align: 'right', fx: 'outline', maxWidth: 150 }));
  }

  // ------------------------------------------------------------ region banner
  showBanner(name) {
    if (!name) return;
    const K = RR.UIKit;
    this.regionText.setText(String(name).toUpperCase());
    this.tweens.killTweensOf(this.banner);
    this.banner.removeAll(true);
    this.banner.add(K.header(this, 0, 0, String(name).toUpperCase()));
    this.banner.setAlpha(0);
    this.tweens.chain({ targets: this.banner, tweens: [{ alpha: 1, duration: 700, delay: 250 }, { alpha: 0, duration: 1200, delay: 2200 }] });
  }

  // ------------------------------------------------------------ interaction prompt
  showPrompt(e) {
    const K = RR.UIKit;
    if (!e || !e.target || this.dead) return;
    this.prompt.removeAll(true);
    const label = String(typeof e.label === 'function' ? e.label() : e.label || 'Use');
    const tw = K.textWidth(this, label);
    const cap = K.keycap(this, 2, 2, RR.Keys.label('interact')), w = tw + cap.w + 14, h = 16;
    this.prompt.add([K.panel(this, 0, 0, w, h, { style: 'pill' }), cap, K.text(this, cap.w + 6, 4, label, { color: K.colors.bone })]);
    this.prompt.w = w; this.prompt.h = h;
    this.promptTarget = e.target;
    this.prompt.setVisible(true).setAlpha(0);
    this.tweens.killTweensOf(this.prompt);
    this.tweens.add({ targets: this.prompt, alpha: 1, duration: 120 });
  }

  hidePrompt() { this.promptTarget = null; this.prompt.setVisible(false); }

  placePrompt(time) {
    const t = this.promptTarget, g = this.gs;
    if (!t || !g || !t.active) { if (this.prompt.visible) this.hidePrompt(); return; }
    const cam = g.cameras.main;
    const top = t.y - (t.displayHeight ? t.displayHeight * (t.originY ?? 0.5) : 8);
    const sx = (t.x - cam.worldView.x) * cam.zoom, sy = (top - cam.worldView.y) * cam.zoom;
    const bob = Math.round(Math.sin(time / 320));
    this.prompt.setPosition(Math.round(sx - this.prompt.w / 2), Math.round(sy - this.prompt.h - 4 + bob));
  }

  // ------------------------------------------------------------ toasts (bottom-left stack)
  // Small lines, four at most. The same message again does not add a line: it counts up (x3) and stays a little
  // longer. Messages that differ only in their numbers replace each other. {log: true} is fainter still (bestiary, lore).
  toast(e) {
    const K = RR.UIKit;
    if (!e || !e.text) return;
    const text = String(e.text), key = text.replace(/\d+/g, '#'), old = this.toasts.find((c) => c.key === key);
    if (old) {
      old.n = old.text === text ? old.n + 1 : 1;
      old.text = text;
      old.label.setText(old.n > 1 ? `${text}  x${old.n}` : text);
      this.paintToast(old);
      this.layoutToasts();
      this.holdToast(old, e);
      return;
    }
    const c = this.add.container(4, 0).setDepth(e.log ? 199 : 200).setAlpha(0);
    Object.assign(c, { key, text, n: 1, log: !!e.log, peak: e.log ? 0.8 : 0.95 });
    const icon = !e.log && e.icon && this.textures.exists(e.icon) ? this.add.image(3, 5, e.icon, this.textures.get(e.icon).has(0) ? 0 : undefined).setOrigin(0, 0.5) : null;
    if (icon) icon.setScale(Math.min(1, 8 / icon.height));
    c.bg = this.add.graphics();
    c.label = K.text(this, icon ? 13 : 4, 2, text, { font: 'small', color: e.log ? K.colors.muted : e.color ?? K.colors.boneDim, fx: 'outline', maxWidth: 150 });
    c.add(icon ? [c.bg, icon, c.label] : [c.bg, c.label]);
    this.paintToast(c);
    this.toasts.push(c);
    while (this.toasts.length > 4) this.dropToast(this.toasts.find((x) => x.log && x !== c) || this.toasts[0]);
    this.layoutToasts();
    this.holdToast(c, e);
  }
  paintToast(c) {
    c.h = c.label.height + 3;
    c.bg.clear();
    if (!c.log) c.bg.fillStyle(0x0b090e, 0.62).fillRect(0, 0, c.label.x + c.label.width + 4, c.h).fillStyle(RR.UIKit.colors.goldDark, 0.9).fillRect(0, 0, 1, c.h);
  }
  holdToast(c, e) {
    this.tweens.killTweensOf(c);
    this.tweens.chain({ targets: c, tweens: [{ alpha: c.peak, duration: 120 }, { alpha: 0, delay: e.ms || (c.log ? 2000 : 2600), duration: 400 }], onComplete: () => this.dropToast(c) });
  }
  dropToast(c) {
    this.tweens.killTweensOf(c);
    this.toasts = this.toasts.filter((x) => x !== c);
    c.destroy();
    this.layoutToasts();
  }

  layoutToasts() {
    let y = RR.VIEW_H - 4 - 4 * 8 - 4; // above the key hints at the bottom left (buildHints)
    for (let i = this.toasts.length - 1; i >= 0; i--) { y -= this.toasts[i].h + 1; this.toasts[i].y = y; }
  }

  // ------------------------------------------------------------ boss bar (bottom-centre, above the hotbar)
  buildBoss() {
    const K = RR.UIKit;
    this.boss = this.add.container(0, 0).setDepth(120).setVisible(false);
    const W = 232, x = Math.round((RR.VIEW_W - W) / 2), y = RR.VIEW_H - 62;
    this.bossBar = K.bar(this, x, y, W, 15, { frame: 'ui/boss_frame', color: 0x9a1c18, ghostColor: K.colors.hpGhost });
    this.bossName = K.text(this, RR.VIEW_W / 2 + 6, y - 9, '', { color: K.colors.bone, align: 'center', fx: 'outline' });
    this.bossSkull = this.add.image(0, y - 5, 'ui/icon_skull');
    this.boss.add([this.bossBar.container, this.bossName, this.bossSkull]);
  }

  showBoss(e) {
    if (!e) return;
    this.bossEnemy = e.enemy;
    this.bossName.setText(String(e.name || e.enemy?.name || 'Unknown Horror').toUpperCase());
    this.bossSkull.x = Math.round(this.bossName.x - this.bossName.width / 2 - 8);
    const hp = e.enemy?.hp ?? 1, max = e.enemy?.maxHp ?? hp;
    this.bossBar.set(hp, max, true);
    this.tweens.killTweensOf(this.boss);
    this.boss.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.boss, alpha: 1, duration: 600 });
  }

  endBoss(e) {
    this.bossEnemy = null;
    this.tweens.killTweensOf(this.boss);
    this.tweens.add({ targets: this.boss, alpha: 0, delay: 700, duration: 800, onComplete: () => this.boss.setVisible(false) });
    if (e?.killed) this.bigBanner('VANQUISHED', RR.UIKit.colors.goldHi);
  }

  bigBanner(str, color) {
    const K = RR.UIKit;
    const c = this.add.container(RR.VIEW_W / 2, RR.VIEW_H / 2 - 30).setDepth(300);
    const t = K.text(this, 0, 0, str, { font: 'title', align: 'center', color }).setScale(2);
    c.add([t, this.add.image(0, 32, 'ui/ornament').setOrigin(0.5, 0)]);
    c.setAlpha(0);
    this.tweens.chain({ targets: c, tweens: [{ alpha: 1, duration: 600 }, { alpha: 0, duration: 1200, delay: 1800 }], onComplete: () => c.destroy() });
  }

  // ------------------------------------------------------------ low HP edge pulse
  buildVignette() {
    this.vigKey = RR.UIKit.vignetteKey(this, [120, 10, 12], 64, 200);
    this.vignette = this.add.image(0, 0, this.vigKey).setOrigin(0).setAlpha(0).setDepth(-10);
  }

  // ------------------------------------------------------------ death screen
  buildDeath() {
    const K = RR.UIKit;
    this.death = this.add.container(0, 0).setDepth(2000).setVisible(false);
    this.deathShade = this.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x050306, 1).setOrigin(0);
    this.deathRed = this.add.image(0, 0, this.vigKey).setOrigin(0);
    this.deathText = K.text(this, RR.VIEW_W / 2, RR.VIEW_H / 2 - 18, 'THE ASH CLAIMS YOU', { font: 'title', align: 'center', color: 0x9a1a16 }).setScale(2);
    this.deathOrn = this.add.image(RR.VIEW_W / 2, RR.VIEW_H / 2 + 16, 'ui/ornament').setOrigin(0.5, 0);
    this.death.add([this.deathShade, this.deathRed, this.deathText, this.deathOrn]);
  }

  showDeath() {
    if (this.dead) return;
    this.dead = true;
    this.hidePrompt();
    const ms = RR.DEATH_SCREEN_MS || 3500;
    this.tweens.killTweensOf([this.death, this.deathShade, this.deathText, this.deathOrn, this.deathRed]);
    this.death.setVisible(true).setAlpha(1);
    this.deathShade.setAlpha(0); this.deathRed.setAlpha(0); this.deathText.setAlpha(0).setLetterSpacing(0); this.deathOrn.setAlpha(0);
    this.tweens.add({ targets: this.deathShade, alpha: 0.55, duration: 700 });
    this.tweens.add({ targets: this.deathRed, alpha: 0.8, duration: 900 });
    this.tweens.add({ targets: this.deathText, alpha: 1, duration: 1100, delay: 350 });
    this.tweens.add({ targets: this.deathOrn, alpha: 1, duration: 900, delay: 900 });
    const sp = { v: 0 };
    this.tweens.add({ targets: sp, v: 2, duration: ms, ease: 'Sine.easeOut', onUpdate: () => this.deathText.setLetterSpacing(Math.round(sp.v)) });
    this.tweens.add({ targets: this.deathShade, alpha: 1, delay: Math.max(800, ms - 900), duration: 800 });
  }

  hideDeath() {
    if (!this.dead) return;
    this.dead = false;
    this.tweens.killTweensOf(this.death);
    this.tweens.add({ targets: this.death, alpha: 0, duration: 700, onComplete: () => this.death.setVisible(false) });
  }

  // ------------------------------------------------------------ frame update
  update(time) {
    const p = this.player();
    if (p) {
      if (typeof p.hp === 'number') { this.hp = p.hp; this.maxHp = p.maxHp || this.maxHp; }
      if (typeof p.stamina === 'number') { this.sta = p.stamina; this.maxSta = p.maxStamina || this.maxSta; }
      const key = p.texture?.key;
      if (key && key !== this.portraitKey && key !== '__MISSING') {
        this.portraitKey = key;
        const base = key.replace(/_(walk|swing|roll|hurt|attack)$/, '_idle');
        this.portrait.setTexture(this.textures.exists(base) ? base : key, 0);
        this.framePortrait();
      }
    }
    this.hpBar.set(Math.max(0, this.hp), this.maxHp);
    this.staBar.set(Math.max(0, this.sta), this.maxSta);
    this.drawRolls(p);
    const hpStr = `${Math.max(0, Math.ceil(this.hp))}/${this.maxHp}`;
    if (this.hpText.text !== hpStr) this.hpText.setText(hpStr);

    const low = !this.dead && this.maxHp > 0 && this.hp / this.maxHp < 0.25;
    this.hpBar.setPulse(low);
    this.drawOrb(time, low);
    this.vignette.setAlpha(low ? 0.45 + 0.35 * Math.sin(time / 260) : Math.max(0, this.vignette.alpha - 0.05));

    if (this.bossEnemy) {
      const e = this.bossEnemy;
      if (e.active === false && !(e.hp > 0)) this.bossBar.set(0, e.maxHp || 1);
      else this.bossBar.set(Math.max(0, e.hp ?? 0), e.maxHp || 1);
    }

    if (this.hasMana) this.manaBar.set(Math.max(0, this.mana), this.maxMana || 1);
    this.drawSpells(time);
    this.drawXp(this.game.loop.delta);
    if (this.prompt.visible) this.placePrompt(time);
    if (this.fps && p) this.fps.setText(`${Math.round(this.game.loop.actualFps)} FPS  ${this.gs.currentRegion || ''}  ${Math.floor(p.x / RR.TILE)},${Math.floor(p.y / RR.TILE)}`);
  }
});
