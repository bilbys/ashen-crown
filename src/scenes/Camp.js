// The camp's planning desk (v0.23; tasks instead of gold since v0.39): RR.openScreen('Camp').
// Left: every project (a tick when built, a gold dot when all its tasks are done). Right: the chosen project, its tasks with
// progress (RR.Camp.tasks), and a Build button (RR.Camp.build). W/S or the arrows choose, E or Enter builds, Esc leaves (HUD).
// Everything stays inside the panel: task lines are clipped to the pane's width and the list fits seven projects.
RR.CampScreen = RR.registerScene(class Camp extends Phaser.Scene {
  constructor() { super('Camp'); }

  create() {
    const K = RR.UIKit, C = K.colors;
    K.init(this);
    RR.Screens.holdWorld(this);
    RR.Screens.backdrop(this);
    const P = this.P = { x: 40, y: 18, w: 400, h: 234 };
    K.panel(this, P.x, P.y, P.w, P.h);
    K.text(this, P.x + 14, P.y + 11, 'Plans for the Camp', { font: 'title', color: C.bone });
    K.text(this, P.x + 14, P.y + 30, 'FINISH A PROJECT\'S TASKS, THEN BUILD IT. CLEAR THE RUBBLE FIRST.', { font: 'small', color: C.muted });
    K.nine(this, P.x + 10, P.y + 40, P.w - 20, 5, 'ui/rule');
    this.ids = Object.keys(RR.CAMP_PROJECTS);
    // the list
    const L = this.L = { x: P.x + 12, y: P.y + 50, w: 128, h: 22 };
    this.listG = this.add.graphics();
    this.items = this.ids.map((id, i) => {
      const y = L.y + i * L.h, name = K.text(this, L.x + 16, y + 6, RR.CAMP_PROJECTS[id].name, { color: C.bone });
      const zone = this.add.zone(L.x, y, L.w, L.h - 2).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => { this.pick(i); RR.bus.emit('ui:click', {}); });
      return { id, y, name };
    });
    // the chosen project
    const D = this.D = { x: L.x + L.w + 10, y: L.y, w: P.x + P.w - 12 - (L.x + L.w + 10), h: this.ids.length * L.h - 2 };
    this.add.graphics().fillStyle(C.ink, 0.45).fillRect(D.x, D.y, D.w, D.h).lineStyle(1, C.goldDark, 0.7).strokeRect(D.x + 0.5, D.y + 0.5, D.w - 1, D.h - 1);
    this.title = K.text(this, D.x + 8, D.y + 7, '', { color: C.bone });
    this.state = K.text(this, D.x + D.w - 8, D.y + 7, '', { font: 'small', color: C.muted, align: 'right' });
    this.blurb = K.text(this, D.x + 8, D.y + 21, '', { font: 'small', color: C.muted, maxWidth: D.w - 16 });
    this.taskG = this.add.graphics();
    this.taskLines = [];
    this.btn = K.button(this, D.x + D.w - 84, D.y + D.h - 24, 'Build', () => this.build(), { w: 76, h: 18 });
    this.hint = K.text(this, D.x + 8, D.y + D.h - 19, '', { font: 'small', color: C.boneDim, maxWidth: D.w - 100 });
    K.text(this, P.x + P.w / 2, P.y + P.h - 12, 'W/S choose   E build   Esc leaves', { font: 'small', color: C.boneDim, align: 'center' });
    this.input.keyboard.on('keydown', (e) => {
      const k = e.code;
      if (k === 'KeyW' || k === 'ArrowUp') this.pick((this.sel + this.ids.length - 1) % this.ids.length);
      else if (k === 'KeyS' || k === 'ArrowDown') this.pick((this.sel + 1) % this.ids.length);
      else if (k === 'Enter' || k === 'Space' || RR.Keys?.is?.('interact', e)) this.build();
    });
    ['inventory:changed', 'gold:changed', 'camp:built'].forEach((e) => RR.Screens.listen(this, e, () => this.refresh()));
    // start on the first project still to build
    const first = this.ids.findIndex((id) => !RR.Camp.built(id));
    this.pick(first < 0 ? 0 : first);
    RR.Screens.popIn?.(this);
  }

  pick(i) { this.sel = i; this.refresh(); }

  build() {
    const id = this.ids[this.sel];
    if (!RR.Camp.build(id)) return;
    RR.bus.emit('ui:click', {});
    this.refresh();
  }

  refresh() {
    const K = RR.UIKit, C = K.colors, L = this.L, D = this.D, Camp = RR.Camp;
    // list
    const g = this.listG.clear();
    this.items.forEach((it, i) => {
      const built = Camp.built(it.id), ready = Camp.canBuild(it.id).ok, on = i === this.sel;
      g.fillStyle(on ? 0x3a2a1a : C.ink, on ? 0.9 : 0.45).fillRect(L.x, it.y, L.w, L.h - 2);
      g.lineStyle(1, on ? C.gold : C.goldDark, on ? 1 : 0.5).strokeRect(L.x + 0.5, it.y + 0.5, L.w - 1, L.h - 3);
      if (built) g.lineStyle(2, 0x7ab060, 1).beginPath().moveTo(L.x + 5, it.y + 11).lineTo(L.x + 8, it.y + 14).lineTo(L.x + 13, it.y + 7).strokePath();
      else g.fillStyle(ready ? C.goldHi : 0x5a4a3a, 1).fillCircle(L.x + 8, it.y + 10, 2.5);
      it.name.setTextColor(built ? C.up : on ? C.bone : C.boneDim);
    });
    // detail
    const id = this.ids[this.sel], p = RR.CAMP_PROJECTS[id], built = Camp.built(id), can = Camp.canBuild(id);
    const locked = p.needs && !Camp.built(p.needs);
    this.title.setText(p.name);
    this.state.setText(built ? 'BUILT' : locked ? 'LATER' : can.ok ? 'READY' : '').setTextColor(built ? C.up : can.ok ? C.goldHi : C.muted);
    this.blurb.setText(p.text);
    this.taskLines.forEach((t) => t.destroy());
    this.taskLines = [];
    const tg = this.taskG.clear(), top = this.blurb.y + this.blurb.height + 8, maxW = D.w - 66;
    this.taskLines.push(K.text(this, D.x + 8, top, 'TASKS', { font: 'small', color: C.gold }));
    let y = top + 12;
    Camp.tasks(id).forEach((t) => { // long tasks wrap inside the pane
      tg.lineStyle(1, t.done ? 0x7ab060 : C.goldDark, 1).strokeRect(D.x + 8.5, y + 1.5, 7, 7);
      if (t.done) tg.fillStyle(0x7ab060, 1).fillRect(D.x + 10, y + 3, 4, 4);
      const line = K.text(this, D.x + 20, y, t.text, { font: 'small', color: t.done ? C.muted : C.bone, maxWidth: maxW });
      const n = K.text(this, D.x + D.w - 8, y, `${t.have}/${t.need}`, { font: 'small', color: t.done ? C.up : C.muted, align: 'right' });
      this.taskLines.push(line, n);
      y += Math.max(10, line.height) + 5;
    });
    this.btn.setVisible(!built).setEnabled(can.ok).setLabel(locked ? 'Later' : 'Build');
    this.hint.setText(built ? 'Done. It stands in the clearing.' : locked ? `First: ${RR.CAMP_PROJECTS[p.needs].name}` : id === 'clear' ? 'Press E on each heap in the clearing.' : can.ok ? 'Everything is ready.' : 'Materials: foes, gathering, shops.');
  }
});
