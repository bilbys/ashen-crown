// Skill tree (K): three constellations over a cold sky. A sword (Blade), a flame (Arcane) and a tree (Survival).
// Tab (or the tab in the top right corner) turns to the second page, Weapon Mastery (RR.SKILL_PAGES).
// Hover or WASD/arrows pick a star; hold the mouse button, Enter or Space to learn it. R re-kindles all points for gold,
// only next to a fire. Data: src/data/skills.js. Rules: RR.Progress. Art: assets/growth/ (tools/make-growth-art.js).
RR.SkillTree = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('SkillTree'); }

  create() {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    this.low = RR.LOW_FX || RR.Settings.get().lowFx;
    this.HOLD_MS = 380; this.holding = null; this.dialog = null;
    this.sky = this.add.image(0, 0, 'growth/sky').setOrigin(0).setInteractive(); // also blocks clicks to the game below
    this.page = 0;
    this.twinkles();
    this.links = this.add.graphics();
    this.ring = this.add.graphics().setDepth(20);

    Object.entries(RR.SKILL_BRANCHES).forEach(([id, b], i) => {
      const t = K.text(this, b.x, 4, b.name.toUpperCase(), { font: 'title', align: 'center', color: b.color });
      const n = K.text(this, b.x + Math.ceil(t.width / 2) + 5, 10, '', { font: 'small', color: C.boneDim, fx: 'outline' });
      b.countText = n; b.order = i; b.id = id; b.titleText = t; b.page = b.page || 0;
    });
    // the pages, top right: two small named tabs, the open one in gold and underlined, Tab on a key plate beside them.
    // A small mark on the other tab says it has a star you could learn now.
    this.pageTabs = [];
    let px = 322; const ty = 213; // in the bottom panel, top right of its left half
    [1, 0].forEach((i) => {
      const t = K.text(this, px, ty, (RR.SKILL_PAGES[i].tab || RR.SKILL_PAGES[i].name).toUpperCase(), { font: 'small', color: C.boneDim, align: 'right', fx: 'outline' }).setDepth(30).setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => !this.dialog && this.page !== i && this.setPage(i));
      t.on('pointerover', () => { if (this.page !== i) t.setTextColor(C.bone); });
      t.on('pointerout', () => this.paintTabs());
      this.pageTabs[i] = t;
      px -= t.width + 10;
    });
    this.tabLine = this.add.graphics().setDepth(30);
    this.tabKey = this.add.container(0, ty - 1).setDepth(30);
    const kt = K.text(this, 0, 0, 'TAB', { font: 'small', color: C.goldHi, align: 'center', fx: 'none' }), kw = kt.width + 5;
    kt.setPosition(Math.floor(kw / 2), 1);
    this.tabKey.add([K.nine(this, 0, 0, kw, 9, 'ui/dock/key_tab'), kt]);
    this.tabKey.x = Math.round(px + 6 - kw);

    this.nodes = {};
    Object.values(RR.SKILLS).forEach((p) => this.buildNode(p));
    this.buildPanel();

    this.input.keyboard.on('keydown', (e) => this.onKey(e));
    this.input.keyboard.on('keyup', (e) => { if (this.holding === 'key') this.release(e.timeStamp); });
    this.input.on('pointerup', (p) => { if (this.holding === 'mouse') this.release(p.event?.timeStamp); });
    this.input.on('gameout', () => this.release());

    // start on something useful: the first star that can be learned, else the first root
    const first = Object.keys(RR.SKILLS).find((id) => RR.Progress.canTake(id).ok) || 'keen_edge';
    this.select(first, true);
    this.setPage(this.pageOf(first), true);
    this.cameras.main.fadeIn(160, 7, 6, 12);
  }

  pageOf(id) { return RR.SKILL_BRANCHES[RR.SKILLS[id].branch].page || 0; }

  paintTabs() {
    const C = RR.UIKit.colors, g = this.tabLine.clear();
    this.pageTabs.forEach((t, i) => {
      const on = i === this.page;
      t.setTextColor(on ? C.goldHi : C.boneDim);
      if (on) g.fillStyle(C.gold, 1).fillRect(Math.round(t.x - t.width), t.y + 8, Math.round(t.width), 1);
      else if (Object.keys(RR.SKILLS).some((id) => this.pageOf(id) === i && RR.Progress.canTake(id).ok)) g.fillStyle(C.goldHi, 1).fillRect(Math.round(t.x - t.width) - 4, t.y + 2, 2, 2); // something to learn there
    });
  }

  // Show one page of the sky: its stars, titles and threads.
  setPage(n, quiet) {
    this.page = n;
    this.sky.setTexture(RR.SKILL_PAGES[n].sky);
    Object.values(RR.SKILL_BRANCHES).forEach((b) => { const on = b.page === n; b.titleText.setVisible(on); b.countText.setVisible(on); });
    Object.values(this.nodes).forEach(({ p, glow, star, icon, pips }) => { const on = this.pageOf(p.id) === n; [glow, star, icon, pips].forEach((o) => o.setVisible(on)); });
    this.paintTabs();
    if (!quiet) { this.sky.setAlpha(0.55); this.tweens.add({ targets: this.sky, alpha: 1, duration: 220 }); }
    if (this.pageOf(this.sel) !== n) {
      const ids = Object.keys(RR.SKILLS).filter((id) => this.pageOf(id) === n);
      this.select(ids.find((id) => RR.Progress.canTake(id).ok) || ids[0], true);
    }
    if (!quiet) RR.bus.emit('ui:click', {});
    this.refresh();
  }

  // A few stars that breathe.
  twinkles() {
    for (let i = 0; i < (this.low ? 8 : 26); i++) {
      const s = this.add.rectangle(Phaser.Math.Between(4, 476), Phaser.Math.Between(4, 196), 1, 1, i % 4 ? 0xb8b4d8 : 0xf0d080).setAlpha(0.1);
      this.tweens.add({ targets: s, alpha: 0.9, duration: Phaser.Math.Between(900, 2600), delay: Phaser.Math.Between(0, 2000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  // ------------------------------------------------------------ stars
  buildNode(p) {
    const S = p.capstone ? 28 : 20;
    const glow = this.add.image(p.x, p.y, 'ui/glow').setBlendMode(Phaser.BlendModes.ADD).setScale(p.capstone ? 1.1 : 0.7).setAlpha(0).setDepth(5);
    const star = this.add.image(p.x, p.y, `growth/${p.capstone ? 'capstone' : 'star'}_${p.branch}`, 0).setDepth(6);
    const icon = this.add.image(p.x, p.y, p.icon).setDepth(7);
    const pips = this.add.graphics().setDepth(8);
    star.setInteractive(new Phaser.Geom.Circle(S / 2, S / 2, S / 2 + 2), Phaser.Geom.Circle.Contains);
    star.on('pointerover', () => { if (this.dialog) return; this.select(p.id); RR.UIKit.setCursor('hand'); });
    star.on('pointerout', () => { RR.UIKit.setCursor('default'); if (this.holding === 'mouse') this.release(); });
    star.on('pointerdown', (ptr) => { if (this.dialog || ptr.rightButtonDown()) return; this.select(p.id); this.press('mouse', ptr.event?.timeStamp); });
    this.nodes[p.id] = { p, glow, star, icon, pips, S };
  }

  refresh() {
    const P = RR.Progress, C = RR.UIKit.colors;
    if (this.pageTabs && this.page != null) this.paintTabs();
    this.links.clear();
    this.flow = [];
    Object.values(this.nodes).forEach(({ p, glow, star, icon, pips, S }) => {
      const rank = P.rank(p.id), open = P.isOpen(p.id), can = P.canTake(p.id).ok, br = RR.SKILL_BRANCHES[p.branch];
      star.setFrame(rank ? 2 : open ? 1 : 0).setAlpha(open || rank ? 1 : 0.9);
      icon.setAlpha(rank ? 1 : open ? 0.75 : 0.28);
      this.tweens.killTweensOf(glow);
      glow.setAlpha(rank ? 0.35 : 0);
      if (can && !this.low) this.tweens.add({ targets: glow, alpha: { from: rank ? 0.3 : 0.1, to: 0.6 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // rank pips under stars with more than one rank
      pips.clear();
      if (p.ranks > 1) {
        const x0 = p.x - Math.floor((p.ranks * 4 - 1) / 2), y = p.y + S / 2;
        pips.fillStyle(C.ink, 1).fillRect(x0 - 1, y - 1, p.ranks * 4 + 1, 5);
        for (let i = 0; i < p.ranks; i++) pips.fillStyle(i < rank ? C.goldHi : 0x4a4454, 1).fillRect(x0 + i * 4, y, 3, 3);
      }
      if (this.pageOf(p.id) === this.page) p.req.forEach((r) => this.drawLink(RR.SKILLS[r], p, br));
    });
    Object.values(RR.SKILL_BRANCHES).forEach((b) => { const n = P.branchPoints(b.id); b.countText.setText(n ? String(n) : ''); });
    this.refreshPanel();
  }

  // Dark thread = out of reach, coloured = one end learned, bright = both ends learned (light travels along it).
  drawLink(a, b, br) {
    const P = RR.Progress, on = P.has(a.id), both = on && P.has(b.id);
    const ang = Math.atan2(b.y - a.y, b.x - a.x), ra = 9, rb = b.capstone ? 13 : 9;
    const x0 = a.x + Math.cos(ang) * ra, y0 = a.y + Math.sin(ang) * ra, x1 = b.x - Math.cos(ang) * rb, y1 = b.y - Math.sin(ang) * rb;
    if (both) this.links.lineStyle(3, br.color, 0.25).lineBetween(x0, y0, x1, y1).lineStyle(1, 0xfff4d8, 0.95).lineBetween(x0, y0, x1, y1);
    else if (on) this.links.lineStyle(1, br.color, 0.85).lineBetween(x0, y0, x1, y1);
    else {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(len / 4);
      this.links.fillStyle(0x6a648c, 0.75);
      for (let i = 0; i <= n; i++) this.links.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
    }
    if (both) this.flow.push({ x0, y0, x1, y1 });
  }

  // ------------------------------------------------------------ panel under the sky
  buildPanel() {
    const K = RR.UIKit, C = K.colors, y = 205;
    K.panel(this, 6, y, 468, 62);
    this.big = this.add.image(30, y + 31, 'growth/perks/keen_edge').setScale(2);
    this.nameT = K.text(this, 54, y + 9, '', { color: C.goldHi });
    this.rankT = K.text(this, 54, y + 11, '', { font: 'small', color: C.muted });
    this.descT = K.text(this, 54, y + 21, '', { color: C.bone, maxWidth: 262 });
    this.add.rectangle(330, y + 9, 1, 44, C.goldDark).setOrigin(0);
    this.levelT = K.text(this, 338, y + 9, '', { color: C.bone });
    this.pointsT = K.text(this, 464, y + 9, '', { color: C.goldHi, align: 'right' });
    this.hintT = K.text(this, 338, y + 22, '', { font: 'small', color: C.boneDim, maxWidth: 126 });
    this.respecB = K.button(this, 338, y + 37, 'Reset', () => this.askRespec(), { w: 126, h: 17 });
  }

  refreshPanel() {
    const P = RR.Progress, K = RR.UIKit, C = K.colors, p = RR.SKILLS[this.sel], rank = P.rank(p.id), can = P.canTake(p.id);
    const br = RR.SKILL_BRANCHES[p.branch];
    this.big.setTexture(p.icon).setAlpha(rank || P.isOpen(p.id) ? 1 : 0.45);
    this.nameT.setText(p.name).setTextColor(rank ? C.goldHi : br.color);
    this.rankT.setText(p.ranks > 1 ? `${rank} / ${p.ranks}` : rank ? 'Learned' : p.capstone ? 'Final star' : '').setX(54 + this.nameT.width + 8);
    // ranked perks describe the rank you are about to learn
    this.descT.setText(typeof p.text === 'function' ? p.text(Math.min(p.ranks, rank + 1)) : p.text);
    this.levelT.setText(P.ngPlus ? `Level ${P.level}  NG+${P.ngPlus > 1 ? P.ngPlus : ''}` : `Level ${P.level}`);
    this.pointsT.setText(`${P.points} point${P.points === 1 ? '' : 's'}`).setTextColor(P.points ? C.goldHi : C.muted);
    this.hintT.setText(can.ok ? 'Hold click or Enter to learn' : can.why).setTextColor(can.ok ? C.up : rank >= p.ranks ? C.gold : C.boneDim);
    const fire = P.atBonfire();
    this.respecB.setLabel(!P.spent ? 'Nothing to reset' : fire ? `Reset all: ${P.respecCost()} gold (R)` : 'Reset at a bonfire').setEnabled(!!P.spent && fire);
  }

  // ------------------------------------------------------------ selection
  select(id, quiet) {
    if (this.sel === id) return;
    this.sel = id;
    this.release();
    if (!quiet) RR.bus.emit('ui:hover', {});
    if (this.nameT) this.refreshPanel();
  }

  // Nearest star in a direction (a narrow cone first, so the path feels straight).
  step(dx, dy) {
    const from = RR.SKILLS[this.sel];
    let best = null, bd = Infinity;
    Object.values(RR.SKILLS).forEach((p) => {
      if (this.pageOf(p.id) !== this.page) return;
      const ax = p.x - from.x, ay = p.y - from.y, along = ax * dx + ay * dy, side = Math.abs(ax * dy - ay * dx);
      if (along <= 3) return;
      const d = along + side * 2.2;
      if (d < bd) { bd = d; best = p; }
    });
    if (best) this.select(best.id);
  }

  onKey(e) {
    if (this.dialog) return;
    const dir = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[e.code];
    if (dir) { this.step(...dir); return; }
    if (e.repeat) return;
    if (e.code === 'Tab') { e.preventDefault?.(); this.setPage(1 - this.page); return; }
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE' || e.code === 'NumpadEnter') this.press('key', e.timeStamp);
    if (e.code === 'KeyR') this.askRespec();
  }

  // ------------------------------------------------------------ hold to learn
  // Timed by the input events themselves, so a press and release inside one slow frame still counts.
  press(by, at) {
    if (!RR.Progress.canTake(this.sel).ok) { this.refuse(); return; }
    this.holding = by;
    this.heldFrom = at ?? performance.now();
  }
  release(at) {
    const done = this.holding && at != null && at - this.heldFrom >= this.HOLD_MS;
    this.holding = null;
    if (done) this.learn();
  }

  refuse() {
    const n = this.nodes[this.sel];
    RR.bus.emit('spell:fail', { id: null, reason: 'locked' });
    this.tweens.killTweensOf(n.icon);
    n.icon.x = n.p.x;
    this.tweens.add({ targets: n.icon, x: '+=1', duration: 40, yoyo: true, repeat: 2, onComplete: () => { n.icon.x = n.p.x; } });
  }

  learn() {
    const id = this.sel, n = this.nodes[id], br = RR.SKILL_BRANCHES[n.p.branch];
    this.release();
    if (!RR.Progress.take(id)) return;
    RR.bus.emit('ui:click', {});
    this.refresh();
    // the star catches fire
    const r = { v: 4, a: 1 }, g = this.add.graphics().setDepth(19);
    this.tweens.add({ targets: r, v: n.p.capstone ? 60 : 30, a: 0, duration: n.p.capstone ? 900 : 480, ease: 'Quad.out', onUpdate: () => g.clear().lineStyle(n.p.capstone ? 2 : 1, br.color, r.a).strokeCircle(n.p.x, n.p.y, r.v), onComplete: () => g.destroy() });
    if (!this.low) {
      const e = this.add.particles(n.p.x, n.p.y, 'fx/ember', { speed: { min: 12, max: n.p.capstone ? 90 : 50 }, lifespan: { min: 300, max: 800 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(18);
      e.explode(n.p.capstone ? 40 : 16);
      this.time.delayedCall(1000, () => e.destroy());
    }
  }

  // ------------------------------------------------------------ reset
  askRespec() {
    const P = RR.Progress;
    if (this.dialog || !P.spent || !P.atBonfire()) return;
    const cost = P.respecCost();
    if ((RR.Inventory?.gold || 0) < cost) { this.hintT.setText(`You need ${cost} gold to reset`).setTextColor(RR.UIKit.colors.down); return; }
    const close = () => { this.dialog = null; };
    this.dialog = RR.UIKit.confirm(this, `Take back all ${P.spent} points for ${cost} gold?`, () => { close(); P.respec(); this.refresh(); }, close, { yes: 'Reset', no: 'Cancel' });
  }

  // Called by the HUD's Esc before it closes this screen.
  handleEsc() {
    if (!this.dialog) return false;
    this.dialog.cancel();
    return true;
  }

  // ------------------------------------------------------------ frame
  update(time) {
    const n = this.nodes[this.sel], g = this.ring.clear(), r = n.S / 2 + 3 + Math.sin(time / 260) * 0.8;
    // corner marks around the selected star
    g.lineStyle(1, 0xf0d080, 0.95);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
      const x = Math.round(n.p.x + sx * r), y = Math.round(n.p.y + sy * r);
      g.lineBetween(x, y, x - sx * 4, y).lineBetween(x, y, x, y - sy * 4);
    });
    if (this.holding) {
      const k = Phaser.Math.Clamp((performance.now() - this.heldFrom) / this.HOLD_MS, 0, 1);
      g.lineStyle(2, 0xfff4c8, 1).beginPath().arc(n.p.x, n.p.y, n.S / 2 + 1, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
      if (k >= 1) this.learn();
    }
    // light running along the kindled threads
    if (!this.low) {
      g.fillStyle(0xffffff, 0.9);
      this.flow.forEach((f, i) => { const t = (time / 1400 + i * 0.37) % 1; g.fillRect(Math.round(f.x0 + (f.x1 - f.x0) * t), Math.round(f.y0 + (f.y1 - f.y0) * t), 1, 1); });
    }
  }
});
