// Pale Wood extras (PALE): statues and their names, lore stones, the moonwell, the White Mother, the mood of the place. Loads before the other pale_*.js.
// State: RR.ns('pale') = {names: {tile: 1}, read: {lore id: 1}, doors, mirrors, lens, gate} (the last four: src/world/pale_palace.js).
// Flags: pale_names_read, pale_sleeper_woken / pale_sleeper_left, pale_stags_freed / pale_stags_kept, pale_horn_kept / pale_horn_broken.
RR.Pale = {
  HERE: 'pale_wood',
  state: () => RR.ns('pale', { names: {}, read: {}, doors: {}, mirrors: {}, lens: false, gate: false }),
  flags: () => RR.Cond.flags(),
  // a spawn's tile inside its own map, "x,y"
  tileOf(scene, s) { const o = scene.isDungeon ? { tx: 0, ty: 0 } : RR.regionOrigin(RR.regionAt(s.x, s.y)) || { tx: 0, ty: 0 }; return `${s.tx - o.tx},${s.ty - o.ty}`; },
  say: (scene, x, y, text) => RR.worldMessage(scene, x, y, text, '#c8e4ff'),
  sound(name, o) { RR.Audio?.play?.(name, o); },
  sparkle(scene, x, y, n = 12) { RR.FX.burst(scene, x, y, 'fx/spark', { count: RR.lowFx() ? Math.ceil(n / 2) : n, speed: 45, life: 600, tint: 0xb8dcff, blend: Phaser.BlendModes.ADD }); },
};
Object.assign(RR.ANIM_FPS, { 'pale/moonwell': 4, 'pale/moon_source': 5 });
{
const P = RR.Pale, F = P.flags, has = (id) => !!RR.Inventory?.has?.(id);

// ---------------------------------------------------------------- statues. Those of the Silent Court have names; one is breathing.
const SLEEPER = '24,10';
const NAMES = {
  '20,7': 'Ilvane, who voted to stay', '24,7': 'Maerith, who voted to stay', '28,7': 'Oth the Younger, who voted to stay',
  '20,10': 'Saerel and child, who were not asked', '28,10': 'Caldry, who voted to leave, and stayed',
};
RR.spawners.pale_statue = (scene, s) => {
  const key = P.tileOf(scene, s), sleeper = key === SLEEPER, name = NAMES[key];
  const look = () => (sleeper && F().pale_sleeper_woken ? 'pale/statue_awake' : sleeper ? 'pale/statue_c' : `pale/statue_${'abc'[(s.tx * 7 + s.ty) % 3]}`);
  const img = scene.add.image(s.x, s.y + 8, look()).setOrigin(0.5, 1).setDepth(s.y + 7);
  if (!sleeper && !name) return img;
  img.paleSleeper = sleeper;
  if (sleeper) (scene._paleSleeper = { img, look });
  RR.Interact.add(scene, img, { label: () => (sleeper ? 'Look closer' : 'Read the name'), range: 26, enabled: () => !(sleeper && F().pale_sleeper_woken), onUse: () => {
    P.say(scene, s.x, s.y - 26, sleeper ? 'No name. The stone is warm' : name);
    if (sleeper) RR.FX.burst(scene, s.x, s.y - 18, 'fx/frost_mist', { count: 2, speed: 8, life: 900 });
    const st = P.state();
    if (st.names[key]) return;
    st.names[key] = 1;
    const n = Object.keys(st.names).length;
    if (n >= 6) { F().pale_names_read = true; RR.Quests?.evaluateAll?.(); RR.bus.emit('toast', { text: 'Five names, and one who is still breathing', color: '#c8e4ff' }); } else RR.bus.emit('toast', { text: `The Silent Court: ${n} of 6`, color: '#c8e4ff' });
  } });
  return img;
};
RR.bus.on('pale:sleeper', () => {
  const s = RR.Inventory?.scene?.()?._paleSleeper;
  if (s?.img.active) s.img.setTexture(s.look());
});

// ---------------------------------------------------------------- lore stones: each unlocks a journal page (src/data/quests_pale.js)
const STONES = {
  pale_wood: { '13,12': 'pale_vote', '27,6': 'pale_court', '8,19': 'pale_arches' },
  ice_palace: { '21,45': 'pale_palace', '8,21': 'pale_larder', '39,23': 'pale_choir', '30,25': 'pale_hunt' },
};
RR.spawners.pale_lore_stone = (scene, s) => {
  const id = STONES[scene.isDungeon ? scene.dungeonId : P.HERE]?.[P.tileOf(scene, s)];
  const img = scene.add.image(s.x, s.y + 8, 'pale/lore_stone').setOrigin(0.5, 1).setDepth(s.y + 7);
  if (!id) return img;
  const light = RR.Lights.add(scene, { x: s.x, y: s.y - 6 }, { radius: 26, color: 0x8ac0ff, intensity: P.state().read[id] ? 0.25 : 0.65, flicker: 'magic' });
  RR.Interact.add(scene, img, { label: 'Read the stone', range: 26, onUse: () => {
    const l = RR.LORE?.[id];
    P.say(scene, s.x, s.y - 18, l ? l.title : 'The letters have worn away');
    if (P.state().read[id]) return;
    P.state().read[id] = 1;
    light?.set?.({ intensity: 0.25 });
    P.sparkle(scene, s.x, s.y - 8);
    RR.bus.emit('pale:read', { id });
  } });
  return img;
};

// ---------------------------------------------------------------- the moonwell: takes one frost shard, and heals whoever paid
RR.spawners.pale_moonwell = (scene, s) => {
  const spr = scene.add.sprite(s.x, s.y + 9, 'pale/moonwell', 0).setOrigin(0.5, 1).setDepth(s.y + 2);
  if (scene.anims.exists('pale/moonwell')) spr.play('pale/moonwell');
  RR.Lights.add(scene, { x: s.x, y: s.y - 4 }, { radius: 70, color: 0x8ac0ff, intensity: 0.9, flicker: 'magic' });
  const paid = () => !!RR.Secrets.state().found.pale_moonwell;
  let full = 0;
  RR.Interact.add(scene, spr, { range: 34, label: () => (!paid() ? (has('frost_shard') ? 'Give it a frost shard' : 'Look into the well') : 'Drink the moonlight'), enabled: () => !paid() || scene.time.now > full, onUse: () => {
    if (!paid()) {
      if (!has('frost_shard')) { P.say(scene, s.x, s.y - 22, 'It is missing a piece of its ice'); return; }
      RR.Inventory.remove('frost_shard', 1);
      RR.Secrets.reveal(scene, s);
      RR.FX.ring(scene, s.x, s.y, { r0: 6, r1: 46, color: 0xb8dcff, ms: 600, width: 2 });
      P.sparkle(scene, s.x, s.y - 6, 20);
      ['soul_essence', 'potion_soul'].forEach((id, i) => RR.Loot.drop(scene, s.x + (i ? 14 : -14), s.y + 22, id, { persistKey: `secret:pale_moonwell:${i}` }));
      return;
    }
    full = scene.time.now + 180000;
    P.sparkle(scene, scene.player.x, scene.player.y - 6);
    scene.player.heal(Math.round(scene.player.maxHp * 0.5));
    P.say(scene, s.x, s.y - 22, 'It tastes of the first snow you remember');
  } });
  return spr;
};

// ---------------------------------------------------------------- the White Mother: the tree you can see from everywhere
const mother = (scene, o) => {
  const T = RR.TILE, x = (o.tx + 11.5) * T, y = (o.ty + 10) * T;
  if (!scene.textures.exists('pale/mother_trunk')) return;
  const trunk = scene.add.image(x, y + 2, 'pale/mother_trunk').setOrigin(0.5, 1).setDepth(y);
  const top = scene.add.image(x, y - 58, 'pale/mother_canopy').setOrigin(0.5, 112 / 120).setDepth(y + 300);
  RR.Lights.add(scene, { x, y: y - 44 }, { radius: 170, color: 0xa8ccff, intensity: 0.85, flicker: 'magic' });
  RR.Lights.add(scene, { x, y: y - 40 }, { radius: 40, color: 0x7ab0ff, intensity: 0.8, flicker: 'magic' });
  if (!RR.lowFx()) {
    scene.add.particles(x, y - 80, 'fx/spark', { x: { min: -80, max: 80 }, y: { min: -40, max: 30 }, speedY: { min: 6, max: 16 }, speedX: { min: -8, max: 4 }, lifespan: 5200, frequency: 420, maxAliveParticles: 14, tint: 0xc8dcff, alpha: { start: 0.9, end: 0 }, scale: { start: 1, end: 0.4 } }).setDepth(y + 301);
  }
  scene._paleMother = { top, x, y };
  const opened = () => !!RR.Secrets.state().found.pale_mother_hollow;
  RR.Interact.add(scene, trunk, { label: 'Listen at the hollow', range: 36, enabled: () => !opened() || !RR.Loot.owned('palehunt_boots', scene), onUse: () => {
    if (!has('huntsman_horn') && !F().pale_horn_kept && !F().pale_horn_broken) { P.say(scene, x, y - 30, 'Something inside is waiting for a horn'); return; }
    P.sound('bell', { vol: 0.5, pitch: 0.5 });
    RR.FX.ring(scene, x, y - 30, { r0: 6, r1: 70, color: 0xc8e4ff, ms: 900, width: 2 });
    P.say(scene, x, y - 30, F().pale_horn_broken ? 'She hears the silence, and opens' : 'She knows the horn, and opens');
    RR.Secrets.reveal(scene, { x, y, tx: o.tx + 11, ty: o.ty + 10 });
    RR.Loot.drop(scene, x, y + 16, 'palehunt_boots');
  } });
};

RR.addWorldPlugin({
  name: 'pale_wood',
  create(scene) {
    scene._paleMother = null;
    const o = scene.scene.key === 'World' ? RR.regionOrigin(P.HERE) : null;
    if (o) mother(scene, o);
  },
  update(scene) {
    const m = scene._paleMother, p = scene.player;
    if (!m?.top.active || !p) return;
    const hidden = p.y < m.y + 2 && p.y > m.y - 180 && Math.abs(p.x - m.x) < 92;
    m.top.setAlpha(Phaser.Math.Linear(m.top.alpha, hidden ? 0.35 : 1, 0.1));
  },
  shutdown(scene) { scene._paleMother = null; scene._paleSleeper = null; },
});

// Sound: guarded, the audio team may replace these.
const M = RR.Audio?.MOODS;
if (M) {
  if (!M.pale_wood) M.pale_wood = { notes: [220, 329.63, 440, 523.25], wave: 'sine', cut: 1300, drone: 0.03, wind: [1200, 1.2, 0.08], crackle: 0, room: 0.45, events: [['bell', 0.014, { vol: 0.12, pitch: 1.5 }]] };
  if (!M.ice_palace) M.ice_palace = { notes: [110, 164.81, 220, 261.63], wave: 'sine', cut: 900, drone: 0.05, wind: [700, 2, 0.05], crackle: 0, room: 0.7, events: [['bell', 0.03, { vol: 0.16, pitch: 1.8 }]] };
}
}
