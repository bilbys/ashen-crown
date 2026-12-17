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
  // v0.4 biomes
  '-': { tile: 'sand' },
  'e': { tile: 'surf' },                                         // shallows: walkable
  'E': { tile: 'sea', solid: true },
  '/': { tile: 'blight' },
  '|': { tile: 'standing_stone', solid: true },
  'F': { tile: 'keep_wall', solid: true },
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
RR.DUNGEON_DOORS = { weeping_fen: 'drowned_crypt', bone_fields: 'duskhold_cathedral', blackspire: 'blackspire_keep' };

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
      // a keyed door stays shut until the key is carried (sealed for good if the inventory is missing)
      if (def.key && !RR.Inventory?.has?.(def.key)) {
        const text = def.sealed || `Sealed. Needs ${RR.ITEMS?.[def.key]?.name || 'a key'}`;
        RR.worldMessage(scene, s.x, s.y - 10, text, '#a3201c');
        RR.bus.emit('toast', { text });
        RR.bus.emit('dungeon:sealed', { id });
        return;
      }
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

// Region / dungeon `decor: [{key, tx, ty, flat, light}]`: big painted props (shipwrecks, the lighthouse, ruins)
// standing on tiles that the map already makes solid. Hollowmere's own `props` are placed by the NPC team.
RR.spawnDecor = (scene, list, ox, oy) => {
  const T = RR.TILE;
  (list || []).forEach((p) => {
    if (!scene.textures.exists(p.key)) return;
    const x = Math.round((ox + p.tx + 0.5) * T), y = (oy + p.ty + 1) * T - 1;
    const img = scene.add.image(x, y, p.key).setOrigin(0.5, 1).setDepth(p.flat ? 3 : y);
    if (p.flat) img.setOrigin(0.5, 0.5).setPosition(x, y - T / 2);
    if (p.light) RR.Lights.add(scene, { x: x + (p.light.ox || 0), y: y + (p.light.oy ?? -8) }, p.light);
  });
};

// Spawns (enemies, chests) carry a fixed ground tile; in a biome that does not match it (a wolf on sand),
// repaint the tile from its neighbours so camps blend in. Dungeons do the same in Dungeon.decorate().
RR.BLENDABLE = new Set(['grass', 'grass2', 'ash', 'dry_dirt', 'snow', 'mud', 'cobble', 'floor']);
RR.blendSpawnTile = (scene, s) => {
  const rows = scene.world.rows, own = RR.LEGEND[s.ch];
  if (!own || own.ownTile || !RR.BLENDABLE.has(own.tile)) return; // doors and gates keep their art
  const n = {};
  [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].forEach(([dx, dy]) => {
    const d = RR.LEGEND[(rows[s.ty + dy] || '')[s.tx + dx]];
    if (d && !d.spawn && !d.solid) n[d.tile] = (n[d.tile] || 0) + 1;
  });
  if (n[own.tile]) return;
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  if (!best) return;
  const t = scene.world.layer.putTileAt(RR.tileNames().indexOf(best[0]), s.tx, s.ty);
  if (own.solid) t.setCollision(true, true, true, true, false);
};

RR.addWorldPlugin({
  name: 'realm_decor',
  create(scene) {
    if (scene.isDungeon) { RR.spawnDecor(scene, RR.dungeons[scene.dungeonId]?.decor, 0, 0); return; }
    if (scene.scene.key !== 'World') return;
    RR.eachRegion((id, o) => RR.spawnDecor(scene, RR.regions[id].decor, o.tx, o.ty));
    RR.spawnDecor(scene, RR.Realm.get(RR.USE_DRAFTS).decor, 0, 0); // the open land between the regions
    scene.world.spawns.forEach((s) => RR.blendSpawnTile(scene, s));
    scene.world.layer.calculateFacesWithin(0, 0, scene.world.width, scene.world.height);
  },
});
