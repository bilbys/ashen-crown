// Inventory screen (SCREENS team): Equipment & Bag | Journal | Character.
// Opened by the HUD with RR.openScreen('Inventory'); Esc and I/Tab are routed by the HUD (src/scenes/UI.js).
// Also defines RR.Screens: helpers shared with the Shop and Dialogue screens (backdrop, item tooltip, open motion).
// Art: assets/ui/ (UIKit) and assets/screens/ (tools/make-screens-art.js).
RR.Screens = {
  // One-line descriptions of the legendary powers, shown in tooltips and on the Character tab.
  POWERS: {
    brisingr: 'Blue flame: hits burn, kills burst into fire. Heavy at full stamina: Ignite.',
    duskreaver: 'Every third strike looses a crescent of dusk that cuts through foes.',
    rimeheart: 'Hits freeze. Frozen foes shatter when they fall.',
    soulthirst: 'Each kill sends a soul wisp back to heal you.',
    stormbrand: 'Strikes chain lightning to up to three more foes.',
    grave_oath: 'The fallen rise as your skeletal allies (up to three).',
    anduril: 'White flame: the Flame of the West burns what the ash has hollowed.',
    wyrmglass: 'Light hits leave splinters of glass. A heavy attack calls them back through your foes.',
    ninthbell: 'Every third hit tolls and marks nearby foes. A heavy blow bursts the marks.',
  },
  power(item) {
    if (!item || !item.legendary) return null;
    const id = item.effect || item.id;
    return RR.Legendaries?.[id]?.desc || (RR.BOWS?.[id] && `Right mouse: hold to draw, let go to loose. ${RR.BOWS[id].desc}`) || this.POWERS[id] || 'Legendary power awakens when wielded.';
  },

  // Darkened, vignetted backdrop that swallows clicks to the game below. -> Container
  backdrop(scene, alpha = 0.62) {
    const K = RR.UIKit, c = scene.add.container(0, 0);
    c.add(scene.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x07050a, alpha).setOrigin(0).setInteractive());
    c.add(scene.add.image(0, 0, K.vignetteKey(scene, [6, 3, 8], 90, 230)).setOrigin(0));
    return c;
  },

  // The open motion (Part D3): 120 ms, scale 0.96 -> 1 about the screen centre, plus a fade. No bounce.
  popIn(scene) {
    const cam = scene.cameras.main;
    cam.setZoom(0.96).setAlpha(0);
    scene.tweens.add({ targets: cam, zoom: 1, alpha: 1, duration: 120, ease: 'Quad.easeOut', onComplete: () => cam.setZoom(1) });
  },

  // First frame of a texture (strips have numbered frames).
  frame(scene, key) { return scene.textures.exists(key) && scene.textures.get(key).has(0) ? 0 : undefined; },

  // A flat-colour silhouette of an icon (cached canvas texture). Used for empty blade sockets.
  silhouette(scene, key, color = '#2a2630') {
    const out = `rrsil_${key}_${color}`;
    if (scene.textures.exists(out) || !scene.textures.exists(key)) return scene.textures.exists(out) ? out : key;
    const tex = scene.textures.get(key), fr = tex.get(this.frame(scene, key) ?? '__BASE');
    const t = scene.textures.createCanvas(out, fr.cutWidth, fr.cutHeight), ctx = t.getContext();
    ctx.drawImage(tex.getSourceImage(), fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
    ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = color; ctx.fillRect(0, 0, fr.cutWidth, fr.cutHeight);
    t.refresh();
    return out;
  },

  fmtStat(k, v, item) {
    const info = RR.STAT_INFO?.[k];
    if (k === 'poisonResist' && v >= 1) return 'Immune';
    const s = info ? info.fmt(Math.abs(v)) : String(Math.abs(v));
    if (item && item.type === 'weapon' && ['damage', 'speed', 'reach'].includes(k)) return info ? info.fmt(v) : String(v);
    return (v < 0 ? '-' : '+') + s;
  },
  fmtDelta(k, d) { const info = RR.STAT_INFO?.[k]; return (d > 0 ? '▲' : '▼') + (info ? info.fmt(Math.abs(d)) : Math.abs(d)); },

  // Item tooltip in the UIKit style (iron frame, gold double frame for legendaries), with affixes and powers.
  // -> {show(slotOrId, x, y, {compare: bool|{stat:delta}, hints: [str], price: {value, label, ok}, anchorW, side: 'left'|'right'}), hide(), container}
  tooltip(scene) {
    const K = RR.UIKit, C = K.colors, S = this;
    const c = scene.add.container(0, 0).setDepth(8000).setVisible(false);
    return {
      container: c,
      show(src, x, y, o = {}) {
        const slotObj = typeof src === 'string' ? { id: src, qty: 1 } : src;
        const item = RR.Inventory?.itemOf?.(slotObj) || K.itemOf(src);
        c.removeAll(true);
        if (!item) { c.setVisible(false); return; }
        const W = 148, pad = 9, iw = W - pad * 2;
        const R = K.rarity(item.rarity);
        const legendary = item.rarity === 'legendary' || item.legendary;
        const parts = [];
        const add = (o2) => { parts.push(o2); return o2; };
        let yy = pad - 1;
        const nm = add(K.text(scene, pad, yy, item.name, { color: R.color, maxWidth: iw })); yy += nm.height + 1;
        add(K.text(scene, pad, yy, `${R.name} ${RR.ITEM_TYPES?.[item.type] || item.type || ''}`.toUpperCase(), { font: 'small', color: C.muted }));
        if (slotObj.qty > 1) add(K.text(scene, W - pad, yy, 'X' + slotObj.qty, { font: 'small', color: C.muted, align: 'right' }));
        yy += 9;
        add(K.nine(scene, pad - 2, yy, iw + 4, 5, 'ui/rule')); yy += 8;
        // stats (+ rows for stats the equipped item has and this one lacks)
        let cmp = o.compare === true ? RR.Inventory?.compare?.(slotObj) : o.compare;
        if (!cmp || typeof cmp !== 'object') cmp = {};
        const stats = item.stats || {};
        (RR.STAT_KEYS || Object.keys(stats)).forEach((k) => {
          const v = stats[k] || 0, d = cmp[k] || 0;
          if (!v && !d) return;
          add(K.text(scene, pad, yy, RR.STAT_INFO?.[k]?.label || k, { color: v ? C.boneDim : C.muted }));
          let right = W - pad;
          if (d) { const dt = add(K.text(scene, right, yy, S.fmtDelta(k, d), { color: d > 0 ? C.up : C.down, align: 'right' })); right -= dt.width + 4; }
          add(K.text(scene, right, yy, v ? S.fmtStat(k, v, item) : '-', { color: v ? C.bone : C.muted, align: 'right' }));
          yy += 11;
        });
        // affixes
        (item.affixes || []).forEach((a) => {
          const af = RR.AFFIXES?.[a.id];
          if (!af) return;
          const what = Object.entries(a.stats || {}).map(([k, v]) => `${S.fmtStat(k, v)} ${RR.STAT_INFO?.[k]?.label || k}`).join(', ');
          const t = add(K.text(scene, pad + 7, yy, `${af.name}: ${what}`, { font: 'small', color: 0x8fa8c8, maxWidth: iw - 7 }));
          add(K.text(scene, pad, yy - 1, '◆', { font: 'small', color: K.rarity('rare').color }));
          yy += t.height + 2;
        });
        // use effects
        const u = item.use || {};
        [u.heal && `Restores ${u.heal} health`, u.stamina && `Restores ${u.stamina} stamina`,
          u.buff?.regen && `+${u.buff.regen} health/s for ${u.buff.duration / 1000}s`,
          ...Object.entries(u.buff?.stats || {}).map(([k, v]) => `${S.fmtStat(k, v)} ${RR.STAT_INFO?.[k]?.label || k} for ${u.buff.duration / 1000}s`),
          u.teleport && 'Returns you to your last bonfire'].filter(Boolean)
          .forEach((s) => { const t = add(K.text(scene, pad, yy, s, { color: C.goldHi, maxWidth: iw })); yy += t.height + 1; });
        const pw = S.power(item);
        if (pw) {
          yy += 2;
          add(K.text(scene, pad, yy, '✦', { color: R.color }));
          const t = add(K.text(scene, pad + 8, yy, pw, { color: R.color, maxWidth: iw - 8 })); yy += t.height + 1;
        }
        // armor set: pieces (equipped bright, owned dim, missing dark) and bonuses (active lit, inactive grey)
        const si = RR.Sets?.info?.(item.id);
        if (si) {
          const col = si.set.legendary ? K.rarity('legendary').color : si.set.color;
          yy += 2; add(K.nine(scene, pad - 2, yy, iw + 4, 5, 'ui/rule')); yy += 7;
          add(K.text(scene, pad, yy, si.set.name, { color: col }));
          add(K.text(scene, W - pad, yy + 1, `${si.count}/${si.pieces.length}`, { font: 'small', color: si.count >= 2 ? col : C.muted, align: 'right' }));
          yy += 11;
          si.pieces.forEach((pc) => {
            const c2 = pc.equipped ? C.bone : pc.owned ? C.muted : 0x4e4852;
            add(K.text(scene, pad + 2, yy, `${pc.equipped ? '◆' : '•'} ${pc.name}`, { font: 'small', color: c2, maxWidth: iw - 2 }));
            yy += 8;
          });
          yy += 2;
          si.bonuses.forEach((b) => {
            const t = add(K.text(scene, pad, yy, `(${b.need}) ${b.text}`, { font: 'small', color: b.active ? col : 0x5a5458, maxWidth: iw }));
            yy += t.height + 2;
          });
        }
        if (item.lore) {
          yy += 3;
          const t = add(K.text(scene, pad, yy, `"${item.lore}"`, { color: C.lore, maxWidth: iw })); yy += t.height + 1;
        }
        if (o.price || (o.hints && o.hints.length)) { yy += 2; add(K.nine(scene, pad - 2, yy, iw + 4, 5, 'ui/rule')); yy += 7; }
        if (o.price) {
          add(K.text(scene, pad, yy, o.price.label, { font: 'small', color: C.muted }));
          const pt = add(K.text(scene, W - pad, yy, String(o.price.value), { font: 'small', color: o.price.ok === false ? C.danger : C.goldHi, align: 'right' }));
          add(scene.add.image(W - pad - pt.width - 6, yy + 2, 'ui/icon_coin'));
          yy += 9;
        }
        (o.hints || []).forEach((h) => { add(K.text(scene, pad, yy, h, { font: 'small', color: C.muted })); yy += 8; });
        const H = Math.max(30, yy + pad - 2);
        const bg = K.panel(scene, 0, 0, W, H, { style: legendary ? 'gold' : 'iron' });
        c.add([bg, ...parts]);
        // to the right of the anchor, or to its left when there is no room
        const aw = o.anchorW ?? 0;
        const right = Math.round(x + aw + 4), left = Math.round(x - W - 4);
        let vx = o.side === 'left' ? left : right;
        if (vx < 2) vx = right;
        if (vx + W > RR.VIEW_W - 2) vx = left;
        const vy = Math.min(Math.max(2, Math.round(y)), RR.VIEW_H - H - 2);
        c.setPosition(Math.max(2, vx), vy).setVisible(true);
      },
      hide() { c.setVisible(false); },
    };
  },

  // Screens can chain (Dialogue -> Shop): RR.closeScreen's resume of the game scene is queued by Phaser, so the
  // next screen's openScreen sees a still-paused world and skips pausing it. Each screen re-asserts the pause here.
  holdWorld(scene) {
    if (RR.Interact) RR.Interact.locked = true;
    scene.time.delayedCall(0, () => {
      const gs = RR.UIKit.gameScene();
      if (gs && gs.sys.isActive() && RR.UIKit.stack.includes(scene.sys.settings.key)) RR.UIKit.pauseGame(gs);
    });
  },

  // The satchel's category tabs (RR.BAG_CATS), shared by the Inventory and Shop screens.
  // catBar(scene, x, y, w, onChange) -> Container with .cat, .pick(id), .step(+-1), .paint()
  // `label` is the text above the slots: it names the hovered or chosen category.
  catBar(scene, x, y, w, label, onChange) {
    const K = RR.UIKit, C = K.colors, c = scene.add.container(x, y), n = RR.BAG_CATS.length, W = Math.floor(w / n), H = 14;
    const g = scene.add.graphics(); c.add(g);
    let hover = null;
    const icons = RR.BAG_CATS.map((cat, i) => {
      const im = scene.add.image(i * W + Math.floor(W / 2), H / 2, 'screens/cat_' + cat.id);
      const zone = scene.add.zone(i * W, 0, W, H).setOrigin(0).setInteractive();
      zone.on('pointerover', () => { hover = cat; c.paint(); RR.bus.emit('ui:hover'); K.setCursor('hand'); });
      zone.on('pointerout', () => { if (hover === cat) hover = null; c.paint(); K.setCursor('default'); });
      zone.on('pointerup', () => { if (c.cat !== cat.id) { RR.bus.emit('ui:click'); c.pick(cat.id); } });
      c.add([im, zone]);
      return im;
    });
    c.cat = 'all';
    c.zoneX = (id) => x + RR.BAG_CATS.findIndex((k) => k.id === id) * W + W / 2; // for tests
    c.paint = () => {
      g.clear();
      RR.BAG_CATS.forEach((cat, i) => {
        const on = cat.id === c.cat, any = RR.Inventory.countCat(cat.id) > 0;
        g.fillStyle(C.ink, 1).fillRect(i * W, 0, W - 1, H);
        g.fillStyle(on ? 0x3a2e1c : hover === cat ? 0x241e22 : 0x17131b, 1).fillRect(i * W + 1, 1, W - 3, H - 2);
        if (on) g.fillStyle(C.gold, 1).fillRect(i * W + 1, H - 2, W - 3, 1);
        icons[i].setAlpha(on || hover === cat ? 1 : any ? 0.75 : 0.28);
      });
      const cat = hover || RR.BAG_CATS.find((k) => k.id === c.cat);
      label.setText(cat.name.toUpperCase()).setTextColor(hover && hover.id !== c.cat ? C.bone : C.gold);
    };
    c.pick = (id) => { c.cat = id; c.paint(); onChange(); };
    c.step = (d) => c.pick(RR.BAG_CATS[(RR.BAG_CATS.findIndex((k) => k.id === c.cat) + d + n) % n].id);
    return c;
  },

  // Point the visible satchel slots at grid indexes, `scroll` rows down. An index of -1 hides the slot.
  // slots: [{ui, set(index)}], 6 to a row. -> the last row that can be scrolled to
  layoutBag(slots, cat, scroll) {
    const inv = RR.Inventory, view = inv.view(cat), rows = slots.length / 6;
    const len = cat === 'all' ? view.length : Math.min(view.length, Math.max(slots.length, Math.ceil(inv.countCat(cat) / 6) * 6));
    const max = Math.max(0, Math.ceil(len / 6) - rows), top = Math.min(Math.max(0, scroll), max) * 6;
    slots.forEach((s, k) => { const i = top + k < len ? view[top + k] : -1; s.set(i); s.ui.setVisible(i >= 0); });
    return max;
  },
  // A thin scroll bar, drawn only when there is more than one page.
  bagBar(g, x, y, h, scroll, max, rows) {
    const C = RR.UIKit.colors; g.clear();
    if (!max) return;
    const th = Math.max(8, Math.round(h * rows / (rows + max)));
    g.fillStyle(C.ink, 1).fillRect(x, y, 3, h);
    g.fillStyle(C.gold, 0.8).fillRect(x + 1, y + Math.round((h - th) * scroll / max), 1, th);
  },

  // Subscribe to RR.bus for the life of a scene.
  listen(scene, ev, fn) {
    RR.bus.on(ev, fn);
    scene.events.once('shutdown', () => RR.bus.off(ev, fn));
  },
};

RR.InventoryScreen = RR.registerScene(class Inventory extends Phaser.Scene {
  constructor() { super('Inventory'); }

  create(data = {}) {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    this.input.mouse?.disableContextMenu();
    this.slots = [];
    this.tabIndex = { equip: 0, journal: 1, character: 2 }[data.tab] ?? (RR.Screens._lastTab || 0);
    this.questSel = null;
    this.questScroll = 0;

    RR.Screens.backdrop(this);
    // main frame
    const P = this.P = { x: 14, y: 12, w: 452, h: 246 };
    K.panel(this, P.x, P.y, P.w, P.h);
    this.inset = { x: 24, y: 36, w: 432, h: 200 };
    const g = this.add.graphics();
    g.fillStyle(C.ink, 1).fillRect(this.inset.x - 1, this.inset.y - 1, this.inset.w + 2, this.inset.h + 2);
    g.fillStyle(0x110e14, 1).fillRect(this.inset.x, this.inset.y, this.inset.w, this.inset.h);
    g.fillStyle(C.iron, 1).fillRect(this.inset.x, this.inset.y + this.inset.h, this.inset.w, 1);

    // tabs
    this.tabs = ['Equipment', 'Journal', 'Character'].map((label, i) => this.makeTab(label, i));
    this.layoutTabs();

    // gold, top right
    this.goldIcon = this.add.image(0, 27, 'ui/icon_coin');
    this.goldText = K.text(this, P.x + P.w - 14, 23, '', { color: C.goldHi, align: 'right' });

    // footer hints (per tab)
    this.hints = [
      [['RMB', 'Use / Equip'], ['Q', 'E', 'Category'], ['F', 'Lock'], ['X', 'Junk'], ['S', 'Split'], ['Del', 'Trash'], ['Esc', 'Close']],
      [['A', 'D', 'Tabs'], ['Wheel', 'Scroll'], ['Esc', 'Close']],
      [['A', 'D', 'Tabs'], ['Esc', 'Close']],
    ].map((row) => {
      const c = this.add.container(0, 0);
      let hx = 26;
      row.forEach((h) => {
        h.slice(0, -1).forEach((k) => { const cap = K.keycap(this, hx, 240, k); c.add(cap); hx += cap.w + 2; });
        const tt = K.text(this, hx + 1, 243, h[h.length - 1], { font: 'small', color: C.muted }); c.add(tt); hx += tt.width + 11;
      });
      return c;
    });

    this.pages = [this.buildEquip(), this.buildJournal(), this.buildCharacter()];
    this.tip = RR.Screens.tooltip(this);
    this.dragG = this.add.graphics().setDepth(50);
    this.dragIcon = this.add.image(0, 0, '__DEFAULT').setDepth(7000).setVisible(false);

    this.setupInput();
    const refresh = () => this.refresh();
    ['inventory:changed', 'equip:changed', 'gold:changed', 'quest:started', 'quest:progress', 'quest:completed', 'game:loaded'].forEach((e) => RR.Screens.listen(this, e, refresh));
    this.showTab(this.tabIndex);
    RR.Screens.popIn(this);
  }

  // ------------------------------------------------------------------ tabs
  makeTab(label, i) {
    const K = RR.UIKit, C = K.colors;
    const w = K.textWidth(this, label) + 18;
    const c = this.add.container(0, 20);
    const key = (src, h) => { const im = K.nine(this, 0, 0, w, h, src); const k = im.texture.key; im.destroy(); return k; };
    c.bgOn = key('screens/tab_on', 17); c.bgOff = key('screens/tab', 15);
    const bg = this.add.image(0, 0, c.bgOn).setOrigin(0).setInteractive();
    const t = K.text(this, Math.floor(w / 2), 4, label, { align: 'center' });
    c.add([bg, t]); c.w = w; c.bg = bg; c.t = t;
    bg.on('pointerover', () => { c.hover = true; this.paintTabs(); if (this.tabIndex !== i) RR.bus.emit('ui:hover'); K.setCursor('hand'); });
    bg.on('pointerout', () => { c.hover = false; this.paintTabs(); K.setCursor('default'); });
    bg.on('pointerup', () => { if (this.tabIndex !== i) { RR.bus.emit('ui:click'); this.showTab(i); } });
    return c;
  }
  layoutTabs() {
    let x = 26;
    this.tabs.forEach((c) => { c.x = x; x += c.w + 2; });
  }
  paintTabs() {
    const C = RR.UIKit.colors;
    this.tabs.forEach((c, i) => {
      const on = i === this.tabIndex;
      c.bg.setTexture(on ? c.bgOn : c.bgOff);
      c.y = on ? 20 : 22;
      c.bg.input.hitArea.setSize(c.w, on ? 17 : 15);
      c.t.y = on ? 4 : 3;
      c.t.setTextColor(on ? C.goldHi : c.hover ? C.bone : C.muted);
    });
  }
  showTab(i) {
    this.tabIndex = i;
    RR.Screens._lastTab = i;
    this.pages.forEach((p, k) => p.setVisible(k === i));
    this.hints.forEach((h, k) => h.setVisible(k === i));
    this.cancelDrag();
    this.hover = null;
    this.tip?.hide();
    this.paintTabs();
    this.refresh();
  }

  // ------------------------------------------------------------------ Equipment & Bag
  buildEquip() {
    const K = RR.UIKit, C = K.colors;
    const c = this.add.container(0, 0);
    const g = this.add.graphics(); c.add(g);
    // column dividers
    [180, 348].forEach((x) => { g.fillStyle(C.ink, 1).fillRect(x, 42, 1, 188); g.fillStyle(C.goldDark, 0.7).fillRect(x + 1, 42, 1, 188); });

    // -- character column (x 28..176): a paper doll. Armor down the left (head to feet), rings and relics
    // down the right, the weapon in the hero's hand below the alcove.
    const cx = 102;
    c.add(this.add.image(cx, 40, 'screens/alcove').setOrigin(0.5, 0));
    this.hero = this.add.sprite(cx, 112, 'characters/player_idle', 0).setOrigin(0.5, 1).setScale(3);
    c.add(this.hero);
    // thin gilt threads from each slot toward the figure
    const thread = this.add.graphics(); c.add(thread);
    const slotAt = (slot, x, y, label, key) => {
      const type = RR.EQUIP_SLOT_TYPE?.[slot] || slot;
      const gk = this.textures.exists(`screens/ghost_${type}`) ? `screens/ghost_${type}` : 'screens/ghost_chest';
      const ghost = this.add.image(x + 11, y + 11, gk);
      const ui = K.slot(this, x, y, { size: 22 });
      ui.iconImg = ui.list[1];
      ui.addAt(ghost, 1); ui.ghost = ghost; ghost.setPosition(11, 11);
      if (key) ui.setKey(key);
      c.add(ui);
      c.add(K.text(this, x + 11, y + 23, label, { font: 'small', color: C.muted, align: 'center' }));
      this.slots.push({ ref: { area: 'equip', slot }, ui, page: 0 });
    };
    const rows = [43, 72, 101, 130];
    [['helm', 'HEAD'], ['chest', 'CHEST'], ['gloves', 'HANDS'], ['boots', 'FEET']].forEach(([k, l], i) => slotAt(k, 32, rows[i], l));
    [['ring1', 'RING'], ['ring2', 'RING'], ['relic1', 'RELIC', RR.Keys.label('spell1')], ['relic2', 'RELIC', RR.Keys.label('spell2')]].forEach(([k, l, key], i) => slotAt(k, 150, rows[i], l, key));
    rows.forEach((y) => {
      thread.fillStyle(C.goldDark, 0.45).fillRect(55, y + 11, 8, 1).fillRect(141, y + 11, 8, 1);
      thread.fillStyle(C.gold, 0.6).fillRect(63, y + 11, 1, 1).fillRect(140, y + 11, 1, 1);
    });
    slotAt('weapon', 78, 118, 'MAIN');
    slotAt('offhand', 104, 118, 'OFF');

    for (let i = 0; i < 4; i++) {
      const x = cx - 47 + i * 24, y = 165;
      const ui = K.slot(this, x, y);
      ui.iconImg = ui.list[1];
      const ghost = this.add.image(10, 10, 'screens/ghost_potion');
      ui.addAt(ghost, 1); ui.ghost = ghost;
      ui.setKey(String(i + 1));
      c.add(ui);
      this.slots.push({ ref: { area: 'hotbar', index: i }, ui, page: 0 });
    }
    // wielded weapon + its power
    c.add(K.text(this, cx, 157, 'BELT', { font: 'small', color: C.gold, align: 'center' }));
    c.add(K.text(this, 30, 191, 'WIELDING', { font: 'small', color: C.gold }));
    this.wName = K.text(this, 30, 199, '', { maxWidth: 146 }); c.add(this.wName);
    this.wPower = K.text(this, 30, 210, '', { font: 'small', color: C.lore, maxWidth: 146 }); c.add(this.wPower);

    // -- bag (x 187..341): category tabs, then five rows of slots that scroll once the satchel is bigger
    const bagLabel = K.text(this, 188, 41, '', { font: 'small', color: C.gold }); c.add(bagLabel);
    this.bagScroll = 0; this.bagMax = 0;
    this.cats = RR.Screens.catBar(this, 187, 49, 154, bagLabel, () => { this.bagScroll = 0; if (this.tip) this.refresh(); }); c.add(this.cats);
    this.bagBarG = this.add.graphics(); c.add(this.bagBarG);
    this.bagCount = K.text(this, 341, 41, '', { font: 'small', color: C.muted, align: 'right' }); c.add(this.bagCount);
    this.bagSlots = [];
    for (let i = 0; i < 30; i++) {
      const ui = K.slot(this, 187 + (i % 6) * 26, 66 + Math.floor(i / 6) * 26, { size: 24 });
      ui.iconImg = ui.list[1];
      c.add(ui);
      const s = { ref: { area: 'grid', index: i }, ui, page: 0, set(n) { this.ref.index = n; } };
      this.slots.push(s); this.bagSlots.push(s);
    }
    c.add(K.button(this, 187, 199, 'Sort', () => RR.Inventory.sort(), { w: 38, h: 16 }));
    this.sortB = K.button(this, 226, 199, '', () => {
      const modes = Object.keys(RR.BAG_SORTS);
      RR.Inventory.sort(modes[(modes.indexOf(RR.Inventory.sortMode) + 1) % modes.length]);
    }, { w: 58, h: 16 });
    c.add(this.sortB);
    // trash slot (v1.2): drag a bag item onto it (or press Del over one) and it is gone at once
    this.dropZone = { x: 286, y: 199, w: 55, h: 16 };
    this.dropG = this.add.graphics(); c.add(this.dropG);
    c.add(this.add.image(295, 207, this.textures.exists('screens/icon_trash') ? 'screens/icon_trash' : 'screens/icon_drop'));
    this.dropLabel = K.text(this, 304, 204, 'Trash', { font: 'small', color: C.muted }); c.add(this.dropLabel);
    this.drawDropZone(false);
    this.bagNote = K.text(this, 264, 221, '', { font: 'small', color: 0x6a6270, align: 'center' }); c.add(this.bagNote);

    // -- attributes (x 352..452), with a preview of the hovered item
    c.add(K.text(this, 354, 41, 'ATTRIBUTES', { font: 'small', color: C.gold }));
    this.attrRows = (RR.STAT_KEYS || []).map((k, i) => {
      const y = 51 + i * 10;
      const label = K.text(this, 354, y, RR.STAT_INFO[k].short || RR.STAT_INFO[k].label, { color: C.boneDim });
      const val = K.text(this, 451, y, '', { align: 'right' });
      const delta = K.text(this, 412, y, '', { align: 'right' });
      c.add([label, val, delta]);
      return { k, label, val, delta };
    });
    this.attrNote = K.text(this, 451, 41, '', { font: 'small', color: C.muted, align: 'right' }); c.add(this.attrNote);
    // active armor sets (count, lit once a bonus is on)
    this.setLines = this.add.container(0, 0); c.add(this.setLines);
    return c;
  }

  drawDropZone(active) {
    const K = RR.UIKit, C = K.colors, z = this.dropZone, g = this.dropG;
    g.clear();
    g.fillStyle(C.ink, 1).fillRect(z.x, z.y, z.w, z.h);
    g.fillStyle(active ? 0x2a1214 : 0x141016, 1).fillRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
    g.lineStyle(1, active ? C.danger : C.iron, 1).strokeRect(z.x + 1.5, z.y + 1.5, z.w - 3, z.h - 3);
    g.fillStyle(active ? 0x4a1a14 : 0x0a080c, 1).fillRect(z.x + 3, z.y + 3, 13, 11); // the slot the bin sits in
    g.lineStyle(1, active ? C.danger : 0x2a2630, 1).strokeRect(z.x + 3.5, z.y + 2.5, 12, 11);
    this.dropLabel?.setTextColor(active ? 0xe06050 : C.muted);
  }

  refreshEquip() {
    const K = RR.UIKit, C = K.colors, inv = RR.Inventory;
    if (!inv) return;
    this.bagMax = RR.Screens.layoutBag(this.bagSlots, this.cats.cat, this.bagScroll);
    this.bagScroll = Math.min(this.bagScroll, this.bagMax);
    RR.Screens.bagBar(this.bagBarG, 343, 66, 128, this.bagScroll, this.bagMax, 5);
    this.cats.paint();
    this.sortB.setLabel(RR.BAG_SORTS[inv.sortMode]);
    this.slots.forEach((s) => {
      const obj = inv.get(s.ref);
      s.ui.setItem(obj);
      if (s.ref.area === 'hotbar' && obj) s.ui.setCount(obj.qty);
      if (s.ui.ghost) s.ui.ghost.setVisible(!obj);
      s.ui.iconImg.setAlpha(s.ref.area === 'hotbar' && obj && !obj.qty ? 0.35 : 1); // an empty belt link is dimmed
    });
    const used = inv.grid.filter(Boolean).length;
    const junk = inv.junk();
    this.bagNote.setText(junk.n ? `Junk worth ${junk.gold} gold` : used >= inv.grid.length && inv.bagCost() != null ? 'Vendors sell more slots' : 'Keys 1-4 over a potion: belt it');
    this.bagCount.setText(`${used}/${inv.grid.length}`).setTextColor(used >= inv.grid.length ? C.danger : C.muted);
    // hero preview follows the legendary skin
    const st = RR.Stats?.get?.() || {};
    const skin = (st.legendary && RR.Legendaries?.[st.legendary]?.skin) || (RR.Appearance?.get?.() && this.textures.exists('characters/custom_idle') ? 'characters/custom' : 'characters/player');
    const anim = skin + '_idle';
    if (this.anims.exists(anim)) { if (this.hero.anims.currentAnim?.key !== anim) this.hero.play(anim); } else this.hero.setTexture(anim, 0);
    // wielding
    const w = st.weapon;
    this.wName.setText(w ? w.name : 'Bare hands').setTextColor(w ? K.rarity(w.rarity).color : C.muted);
    this.wPower.setY(this.wName.y + this.wName.height + 1);
    this.wPower.setText(w ? RR.Screens.power(w) || `"${w.lore || ''}"` : 'Equip a weapon from your satchel.');
    if (this.wPower.height > 22) this.wPower.setText(RR.Screens.power(w) || '');
    this.refreshAttrs();
    this.refreshSets();
  }

  refreshSets() {
    const K = RR.UIKit, C = K.colors;
    this.setLines.removeAll(true);
    const act = Object.entries(RR.Sets?.active?.() || {}).sort((a, b) => b[1] - a[1]).slice(0, 2);
    act.forEach(([id, n], i) => {
      const set = RR.SETS[id], y = 208 + i * 10;
      const lit = n >= 2, col = lit ? (set.legendary ? K.rarity('legendary').color : set.color) : C.muted;
      this.setLines.add(this.add.image(357, y + 3, 'ui/glow').setScale(0.12).setAlpha(lit ? 0.9 : 0).setTint(col).setBlendMode(Phaser.BlendModes.ADD));
      this.setLines.add(K.text(this, 354, y, `◆`, { font: 'small', color: col }));
      let name = set.name;
      while (K.textWidth(this, name, 'small') > 72 && name.length > 4) name = name.slice(0, -2) + '.';
      this.setLines.add(K.text(this, 362, y, name.toUpperCase(), { font: 'small', color: col }));
      this.setLines.add(K.text(this, 451, y, `${n}/${set.pieces.length}`, { font: 'small', color: col, align: 'right' }));
    });
  }

  // Attribute column; with a hovered bag item it previews the change.
  refreshAttrs() {
    const K = RR.UIKit, C = K.colors, st = RR.Stats?.get?.() || {};
    const h = this.hover && this.hover.ref.area === 'grid' ? RR.Inventory.get(this.hover.ref) : null;
    const cmp = h && !this.drag ? RR.Inventory.compare(h) : {};
    const any = Object.keys(cmp).length > 0;
    this.attrRows.forEach((r) => {
      const v = st[r.k] ?? 0, d = cmp[r.k] || 0;
      r.val.setText(RR.STAT_INFO[r.k].fmt(v + d)).setTextColor(d ? (d > 0 ? C.up : C.down) : C.bone);
      r.label.setTextColor(d ? C.bone : C.boneDim);
      r.delta.setText(d ? (d > 0 ? '▲' : '▼') : '').setTextColor(d > 0 ? C.up : C.down);
      r.delta.setX(451 - r.val.width - 3);
    });
    this.attrNote.setText(any ? 'IF EQUIPPED' : '').setTextColor(C.goldHi);
  }

  // ------------------------------------------------------------------ Journal
  buildJournal() {
    const K = RR.UIKit, C = K.colors;
    const c = this.add.container(0, 0);
    c.add(K.text(this, 240, 40, 'THE SIX BLADES', { font: 'title', align: 'center', color: C.bone }));
    this.bladeCount = K.text(this, 240, 56, '', { font: 'small', color: C.muted, align: 'center' }); c.add(this.bladeCount);
    const blades = RR.BLADES || ['brisingr', 'rimeheart', 'grave_oath', 'soulthirst', 'duskreaver', 'stormbrand'];
    this.blades = blades.map((id, i) => {
      const x = 240 + (i - 2.5) * 62, y = 78;
      const sock = this.add.image(x, y, 'screens/socket');
      const glow = this.add.image(x, y, 'ui/glow').setScale(0.42, 0.9).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
      const key = RR.ITEMS?.[id]?.icon || `items/swords/${id}`;
      const icon = this.add.image(x, y, key, RR.Screens.frame(this, key));
      const dark = this.add.image(x, y, RR.Screens.silhouette(this, key, '#29242e'));
      const name = K.text(this, x, y + 15, RR.ITEMS?.[id]?.name || id, { font: 'small', align: 'center' });
      c.add([glow, sock, icon, dark, name]);
      const zone = this.add.zone(x - 13, y - 13, 26, 26).setOrigin(0).setInteractive();
      zone.on('pointerover', () => { if (this.blades[i].have) this.tip.show(id, x - 13, y - 13, { anchorW: 26 }); else this.tip.hide(); });
      zone.on('pointerout', () => this.tip.hide());
      c.add(zone);
      return { id, x, glow, icon, dark, name, have: false };
    });
    const g = this.add.graphics(); c.add(g);
    g.fillStyle(C.ink, 1).fillRect(30, 104, 420, 1); g.fillStyle(C.goldDark, 0.7).fillRect(30, 105, 420, 1);
    g.fillStyle(C.ink, 1).fillRect(176, 112, 1, 118); g.fillStyle(C.goldDark, 0.7).fillRect(177, 112, 1, 118);
    this.qList = this.add.container(0, 0); c.add(this.qList);
    this.qListMask = { x: 28, y: 110, w: 146, h: 122 };
    this.qDetail = this.add.container(0, 0); c.add(this.qDetail);
    // wheel scrolls the quest list
    this.input.on('wheel', (p, objs, dx, dy) => {
      if (this.tabIndex !== 1 || !this.qMax) return;
      this.questScroll = Phaser.Math.Clamp(this.questScroll + Math.sign(dy) * 11, 0, this.qMax);
      this.refreshJournal();
    });
    return c;
  }

  questBuckets() {
    const Q = RR.Quests;
    const all = (Q?.list?.() || []).filter(Boolean);
    const active = all.filter((q) => q.state === 'active' || q.state === 'ready').sort((a, b) => (b.main ? 1 : 0) - (a.main ? 1 : 0));
    const done = all.filter((q) => q.state === 'done');
    return { active, done };
  }

  refreshJournal() {
    const K = RR.UIKit, C = K.colors, Q = RR.Quests;
    // blades
    const seen = Q?.S?.().seen?.blades || {};
    let n = 0;
    this.blades.forEach((b) => {
      b.have = !!(seen[b.id] || RR.Inventory?.has?.(b.id) || RR.state?.world?.legendariesTaken?.[b.id]);
      if (b.have) n++;
      b.icon.setVisible(b.have); b.dark.setVisible(!b.have);
      b.name.setTextColor(b.have ? K.rarity('legendary').color : 0x4e4852);
      b.glow.setAlpha(b.have && !RR.Settings?.get().lowFx ? 0.35 : 0);
    });
    this.bladeCount.setText(`${n} OF 6 RECLAIMED`).setTextColor(n ? C.gold : C.muted);

    // list
    this.qList.removeAll(true);
    const { active, done } = this.questBuckets();
    const rows = [];
    rows.push({ head: 'ACTIVE' });
    if (!active.length) rows.push({ empty: 'No quests yet. Speak with the townsfolk.' });
    active.forEach((q) => rows.push({ q }));
    if (done.length) { rows.push({ gap: true }); rows.push({ head: 'COMPLETED' }); done.forEach((q) => rows.push({ q })); }
    const all = [...active, ...done];
    if (!this.questSel || !all.find((q) => q.id === this.questSel)) this.questSel = all[0]?.id || null;
    const M = this.qListMask;
    let y = M.y - this.questScroll, total = 0;
    rows.forEach((r) => {
      const h = r.head ? 10 : r.gap ? 4 : r.empty ? 22 : 12;
      const vis = y >= M.y - 1 && y + h <= M.y + M.h + 1;
      if (vis) {
        if (r.head) this.qList.add(K.text(this, M.x + 2, y + 1, r.head, { font: 'small', color: C.gold }));
        else if (r.empty) this.qList.add(K.text(this, M.x + 2, y, r.empty, { font: 'small', color: C.muted, maxWidth: M.w - 6 }));
        else if (r.q) this.qList.add(this.questRow(r.q, M.x, y, M.w));
      }
      y += h; total += h;
    });
    this.qMax = Math.max(0, total - M.h);
    this.refreshQuestDetail(all.find((q) => q.id === this.questSel));
  }

  questRow(q, x, y, w) {
    const K = RR.UIKit, C = K.colors;
    const c = this.add.container(x, y);
    const sel = q.id === this.questSel;
    const g = this.add.graphics();
    if (sel) { g.fillStyle(0x2a2218, 1).fillRect(0, 0, w, 11); g.fillStyle(C.gold, 1).fillRect(0, 0, 1, 11); }
    const icon = this.add.image(5, 5, q.state === 'done' ? 'screens/check_on' : q.state === 'ready' ? 'screens/dlg_turnin' : q.main ? 'screens/dlg_quest' : 'screens/check_off');
    let title = q.title;
    while (K.textWidth(this, title) > w - 16 && title.length > 4) title = title.slice(0, -2) + '.';
    const col = q.state === 'done' ? C.muted : sel ? C.goldHi : q.main ? K.rarity('legendary').color : C.bone;
    const t = K.text(this, 12, 1, title, { color: col });
    c.add([g, icon, t]);
    const zone = this.add.zone(0, 0, w, 11).setOrigin(0).setInteractive();
    zone.on('pointerover', () => { if (!sel) { t.setTextColor(C.goldHi); RR.bus.emit('ui:hover'); } K.setCursor('hand'); });
    zone.on('pointerout', () => { t.setTextColor(col); K.setCursor('default'); });
    zone.on('pointerup', () => { RR.bus.emit('ui:click'); this.questSel = q.id; K.setCursor('default'); this.time.delayedCall(0, () => this.refreshJournal()); });
    c.add(zone);
    return c;
  }

  refreshQuestDetail(q) {
    const K = RR.UIKit, C = K.colors, Q = RR.Quests, d = this.qDetail;
    d.removeAll(true);
    const x = 186, W = 262;
    if (!q) {
      d.add(K.text(this, x + W / 2, 160, 'Your journal is empty.', { color: C.muted, align: 'center' }));
      return;
    }
    let y = 112;
    const title = K.text(this, x, y, q.title, { color: q.main ? K.rarity('legendary').color : C.goldHi });
    d.add(title);
    const state = { active: 'IN PROGRESS', ready: 'READY TO HAND IN', done: 'COMPLETED' }[q.state] || '';
    d.add(K.text(this, x + W - 2, y + 2, state, { font: 'small', color: q.state === 'ready' ? C.goldHi : q.state === 'done' ? C.up : C.muted, align: 'right' }));
    y += 12;
    const who = RR.NPCS?.[q.giver]?.name;
    if (who) { d.add(K.text(this, x, y, `Given by ${who}`, { font: 'small', color: C.muted })); y += 9; }
    const sum = K.text(this, x, y + 2, q.summary || '', { color: C.lore, maxWidth: W });
    d.add(sum); y += sum.height + 7;
    // steps: done ones checked, the current one bright, later ones hidden
    const def = Q?.def?.(q.id), a = Q?.S?.().active?.[q.id];
    const steps = def?.steps || [];
    const cur = q.state === 'done' || q.state === 'ready' ? steps.length : a?.step ?? 0;
    steps.forEach((s, i) => {
      if (i > cur) return;
      const doneStep = i < cur;
      d.add(this.add.image(x + 3, y + 4, doneStep ? 'screens/check_on' : 'screens/check_off'));
      const t = K.text(this, x + 11, y, s.text || '', { color: doneStep ? C.muted : C.bone, maxWidth: W - 50 });
      d.add(t);
      if (!doneStep && a && Q.stepProgress) {
        const p = Q.stepProgress(s, a);
        if (p.need > 1) d.add(K.text(this, x + W - 2, y, `${p.have}/${p.need}`, { color: C.gold, align: 'right' }));
      }
      y += t.height + 3;
    });
    if (q.state === 'ready') {
      const t = K.text(this, x + 11, y, `Return to ${RR.NPCS?.[def?.turnIn]?.name || 'the quest giver'}`, { color: C.goldHi });
      d.add(this.add.image(x + 3, y + 4, 'screens/dlg_turnin'), t); y += 12;
    }
    // rewards
    const r = def?.rewards || {};
    const items = Object.entries(r.items || {});
    if ((r.gold || items.length) && y < 214) {
      y = Math.max(y + 4, 206);
      d.add(K.text(this, x, y + 4, 'REWARD', { font: 'small', color: C.gold }));
      let rx = x + 34;
      if (r.gold) {
        d.add(this.add.image(rx + 3, y + 7, 'ui/icon_coin'));
        const gt = K.text(this, rx + 9, y + 3, String(r.gold), { color: C.goldHi }); d.add(gt); rx += gt.width + 18;
      }
      items.forEach(([id, n]) => {
        const s = K.slot(this, rx, y - 2, { size: 20 }).setItem({ id, qty: n });
        d.add(s);
        const zone = this.add.zone(rx, y - 2, 20, 20).setOrigin(0).setInteractive();
        const sx = rx;
        zone.on('pointerover', () => this.tip.show({ id, qty: n }, sx, y - 2, { anchorW: 20 }));
        zone.on('pointerout', () => this.tip.hide());
        d.add(zone);
        rx += 24;
      });
    }
  }

  // ------------------------------------------------------------------ Character
  buildCharacter() {
    const K = RR.UIKit, C = K.colors;
    const c = this.add.container(0, 0);
    const g = this.add.graphics(); c.add(g);
    g.fillStyle(C.ink, 1).fillRect(236, 42, 1, 188); g.fillStyle(C.goldDark, 0.7).fillRect(237, 42, 1, 188);
    c.add(K.text(this, 30, 41, 'ATTRIBUTES', { font: 'small', color: C.gold }));
    c.add(K.text(this, 172, 41, 'TOTAL', { font: 'small', color: C.muted, align: 'right' }));
    c.add(K.text(this, 228, 41, 'FROM GEAR', { font: 'small', color: C.muted, align: 'right' }));
    this.charRows = (RR.STAT_KEYS || []).map((k, i) => {
      const y = 51 + i * 10;
      if (i % 2 === 0) g.fillStyle(0x17131b, 1).fillRect(28, y - 1, 204, 10);
      const label = K.text(this, 32, y, RR.STAT_INFO[k].label, { color: C.boneDim });
      const val = K.text(this, 172, y, '', { align: 'right' });
      const bonus = K.text(this, 228, y, '', { align: 'right' });
      c.add([label, val, bonus]);
      return { k, val, bonus };
    });
    this.derived = K.text(this, 32, 208, '', { font: 'small', color: C.muted, maxWidth: 200 }); c.add(this.derived);

    c.add(K.text(this, 246, 41, 'WIELDING', { font: 'small', color: C.gold }));
    this.cWeapon = K.slot(this, 246, 52, { size: 24 }); c.add(this.cWeapon);
    this.cWName = K.text(this, 276, 53, '', { maxWidth: 172 }); c.add(this.cWName);
    this.cWType = K.text(this, 276, 64, '', { font: 'small', color: C.muted }); c.add(this.cWType);
    this.cWPower = K.text(this, 246, 80, '', { color: C.lore, maxWidth: 204 }); c.add(this.cWPower);

    this.cBuffHead = K.text(this, 246, 118, 'BLESSINGS', { font: 'small', color: C.gold }); c.add(this.cBuffHead);
    this.cBuffs = this.add.container(0, 0); c.add(this.cBuffs);

    c.add(K.text(this, 246, 166, 'JOURNEY', { font: 'small', color: C.gold }));
    this.cJourney = this.add.container(0, 0); c.add(this.cJourney);
    return c;
  }

  refreshCharacter() {
    const K = RR.UIKit, C = K.colors, st = RR.Stats?.get?.() || {}, base = RR.Stats?.BASE || {};
    this.charRows.forEach((r) => {
      const v = st[r.k] ?? 0, b = Math.round(((v - (base[r.k] ?? 0)) * 1000)) / 1000;
      r.val.setText(RR.STAT_INFO[r.k].fmt(v));
      r.bonus.setText(b ? RR.Screens.fmtStat(r.k, b) : '-').setTextColor(b > 0 ? C.up : b < 0 ? C.down : 0x4e4852);
    });
    const armor = st.armor || 0;
    const dr = Math.round((1 - 100 / (100 + armor * 4)) * 100); // COMBAT's armor formula
    const dps = Math.round((st.damage || 0) * (st.speed || 1) * (1 + (st.crit || 0) * ((st.critMult || 1.5) - 1)) * 10) / 10;
    this.derived.setText(`Armor turns aside about ${dr}% of each blow.\nAverage damage per swing: ${dps}.`);

    const w = st.weapon;
    this.cWeapon.setItem(RR.Inventory?.equipment?.weapon || null);
    this.cWName.setText(w ? w.name : 'Bare hands').setTextColor(w ? K.rarity(w.rarity).color : C.muted);
    this.cWType.setText(w ? `${K.rarity(w.rarity).name} weapon`.toUpperCase() : '');
    this.cWPower.setText(w ? RR.Screens.power(w) || `"${w.lore || ''}"` : 'Your fists are no match for what walks the ash.');

    this.cBuffs.removeAll(true);
    const now = Date.now();
    const buffs = (RR.Inventory?.buffs || []).filter((b) => b.until > now);
    if (!buffs.length) this.cBuffs.add(K.text(this, 246, 128, 'None. Potions and elixirs grant blessings.', { font: 'small', color: C.muted, maxWidth: 204 }));
    buffs.forEach((b, i) => {
      const what = b.regen ? `+${b.regen} health/s` : Object.entries(b.stats || {}).map(([k, v]) => `${RR.Screens.fmtStat(k, v)} ${RR.STAT_INFO?.[k]?.label || k}`).join(', ');
      this.cBuffs.add(K.text(this, 246, 128 + i * 11, `✦ ${what}`, { color: C.goldHi }));
      this.cBuffs.add(K.text(this, 450, 129 + i * 11, `${Math.ceil((b.until - now) / 1000)}s`, { font: 'small', color: C.muted, align: 'right' }));
    });

    this.cJourney.removeAll(true);
    const { done } = this.questBuckets();
    const bosses = Object.keys(RR.state?.world?.bossesKilled || {}).length;
    const rows = [['Blades reclaimed', `${RR.Quests?.blades?.() ?? 0} / 6`], ['Quests completed', String(done.length)],
      ['Bosses felled', String(bosses)], ['Gold', String(RR.Inventory?.gold ?? 0)]];
    rows.forEach(([a, b], i) => {
      this.cJourney.add(K.text(this, 246, 176 + i * 12, a, { color: C.boneDim }));
      this.cJourney.add(K.text(this, 450, 176 + i * 12, b, { color: C.bone, align: 'right' }));
    });
  }

  // ------------------------------------------------------------------ refresh
  refresh() {
    if (!this.sys.isActive() && !this.sys.isVisible()) return;
    const gold = RR.Inventory?.gold ?? 0;
    this.goldText.setText(String(gold));
    this.goldIcon.setX(this.goldText.x - this.goldText.width - 6);
    if (this.tabIndex === 0) this.refreshEquip();
    else if (this.tabIndex === 1) this.refreshJournal();
    else this.refreshCharacter();
    if (this.hover && this.tabIndex === 0) this.showTipFor(this.hover);
  }

  update(time) {
    // buff timers tick on the Character tab
    if (this.tabIndex === 2 && (RR.Inventory?.buffs || []).length && time - (this._lastBuffPaint || 0) > 500) { this._lastBuffPaint = time; this.refreshCharacter(); }
  }

  // ------------------------------------------------------------------ input: hover, click, drag and drop
  slotAt(x, y) {
    if (this.tabIndex !== 0) return null;
    return this.slots.find((s) => { const S = s.ui.size; return s.ui.visible && x >= s.ui.x && y >= s.ui.y && x < s.ui.x + S && y < s.ui.y + S; }) || null;
  }
  inDropZone(x, y) { const z = this.dropZone; return x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h; }
  outsidePanel(x, y) { const P = this.P; return x < P.x || y < P.y || x >= P.x + P.w || y >= P.y + P.h; }
  blocked() { return !!(this.confirmBox && this.confirmBox.active); }

  setupInput() {
    const inv = () => RR.Inventory;
    this.input.on('pointermove', (p) => {
      if (this.blocked()) return;
      if (this.press && !this.drag && Phaser.Math.Distance.Between(p.x, p.y, this.press.x, this.press.y) > 3) this.startDrag(this.press.slot);
      if (this.drag) { this.moveDrag(p); return; }
      this.setHover(this.slotAt(p.x, p.y));
    });
    this.input.on('pointerdown', (p) => {
      if (this.blocked() || this.tabIndex !== 0) return;
      const s = this.slotAt(p.x, p.y);
      if (p.rightButtonDown()) { if (s) this.quickUse(s); return; }
      if (s && inv()?.get(s.ref)) this.press = { slot: s, x: p.x, y: p.y };
    });
    this.input.on('pointerup', (p) => {
      if (this.blocked()) { this.press = null; return; }
      if (this.drag) { this.endDrag(p); return; }
      const pr = this.press; this.press = null;
      if (!pr || p.rightButtonReleased()) return;
      const s = this.slotAt(p.x, p.y);
      if (s !== pr.slot) return;
      const now = this.time.now, dbl = this.lastClick && this.lastClick.slot === s && now - this.lastClick.t < 320;
      this.lastClick = { slot: s, t: now };
      if (dbl || p.event?.shiftKey) { this.lastClick = null; this.quickUse(s); } else RR.bus.emit('ui:click');
    });
    this.input.on('wheel', (p, o, dx, dy) => {
      if (this.blocked() || this.tabIndex !== 0) return;
      const n = Phaser.Math.Clamp(this.bagScroll + Math.sign(dy), 0, this.bagMax);
      if (n === this.bagScroll) return;
      this.bagScroll = n;
      this.refresh();
      if (this.drag) { this.markValid(); this.moveDrag(p); }
    });
    this.input.keyboard.on('keydown', (e) => {
      if (this.blocked() || this.drag) return;
      const over = this.tabIndex === 0 && this.hover?.ref.area === 'grid' && inv()?.get(this.hover.ref) ? this.hover.ref.index : -1;
      if (this.tabIndex === 0 && (e.code === 'KeyQ' || e.code === 'KeyE')) { RR.bus.emit('ui:click'); this.cats.step(e.code === 'KeyE' ? 1 : -1); return; }
      if (over >= 0 && ['KeyF', 'KeyX', 'KeyS'].includes(e.code)) {
        const ok = e.code === 'KeyS' ? inv().split(over) : inv().mark(over, e.code === 'KeyF' ? 'lock' : 'junk');
        RR.bus.emit(ok ? 'ui:click' : 'ui:hover');
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { RR.bus.emit('ui:click'); this.showTab((this.tabIndex + 2) % 3); }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { RR.bus.emit('ui:click'); this.showTab((this.tabIndex + 1) % 3); }
      else if ((e.code === 'Delete' || e.code === 'Backspace') && this.hover?.ref.area === 'grid') this.dropItem(this.hover.ref.index);
      else if (/^Digit[1-4]$/.test(e.code) && this.hover && this.hover.ref.area === 'grid') {
        const ok = inv()?.move(this.hover.ref, { area: 'hotbar', index: +e.code[5] - 1 });
        RR.bus.emit(ok ? 'ui:click' : 'ui:hover');
      }
    });
  }

  setHover(s) {
    if (s === this.hover) return;
    if (this.hover) this.hover.ui.setHighlight(false);
    this.hover = s;
    if (s) {
      s.ui.setHighlight(true);
      const obj = RR.Inventory?.get(s.ref);
      if (obj) { if (obj.fresh) { delete obj.fresh; s.ui.setItem(obj); } RR.bus.emit('ui:hover'); }
    }
    this.showTipFor(s);
    if (this.tabIndex === 0) this.refreshAttrs();
  }

  showTipFor(s) {
    const obj = s && RR.Inventory?.get(s.ref);
    if (!obj || this.drag) { this.tip.hide(); return; }
    const item = RR.Inventory.itemOf(obj);
    const gear = !!RR.EQUIP_SLOT_TYPE?.[RR.Inventory.slotFor(item)];
    const hints = s.ref.area === 'equip' ? ['RMB  UNEQUIP'] : s.ref.area === 'hotbar' ? ['RMB  CLEAR BELT SLOT']
      : item.type === 'consumable' ? ['RMB  USE    1-4  PUT ON BELT'] : gear ? ['RMB  EQUIP    SHIFT-CLICK  EQUIP'] : [];
    if (s.ref.area === 'grid' && (obj.lock || obj.junk)) hints.push(obj.lock ? 'LOCKED: NEVER SOLD OR DROPPED' : 'JUNK: A VENDOR TAKES IT ALL');
    const sv = s.ref.area === 'grid' ? RR.Inventory.sellValue(obj) : 0;
    this.tip.show(s.ref.area === 'hotbar' ? obj.id : obj, s.ui.x, s.ui.y, { compare: s.ref.area === 'grid', hints, anchorW: s.ui.size, side: s.ref.area === 'grid' ? 'left' : 'right', price: sv ? { label: 'SELLS FOR', value: sv } : null });
  }

  // Right-click / double-click / shift-click: use, equip or unequip.
  quickUse(s) {
    const inv = RR.Inventory;
    if (!inv || !inv.get(s.ref)) return;
    let ok = false;
    if (s.ref.area === 'grid') ok = inv.use(s.ref.index);
    else if (s.ref.area === 'equip') ok = inv.unequip(s.ref.slot);
    else if (s.ref.area === 'hotbar') ok = inv.move(s.ref, { area: 'none' });
    RR.bus.emit(ok ? 'ui:click' : 'ui:hover');
  }

  startDrag(s) {
    const obj = RR.Inventory.get(s.ref);
    this.press = null;
    if (!obj) return;
    this.drag = { from: s, ref: { ...s.ref } }; // the slot may scroll away under the pointer, the ref stays
    this.tip.hide();
    const item = RR.Inventory.itemOf(obj);
    this.dragIcon.setTexture(item.icon, RR.Screens.frame(this, item.icon)).setVisible(true).setAlpha(0.9);
    this.markValid();
    RR.bus.emit('ui:click');
    this.moveDrag(this.input.activePointer);
  }

  sameRef(a, b) { return a.area === b.area && a.index === b.index && a.slot === b.slot; }
  // Which slots take the dragged item, and the faded icon where it came from.
  markValid() {
    const from = this.drag.ref;
    this.slots.forEach((t) => {
      const own = this.sameRef(t.ref, from);
      if (own) t.ui.iconImg.setAlpha(0.3);
      t.valid = t.ui.visible && !own && RR.Inventory.canMove(from, t.ref);
    });
  }

  moveDrag(p) {
    const K = RR.UIKit, C = K.colors;
    this.dragIcon.setPosition(Math.round(p.x), Math.round(p.y));
    const over = this.slotAt(p.x, p.y);
    if (over !== this.dragOver) { this.dragOver = over; if (over?.valid) RR.bus.emit('ui:hover'); }
    const g = this.dragG; g.clear();
    this.slots.forEach((t) => {
      if (!t.valid) return;
      const S = t.ui.size, hot = t === over;
      g.lineStyle(1, hot ? C.goldHi : C.gold, hot ? 1 : 0.55).strokeRect(t.ui.x + 0.5, t.ui.y + 0.5, S - 1, S - 1);
      if (hot) g.fillStyle(C.gold, 0.18).fillRect(t.ui.x + 1, t.ui.y + 1, S - 2, S - 2);
    });
    const dropping = this.drag.ref.area === 'grid' && this.inDropZone(p.x, p.y);
    this.drawDropZone(dropping);
    this.dragIcon.setAlpha(dropping ? 0.5 : 0.9);
  }

  endDrag(p) {
    const from = this.drag;
    const to = this.slotAt(p.x, p.y);
    const removing = this.inDropZone(p.x, p.y), outside = this.outsidePanel(p.x, p.y);
    this.cancelDrag();
    if (to && !this.sameRef(to.ref, from.ref) && to.valid) {
      if (RR.Inventory.move(from.ref, to.ref)) RR.bus.emit('ui:click');
    } else if ((removing || outside) && !to) {
      if (from.ref.area === 'grid' && removing) this.dropItem(from.ref.index);
      else if (from.ref.area === 'hotbar') { RR.Inventory.move(from.ref, { area: 'none' }); RR.bus.emit('ui:click'); }
      else if (removing) RR.bus.emit('toast', { text: 'Unequip it before you throw it away', color: RR.UIKit.colors.muted });
    }
    this.setHover(this.slotAt(p.x, p.y));
    this.refresh();
  }

  cancelDrag() {
    if (!this.drag) return;
    this.drag.from.ui.iconImg.setAlpha(1);
    this.drag = null; this.dragOver = null; this.press = null;
    this.dragG.clear(); this.dragIcon.setVisible(false);
    this.drawDropZone(false);
  }

  // The trash slot: gone at once, no question asked (RR.Inventory.trash keeps locked, quest and legendary items).
  dropItem(index) {
    const inv = RR.Inventory, obj = inv?.grid[index];
    if (!obj) return;
    if (!inv.trash(index)) return;
    this.tip?.hide?.();
    RR.Audio?.play?.('stone_crumble', { vol: 0.5, pitch: 1.4 });
    // v1.3: the slot flashes red, so it is plain the item is gone
    const z = this.dropZone, f = this.add.rectangle(z.x, z.y, z.w, z.h, 0xc0301c, 0.7).setOrigin(0).setBlendMode(Phaser.BlendModes.ADD);
    this.dropG.parentContainer?.add(f);
    this.tweens.add({ targets: f, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => f.destroy() });
  }

  // Esc: close a confirm or a drag first.
  handleEsc() {
    if (this.blocked()) { this.confirmBox.cancel(); return true; }
    if (this.drag) { this.cancelDrag(); this.refresh(); return true; }
    return false;
  }
});
