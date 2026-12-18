// The admin menu: a trainer-style list at the left of the running game (the world does not pause).
// F8 or ` opens it. Arrow keys (or numpad 8 2 4 6) move and change values, Enter (numpad 5) picks, Backspace (numpad 0) goes back.
// The mouse works too. While it is open the arrow keys do not walk and clicks on it do not swing (src/entities/player.js).
// Row: {label, sub: () => rows} | {label, run} | {label, cheat} (on/off) | {label, cheat, values, show} | {label, value, change}
//   `color` and `hint` (or a function) are optional.
RR.ModMenu = RR.registerScene(class ModMenu extends Phaser.Scene {
  constructor() { super('ModMenu'); }

  create() {
    this.X = 8; this.Y = 48; this.W = 164; this.ROW = 12; this.SHOW = 10;
    this.box = this.add.container(this.X, this.Y).setVisible(false);
    this.path = [];
    this.repeat = null;
    RR.Admin.open = false;
    this.input.keyboard.on('keydown', (e) => this.onKey(e));
    this.input.on('wheel', (p, over, dx, dy) => { if (RR.Admin.open && this.over(p)) this.move(Math.sign(dy)); });
    this.events.once('shutdown', () => { RR.Admin.open = false; });
    // testing aids: the info line (top centre) and a middle click that moves you to the cursor
    this.info = RR.UIKit.text(this, RR.VIEW_W / 2, 3, '', { font: 'small', color: RR.UIKit.colors.bone, fx: 'outline', align: 'center' }).setVisible(false);
    this.input.on('pointerdown', (ptr) => {
      const s = RR.UIKit.gameScene(), p = s?.player;
      if (!RR.Admin.c('clickTp') || !ptr.middleButtonDown() || !p?.active || RR.UIKit.stack.length) return;
      const w = s.cameras.main.getWorldPoint(ptr.x, ptr.y);
      p.body.reset(w.x, w.y);
    });
  }

  over(p) {
    const x = p.x - this.X, y = p.y - this.Y;
    return x >= 0 && y >= 0 && x <= this.W && y <= (this.H || 0);
  }

  // ------------------------------------------------------------ what is in it
  root() {
    const A = RR.Admin, act = A.act;
    return [
      { label: 'Player', sub: () => this.playerRows() },
      { label: 'Combat', sub: () => this.combatRows() },
      { label: 'Items', sub: () => this.itemRows() },
      { label: 'Gold and levels', sub: () => [
        ...[100, 1000, 10000].map((n) => ({ label: `Add ${n} gold`, run: () => RR.Inventory.addGold(n) })),
        { label: 'Gain a level', run: () => act.levels(1), hint: () => `You are level ${RR.Progress.level}` },
      { label: 'Forget every skill', run: () => act.forgetSkills(), hint: 'Free, anywhere: all points back' },
        { label: 'Gain five levels', run: () => act.levels(5), hint: () => `You are level ${RR.Progress.level}` },
        { label: 'Highest level', run: () => act.levels(999), hint: () => `You are level ${RR.Progress.level}` },
      ] },
      { label: 'Travel', sub: () => this.travelRows() },
      { label: 'Story and lands', sub: () => this.storyRows() },
      { label: 'Quests', sub: () => this.questRows() },
      { label: 'Events and bounties', sub: () => this.eventRows() },
      { label: 'Camp', sub: () => this.campRows() },
      { label: 'Testing', sub: () => this.testRows() },
      { label: 'Difficulty', sub: () => Object.entries(RR.DIFFICULTIES).map(([id, d]) => ({ label: `${d.name} (${d.tag})`, run: () => { RR.Difficulty.set(id); A.say(`Difficulty: ${d.name}. Foes made from now on use it`); }, hint: () => (RR.Difficulty.id === id ? 'Now' : '') })) },
      { label: 'Spawn a foe', sub: () => Object.entries(RR.ENEMY_TYPES).filter(([, d]) => !d.boss && d.name).map(([id, d]) => ({ label: d.name, run: () => act.spawn(id) })).sort((a, b) => (a.label < b.label ? -1 : 1)) },
      { label: 'Spawn a boss', sub: () => Object.entries(RR.ENEMY_TYPES).filter(([, d]) => d.boss && d.name).map(([id, d]) => ({ label: d.name, run: () => act.spawnBoss(id), hint: 'Next to you' })).sort((a, b) => (a.label < b.label ? -1 : 1)) },
      { label: 'World', sub: () => this.worldRows() },
      { label: 'Companions', sub: () => [
        ...Object.entries(RR.COMPANIONS || {}).map(([id, d]) => ({ label: d.name, run: () => RR.Companions.recruit(id), hint: 'Joins you now' })),
        { label: 'Walk alone', run: () => RR.Companions.dismiss() },
      ] },
      { label: 'Turn every cheat off', run: () => { A.cheats = { ...A.DEFAULTS }; } },
    ];
  }

  playerRows() {
    return [
      { label: 'God mode', cheat: 'god', hint: 'Nothing can hurt you' },
      { label: 'Endless stamina', cheat: 'stamina' },
      { label: 'Endless rolls', cheat: 'rolls', hint: 'Rolling never has to recover' },
      { label: 'Endless mana', cheat: 'mana', hint: 'Spells cost nothing and never cool down' },
      { label: 'Endless satchel', cheat: 'infinite', hint: 'The satchel grows a row whenever it is full' },
      { label: 'Move speed', cheat: 'speed', values: [1, 1.5, 2, 3], show: (v) => `x${v}` },
      { label: 'Walk through walls', cheat: 'ghost' },
      { label: 'Unseen by foes', cheat: 'unseen' },
      { label: 'Heal fully', run: () => RR.Admin.act.heal() },
    ];
  }

  combatRows() {
    return [
      { label: 'One-hit kills', cheat: 'oneHit', hint: 'Bosses take a few hits' },
      { label: 'Damage', cheat: 'damage', values: [1, 2, 5, 10, 50], show: (v) => `x${v}` },
      { label: 'Freeze foes', cheat: 'freeze' },
      { label: 'Slay all nearby', run: () => RR.Admin.say(`Slain: ${RR.Admin.act.killNear()}`), hint: 'Not bosses' },
    ];
  }

  itemRows() {
    const all = Object.values(RR.ITEMS), order = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    const list = (is, qty = 1) => () => all.filter(is).sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity) || (a.name < b.name ? -1 : 1))
      .map((it) => ({ label: it.name, color: RR.UIKit.rarity(it.rarity).color, run: () => RR.Admin.act.give(it.id, Math.min(qty, RR.Inventory.stackMax(it.id))), hint: qty > 1 && it.stack > 1 ? `Gives ${qty}` : undefined }));
    const of = (type) => (it) => it.type === type && !it.recipe;
    return [
      { label: 'Legendary blades', sub: list((it) => it.type === 'weapon' && it.legendary) },
      { label: 'Weapons', sub: list((it) => it.type === 'weapon' && !it.legendary) },
      { label: 'Shields, lanterns and bows', sub: list(of('offhand')) },
      { label: 'Legendary bows (off hand)', sub: list((it) => it.offhand === 'bow') },
      { label: 'Daggers (two for dual wielding)', sub: list((it) => it.class === 'dagger') },
      { label: 'Helms', sub: list(of('helm')) }, { label: 'Armor', sub: list(of('chest')) },
      { label: 'Gloves', sub: list(of('gloves')) }, { label: 'Boots', sub: list(of('boots')) },
      { label: 'Rings', sub: list(of('ring')) }, { label: 'Relics', sub: list(of('relic')) },
      { label: 'Potions and food', sub: list(of('consumable'), 5) }, { label: 'Materials', sub: list(of('material'), 10) },
      { label: 'Recipes', sub: list((it) => !!it.recipe) }, { label: 'Keys and story items', sub: list(of('key')) },
    ];
  }

  travelRows() {
    const fires = RR.Travel.all(), act = RR.Admin.act;
    return [
      { label: 'Regions', sub: () => RR.WORLD.layout.flat().filter(Boolean).map((id) => ({ id, fire: fires.find((f) => f.region === id && f.scene === 'World') }))
        .filter((r) => r.fire).map((r) => ({ label: RR.regions[r.id].name, run: () => act.toFire(r.fire), hint: r.fire.name })) },
      { label: 'Bonfires', sub: () => fires.map((f) => ({ label: f.name, run: () => act.toFire(f), hint: f.sub })) },
      { label: 'Hollowmere places', sub: () => (RR.regions.hollowmere.places || []).map((pl) => ({ label: pl.name, run: () => act.toPlace('hollowmere', pl) })), hint: 'Lantern Square, Lower Hollowmere...' },
      { label: 'Dungeons', sub: () => Object.entries(RR.dungeons).map(([id, d]) => ({ label: d.name || id, run: () => act.toDungeon(id) })) },
    ];
  }

  worldRows() {
    const T = RR.TimeOfDay, act = RR.Admin.act, at = { Dawn: 0.26, Day: 0.5, Dusk: 0.75, Night: 0.05 };
    const set = (t) => { if (RR.Admin.cheats.holdTime) RR.Admin.heldTime = t; T.set(t); };
    const names = Object.keys(at), now = () => names.find((n) => n.toLowerCase() === T.phase) || 'Day';
    return [
      { label: 'Time', value: now, change: (d) => set(at[names[(names.indexOf(now()) + d + names.length) % names.length]]) },
      { label: 'Stop the clock', cheat: 'holdTime' },
      { label: 'Skip a quest step', run: () => act.skipStep(), hint: () => RR.Quests.current()?.title || 'No quest is tracked' },
      { label: 'Reveal the map', run: () => { act.revealMap(); RR.Admin.say('The whole map is revealed'); } },
      { label: 'Light every bonfire', run: () => { act.lightFires(); RR.Admin.say('You can travel to every bonfire'); } },
      { label: 'Save the game', run: () => RR.Save.save() },
    ];
  }

  storyRows() {
    const act = RR.Admin.act;
    return [
      { label: 'Open the Underworld', run: () => act.story(1), hint: 'As if Act IV were over' },
      { label: 'Break every soul chain', run: () => act.chains() },
      { label: 'Open the Empyrean', run: () => act.story(2), hint: 'As if Vael were dead' },
      { label: 'Light every sky beacon', run: () => act.story(3) },
      { label: 'Underworld lands', sub: () => ['uw_shelf', 'uw_orchard', 'uw_sun'].map((id) => ({ label: RR.dungeons[id].name, run: () => act.toDungeon(id) })) },
      { label: 'Sky lands', sub: () => ['sky_isles', 'sky_citadel', 'sky_throne'].map((id) => ({ label: RR.dungeons[id].name, run: () => act.toDungeon(id) })) },
      { label: 'Nettle: ready the ritual', run: () => act.occult(), hint: 'Her first two quests done, the ritual started, night' },
      { label: 'The Green Pit', run: () => act.toDungeon('occ_pit'), hint: 'Ozrath\'s realm' },
    ];
  }

  questRows() {
    const Q = RR.Quests, act = RR.Admin.act, name = (id) => `${Q.def(id).main ? '★ ' : ''}${Q.def(id).title}`;
    const sorted = (ids) => ids.sort((a, b) => (Q.def(a).act || 9) - (Q.def(b).act || 9) || (name(a) < name(b) ? -1 : 1));
    return [
      { label: 'Skip a step', run: () => act.skipStep(), hint: () => Q.current()?.title || 'No quest is tracked' },
      { label: 'Finish the tracked quest', run: () => { const id = Q.current()?.id; if (id) act.finishQuest(id); }, hint: () => Q.current()?.title || 'No quest is tracked' },
      { label: 'Finish a running quest', sub: () => sorted(Object.keys(Q.S().active)).map((id) => ({ label: name(id), run: () => act.finishQuest(id), hint: 'Every step, then the reward' })) },
      { label: 'Start a quest', sub: () => sorted(Object.keys(RR.QUEST_DEFS).filter((id) => !Q.S().done[id] && !Q.S().active[id])).map((id) => ({ label: name(id), run: () => { Q.start(id); RR.Admin.say(`Started: ${Q.def(id).title}`); } })) },
    ];
  }

  eventRows() {
    const act = RR.Admin.act, ev = RR.WORLD_EVENTS || {};
    return [
      ...Object.entries(ev).map(([id, d]) => ({ label: `Start: ${d.name || id}`, run: () => act.event(id), hint: () => (RR.WorldEvents.is(id) ? 'Happening now' : 'Outdoors only') })),
      { label: 'End the event', run: () => RR.WorldEvents.end() },
      { label: 'Post new bounties', run: () => act.bountiesNew() },
      { label: 'Fill every bounty', run: () => act.bountiesFill(), hint: 'Claim them at the board' },
    ];
  }

  campRows() {
    const act = RR.Admin.act;
    return [
      { label: 'Go to the camp', run: () => act.toCamp(), hint: 'Outdoors only' },
      { label: 'Build everything', run: () => act.campAll(), hint: 'Shows when you next enter' },
      { label: 'Back to a ruin', run: () => act.campReset() },
      { label: 'Give the trophies', run: () => act.trophies() },
      { label: 'Herbs ready to pick', run: () => { RR.Camp.S().gardenAt = 0; RR.Admin.say('The garden is ready'); } },
    ];
  }

  testRows() {
    const act = RR.Admin.act;
    return [
      { label: 'Show hitboxes', cheat: 'hitboxes', hint: 'Bodies and the walls they hit' },
      { label: 'Info line', cheat: 'info', hint: 'FPS, place, tile, foes (top of the screen)' },
      { label: 'Middle click moves you', cheat: 'clickTp', hint: 'Middle mouse button: go to the cursor' },
      { label: 'Copy my position', run: () => act.copyPos(), hint: 'For bug reports' },
      { label: 'Show the key guide', run: () => { RR.UIKit.stack.slice().reverse().forEach((s) => RR.closeScreen(s)); setTimeout(() => RR.KeyGuide.show(), 120); }, hint: 'The popup from leaving the Last Lantern' },
      { label: 'Key guide shows again', run: () => { RR.ns('tips', {}).keys = false; }, hint: 'Next time you leave the tavern' },
      { label: 'Reload this area', run: () => act.reload(), hint: 'Same spot, fresh map' },
      { label: 'Error log', sub: () => (RR.Admin.errors.length ? RR.Admin.errors.map((e) => ({ label: `${e.at} ${e.text}`, color: RR.UIKit.colors.danger, hint: e.text.slice(0, 120), run: () => { try { navigator.clipboard.writeText(e.text); } catch (x) { /* blocked */ } RR.Admin.say('Copied the error'); } })) : [{ label: 'No errors so far', run: () => {} }]), hint: () => `${RR.Admin.errors.length} logged` },
      { label: 'Clear the error log', run: () => { RR.Admin.errors.length = 0; } },
    ];
  }

  // ------------------------------------------------------------ open, close, move
  ready() { const s = RR.UIKit.gameScene(); return RR.Admin.on && !RR.UIKit.stack.length && !!s?.player && s.sys.isActive(); }
  toggle(on = !RR.Admin.open) {
    if (on && !this.ready()) return;
    RR.Admin.open = on;
    this.box.setVisible(on);
    this.ageKey = null;
    RR.bus.emit('ui:click');
    if (!on) { RR.UIKit.setCursor('default'); return; }
    this.scene.bringToTop();
    if (!this.path.length) this.path = [{ title: 'Admin menu', rows: this.root(), sel: 0 }];
    this.draw();
  }
  get page() { return this.path[this.path.length - 1]; }
  back() {
    if (this.path.length > 1) { this.path.pop(); RR.bus.emit('ui:click'); this.draw(); } else this.toggle(false);
  }
  move(d) {
    const p = this.page;
    if (!d || !p.rows.length) return;
    p.sel = (p.sel + d + p.rows.length) % p.rows.length;
    RR.bus.emit('ui:hover');
    this.draw();
  }
  // dir: -1 / 1 change a value; 0 = Enter
  use(dir = 0) {
    const r = this.page.rows[this.page.sel], c = RR.Admin.cheats;
    if (!r) return;
    if (r.sub) { if (dir) return; this.path.push({ title: r.label, rows: r.sub(), sel: 0 }); }
    else if (r.change) r.change(dir || 1);
    else if (r.values) c[r.cheat] = r.values[(r.values.indexOf(c[r.cheat]) + (dir || 1) + r.values.length) % r.values.length];
    else if (r.cheat) { c[r.cheat] = !c[r.cheat]; if (r.cheat === 'infinite' && !c.infinite) RR.Admin.act.shrinkBag?.(); }
    else if (dir) return;
    else r.run();
    RR.bus.emit('ui:click');
    this.draw();
  }

  onKey(e) {
    const k = e.code;
    if (k === 'F8' || k === 'Backquote') { e.preventDefault(); if (!e.repeat) this.toggle(); return; }
    if (!RR.Admin.open || RR.UIKit.stack.length) return;
    const act = { ArrowUp: () => this.move(-1), Numpad8: () => this.move(-1), ArrowDown: () => this.move(1), Numpad2: () => this.move(1),
      ArrowLeft: () => this.use(-1), Numpad4: () => this.use(-1), ArrowRight: () => this.use(1), Numpad6: () => this.use(1),
      Enter: () => this.use(), NumpadEnter: () => this.use(), Numpad5: () => this.use(), Backspace: () => this.back(), Numpad0: () => this.back() }[k];
    if (!act) return;
    e.preventDefault();
    if (e.repeat && !/Up|Down|8|2/.test(k)) return; // a held Enter must not hand out a hundred swords
    act();
  }

  update(time) {
    if (!RR.Admin.on) { RR.Admin.open = false; this.scene.stop(); return; }
    const s = RR.UIKit.gameScene(), p = s?.player;
    this.info.setVisible(!!(RR.Admin.c('info') && p));
    if (this.info.visible && time > (this.infoAt || 0)) {
      this.infoAt = time + 250;
      const T = RR.TILE, where = s.scene.key === 'World' ? RR.regionAt(p.x, p.y) || 'wild' : s.dungeonId || s.interiorId || s.scene.key;
      const foes = s.enemies?.getChildren().filter((e) => e.active && !e.dead && !e.ally).length || 0;
      this.info.setText(`${Math.round(this.game.loop.actualFps)} FPS  ${where}  tile ${Math.floor(p.x / T)},${Math.floor(p.y / T)}  ${foes} foes  ${p.state}`);
    }
    const show = RR.Admin.open && this.ready();
    if (RR.Admin.open && !RR.UIKit.gameScene()) this.toggle(false); // back on the title screen
    else if (this.box.visible !== show) { this.box.setVisible(show); if (show) this.draw(); }
    const hint = show && this.hintOf(this.page.rows[this.page.sel]);
    if (show && this.hintT && this.hintT.text !== hint) this.hintT.setText(hint);
  }
  hintOf(r) { const h = typeof r?.hint === 'function' ? r.hint() : r?.hint; return h || ''; }

  // ------------------------------------------------------------ drawing: banner, title bar, rows, hint
  draw() {
    const K = RR.UIKit, C = K.colors, W = this.W, R = this.ROW, p = this.page, c = this.box;
    const n = Math.min(this.SHOW, p.rows.length), top = Math.max(0, Math.min(p.sel - Math.floor(n / 2), p.rows.length - n));
    c.removeAll(true);
    const g = this.add.graphics(); c.add(g);
    const y0 = 36, foot = y0 + n * R;
    this.H = foot + 12;
    g.fillStyle(C.ink, 1).fillRect(-1, -1, W + 2, this.H + 2);
    for (let y = 0; y < 24; y++) g.fillStyle(Phaser.Display.Color.GetColor(96 - y * 2, 14, 18 + (y >> 1)), 1).fillRect(0, y, W, 1);
    g.fillStyle(C.gold, 1).fillRect(0, 23, W, 1).fillStyle(0x07060a, 1).fillRect(0, 24, W, 12);
    g.fillStyle(0x141018, 0.94).fillRect(0, y0, W, n * R).fillStyle(0x07060a, 1).fillRect(0, foot, W, 12).fillStyle(C.goldDark, 1).fillRect(0, foot, W, 1);
    c.add(this.add.image(13, 12, 'admin/seal'));
    c.add(K.text(this, 25, 5, 'ASHEN ADMIN', { font: 'title', color: C.goldHi }));
    c.add(K.text(this, 5, 27, p.title.toUpperCase(), { font: 'small', color: C.gold }));
    c.add(K.text(this, W - 5, 27, `${p.rows.length ? p.sel + 1 : 0} / ${p.rows.length}`, { font: 'small', color: C.gold, align: 'right' }));
    for (let i = 0; i < n; i++) {
      const k = top + i, r = p.rows[k], y = y0 + i * R, on = k === p.sel, ink = { fx: 'none', color: C.ink };
      if (on) g.fillStyle(C.bone, 1).fillRect(0, y, W, R);
      let label = r.label;
      const room = W - (r.cheat || r.value || r.sub ? 52 : 10);
      while (K.textWidth(this, label) > room && label.length > 4) label = `${label.replace(/\.+$/, '').slice(0, -1)}..`;
      c.add(K.text(this, 5, y + 2, label, on ? ink : { color: r.color || C.bone }));
      const v = r.sub ? '→' : r.values ? r.show(RR.Admin.cheats[r.cheat]) : r.value ? r.value() : null;
      if (v) c.add(K.text(this, W - 5, y + 2, on && !r.sub ? `← ${v} →` : v, { ...(on ? ink : { color: C.boneDim }), align: 'right' }));
      else if (r.cheat) {
        g.fillStyle(on ? C.ink : C.ironHi, 1).fillRect(W - 14, y + 2, 8, 8).fillStyle(on ? C.bone : 0x141018, 1).fillRect(W - 13, y + 3, 6, 6);
        if (RR.Admin.cheats[r.cheat]) g.fillStyle(on ? 0xa3201c : C.goldHi, 1).fillRect(W - 12, y + 4, 4, 4);
      }
      const z = this.add.zone(0, y, W, R).setOrigin(0).setInteractive();
      z.on('pointermove', () => { if (RR.Admin.open && p.sel !== k) { p.sel = k; this.draw(); } });
      z.on('pointerdown', (ptr) => { if (!RR.Admin.open) return; p.sel = k; if (ptr.rightButtonDown()) this.back(); else this.use(); });
      c.add(z);
    }
    this.hintT = K.text(this, 5, foot + 4, this.hintOf(p.rows[p.sel]), { font: 'small', color: C.muted });
    c.add(this.hintT);
  }
});
