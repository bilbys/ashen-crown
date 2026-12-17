// Hollow Sea extras (SANDS): the ash storm, the camp's safe zone, camp props, the lost wagon, the Fifth Grave and the mood of the place.
{
const HERE = 'hollow_sea';
const flags = () => RR.Cond.flags();

// A storm thick enough to hide in. Enemies of the desert see half as far in it (see entities/enemies_sands.js).
if (RR.Weather?.KINDS) {
  RR.Weather.KINDS.ashstorm = { ash: 1, fog: 0.95, gloom: 0.2, wind: 1 };
  RR.Weather.HEAVY?.add('ashstorm');
}
RR.SandsStorm = () => RR.Weather?.kind === 'ashstorm';

// Region origin in world pixels.
const origin = () => {
  const { layout, regionW: W, regionH: H } = RR.WORLD, cy = layout.findIndex((r) => r.includes(HERE));
  return cy < 0 ? null : { x: layout[cy].indexOf(HERE) * W * RR.TILE, y: cy * H * RR.TILE };
};
// Pixels around the camp fire that enemies will not enter. The Warden's bell, hung over the camp, pushes them further out.
const safeRadius = () => (flags().sands_bell_hung ? 13 : 9.5) * RR.TILE;

const lostWagon = (scene, o) => {
  const T = RR.TILE, x = o.x + 9.5 * T, y = o.y + 23 * T + 4;
  if (!scene.textures.exists('decor/hollow_sea/wagon')) return;
  const img = scene.add.image(x, y, 'decor/hollow_sea/wagon').setOrigin(0.5, 0.9).setDepth(y).setAngle(-14).setTint(0xb0a8a0);
  RR.Interact.add(scene, img, { label: 'Search the wagon', range: 30, enabled: () => RR.Quests?.state?.('sands_ledger') === 'active' && !flags().sands_ledger_found, onUse: () => {
    flags().sands_ledger_found = true;
    RR.Inventory.add('caravan_ledger', 1);
    RR.bus.emit('toast', { text: 'The last page is not about cargo', color: '#e8dcc0' });
    RR.Quests.evaluateAll();
    // the rear guard is still at its post
    [[-34, 18], [36, 14]].forEach(([dx, dy], i) => {
      if (!RR.openAt(scene, x + dx, y + dy)) return;
      RR.FX.burst(scene, x + dx, y + dy, 'fx/dust', { count: 10, speed: 40, life: 600 });
      RR.spawnEnemy(scene, 'sand_husk', x + dx, y + dy, { elite: i === 0 });
    });
  } });
};

// The Fifth Grave: opens once the region's four other secrets are found, and is not empty.
const OTHERS = ['sands_rib_cache', 'sands_bell_vault', 'sands_false_rock', 'sands_wine_cellar'];
RR.spawners.sands_cairn = (scene, s) => {
  const img = scene.add.image(s.x, s.y + 8, 'sands/cairn').setOrigin(0.5, 1).setDepth(s.y + 7), say = (t) => RR.worldMessage(scene, s.x, s.y - 18, t, '#a8fff0');
  RR.Lights?.add?.(scene, { x: s.x, y: s.y - 6 }, { radius: 26, color: 0x40e0c8, intensity: 0.5, flicker: 'magic' });
  RR.Interact.add(scene, img, { label: 'Read the cairn', range: 26, enabled: () => !flags().sands_fifth_open && !scene._matriarch, onUse: () => {
    const found = RR.Secrets.state().found, n = OTHERS.filter((id) => found[id]).length;
    if (n < 4) { say(`Five were buried. ${n} of the other four found`); return; }
    say('The fifth grave was never a grave');
    RR.FX.shake(scene, 0.006, 700);
    scene._matriarch = true;
    scene.time.delayedCall(900, () => {
      const p = [[0, 34], [26, 30], [-26, 30]].map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy })).find((q) => RR.openAt(scene, q.x, q.y)) || { x: s.x, y: s.y + 20 };
      const e = RR.spawnEnemy(scene, 'dune_matriarch', p.x, p.y, {});
      if (!e) { scene._matriarch = false; return; }
      e._fifth = s;
      const gone = e.onRemoved;
      e.onRemoved = () => { gone?.(); scene._matriarch = false; };
    });
  } });
  return img;
};
RR.bus.on('enemy:killed', ({ enemy, scene, x, y } = {}) => {
  if (!enemy?._fifth || !scene) return;
  flags().sands_fifth_open = true;
  RR.Secrets.reveal(scene, enemy._fifth);
  if (!RR.Loot.owned('dunestalker_gloves', scene)) RR.Loot.drop(scene, x, y, 'dunestalker_gloves');
});

RR.addWorldPlugin({
  name: 'hollow_sea',
  create(scene) {
    scene._matriarch = false;
    scene._sandsCamp = null;
    if (scene.scene.key !== 'World') return;
    const o = origin();
    if (!o) return;
    RR.spawnRegionProps?.(scene, HERE);
    scene._sandsCamp = { x: o.x + 35.5 * RR.TILE, y: o.y + 23.5 * RR.TILE, next: 0 };
    lostWagon(scene, o);
  },
  update(scene, time) {
    const c = scene._sandsCamp;
    if (!c || time < c.next || !scene.enemies) return;
    c.next = time + 250;
    if (scene.currentRegion && scene.currentRegion !== HERE) return;
    const r = safeRadius(), near = (x, y) => Phaser.Math.Distance.Between(x, y, c.x, c.y) < r;
    scene.enemies.getChildren().slice().forEach((e) => {
      if (e.ally || e.dead || e.boss || !e.home || !near(e.x, e.y)) return;
      if (e.state === 'windup') e.endWindup?.();
      e.target = null;
      if (near(e.home.x, e.home.y)) e.destroy(); else e.setState('return');
    });
  },
  shutdown(scene) { scene._sandsCamp = null; },
});

// Sound: guarded, the audio team may replace these.
const M = RR.Audio?.MOODS;
if (M) {
  if (!M.hollow_sea) M.hollow_sea = { notes: [61.74, 92.5, 123.47, 130.81], wave: 'triangle', cut: 420, drone: 0.05, wind: [900, 0.6, 0.15], crackle: 0, room: 0.3, events: [['bell', 0.01, { vol: 0.14, pitch: 0.5 }]] };
  if (!M.endless_crypt) M.endless_crypt = { notes: [46.25, 69.3, 92.5], wave: 'sawtooth', cut: 240, drone: 0.07, wind: [220, 2, 0.06], crackle: 0, room: 0.6, events: [['bell', 0.03, { vol: 0.22, pitch: 0.45 }], ['creak', 0.03, { vol: 0.2, pitch: 0.6 }]] };
  ['sands_pavilion', 'sands_bazaar', 'sands_resthouse'].forEach((id) => { if (!M[id] && M.interior) M[id] = { ...M.interior, wind: [700, 0.6, 0.05] }; });
}
}
