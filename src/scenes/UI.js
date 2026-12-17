// HUD overlay (runs above World/Dungeon): vitals, hotbar, gold, quest tracker, minimap + world map (M),
// region banner, interaction prompt, toasts, boss bar, low-HP pulse and the death screen.
// It also owns the global keys: I/Tab (inventory), Esc (close top screen / pause), M (map).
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

    this.buildVitals();
    this.buildMinimap();
    this.buildHotbar();
    this.buildHints();
    this.questBox = this.add.container(0, 0);
    this.banner = this.add.container(RR.VIEW_W / 2, 50).setAlpha(0).setDepth(40);
    this.prompt = this.add.container(0, 0).setVisible(false).setDepth(150);
    this.toasts = [];
    this.buildBoss();
    this.buildVignette();
    this.buildDeath();
    this.bigMap = null;
    if (RR.DEBUG) this.fps = K.text(this, 4, RR.VIEW_H - 22, '', { font: 'small', color: 0x99ff99, fx: 'outline' }).setDepth(9999);

    // ---- events
    this.listen('world:ready', (s) => this.attach(s));
    this.listen('region:enter', (e) => this.showBanner(e?.name || e?.id));
    this.listen('player:hp', (e) => { if (e) { this.hp = e.hp; this.maxHp = e.maxHp ?? this.maxHp; } });
    this.listen('player:stamina', (e) => { if (e) { this.sta = e.stamina; this.maxSta = e.max ?? this.maxSta; } });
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
    this.listen('quest:started', (e) => this.toast({ text: `New quest: ${e?.quest?.title || e?.quest?.name || e?.id}`, color: K.colors.goldHi, icon: 'ui/icon_quest' }));
    this.listen('quest:completed', (e) => this.toast({ text: `Quest complete: ${e?.quest?.title || e?.quest?.name || e?.id}`, color: K.colors.goldHi, icon: 'ui/icon_quest' }));
    this.listen('save:done', () => this.toast({ text: 'Progress saved', color: K.colors.muted }));
    this.events.once('shutdown', () => { this.subs.forEach(([e, f]) => RR.bus.off(e, f)); this.subs = []; K.setCursor('default'); });

    // ---- keys
    const kb = this.input.keyboard;
    kb.addCapture('TAB');
    const inv = () => {
      if (this.dead) return;
      const top = K.stack[K.stack.length - 1];
      if (top === 'Inventory') RR.closeScreen('Inventory');
      else if (!top) { this.closeMap(); if (!RR.openScreen('Inventory')) this.toast({ text: 'The satchel is not ready yet', color: K.colors.muted }); }
    };
    kb.on('keydown-I', inv);
    kb.on('keydown-TAB', inv);
    kb.on('keydown-ESC', () => {
      if (this.bigMap) { this.closeMap(); return; }
      if (K.handleEsc()) return;
      if (!this.dead && this.gs) RR.openScreen('Pause');
    });
    kb.on('keydown-M', () => { if (!K.stack.length && !this.dead) (this.bigMap ? this.closeMap() : this.openMap()); });

    this.attach(K.gameScene());
    this.refreshHotbar(); this.refreshGold(); this.refreshQuests();
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshGold() });
  }

  listen(e, f) { RR.bus.on(e, f); this.subs.push([e, f]); }

  // The HUD follows whichever game scene (World or Dungeon) is running.
  attach(scene) {
    if (!scene || !scene.world) return;
    this.closeMap(); // the open map uses the old scene's minimap texture
    if (this.dead && scene.player?.state !== 'dead') this.hideDeath(); // new scene: never keep a stale death screen
    this.gs = scene;
    if (scene.scene.key === 'World') this.miniKey = 'minimap';
    else if (RR.tileColors) { this.miniKey = 'minimap_' + scene.scene.key; RR.drawMinimap(scene, scene.world.rows, this.miniKey); }
    this.markers = (scene.world.spawns || []).filter((s) => s.type === 'bonfire');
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
    this.hpBar = K.bar(this, 26, 6, 116, 12, { frame: 'ui/bar_frame', color: C.hp, ghostColor: C.hpGhost });
    this.staBar = K.bar(this, 26, 17, 86, 9, { frame: 'ui/bar_frame_small', color: C.stamina, ghostColor: 0xe8e0a8 });
    this.add.image(2, 2, 'ui/medallion').setOrigin(0);
    this.portrait = this.add.image(17, 17, 'characters/player_idle', 0);
    this.portraitKey = 'characters/player_idle';
    this.hpText = K.text(this, 145, 9, '', { font: 'small', color: C.muted, fx: 'outline' });
    this.coin = this.add.image(31, 29, 'ui/icon_coin').setOrigin(0);
    this.goldText = K.text(this, 41, 29, '0', { color: C.goldHi, fx: 'outline' });
  }

  refreshGold() {
    const g = RR.Inventory?.gold ?? RR.state?.inv?.gold;
    const show = typeof g === 'number';
    this.coin.setVisible(show); this.goldText.setVisible(show);
    if (show && this.goldText.text !== String(g)) this.goldText.setText(String(g));
  }

  // ------------------------------------------------------------ minimap (top-right) + world map (M)
  buildMinimap() {
    const K = RR.UIKit;
    this.miniCx = RR.VIEW_W - 38; this.miniCy = 38;
    if (this.textures.exists('rr_minimap_view')) this.textures.remove('rr_minimap_view');
    this.miniTex = this.textures.createCanvas('rr_minimap_view', 60, 60);
    this.add.image(this.miniCx - 30, this.miniCy - 30, 'rr_minimap_view').setOrigin(0);
    this.add.image(this.miniCx - 36, this.miniCy - 36, 'ui/minimap_frame').setOrigin(0);
    this.regionText = K.text(this, this.miniCx, this.miniCy + 37, '', { font: 'small', color: K.colors.boneDim, align: 'center', fx: 'outline' });
    this.miniNext = 0;
  }

  drawMinimap(time) {
    if (time < this.miniNext) return;
    this.miniNext = time + 100;
    const p = this.player();
    const ctx = this.miniTex.getContext();
    ctx.clearRect(0, 0, 60, 60);
    ctx.save();
    ctx.beginPath(); ctx.arc(30, 30, 30.5, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#0d0a10'; ctx.fillRect(0, 0, 60, 60);
    if (p && this.miniKey && this.textures.exists(this.miniKey)) {
      const src = this.textures.get(this.miniKey).getSourceImage();
      ctx.imageSmoothingEnabled = false;
      const tx = p.x / RR.TILE - 15, ty = p.y / RR.TILE - 15;
      const x0 = Math.floor(tx), y0 = Math.floor(ty);
      const ox = Math.round((tx - x0) * 2), oy = Math.round((ty - y0) * 2);
      // draw only the part of the source that exists (keeps old browsers happy)
      const sx = Math.max(0, x0), sy = Math.max(0, y0), ex = Math.min(src.width, x0 + 32), ey = Math.min(src.height, y0 + 32);
      if (ex > sx && ey > sy) ctx.drawImage(src, sx, sy, ex - sx, ey - sy, (sx - x0) * 2 - ox, (sy - y0) * 2 - oy, (ex - sx) * 2, (ey - sy) * 2);
      ctx.fillStyle = 'rgba(13,10,16,0.28)'; ctx.fillRect(0, 0, 60, 60);
      const icon = this.textures.get('ui/icon_bonfire').getSourceImage();
      (this.markers || []).forEach((m) => {
        const mx = Math.round((m.x / RR.TILE - tx) * 2), my = Math.round((m.y / RR.TILE - ty) * 2);
        if (Math.hypot(mx - 30, my - 30) < 27) ctx.drawImage(icon, mx - 3, my - 5);
      });
      // player marker: a gold diamond
      ctx.fillStyle = '#0d0a10'; ctx.fillRect(28, 27, 5, 7); ctx.fillRect(27, 28, 7, 5);
      ctx.fillStyle = '#f0d080'; ctx.fillRect(29, 28, 3, 5); ctx.fillRect(28, 29, 5, 3);
      ctx.fillStyle = '#fff4c8'; ctx.fillRect(30, 29, 1, 1);
    }
    // inner shadow for depth
    const grd = ctx.createRadialGradient(30, 30, 18, 30, 30, 31);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(8,6,10,0.75)');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, 60, 60);
    ctx.restore();
    this.miniTex.refresh();
  }

  openMap() {
    const K = RR.UIKit, C = K.colors;
    if (!this.miniKey || !this.textures.exists(this.miniKey)) return;
    if (RR.Interact) RR.Interact.locked = true; // no doors/talk while the map is up
    const src = this.textures.get(this.miniKey).getSourceImage();
    const W = 420, H = 252;
    const scale = Math.max(1, Math.floor(Math.min((W - 24) / src.width, (H - 48) / src.height)));
    const c = this.add.container(RR.VIEW_W / 2, RR.VIEW_H / 2).setDepth(1000);
    c.add(this.add.rectangle(-RR.VIEW_W / 2, -RR.VIEW_H / 2, RR.VIEW_W, RR.VIEW_H, 0x000000, 0.6).setOrigin(0));
    c.add(K.panel(this, -W / 2, -H / 2, W, H, { style: 'iron' }));
    c.add(K.header(this, 0, -H / 2 + 9, this.gs?.scene.key === 'World' ? 'THE REALM' : 'DEPTHS'));
    const mw = src.width * scale, mh = src.height * scale;
    const x0 = -Math.floor(mw / 2), y0 = -H / 2 + 36 + Math.floor((H - 48 - mh) / 2);
    c.add(this.add.rectangle(x0 - 1, y0 - 1, mw + 2, mh + 2, C.ink).setOrigin(0).setStrokeStyle(1, C.goldDark));
    c.add(this.add.image(x0, y0, this.miniKey).setOrigin(0).setScale(scale));
    c.add(this.add.rectangle(x0, y0, mw, mh, 0x0d0a10, 0.25).setOrigin(0));
    if (this.gs?.scene.key === 'World' && RR.WORLD) {
      const { regionW, regionH, layout } = RR.WORLD;
      layout.forEach((row, ry) => row.forEach((id, rx) => {
        if (!id || !RR.regions[id]) return;
        c.add(K.text(this, x0 + (rx + 0.5) * regionW * scale, y0 + (ry + 0.5) * regionH * scale - 4, RR.regions[id].name, { align: 'center', fx: 'outline', color: C.bone }));
      }));
    }
    (this.markers || []).forEach((m) => c.add(this.add.image(Math.round(x0 + (m.x / RR.TILE) * scale), Math.round(y0 + (m.y / RR.TILE) * scale), 'ui/icon_bonfire')));
    this.mapDot = this.add.image(0, 0, 'ui/icon_player').setOrigin(0.5, 0.2);
    c.add(this.mapDot);
    this.tweens.add({ targets: this.mapDot, alpha: 0.35, duration: 450, yoyo: true, repeat: -1 });
    c.add(K.text(this, W / 2 - 12, H / 2 - 15, 'M / Esc  close', { font: 'small', color: C.muted, align: 'right' }));
    this.mapGeom = { x0, y0, scale };
    this.bigMap = c;
    K.popIn(this, c);
    RR.bus.emit('ui:open', { name: 'Map' });
  }

  closeMap() {
    if (!this.bigMap) return;
    if (this.mapDot) this.tweens.killTweensOf(this.mapDot);
    this.bigMap.destroy(); this.bigMap = null; this.mapDot = null;
    if (RR.Interact && !RR.UIKit.stack.length) RR.Interact.locked = false;
    RR.bus.emit('ui:close', { name: 'Map' });
  }

  // ------------------------------------------------------------ hotbar (bottom-centre)
  buildHotbar() {
    const K = RR.UIKit;
    const n = 4, S = 20, gap = 3, w = n * S + (n - 1) * gap + 8;
    const x = Math.round((RR.VIEW_W - w) / 2), y = RR.VIEW_H - 29;
    K.panel(this, x, y, w, 28, { style: 'pill' });
    this.hot = [...Array(n)].map((_, i) => K.slot(this, x + 4 + i * (S + gap), y + 4).setKey(String(i + 1)));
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

  // ------------------------------------------------------------ key hints (bottom-left, fade after a while)
  buildHints() {
    const K = RR.UIKit;
    const c = this.add.container(5, RR.VIEW_H - 16);
    let x = 0;
    [['I', 'Satchel'], ['M', 'Map'], ['Esc', 'Menu']].forEach(([k, label]) => {
      const cap = K.keycap(this, x, 0, k);
      const t = K.text(this, x + cap.w + 3, 3, label, { font: 'small', color: K.colors.muted, fx: 'outline' });
      c.add([cap, t]);
      x += cap.w + t.width + 9;
    });
    this.tweens.add({ targets: c, alpha: 0, delay: 30000, duration: 2000 });
  }

  // ------------------------------------------------------------ quest tracker (right, under the minimap)
  refreshQuests() {
    const K = RR.UIKit, C = K.colors;
    this.questBox.removeAll(true);
    let list = [];
    try { list = RR.Quests?.tracked?.() || []; } catch (e) { list = []; }
    let y = 88;
    const x = RR.VIEW_W - 6;
    list.slice(0, 3).forEach((q) => {
      const title = K.text(this, x, y, q.title || q.id, { color: q.done ? C.muted : C.goldHi, align: 'right', fx: 'outline' });
      this.questBox.add([title, this.add.image(x - title.width - 6, y + 4, 'ui/icon_quest').setAlpha(q.done ? 0.5 : 1)]);
      y += 11;
      if (q.objective) {
        const txt = q.objective + (q.progress ? `  ${q.progress}` : '') + (q.done ? '  ✦' : '');
        const o = K.text(this, x, y, txt, { font: 'small', color: q.done ? C.muted : C.bone, align: 'right', fx: 'outline', maxWidth: 150 });
        this.questBox.add(o);
        y += o.height + 1;
      }
      y += 5;
    });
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
    const w = tw + 26, h = 16;
    this.prompt.add([K.panel(this, 0, 0, w, h, { style: 'pill' }), K.keycap(this, 2, 2, 'E'), K.text(this, 18, 4, label, { color: K.colors.bone })]);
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
  toast(e) {
    const K = RR.UIKit;
    if (!e || !e.text) return;
    const c = this.add.container(5, 0).setDepth(200);
    const iconW = e.icon && this.textures.exists(e.icon) ? 11 : 0;
    const t = K.text(this, 5 + iconW, 4, e.text, { color: e.color ?? K.colors.bone, maxWidth: 200 });
    const w = t.width + 11 + iconW, h = Math.max(16, t.height + 7);
    c.add(K.panel(this, 0, 0, w, h, { style: 'pill' }));
    if (iconW) c.add(this.add.image(5, Math.floor(h / 2), e.icon, this.textures.get(e.icon).has(0) ? 0 : undefined).setOrigin(0, 0.5));
    c.add(t);
    c.h = h;
    this.toasts.push(c);
    if (this.toasts.length > 5) this.toasts.shift().destroy();
    this.layoutToasts();
    c.setAlpha(0).x = -6;
    this.tweens.add({ targets: c, alpha: 1, x: 5, duration: 160, ease: 'Quad.easeOut' });
    this.tweens.add({
      targets: c, alpha: 0, delay: e.ms || 3200, duration: 500,
      onComplete: () => { this.toasts = this.toasts.filter((x) => x !== c); c.destroy(); this.layoutToasts(); },
    });
  }

  layoutToasts() {
    let y = RR.VIEW_H - 22;
    for (let i = this.toasts.length - 1; i >= 0; i--) { y -= this.toasts[i].h + 2; this.toasts[i].y = y; }
  }

  // ------------------------------------------------------------ boss bar (bottom-centre, above the hotbar)
  buildBoss() {
    const K = RR.UIKit;
    this.boss = this.add.container(0, 0).setDepth(120).setVisible(false);
    const W = 232, x = Math.round((RR.VIEW_W - W) / 2), y = RR.VIEW_H - 48;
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
      }
    }
    this.hpBar.set(Math.max(0, this.hp), this.maxHp);
    this.staBar.set(Math.max(0, this.sta), this.maxSta);
    const hpStr = `${Math.max(0, Math.ceil(this.hp))}/${this.maxHp}`;
    if (this.hpText.text !== hpStr) this.hpText.setText(hpStr);

    const low = !this.dead && this.maxHp > 0 && this.hp / this.maxHp < 0.25;
    this.hpBar.setPulse(low);
    this.vignette.setAlpha(low ? 0.45 + 0.35 * Math.sin(time / 260) : Math.max(0, this.vignette.alpha - 0.05));

    if (this.bossEnemy) {
      const e = this.bossEnemy;
      if (e.active === false && !(e.hp > 0)) this.bossBar.set(0, e.maxHp || 1);
      else this.bossBar.set(Math.max(0, e.hp ?? 0), e.maxHp || 1);
    }

    this.drawMinimap(time);
    if (this.prompt.visible) this.placePrompt(time);
    if (this.bigMap && this.mapDot && p) this.mapDot.setPosition(Math.round(this.mapGeom.x0 + (p.x / RR.TILE) * this.mapGeom.scale), Math.round(this.mapGeom.y0 + (p.y / RR.TILE) * this.mapGeom.scale));
    if (this.fps && p) this.fps.setText(`${Math.round(this.game.loop.actualFps)} FPS  ${this.gs.currentRegion || ''}  ${Math.floor(p.x / RR.TILE)},${Math.floor(p.y / RR.TILE)}`);
  }
});
