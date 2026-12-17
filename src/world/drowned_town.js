// The Drowned City beyond its map (DROWNED): eaves over the sea, Saltrest's safe water, the three silent city bells, the wreck's
// strongbox, the great bell of the belfry, Ninthbell's altar, and the moods.
{
const HERE = 'drowned_city', T = 16, SEA = 0x40e0c8;
const flags = () => RR.Cond.flags();
const say = (scene, at, text, color = '#a8fff0') => RR.worldMessage(scene, at.x, at.y - 26, text, color);
const setFlag = (k) => { flags()[k] = true; RR.Quests?.evaluateAll?.(); RR.Save?.requestSave?.(); };

// ---------------------------------------------------------------- eaves: the south edge of every platform, over the water below it
const EAVES = { dr_roof: 0, dr_plank: 1, dr_rubble: 2, cobble: 2 };
const eaves = (scene, o) => {
  const { regionW: W, regionH: H } = RR.WORLD, rows = scene.world.rows, key = 'drowned_eaves', name = (x, y) => RR.LEGEND[rows[y]?.[x]]?.tile;
  if (!scene.textures.exists('drowned/eaves')) return;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, W * T, H * T), ctx = tex.getContext(), src = scene.textures.get('drowned/eaves').getSourceImage();
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) {
    const here = name(o.tx + x, o.ty + y), f = EAVES[name(o.tx + x, o.ty + y - 1)], h = here === 'surf' ? 6 : T;
    if ((here === 'sea' || here === 'surf') && f !== undefined) ctx.drawImage(src, f * T, 0, T, h, x * T, y * T, T, h);
  }
  tex.refresh();
  const img = scene.add.image(o.tx * T, o.ty * T, key).setOrigin(0).setDepth(0.95);
  img.noShadow = true;
};

// ---------------------------------------------------------------- the silent bells: ringing one wakes what is under it
const BELLS = ['belfry', 'causeway', 'reef'];
const AMBUSH = [['bell_thrall', 'drowned_sailor', 'drowned_sailor'], ['chorister', 'bell_thrall', 'bell_thrall'], ['anchor_husk', 'chorister', 'drowned_sailor']];
const AROUND = [[0, 2], [2, 1], [-2, 1], [2, 0], [-2, 0], [0, -2], [1, 2], [-1, 2], [3, 1], [-3, 1], [0, 3], [1, -2]];
const rung = () => BELLS.filter((b) => flags()[`dr_rung_${b}`]).length;
RR.CityBells = { count: rung, need: BELLS.length };
RR.spawners.dr_city_bell = (scene, s) => {
  const lx = s.tx - RR.regionOrigin(HERE).tx, id = lx < 16 ? 'belfry' : lx < 34 ? 'causeway' : 'reef', done = () => !!flags()[`dr_rung_${id}`];
  const spr = scene.add.image(s.x, s.y + 8, 'drowned/tide_bell').setOrigin(0.5, 1).setDepth(s.y + 8);
  const light = RR.Lights.add(scene, { x: s.x, y: s.y - 12 }, { radius: 44, color: SEA, intensity: done() ? 0.8 : 0.15, flicker: 'magic' });
  RR.Interact.add(scene, spr, { label: 'Ring the silent bell', range: 32, enabled: () => !done() && !scene._cityBell, onUse: () => {
    scene._cityBell = true;
    RR.Audio?.play?.('bell', { vol: 0.6, pitch: 0.7 });
    RR.FX.ring(scene, s.x, s.y - 10, { r0: 4, r1: 120, color: SEA, ms: 900 });
    RR.FX.shake(scene, 0.004, 400);
    const left = new Set(), n = rung();
    const finish = () => {
      scene._cityBell = false;
      light.set({ intensity: 0.8 });
      setFlag(`dr_rung_${id}`);
      const k = rung();
      if (k === BELLS.length) setFlag('dr_bells_rung');
      say(scene, s, k < BELLS.length ? `It answers now. ${k} of 3 city bells ring` : 'Eight bells had voices. The ninth is listening');
    };
    const spots = AROUND.map(([x, y]) => ({ x: s.x + x * T, y: s.y + y * T })).filter((q) => RR.openAt(scene, q.x, q.y));
    AMBUSH[n].forEach((type, i) => {
      const q = spots[i % Math.max(1, spots.length)];
      if (!q) return;
      RR.playOnce(scene, 'drowned/geyser', q.x, q.y - 10, { fps: 9, depth: q.y + 2 });
      const e = RR.spawnEnemy(scene, type, q.x, q.y, { elite: n === 2 && i === 0 });
      if (e) { e.target = scene.player; e.setState('chase'); left.add(e); }
    });
    if (!left.size) { finish(); return; }
    say(scene, s, 'Something heard it');
    // the bell is won when they are gone; walking far away or dying loses it, and then it can be rung again
    const tick = scene.time.addEvent({ delay: 300, loop: true, callback: () => {
      left.forEach((e) => { if (!e.active || e.dead) left.delete(e); });
      const p = scene.player, lost = !p || p.state === 'dead' || Math.hypot(p.x - s.x, p.y - s.y) > 300;
      if (left.size && !lost) return;
      tick.remove();
      if (!lost) { finish(); return; }
      left.forEach((e) => e.destroy());
      scene._cityBell = false;
    } });
  } });
  return spr;
};
RR.SPAWN_SPRITES.dr_city_bell = 'drowned/tide_bell';

// ---------------------------------------------------------------- the strongbox on the reef (quest dr_wreck)
const strongbox = (scene, o) => {
  const x = (o.tx + 41.5) * T, y = (o.ty + 26) * T;
  const img = scene.add.image(x, y, 'interior/extra/sea_chest').setOrigin(0.5, 1).setDepth(y - 2);
  RR.Interact.add(scene, img, { label: 'Open the strongbox', range: 28, enabled: () => RR.Quests?.state?.('dr_wreck') === 'active' && !flags().dr_wreck_opened, onUse: () => {
    if (RR.Inventory.room('wreck_papers') < 1) { say(scene, { x, y }, 'Your satchel is full', '#d8a080'); return; }
    RR.Inventory.add('wreck_papers', 1);
    setFlag('dr_wreck_opened');
    say(scene, { x, y }, 'A wrecker\'s accounts, signed T. Reave');
  } });
};

// ---------------------------------------------------------------- the great bell in the belfry (quest dr_silent_bell)
const greatBell = (scene) => {
  const x = 6.5 * T, y = 7 * T;
  const img = scene.add.image(x, y, 'drowned/tide_bell').setOrigin(0.5, 1).setDepth(y).setScale(1.6);
  const foot = scene.add.zone(x, y - 5, 34, 10);
  scene.physics.add.existing(foot, true);
  scene.time.delayedCall(0, () => { if (scene.player?.body) scene.physics.add.collider(scene.player, foot); });
  RR.Lights.add(scene, { x, y: y - 24 }, { radius: 60, color: SEA, intensity: 0.6, flicker: 'magic' });
  RR.Interact.add(scene, img, { label: 'Look inside the bell', range: 40, onUse: () => {
    if (RR.Quests?.state?.('dr_silent_bell') === 'active' && !flags().dr_belfry_searched) {
      setFlag('dr_belfry_searched');
      say(scene, { x, y: y - 20 }, 'A name is scratched in the bronze: ANNEKE MARSH');
    } else say(scene, { x, y: y - 20 }, flags().dr_bell_cut ? 'The rope is cut clean through' : flags().dr_bell_kept ? 'The rope is new. Somebody rings it well' : 'The rope is wet. It should not be wet up here');
  } });
};

// ---------------------------------------------------------------- Ninthbell's altar: the Queen must be dead and the city's bells must ring
const ID = 'ninthbell';
if (RR.ASSETS && !RR.ASSETS[`items/swords/${ID}`]) RR.ASSETS[`items/swords/${ID}`] = RR.ASSETS[`drowned/${ID}`];
RR.spawners.dr_altar = (scene, s) => {
  const by = s.y + 8, spr = scene.add.image(s.x, by, 'drowned/altar').setOrigin(0.5, 1).setDepth(by);
  const taken = () => !!(RR.worldState().legendariesTaken?.[ID] || RR.Inventory?.has?.(ID));
  const queen = () => !!RR.worldState().bossesKilled?.drowned_queen, ready = () => queen() && rung() >= BELLS.length;
  let sword = null;
  const dress = () => {
    sword?.destroy(); sword = null;
    if (taken() || !spr.active) return;
    sword = scene.add.image(s.x, by - 26, `items/swords/${ID}`).setRotation(Math.PI * 0.75).setDepth(by + 1).setAlpha(ready() ? 1 : 0.45);
    scene.tweens.add({ targets: sword, y: by - 29, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  };
  dress();
  RR.Lights.add(scene, { x: s.x, y: by - 16 }, { radius: 66, color: SEA, intensity: 0.9, flicker: 'magic' });
  RR.Interact.add(scene, spr, {
    range: 36, enabled: () => !taken(),
    label: () => (ready() ? 'Take Ninthbell' : 'Listen to the altar'),
    onUse: () => {
      if (!queen()) { say(scene, s, 'It will not ring while the Queen reigns'); return; }
      if (!ready()) { say(scene, s, `It waits for the bells of the city: ${rung()} of 3 ring`); return; }
      if (RR.Inventory?.room && RR.Inventory.room(ID) < 1) { say(scene, s, 'Your satchel is full', '#d8a080'); return; }
      RR.takeLegendary(scene, spr, ID, SEA, dress);
    },
  });
  RR.bus.on('boss:end', dress);
  scene.events.once('shutdown', () => RR.bus.off('boss:end', dress));
  return spr;
};

// ---------------------------------------------------------------- plugin
// Safe water: the quay and the town (region tiles). If the belfry's bell was kept, it reaches as far as the bridge to the roofs.
const inTown = (x, y) => x >= 0 && x <= 33.5 && y >= (flags().dr_bell_kept ? 15 : 19) && y <= 32 && !(x < 11.5 && y < 22);
RR.addWorldPlugin({
  name: 'drowned_town',
  create(scene) {
    scene._drowned = null; scene._cityBell = false;
    if (scene.isInterior) { if (scene.interiorId === 'drowned_belfry') greatBell(scene); return; }
    if (scene.scene.key !== 'World') return;
    const o = RR.regionOrigin(HERE);
    if (!o) return;
    scene._drowned = { o, next: 0 };
    eaves(scene, o);
    strongbox(scene, o);
  },
  update(scene, time) {
    const st = scene._drowned;
    if (!st || time < st.next || !scene.enemies || scene.currentRegion !== HERE) return;
    st.next = time + 250;
    const safe = (q) => inTown(q.x / T - st.o.tx, q.y / T - st.o.ty);
    scene.enemies.getChildren().slice().forEach((e) => {
      if (e.ally || e.dead || e.boss || !e.home || !safe(e)) return;
      if (e.state === 'windup') e.endWindup?.();
      e.target = null;
      if (safe(e.home)) e.destroy(); else e.setState('return');
    });
  },
  shutdown(scene) { scene._drowned = null; scene._cityBell = false; },
});

// Sound: guarded, the audio team may replace these.
const M = RR.Audio?.MOODS;
if (M) {
  if (!M[HERE]) M[HERE] = { notes: [49, 73.42, 98, 116.54], wave: 'sine', cut: 340, drone: 0.06, wind: [600, 0.8, 0.1], crackle: 0, room: 0.4, surf: [0.3, 0.07], events: [['bell', 0.03, { vol: 0.18, pitch: 0.5 }], ['wave_crash', 0.03, { vol: 0.2 }], ['creak', 0.05, { vol: 0.2, pitch: 0.7 }]] };
  if (!M.drowned_cathedral) M.drowned_cathedral = { notes: [49, 73.42, 87.31], wave: 'sawtooth', cut: 700, drone: 0.05, choir: true, wind: [240, 0.8, 0.04], crackle: 0, room: 0.7, surf: [0.12, 0.06], events: [['drip', 0.4, { vol: 0.3 }], ['bell', 0.02, { vol: 0.22, pitch: 0.45 }], ['bubble', 0.15, { vol: 0.2, pitch: 0.6 }]] };
  ['drowned_chandlery', 'drowned_low_tide', 'drowned_elders_hall', 'drowned_belfry'].forEach((id) => { if (!M[id] && M.interior) M[id] = { ...M.interior, surf: [0.14, 0.08] }; });
}
}
