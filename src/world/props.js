// World props + dungeon tiles (WORLD team legend characters: D L t % @ & < > ? ; :).
Object.assign(RR.LEGEND, {
  'D': { tile: 'crypt_gate', solid: true, spawn: 'dungeon' },   // dungeon entrance (which one: by region, see RR.DUNGEON_DOORS)
  'L': { tile: 'cobble', solid: true, spawn: 'altar' },         // legendary altar (src/world/shrines.js)
  't': { tile: 'cobble', solid: true, spawn: 'torch' },         // standing torch
  '%': { tile: 'cobble', solid: true, spawn: 'brazier' },       // blue soul brazier
  '@': { tile: 'crypt_floor' },
  '&': { tile: 'crypt_wall', solid: true },
  '?': { tile: 'pillar', solid: true },
  ';': { tile: 'flooded_floor' },
  ':': { tile: 'carpet' },
  '>': { tile: 'pew', solid: true },
  '<': { tile: 'crypt_stairs', spawn: 'dungeon_exit' },         // dungeon exit (stairs up)
});
Object.assign(RR.SPAWN_SPRITES, {
  dungeon: 'tiles/crypt_gate', dungeon_exit: 'tiles/crypt_stairs', altar: 'props/altar_brisingr',
  torch: 'props/torch_wall', brazier: 'props/brazier_blue',
});
Object.assign(RR.ANIM_FPS, {
  'props/torch_wall': 9, 'props/brazier_blue': 7, 'props/altar_brisingr': 6, 'props/bonfire_soul': 8,
  'fx/floor_fire_blue': 10, 'fx/crescent': 14, 'fx/water_glint': 8,
});

// Which dungeon a 'D' door leads to, by the region it is in.
RR.DUNGEON_DOORS = { weeping_fen: 'drowned_crypt', bone_fields: 'duskhold_cathedral' };

// A small floating message above a point (used by doors and shrines).
RR.worldMessage = (scene, x, y, text, color = '#d8cdb4') => {
  const t = RR.UIKit?.text ? RR.UIKit.text(scene, x, y, text, { font: 'small', color, align: 'center' })
    : scene.add.text(x, y, text, { fontFamily: 'monospace', fontSize: '8px', color, stroke: '#07060a', strokeThickness: 2, resolution: 2 });
  t.setOrigin?.(0.5, 1); t.setDepth(900100);
  scene.tweens.add({ targets: t, y: y - 12, alpha: { from: 1, to: 0 }, delay: 1400, duration: 900, onComplete: () => t.destroy() });
  return t;
};

const animProp = (scene, s, key, oy = 0.75) => {
  const spr = scene.add.sprite(s.x, s.y, key, 0).setOrigin(0.5, oy).setDepth(s.y + 8);
  if (scene.anims.exists(key)) spr.play({ key, startFrame: Phaser.Math.Between(0, 3) });
  return spr;
};

RR.spawners.torch = (scene, s) => {
  const spr = animProp(scene, s, 'props/torch_wall');
  RR.Lights.add(scene, { x: s.x, y: s.y - 6 }, { radius: 56, color: 0xff8a3a, intensity: 0.95, flicker: 'fire' });
  return spr;
};

RR.spawners.brazier = (scene, s) => {
  const spr = animProp(scene, s, 'props/brazier_blue');
  RR.Lights.add(scene, { x: s.x, y: s.y - 6 }, { radius: 64, color: 0x5aa0e8, intensity: 1, flicker: 'magic' });
  if (!RR.lowFx()) {
    scene.add.particles(s.x, s.y - 8, 'fx/blue_ember', {
      speedY: { min: -26, max: -10 }, speedX: { min: -5, max: 5 }, lifespan: { min: 500, max: 1200 },
      frequency: 140, maxAliveParticles: 10, alpha: { start: 1, end: 0 },
    }).setDepth(s.y + 9);
  }
  return spr;
};

// Walkable tile next to a door (below first), where the player stands when coming back out.
const doorstep = (scene, s) => {
  const rows = scene.world.rows;
  const n = [[0, 1], [0, -1], [-1, 0], [1, 0]].find(([dx, dy]) => { const ch = (rows[s.ty + dy] || '')[s.tx + dx]; return ch && !RR.LEGEND[ch]?.solid; }) || [0, 1];
  return { x: s.x + n[0] * RR.TILE, y: s.y + n[1] * RR.TILE + 2 };
};

// 'D': door down into a dungeon.
RR.spawners.dungeon = (scene, s) => {
  const id = RR.DUNGEON_DOORS[RR.regionAt(s.x, s.y)];
  const door = scene.add.zone(s.x, s.y + 4, 16, 16);
  door.active = true;
  RR.Lights.add(scene, { x: s.x, y: s.y }, { radius: 34, color: 0x40e0c8, intensity: 0.7, flicker: 'magic' });
  const def = RR.dungeons[id];
  if (!def) return door;
  RR.Interact.add(scene, door, {
    label: () => `Enter ${def.name}`, range: 24,
    onUse: () => {
      const key = def.key && RR.ITEMS?.[def.key] && RR.Inventory;
      if (key && !RR.Inventory.has(def.key)) { RR.worldMessage(scene, s.x, s.y - 10, `Sealed. Needs ${RR.ITEMS[def.key].name}`); return; }
      RR.enterDungeon(scene, id, doorstep(scene, s));
    },
  });
  return door;
};

// '<': stairs back up (only meaningful inside a Dungeon scene).
RR.spawners.dungeon_exit = (scene, s) => {
  const exit = scene.add.zone(s.x, s.y, 16, 16);
  exit.active = true;
  RR.Lights.add(scene, { x: s.x, y: s.y - 4 }, { radius: 44, color: 0xd8c8a0, intensity: 0.8, flicker: null, noGlow: true });
  if (scene.isDungeon) RR.Interact.add(scene, exit, { label: 'Leave', range: 20, onUse: () => scene.leaveDungeon() });
  return exit;
};

RR.enterDungeon = (scene, id, returnTo) => {
  RR.Interact.locked = true;
  scene.cameras.main.fadeOut(500, 0, 0, 0);
  scene.cameras.main.once('camerafadeoutcomplete', () => {
    RR.Interact.locked = false;
    scene.scene.start('Dungeon', { id, returnTo });
  });
};
