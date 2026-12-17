// The Ice Palace's machinery (PALE): moonlight beams, mirrors, moon doors, the Moon Lens, the shortcut gate, slick ice and spikes.
// A foe standing in a moonbeam takes 30% more damage. Map characters: src/world/dungeons/ice_palace.js.
{
const P = RR.Pale, ID = 'ice_palace', T = RR.TILE, st = P.state;
// lock tile -> the doors it opens. The room behind 'boss' opens when the Huntsman is dead.
const LOCKS = { '36,39': 'mirrors', '41,28': 'choir' };
const DOORS = { '37,35': 'mirrors', '37,36': 'mirrors', '44,27': 'choir', '45,27': 'choir', '45,10': 'boss' };
const FRAME = '30,39';              // the empty frame: needs the Moon Lens
const START = { '48,40': 1 };       // mirrors start as "/" (0); this one starts as "\" (1)
const SOURCE_DIR = [1, 0];          // both sources shine east
const bossDead = () => !!RR.ns('world', { bossesKilled: {} }).bossesKilled?.pale_huntsman;
const side = (k) => st().mirrors[k] ?? START[k] ?? 0;
const rig = (scene) => (scene._pale ||= { sources: [], mirrors: {}, locks: {}, doors: [], segs: [], beam: null });

// ---------------------------------------------------------------- beams
const trace = (scene) => {
  const R = rig(scene), rows = scene.world.rows;
  R.segs = [];
  Object.values(R.locks).forEach((l) => { l.lit = false; });
  R.sources.forEach((s) => {
    let x = s.tx, y = s.ty, [dx, dy] = SOURCE_DIR, fx = s.x, fy = s.y;
    const stop = () => R.segs.push([fx, fy, x * T + 8, y * T + 8]);
    for (let i = 0; i < 120; i++) {
      x += dx; y += dy;
      const ch = (rows[y] || '')[x], k = `${x},${y}`;
      if (R.locks[k]) { R.locks[k].lit = true; stop(); return; }
      if (R.mirrors[k]) {
        stop();
        if (k === FRAME && !st().frame) return;
        [dx, dy] = side(k) ? [dy, dx] : [-dy, -dx]; // "\" swaps, "/" swaps and flips
        fx = x * T + 8; fy = y * T + 8;
        continue;
      }
      const door = R.doors.find((d) => d.k === k);
      if (!ch || (door ? !door.open : RR.LEGEND[ch]?.solid)) { stop(); return; }
    }
  });
  draw(scene);
  Object.entries(R.locks).forEach(([k, l]) => {
    l.img.setTexture(`pale/moon_lock_${l.lit || st().doors[LOCKS[k]] ? 1 : 0}`);
    if (l.lit && LOCKS[k]) openDoors(scene, LOCKS[k], l);
  });
};
const draw = (scene) => {
  const R = rig(scene), g = (R.beam ||= scene.add.graphics().setDepth(900010).setBlendMode(Phaser.BlendModes.ADD));
  g.clear();
  R.segs.forEach(([a, b, c, d]) => {
    [[9, 0x2a4a9a, 0.22], [5, 0x5a8ad8, 0.35], [2, 0xd8ecff, 0.75]].forEach(([w, col, al]) => g.lineStyle(w, col, al).lineBetween(a, b - 4, c, d - 4));
  });
};
const unblock = (scene, d) => {
  const L = scene.world.layer, t = L.getTileAt(d.tx, d.ty);
  t?.setCollision(false, false, false, false, false);
  L.calculateFacesAt?.(d.tx, d.ty);
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => L.calculateFacesAt?.(d.tx + x, d.ty + y));
};
const openDoors = (scene, id, lock) => {
  const list = rig(scene).doors.filter((d) => d.id === id && !d.open);
  if (!list.length) return;
  st().doors[id] = true;
  list.forEach((d) => {
    d.open = true;
    unblock(scene, d);
    if (scene.textures.exists('fx/ice_shatter')) RR.playOnce(scene, 'fx/ice_shatter', d.img.x, d.img.y - 10, { fps: 12, depth: d.img.depth + 1 });
    P.sparkle(scene, d.img.x, d.img.y - 10);
    scene.tweens.add({ targets: d.img, y: d.img.y + 14, alpha: 0, duration: 700, ease: 'Quad.in', onComplete: () => d.img.destroy() });
  });
  P.sound('bell', { vol: 0.4, pitch: 1.4 });
  RR.FX.shake(scene, 0.003, 400);
  if (lock) P.say(scene, lock.img.x, lock.img.y - 20, 'Somewhere, a door melts');
};
RR.Combat.modifiers.push((c) => {
  const segs = c.target?.scene?._pale?.segs;
  if (!c.byPlayer || !segs?.length || c.target.isPlayer) return;
  const { x, y } = c.target;
  if (segs.some(([a, b, e, d]) => x > Math.min(a, e) - 9 && x < Math.max(a, e) + 9 && y > Math.min(b, d) - 9 && y < Math.max(b, d) + 9)) c.dmg *= 1.3;
});

// ---------------------------------------------------------------- the pieces
RR.spawners.pale_moon_source = (scene, s) => {
  rig(scene).sources.push(s);
  const spr = scene.add.sprite(s.x, s.y + 9, 'pale/moon_source', 0).setOrigin(0.5, 1).setDepth(s.y + 8);
  if (scene.anims.exists('pale/moon_source')) spr.play('pale/moon_source');
  RR.Lights.add(scene, { x: s.x, y: s.y - 4 }, { radius: 76, color: 0x8ac0ff, intensity: 1, flicker: 'magic' });
  return spr;
};
RR.spawners.pale_moon_lock = (scene, s) => {
  const k = `${s.tx},${s.ty}`, img = scene.add.image(s.x, s.y + 8, 'pale/moon_lock_0').setOrigin(0.5, 1).setDepth(s.y + 8);
  rig(scene).locks[k] = { img, lit: false };
  RR.Lights.add(scene, { x: s.x, y: s.y - 4 }, { radius: 34, color: 0x6a9ae8, intensity: 0.6, flicker: 'magic' });
  return img;
};
RR.spawners.pale_moon_door = (scene, s) => {
  const k = `${s.tx},${s.ty}`, id = DOORS[k] || 'mirrors', img = scene.add.image(s.x, s.y + 8, 'pale/moon_door').setOrigin(0.5, 1).setDepth(s.y + 7);
  const d = { k, id, tx: s.tx, ty: s.ty, img, open: false };
  rig(scene).doors.push(d);
  RR.Interact.add(scene, img, { label: 'Touch the door', range: 22, enabled: () => !d.open && img.active, onUse: () => P.say(scene, s.x, s.y - 22, id === 'boss' ? 'It will open for nobody while he hunts' : 'Moonlight made it. Moonlight will have to ask') });
  return img;
};
RR.spawners.pale_mirror = (scene, s) => {
  const k = `${s.tx},${s.ty}`, empty = () => k === FRAME && !st().frame, tex = () => `pale/mirror_${empty() ? 2 : side(k)}`;
  const img = scene.add.image(s.x, s.y + 8, tex()).setOrigin(0.5, 1).setDepth(s.y + 7);
  rig(scene).mirrors[k] = img;
  RR.Interact.add(scene, img, { range: 26, label: () => (empty() ? (st().lens ? 'Set the Moon Lens' : 'An empty frame') : 'Turn the mirror'), onUse: () => {
    if (empty()) {
      if (!st().lens) { P.say(scene, s.x, s.y - 22, 'The glass is gone. It slid away west'); return; }
      st().frame = true;
      RR.bus.emit('toast', { text: 'The Moon Lens clicks into its frame', color: '#c8e4ff' });
    } else st().mirrors[k] = side(k) ? 0 : 1;
    img.setTexture(tex());
    P.sound('ui_click', { pitch: 1.3 });
    P.sparkle(scene, s.x, s.y - 10, 5);
    trace(scene);
  } });
  return img;
};
RR.spawners.pale_lens = (scene, s) => {
  if (st().lens) return null;
  const img = scene.add.image(s.x, s.y, 'pale/lens').setDepth(s.y + 4);
  const light = RR.Lights.add(scene, { x: s.x, y: s.y }, { radius: 48, color: 0xb8dcff, intensity: 1, flicker: 'magic' });
  scene.tweens.add({ targets: img, y: s.y - 4, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  RR.Interact.add(scene, img, { label: 'Take the Moon Lens', range: 24, onUse: () => {
    st().lens = true;
    RR.Interact.remove(img);
    light?.destroy?.();
    P.sparkle(scene, s.x, s.y);
    img.destroy();
    RR.bus.emit('toast', { text: 'The Moon Lens. An empty frame waits in the great hall', color: '#c8e4ff' });
  } });
  return img;
};
RR.spawners.pale_gate = (scene, s) => {
  const img = scene.add.image(s.x, s.y + 8, 'pale/moon_door').setOrigin(0.5, 1).setDepth(s.y + 7).setTint(0x9ab0d0);
  rig(scene).doors.push({ k: `${s.tx},${s.ty}`, id: 'gate', tx: s.tx, ty: s.ty, img, open: false });
  RR.Interact.add(scene, img, { label: 'Push the gate', range: 22, enabled: () => img.active && !st().doors.gate, onUse: () => P.say(scene, s.x, s.y - 22, 'It opens from the other side') });
  return img;
};
RR.spawners.pale_lever = (scene, s) => {
  const img = scene.add.image(s.x, s.y + 8, `pale/lever_${st().doors.gate ? 1 : 0}`).setOrigin(0.5, 1).setDepth(s.y + 7);
  RR.Interact.add(scene, img, { label: 'Pull the lever', range: 24, enabled: () => !st().doors.gate, onUse: () => {
    img.setTexture('pale/lever_1');
    openDoors(scene, 'gate');
    trace(scene);
    RR.bus.emit('toast', { text: 'A shortcut to the great hall is open', color: '#c8e4ff' });
  } });
  return img;
};
RR.spawners.pale_spikes = (scene, s) => {
  const img = scene.add.image(s.x, s.y + 2, 'pale/spikes').setDepth(s.y);
  (scene._paleSpikes ||= []).push(s);
  return img;
};

// ---------------------------------------------------------------- slick ice: feet keep going. Phase 2 of the Huntsman adds tiles.
RR.Pale.slickAt = (scene, x, y) => {
  const tx = Math.floor(x / T), ty = Math.floor(y / T), ch = (scene.world?.rows[ty] || '')[tx];
  return ch === 'γ' || ch === 'ξ' || !!scene._paleIce?.has(`${tx},${ty}`) || (ch === 'i' && scene.currentRegion === P.HERE);
};
const slide = (scene, p, delta) => {
  const v = p.body.velocity, on = P.slickAt(scene, p.x, p.y + 4) && !RR.Sets?.has?.('palehunt_hunt');
  if (!on || (p.state !== 'idle' && p.state !== 'walk')) { scene._paleV = { x: v.x, y: v.y }; return; }
  const s = (scene._paleV ||= { x: 0, y: 0 }), moving = v.lengthSq() > 25, k = 1 - Math.exp(-Math.min(delta, 60) / (moving ? 260 : 420)), b = p.body.blocked;
  s.x += (v.x - s.x) * k; s.y += (v.y - s.y) * k;
  if ((b.left && s.x < 0) || (b.right && s.x > 0)) s.x = 0;
  if ((b.up && s.y < 0) || (b.down && s.y > 0)) s.y = 0;
  if (!moving && Math.hypot(s.x, s.y) < 5) s.x = s.y = 0;
  p.setVelocity(s.x, s.y);
};

// Depths paints one floor over the whole dungeon, so the slick tiles are laid on top of it in runs.
RR.Pale.layIce = (scene, has, alpha = 0.85) => {
  const { width, height } = scene.world, out = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!has(x, y)) continue;
    let n = 1;
    while (x + n < width && has(x + n, y)) n++;
    out.push(scene.add.tileSprite(x * T, y * T, n * T, T, 'pale/slick').setOrigin(0).setDepth(0.7).setAlpha(alpha));
    x += n - 1;
  }
  return out;
};

RR.addWorldPlugin({
  name: 'ice_palace',
  create(scene) {
    if (scene.dungeonId !== ID || !scene.isDungeon) return;
    const R = rig(scene), rows = scene.world.rows;
    P.layIce(scene, (x, y) => 'γξ'.includes((rows[y] || '')[x] || '-'));
    scene._paleOnEnd = ({ killed, enemy } = {}) => { if (killed && enemy?.type === 'pale_huntsman' && RR.FX.alive(scene)) { openDoors(scene, 'boss'); trace(scene); } };
    RR.bus.on('boss:end', scene._paleOnEnd);
    // decorate() gives these tiles their collision after the plugins ran, so doors opened earlier are cleared a moment later
    scene.time.delayedCall(60, () => {
      R.doors.forEach((d) => { if (d.id === 'boss' ? bossDead() : st().doors[d.id]) { d.open = true; unblock(scene, d); d.img.destroy(); } });
      trace(scene);
    });
  },
  update(scene, time, delta) {
    const p = scene.player;
    if (!p?.body || (!scene.isDungeon && scene.currentRegion !== P.HERE)) return;
    slide(scene, p, delta);
    (scene._paleSpikes || []).forEach((s) => {
      if (Math.abs(p.x - s.x) < 8 && Math.abs(p.y + 3 - s.y) < 8 && time > (scene._paleHurtAt || 0)) { scene._paleHurtAt = time + 700; p.hurt(12, s); }
    });
  },
  shutdown(scene) {
    if (scene._paleOnEnd) RR.bus.off('boss:end', scene._paleOnEnd);
    scene._pale = scene._paleOnEnd = scene._paleSpikes = scene._paleIce = scene._paleV = null;
    scene._paleHurtAt = 0;
  },
});
}
