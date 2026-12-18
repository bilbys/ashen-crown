// Old Nettle's ritual and the Green Pit (v0.28). The quests are in src/data/quests_occult.js.
//   RR.Occult.circle(scene)  the green circle in her back room: a note, a wait until dark, or (occ_ritual, first step, at night)
//                            the ritual itself, which opens on the Green Pit
//   The Green Pit (dungeon occ_pit): a cave of black glass and green fire. Imps in the halls, Ozrath in the round court.
//   When he falls a circle burns on the floor of the court and takes you home, to Nettle's door.
(() => {
const GREEN = 0x50e040, TILE = () => RR.TILE;
const step = () => { const a = RR.Quests.S().active.occ_ritual; return a ? RR.QUEST_DEFS.occ_ritual.steps[a.step] : null; };
const night = () => ['night', 'dusk'].includes(RR.TimeOfDay.phaseAt(RR.TimeOfDay.t));

// ---------------------------------------------------------------- the Green Pit's map, drawn from rooms and halls
const W = 46, H = 40;
const PIT = { start: [8, 33], hall: [11, 18], court: [33, 13], courtR: 9 };
const build = () => {
  const g = Array.from({ length: H }, () => Array(W).fill('&'));
  const put = (x, y, c) => { if (y > 0 && y < H - 1 && x > 0 && x < W - 1) g[y][x] = c; };
  const room = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, '@'); };
  const disc = ([cx, cy], r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y * 1.15 <= r * r) put(cx + x, cy + y, '@'); };
  const hall = ([ax, ay], [bx, by]) => { // an L-shaped hall, three wide
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) for (let k = -1; k <= 1; k++) put(x, ay + k, '@');
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) for (let k = -1; k <= 1; k++) put(bx + k, y, '@');
  };
  room(4, 30, 13, 36);                              // where you arrive
  disc(PIT.hall, 6);                                // the hall of imps
  room(20, 27, 30, 34);                             // the burning gallery
  disc(PIT.court, PIT.courtR);                      // Ozrath's court
  hall(PIT.start, PIT.hall); hall([11, 24], [11, 18]);
  hall([13, 33], [20, 31]); hall([30, 30], [33, 22]);
  hall([17, 18], [24, 18]); hall([24, 18], [24, 13]); hall([24, 13], [26, 13]);
  // pillars of black glass in the court and the hall
  [[-4, -3], [4, -3], [-4, 4], [4, 4]].forEach(([dx, dy]) => put(PIT.court[0] + dx, PIT.court[1] + dy, '&'));
  [[-3, 0], [3, 0]].forEach(([dx, dy]) => put(PIT.hall[0] + dx, PIT.hall[1] + dy, '&'));
  put(PIT.start[0], PIT.start[1] + 2, '<');
  return g.map((r) => r.join('')).join('\n');
};
let MAP = null;
const FOES = [
  ...[[-3, -3], [3, -3], [0, 3], [-2, 2]].map(([dx, dy]) => ({ type: 'occ_imp', tx: PIT.hall[0] + dx, ty: PIT.hall[1] + dy })),
  ...[[22, 29], [27, 29], [25, 32], [29, 33]].map(([tx, ty], i) => ({ type: i % 2 ? 'occ_imp' : 'ash_wraith', tx, ty })),
  ...[[24, 16], [24, 20]].map(([tx, ty]) => ({ type: 'occ_imp', tx, ty })),
];
RR.dungeons.occ_pit = {
  name: 'The Green Pit', tier: 4, danger: 5, ambient: 'ember', darkness: 0.5, grade: { gain: [0.92, 1.08, 0.92], sat: 0.9 },
  exit: { region: 'hollowmere', x: 4, y: 27 }, // Nettle's door
  get map() { return MAP || (MAP = build()); },
};

RR.Occult = {
  PIT,
  // The circle in the back room.
  circle(scene) {
    const st = step();
    if (!st || st.flag !== 'occ_opened') {
      const note = RR.Cond.flags().occ_done ? 'Scrubbed half away. The boards are still warm.' : 'A circle of green paint, five points and a ring. It is warm to the touch.';
      RR.bus.emit('toast', { text: note });
      return;
    }
    if (!night()) return this.wait(scene);
    this.ritual(scene);
  },
  // Daytime: you sit by Nettle's fire until dark.
  wait(scene) {
    const cam = scene.cameras.main;
    RR.Interact.locked = true;
    cam.fadeOut(600, 0, 0, 0);
    cam.once('camerafadeoutcomplete', () => {
      RR.TimeOfDay.set(0.84);
      RR.bus.emit('toast', { text: 'The circle sleeps while the sun is up. You wait by Nettle\'s fire until dark.' });
      cam.fadeIn(700, 0, 0, 0);
      RR.Interact.locked = false;
    });
  },
  // The ritual: you stand in the middle, Nettle reads, the circle wakes and opens.
  ritual(scene) {
    const p = scene.player, img = scene.children.list.find((o) => o.texture?.key === 'interior/extra/rune_circle');
    const cx = img ? img.x : p.x, cy = img ? img.y : p.y, cam = scene.cameras.main;
    RR.Interact.locked = true;
    p.held = true; p.setVelocity(0, 0);
    scene.tweens.add({ targets: p, x: cx, y: cy + 2, duration: 500 });
    const portal = scene.add.sprite(cx, cy, 'occult/portal', 0).setDepth(cy - 20).setScale(0.3).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    if (scene.anims.exists('occult/portal')) portal.play('occult/portal');
    const light = RR.Lights?.add?.(scene, { x: cx, y: cy }, { radius: 40, color: GREEN, intensity: 0.6, flicker: 'magic' });
    const words = ['Agathe\'s door, I open you.', 'Salt for the lid. Tallow for the dark.', 'Breath of the twice-born...', 'OZRATH. Come and be answered.'];
    words.forEach((w, i) => scene.time.delayedCall(400 + i * 1100, () => {
      const witch = (scene.npcs || []).find((n) => n.npcId === 'witch' || n.id === 'witch');
      RR.FX.callout(scene, witch ? witch.x : cx - 40, (witch ? witch.y : cy) - 26, w, i === 3 ? GREEN : 0xd8e8c8);
      RR.Audio?.play?.(i === 3 ? 'boss_intro' : 'page_turn', { vol: 0.5 });
    }));
    scene.tweens.add({ targets: portal, alpha: 1, scale: 1.1, duration: 4200, ease: 'Sine.easeIn' });
    scene.time.delayedCall(4300, () => {
      RR.FX.shake(scene, 0.012, 700);
      RR.FX.screenFlash(scene, GREEN, 0.5, 600);
      RR.Cond.flags().occ_opened = true;
      RR.Quests.evaluateAll();
      RR.Interact.locked = false;
      p.held = false;
      cam.fadeOut(700, 10, 40, 14);
      cam.once('camerafadeoutcomplete', () => scene.scene.start('Dungeon', { id: 'occ_pit' }));
    });
  },

  // In the pit: the foes, Ozrath, the cold pentagram on the court floor, and the way home once he is dead.
  create(scene) {
    if (scene.dungeonId !== 'occ_pit') return;
    const T = TILE(), [cx, cy] = PIT.court, px = (cx + 0.5) * T, py = (cy + 0.5) * T;
    scene.add.image(px, py, 'occult/pentagram').setDepth(1).setScale(1.6).setAlpha(0.85); // on the floor, under everyone
    RR.Lights?.add?.(scene, { x: px, y: py }, { radius: 120, color: GREEN, intensity: 0.7, flicker: 'magic' });
    FOES.forEach((f) => RR.spawnEnemy(scene, f.type, (f.tx + 0.5) * T, (f.ty + 0.5) * T));
    const dead = RR.state.world?.bossesKilled?.occ_ozrath;
    if (!dead) RR.spawnEnemy(scene, 'occ_ozrath', px, py - 20);
    else this.home(scene);
    scene._occOff = (e = {}) => { if (e.killed && e.enemy?.type === 'occ_ozrath' && e.enemy.scene === scene) scene.time.delayedCall(1800, () => this.home(scene)); };
    RR.bus.on('boss:end', scene._occOff);
  },
  // the circle that takes you home
  home(scene) {
    if (scene._occHome || !scene.sys.isActive()) return;
    const T = TILE(), [cx, cy] = PIT.court, x = (cx + 0.5) * T, y = (cy + 0.5) * T + 30;
    const ring = scene.add.sprite(x, y, 'occult/portal', 0).setDepth(y - 30).setScale(0.8).setBlendMode(Phaser.BlendModes.ADD);
    if (scene.anims.exists('occult/portal')) ring.play('occult/portal');
    scene._occHome = ring;
    RR.Interact.add(scene, ring, { label: 'Step into the circle', range: 30, onUse: () => scene.leaveDungeon() });
    RR.bus.emit('toast', { text: 'A circle of green fire burns on the floor of the court. It leads home.' });
  },
  shutdown(scene) { if (scene._occOff) RR.bus.off('boss:end', scene._occOff); scene._occOff = null; scene._occHome = null; },
};
Object.assign(RR.ANIM_FPS, { 'occult/portal': 8 });
Object.assign(RR.STRIPS, { 'occult/portal': 4 });
RR.addWorldPlugin({ name: 'occult', create: (s) => RR.Occult.create(s), shutdown: (s) => RR.Occult.shutdown(s) });
})();
