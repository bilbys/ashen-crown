// Dialogue screen (SCREENS team): RR.openScreen('Dialogue', {npcId}). Renders the nodes RR.Dialogue returns
// (src/systems/dialogue.js): parchment panel, portrait, speaker plate, typewriter text, choices.
// Text longer than the box is split into pages. A held key never skips or picks (only its first press counts).
// Keys: E / Space / Enter / click = skip the text, then pick; W/S or arrows move; 1-9 pick directly. Esc leaves (HUD).
// The engine emits dialogue:open/line/close; this screen only emits ui:hover / ui:click.
RR.DialogueScreen = RR.registerScene(class Dialogue extends Phaser.Scene {
  constructor() { super('Dialogue'); }

  create(data = {}) {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    this.npcId = data.npcId;
    this.ended = false;
    this.LINES = 4; // what fits on the parchment
    this.pages = []; this.page = 0;
    this.CPS = 46; // characters per second; matches the engine's dialogue_tick SFX pacing

    // lighter backdrop than the menus: the world stays visible above the panel
    this.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x07050a, 0.25).setOrigin(0).setInteractive();
    this.add.image(0, 0, K.vignetteKey(this, [6, 3, 8], 70, 200)).setOrigin(0);

    const P = this.P = { x: 8, y: 194, w: 464, h: 70 };
    this.panel = K.panel(this, P.x, P.y, P.w, P.h, { style: 'parchment' });
    // portrait in its frame, set into the parchment
    this.portrait = this.add.image(P.x + 12, P.y + 17, '__DEFAULT').setOrigin(0);
    this.add.image(P.x + 10, P.y + 15, 'ui/portrait_frame').setOrigin(0);
    // speaker plate on the top edge
    this.plate = this.add.image(P.x + 54, P.y - 9, '__DEFAULT').setOrigin(0);
    this.nameT = K.text(this, 0, P.y - 6, '', { font: 'title', color: C.bone });
    this.titleT = K.text(this, 0, P.y - 1, '', { font: 'small', color: C.muted });
    this.TX = P.x + 56; this.TW = P.w - 56 - 14; this.TY = P.y + 15;
    this.body = K.text(this, this.TX, this.TY, '', { color: C.parchmentInk, fx: 'none' });
    this.more = K.text(this, P.x + P.w - 14, P.y + P.h - 15, '▼', { color: 0x7a5a20, fx: 'none', align: 'right' }).setVisible(false);
    this.choiceBox = this.add.container(0, 0);
    this.rows = [];
    this.sel = 0;

    // click anywhere on the parchment skips / continues
    const hit = this.add.zone(P.x, P.y, P.w, P.h).setOrigin(0).setInteractive();
    hit.on('pointerup', () => { if (this.typing) this.finishTyping(); else if (this.morePages()) this.nextPage(); else if (this.promptMode) this.pick(0); });

    this.input.keyboard.on('keydown', (e) => this.onKey(e));
    this.events.once('shutdown', () => { if (!this.ended && RR.Dialogue?.active && RR.Dialogue.npcId === this.npcId) RR.Dialogue.end(); });

    const node = RR.Dialogue?.begin?.(this.npcId);
    if (!node) { this.time.delayedCall(0, () => this.finish()); return; }
    this.show(node);
    RR.Screens.popIn(this);
  }

  // ------------------------------------------------------------------ nodes
  show(node) {
    const K = RR.UIKit, C = K.colors, P = this.P;
    this.node = node;
    // portrait
    const pk = node.portrait && this.textures.exists(node.portrait) ? node.portrait : null;
    this.portrait.setVisible(!!pk);
    if (pk) this.portrait.setTexture(pk, RR.Screens.frame(this, pk));
    // speaker plate (rebuilt only when the speaker changes)
    if (this.speaker !== node.speaker) {
      this.speaker = node.speaker;
      const npc = RR.NPCS?.[node.npcId] || {};
      this.nameT.setText(node.speaker || '');
      const sub = node.speaker === npc.name && npc.title ? npc.title.toUpperCase() : '';
      this.titleT.setText(sub);
      const w = this.nameT.width + 18 + (sub ? this.titleT.width + 10 : 0);
      const tmp = K.nine(this, 0, 0, w, 19, 'screens/nameplate');
      this.plate.setTexture(tmp.texture.key); tmp.destroy();
      this.nameT.setX(this.plate.x + 9);
      this.titleT.setX(this.nameT.x + this.nameT.width + 8);
    }
    // text, pre-wrapped so the typewriter never re-flows a word
    this.more.setVisible(false);
    this.buildChoices(node.choices || []);
    if (node.quiet) { this.finishTyping(); return; } // same line, other choices
    const lines = this.wrap(String(node.text || ''), this.TW).split('\n');
    const per = Math.ceil(lines.length / Math.ceil(lines.length / this.LINES)); // even pages: 5 lines are 3 + 2, not 4 + 1
    this.pages = [];
    for (let i = 0; i < lines.length; i += per) this.pages.push(lines.slice(i, i + per).join('\n'));
    this.page = -1;
    this.nextPage();
  }

  morePages() { return this.page < this.pages.length - 1; }

  nextPage() {
    this.full = this.pages[++this.page];
    this.typeStart = performance.now();
    this.typing = this.full.length > 0;
    this.body.setText('');
    this.more.setVisible(false);
    if (!this.typing) this.finishTyping();
  }

  wrap(text, width) {
    const K = RR.UIKit, out = [];
    text.split('\n').forEach((para) => {
      let line = '';
      para.split(' ').forEach((w) => {
        const t = line ? line + ' ' + w : w;
        if (line && K.textWidth(this, t) > width) { out.push(line); line = w; } else line = t;
      });
      out.push(line);
    });
    return out.join('\n');
  }

  // A lone "(Continue)" or "(Leave)" becomes the ▼ prompt; anything else gets a choice box.
  buildChoices(choices) {
    const K = RR.UIKit, C = K.colors;
    this.choiceBox.removeAll(true);
    this.rows = [];
    this.choices = choices;
    this.promptMode = choices.length === 1 && /^\(.*\)$/.test(choices[0].text || '');
    if (this.promptMode || !choices.length) return;
    const ICON = { quest: 'screens/dlg_quest', turnin: 'screens/dlg_turnin', shop: 'screens/dlg_shop', leave: 'screens/dlg_leave' };
    const tw = Math.max(...choices.map((c) => K.textWidth(this, c.text || ''))) + 48;
    const W = Math.min(430, Math.max(150, tw)), RH = 13, H = choices.length * RH + 16;
    const x = this.P.x + this.P.w - W, y = this.P.y - 6 - H;
    this.choiceBox.add(K.panel(this, x, y, W, H));
    choices.forEach((c, i) => {
      const ry = y + 8 + i * RH;
      const num = K.text(this, x + 17, ry + 2, String(i + 1), { font: 'small', color: C.muted });
      const icon = this.add.image(x + 27, ry + 5, ICON[c.kind] || 'screens/dlg_talk');
      const t = K.text(this, x + 34, ry + 1, c.text || '', { color: C.boneDim, maxWidth: W - 42 });
      const arrow = this.add.image(x + 12, ry + 2, 'ui/arrow').setOrigin(0.5, 0).setVisible(false);
      const zone = this.add.zone(x + 4, ry, W - 8, RH).setOrigin(0).setInteractive();
      zone.on('pointerover', () => { if (this.sel !== i) { this.sel = i; this.paintChoices(); RR.bus.emit('ui:hover'); } K.setCursor('hand'); });
      zone.on('pointerout', () => K.setCursor('default'));
      zone.on('pointerup', () => { K.setCursor('default'); this.pick(i); });
      this.choiceBox.add([num, icon, t, arrow, zone]);
      this.rows.push({ num, t, arrow, kind: c.kind });
    });
    this.sel = 0;
    this.paintChoices();
    this.choiceBox.setVisible(false);
  }

  paintChoices() {
    const K = RR.UIKit, C = K.colors;
    this.rows.forEach((r, i) => {
      const on = i === this.sel;
      const base = r.kind === 'leave' ? C.muted : r.kind === 'quest' || r.kind === 'turnin' ? C.gold : C.boneDim;
      r.t.setTextColor(on ? C.goldHi : base);
      r.num.setTextColor(on ? C.gold : 0x4e4852);
      r.arrow.setVisible(on);
    });
  }

  finishTyping() {
    this.typing = false;
    this.body.setText(this.full);
    if (RR.Audio && RR.Audio.dlg) RR.Audio.dlg = null; // stop the remaining tick sounds
    if (this.morePages() || this.promptMode) this.more.setVisible(true);
    else if (this.rows.length) {
      this.choiceBox.setVisible(true).setAlpha(0);
      this.tweens.add({ targets: this.choiceBox, alpha: 1, duration: 120, ease: 'Quad.easeOut' });
    }
  }

  update(time, delta) {
    if (this.typing) {
      const n = Math.floor(((performance.now() - this.typeStart) / 1000) * this.CPS); // wall clock: stays in step with the tick SFX
      if (n >= this.full.length) this.finishTyping();
      else this.body.setText(this.full.slice(0, n));
    }
    if (this.more.visible) this.more.y = this.P.y + this.P.h - 15 + (Math.floor(time / 400) % 2);
  }

  // ------------------------------------------------------------------ input
  onKey(e) {
    const k = e.code;
    const confirm = k === 'KeyE' || k === 'Space' || k === 'Enter' || k === 'NumpadEnter' || RR.Keys.is('interact', e);
    const step = k === 'KeyW' || k === 'ArrowUp' ? -1 : k === 'KeyS' || k === 'ArrowDown' ? 1 : 0;
    if (this.typing) { if (confirm) this.finishTyping(); return; } // holding the key shows each line in full at once
    if (e.repeat && !step) return; // but a held key must not skip lines or accept a quest
    if (this.morePages()) { if (confirm) this.nextPage(); return; }
    if (confirm) return this.pick(this.promptMode ? 0 : this.sel);
    if (this.promptMode) return;
    if (step) this.move(step);
    else { const m = /^(Digit|Numpad)([1-9])$/.exec(k); if (m) this.pick(+m[2] - 1); }
  }

  move(d) {
    if (!this.rows.length) return;
    this.sel = (this.sel + d + this.rows.length) % this.rows.length;
    this.paintChoices();
    RR.bus.emit('ui:hover');
  }

  pick(i) {
    if (this.ended || this.typing || this.morePages() || !this.choices || i < 0 || i >= this.choices.length) return;
    RR.bus.emit('ui:click');
    const next = RR.Dialogue.choose(this.choices[i].index ?? i);
    if (next) this.show(next); else this.finish();
  }

  // Conversation over: close the screen. RR.closeScreen emits ui:close {name:'Dialogue'}, which opens a queued shop.
  finish() {
    if (this.ended) return;
    this.ended = true;
    if (RR.Dialogue?.active) RR.Dialogue.end();
    RR.closeScreen('Dialogue');
  }

  // Esc (routed by the HUD): end the conversation, then let the HUD close the screen.
  handleEsc() {
    this.ended = true;
    if (RR.Dialogue?.active) RR.Dialogue.end();
    return false;
  }
});
