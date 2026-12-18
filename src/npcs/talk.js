// Minimal built-in dialogue and shop box, used only while the SCREENS team's 'Dialogue' / 'Shop'
// scenes don't exist. Keys: 1-9 or Up/Down + E/Enter/Space to choose, Esc to leave. Mouse works too.
RR.NpcTalk = RR.registerScene(class extends Phaser.Scene {
  constructor() { super('NpcTalk'); }

  create(data) {
    this.scene.bringToTop();
    this.from = data.from;
    this.mode = data.shopId ? 'shop' : 'talk';
    this.shopId = data.shopId;
    const W = RR.VIEW_W, H = RR.VIEW_H, top = H - 118;
    this.top = top;
    this.add.rectangle(6, top, W - 12, 112, 0x14101a, 0.95).setOrigin(0).setStrokeStyle(1, 0xc8a040);
    this.add.rectangle(8, top + 2, W - 16, 108).setOrigin(0).setStrokeStyle(1, 0x2a2630);
    this.portrait = this.add.image(44, top + 40, '__MISSING').setScale(2).setVisible(false);
    this.nameText = this.add.text(84, top + 8, '', this.style('#c8a040', 10));
    this.textBox = this.add.text(84, top + 22, '', { ...this.style('#d8cdb4', 9), wordWrap: { width: W - 104 }, lineSpacing: 2 });
    this.rows = [];
    this.sel = 0;

    const kb = this.input.keyboard;
    kb.on('keydown', (e) => {
      if (/^[1-9]$/.test(e.key)) return this.pick(+e.key - 1);
      if (e.key === 'ArrowUp' || e.key === 'w') this.move(-1);
      if (e.key === 'ArrowDown' || e.key === 's') this.move(1);
      if (['e', 'E', 'Enter', ' '].includes(e.key) || RR.Keys.is('interact', e)) this.pick(this.sel);
      if (e.key === 'Escape') this.close(true);
    });
    if (this.mode === 'talk') this.show(RR.Dialogue.begin(data.npcId));
    else this.showShop();
  }

  style(color, size) { return { fontFamily: 'Georgia, serif', fontSize: `${size}px`, color, stroke: '#07060a', strokeThickness: 2 }; }

  setPortrait(key) {
    const ok = key && this.textures.exists(key);
    this.portrait.setVisible(!!ok);
    if (ok) this.portrait.setTexture(key);
  }

  // Typewriter text, then the choices.
  show(node) {
    if (!node) return this.close();
    this.node = node;
    this.nameText.setText(node.speaker);
    this.setPortrait(node.portrait);
    this.full = node.text;
    this.shown = 0;
    this.typing = true;
    this.textBox.setText('');
    this.setChoices(node.choices.map((c) => c.text));
  }

  showShop() {
    const shop = RR.SHOPS?.[this.shopId];
    if (!shop) return this.close();
    const npc = RR.NPCS?.[shop.npc];
    this.stock = shop.stock.filter((s) => !RR.ITEMS || RR.ITEMS[s.id]);
    this.nameText.setText(`${shop.name}   (${RR.Inventory?.gold ?? 0} gold)`);
    this.setPortrait(npc?.portrait);
    this.typing = false;
    this.textBox.setText('');
    this.setChoices([...this.stock.map((s) => `${RR.ITEMS?.[s.id]?.name || s.id}  -  ${s.price}g`), '(Leave)'], true);
  }

  setChoices(labels, compact) {
    this.rows.forEach((r) => r.destroy());
    const y0 = compact ? this.top + 22 : this.top + 70, cols = compact && labels.length > 5 ? 2 : 1;
    const perCol = Math.ceil(labels.length / cols);
    this.rows = labels.map((t, i) => {
      const col = Math.floor(i / perCol), row = i % perCol;
      const r = this.add.text(84 + col * 190, y0 + row * 13, `${i + 1}. ${t}`, this.style('#9a948c', 9)).setInteractive({ useHandCursor: true });
      r.on('pointerover', () => this.highlight(i));
      r.on('pointerdown', () => this.pick(i));
      return r;
    });
    this.highlight(0);
    this.rows.forEach((r) => r.setVisible(!this.typing));
  }

  highlight(i) {
    this.sel = i;
    this.rows.forEach((r, k) => r.setColor(k === i ? '#ffe070' : '#9a948c'));
  }

  move(d) { if (this.rows.length) this.highlight((this.sel + d + this.rows.length) % this.rows.length); }

  pick(i) {
    if (this.typing) return this.finishTyping();
    if (i < 0 || i >= this.rows.length) return;
    if (this.mode === 'shop') {
      const s = this.stock[i];
      if (!s) return this.close();
      if (RR.Inventory?.buy?.(s.id, s.price)) RR.bus.emit('toast', { text: `Bought ${RR.ITEMS?.[s.id]?.name || s.id}` });
      return this.showShop();
    }
    this.show(RR.Dialogue.choose(i));
  }

  finishTyping() {
    this.typing = false;
    this.textBox.setText(this.full);
    this.rows.forEach((r) => r.setVisible(true));
  }

  update(time, delta) {
    if (!this.typing) return;
    this.shown += delta * 0.08;
    this.textBox.setText(this.full.slice(0, Math.floor(this.shown)));
    if (this.shown >= this.full.length) this.finishTyping();
  }

  close(early) {
    if (this.closed) return;
    this.closed = true;
    if (this.mode === 'talk' && early) RR.Dialogue.end();
    RR.Interact.locked = false;
    if (this.from && this.scene.isPaused(this.from)) this.scene.resume(this.from);
    this.scene.stop();
  }
});

// Pauses the world and opens the box. Used by RR.Dialogue when there is no Dialogue/Shop screen.
RR.talkFallback = (npcId, shopId) => {
  const keys = RR.game.scene.keys;
  const from = ['Interior', 'Dungeon', 'World'].find((k) => keys[k]?.sys.isActive());
  if (!from) return;
  RR.Interact.locked = true;
  RR.game.scene.pause(from);
  RR.game.scene.run('NpcTalk', { npcId, shopId, from });
};
RR.shopFallback = (shopId) => RR.talkFallback(null, shopId);
