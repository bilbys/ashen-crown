// Enterable buildings (TOWN team): legend characters, building doors (H), facades and the new-game start.
//
// ---- REGION MAPS
//   H  building door -> 'interior_door' spawn. RR.regions[id].doors = [{tx, ty, interior}] (region-local tiles) says
//      where it leads; the player comes back out 18 px below the door. Optional RR.regions[id].facades =
//      [{key: 'town/<png>', tx, ty, w, h, smoke: [px, py]}]: art drawn over the ^/# footprint (tx,ty = top-left tile,
//      w,h = footprint tiles, art bottom = footprint bottom; it may rise above it). Facades in assets/town/:
//      tavern smithy chapel general_store apothecary town_hall grave_hut hunters_lodge lighthouse.
//
// ---- INTERIOR MAPS (src/world/interiors/<id>.js). Walls are autotiled by the Interior scene: the course facing the
//   room shows the wall face, the course above it the upper face (beam / capstone), everything else the dark top.
//   So write the top wall 3 rows thick (top, upper, face), side and bottom walls 1 thick.
//     f plank floor          l flagstone floor       o red rug floor          { stairs down (walkable)
//     h timber wall          n stone wall            ( dark wall top (solid)
//     [ timber window (put it in the upper course)   ] bottle-shelf wall (lower course)   ) stained glass (stone, upper)
//     } hidden passage: looks like stone wall, walkable; stepping in emits secret:found {id: '<interior>_hidden'}
//     p exit door, in the bottom wall row: walk into it (or E) to leave
//   Other teams' characters work too: B bonfire (rest; floor is filled in under it), C chest, % blue brazier, t torch.
//   Chest keys are "Interior:tx,ty" (not per interior), so give secret chests tile spots no other interior uses.
//
// ---- INTERIOR DEF
//   RR.interiors.<id> = {
//     name: 'Ashforge Smithy',                 // banner + door prompt "Enter <name>"
//     exitTo: { region: 'hollowmere', tx: 5, ty: 10 },   // the H door tile outside (used when entered without returnTo)
//     light: { darkness: 0.8, color: 0x0a0507 },          // indoor darkness (0..1) and its tint
//     wake: { tx, ty },                        // optional: where a new game wakes (last_lantern only)
//     npcs: [{ id: 'blacksmith', tx: 9, ty: 5 }],          // RR.NPCS ids; missing ids are skipped; tx/ty may be fractional
//     props: [ { key: 'interior/anvil', tx: 9, ty: 6, solid: true },
//              { key: 'interior/candle', tx: 3, ty: 4, light: { radius: 36, color: 0xffa050, intensity: 0.9, flicker: 'fire' } },
//              { key: 'interior/notice_board', tx: 6, ty: 2, notes: ['line 1', 'line 2'], label: 'Read the notices' } ],
//     map: `...ASCII...`,
//   };
//   prop fields: key (texture), tx/ty (tile it stands on: feet at the bottom of that tile, centred; fractional ok),
//     solid + w (collision width in tiles) + sh (collision height px, default 8), z (depth offset; hearth uses -16),
//     flat (lies on the floor, under everything), lift (draw it px higher, e.g. a candle on a table), flip, alpha, light {radius, color, intensity, flicker, oy (px above feet, default 10), ox},
//     notes + label (E shows the next line as a toast). A prop with no key and a light is an invisible light source.
//   Props in assets/interior/ (W x H px): hearth 48x48 (fireplace; put B or interior/fire in its opening), fire 16 (anim),
//     bar_counter 96x24, bar_counter_v 16x48, counter 64x24, stool, table_round 32x24, table_long 48x24, bench 32x16,
//     chair, throne 32, desk 32x24, war_table 64x32, keg_rack 32, barrel, crate, sack, bookshelf 32, potion_shelf 32,
//     goods_shelf 32, bed 16x32, cot 16x32, forge 32 (anim), anvil, weapon_rack 32, grindstone, coal, candles (anim),
//     candle (anim), lantern (anim), altar 48x32, pew 48x16, notice_board 32, cauldron (anim), herbs 32x16, banner 16x32,
//     coffin 16x32, sarcophagus 32, bones, tool_rack 32, antlers, fur_rug 32 (flat), rug_round 32 (flat),
//     lamp_great 32 (anim), spiral_stairs 32, post 16x32, net 32, stove (anim), kettle, door_exit. Unlisted size = 16x16.
//
// Tile art lives in assets/interior/ (tools/make-interior-art.js); it is aliased to tiles/in_* for the tileset.
['plank', 'flagstone', 'rug', 'wall_timber', 'wall_timber_hi', 'wall_stone', 'wall_stone_hi', 'wall_cap',
  'window_timber', 'shelf_wall', 'window_stone', 'stairs_down'].forEach((n) => {
  if (RR.ASSETS && RR.ASSETS[`interior/${n}`] && !RR.ASSETS[`tiles/in_${n}`]) RR.ASSETS[`tiles/in_${n}`] = RR.ASSETS[`interior/${n}`];
});
Object.assign(RR.LEGEND, {
  H: { tile: 'door', solid: true, spawn: 'interior_door' },
  f: { tile: 'in_plank' },
  l: { tile: 'in_flagstone' },
  o: { tile: 'in_rug' },
  h: { tile: 'in_wall_timber', solid: true },
  n: { tile: 'in_wall_stone', solid: true },
  '(': { tile: 'in_wall_cap', solid: true },
  '[': { tile: 'in_window_timber', solid: true },
  ']': { tile: 'in_shelf_wall', solid: true },
  ')': { tile: 'in_window_stone', solid: true },
  '{': { tile: 'in_stairs_down' },
  // The two entries below also register the upper wall courses in the tileset; the Interior scene autotiles them.
  '}': { tile: 'in_wall_stone_hi' },
  p: { tile: 'in_wall_timber_hi', spawn: 'interior_exit' },
});
Object.assign(RR.SPAWN_SPRITES, { interior_door: 'tiles/door', interior_exit: 'interior/door_exit' });
Object.assign(RR.ANIM_FPS, {
  'interior/fire': 9, 'interior/forge': 7, 'interior/candles': 7, 'interior/candle': 7, 'interior/lantern': 5,
  'interior/cauldron': 4, 'interior/lamp_great': 6, 'interior/stove': 5,
});

// Top-left tile of a region in the composed world, or null.
RR.regionOrigin = (regionId) => {
  const { regionW: W, regionH: H, layout } = RR.WORLD;
  for (let ry = 0; ry < layout.length; ry++) {
    const rx = layout[ry].indexOf(regionId);
    if (rx >= 0) return { tx: rx * W, ty: ry * H };
  }
  return null;
};

// World pixel spot just outside a door (region-local tile tx, ty): where the player stands after leaving.
RR.doorWorldPos = (regionId, tx, ty) => {
  const o = RR.regionOrigin(regionId);
  if (!o) return null;
  return { x: (o.tx + tx) * RR.TILE + RR.TILE / 2, y: (o.ty + ty) * RR.TILE + RR.TILE / 2 + 18 };
};

// Which interior the door at world tile (tx, ty) leads to.
RR.interiorAtDoor = (tx, ty) => {
  const { regionW: W, regionH: H, layout } = RR.WORLD;
  const regionId = (layout[Math.floor(ty / H)] || [])[Math.floor(tx / W)];
  const region = RR.regions[regionId];
  if (!region) return null;
  const lx = tx - Math.floor(tx / W) * W, ly = ty - Math.floor(ty / H) * H;
  const hit = (region.doors || []).find((d) => d.tx === lx && d.ty === ly);
  if (hit) return hit.interior;
  // fallback: an interior that names this door as its exit, or the region's only interior
  const ids = Object.keys(RR.interiors).filter((id) => RR.interiors[id].exitTo?.region === regionId);
  return ids.find((id) => RR.interiors[id].exitTo.tx === lx && RR.interiors[id].exitTo.ty === ly) || (ids.length === 1 ? ids[0] : null);
};

// Where an interior lets the player out when it was entered without returnTo (respawn, new game).
RR.interiorExit = (id) => {
  const e = RR.interiors[id]?.exitTo;
  return e ? RR.doorWorldPos(e.region, e.tx, e.ty) : null;
};

RR.enterInterior = (scene, id, returnTo) => {
  if (!RR.interiors[id] || scene._enteringInterior) return;
  scene._enteringInterior = true;
  // Phaser reuses the World scene object, so clear the guard when it stops; otherwise no door opens a second time.
  scene.events.once('shutdown', () => { scene._enteringInterior = false; });
  RR.Interact.locked = true;
  scene.player?.setVelocity?.(0, 0);
  scene.cameras.main.fadeOut(350, 0, 0, 0);
  scene.cameras.main.once('camerafadeoutcomplete', () => {
    RR.Interact.locked = false;
    scene.scene.start('Interior', { id, returnTo });
  });
};

// 'H': a building door in the overworld.
RR.spawners.interior_door = (scene, s) => {
  const door = scene.add.zone(s.x, s.y + 4, 16, 16);
  door.active = true;
  const id = RR.interiorAtDoor(s.tx, s.ty);
  const def = RR.interiors[id];
  if (!def) return door;
  RR.Lights?.add?.(scene, { x: s.x, y: s.y - 2 }, { radius: 26, color: 0xff9a4a, intensity: 0.55, flicker: 'fire', noGlow: true });
  RR.Interact.add(scene, door, {
    label: () => `Enter ${def.name}`, range: 22,
    onUse: () => RR.enterInterior(scene, id, { x: s.x, y: s.y + 18 }),
  });
  return door;
};

// Building facades (assets/town/) drawn over the ^/# footprints, with warm window light and chimney smoke.
RR.addWorldPlugin({
  name: 'facades',
  create(scene) {
    if (scene.scene.key !== 'World') return;
    const T = RR.TILE, low = RR.lowFx?.() || RR.LOW_FX;
    Object.entries(RR.regions).forEach(([id, region]) => {
      if (!region.facades) return;
      const o = RR.regionOrigin(id);
      if (!o) return;
      region.facades.forEach((f) => {
        if (!scene.textures.exists(f.key)) return;
        const x = (o.tx + f.tx) * T, bottom = (o.ty + f.ty + f.h) * T;
        const img = scene.add.image(x, bottom, f.key).setOrigin(0, 1).setDepth(bottom - 1);
        if (f.smoke && !low && scene.textures.exists('fx/dust')) {
          scene.add.particles(x + f.smoke[0], bottom - img.height + f.smoke[1], 'fx/dust', {
            speedY: { min: -14, max: -7 }, speedX: { min: 2, max: 7 }, lifespan: { min: 2600, max: 4200 },
            frequency: 420, maxAliveParticles: 10, alpha: { start: 0.45, end: 0 }, scale: { start: 0.8, end: 2.2 }, tint: 0x4a4450,
          }).setDepth(bottom + 1);
        }
      });
    });
  },
});

// A brand-new game wakes in The Last Lantern. The character creator / menu use RR.NEW_GAME_START directly;
// this covers ?play (and any path that starts World on a fresh save): redirect once, on the first World start.
RR.bus.on('game:new', () => { RR._townFreshStart = true; });
RR.bus.on('game:loaded', () => { RR._townFreshStart = false; });
RR.bus.on('bonfire:rest', ({ scene } = {}) => {
  if (scene?.isInterior) RR.ns('town', { restInterior: null, secrets: {} }).restInterior = scene.interiorId;
});
RR.addWorldPlugin({
  name: 'town_start',
  create(scene) {
    if (scene.scene.key !== 'World' || !RR._townFreshStart) return;
    RR._townFreshStart = false;
    const st = RR.NEW_GAME_START;
    if (RR.EDITOR || RR.params.has('world') || RR.ns('flags', {}).startedInTavern || scene.sceneData?.spawnAt || !st || !RR.interiors[st.data?.id]) return;
    scene.cameras.main.setAlpha(0);
    scene.time.delayedCall(0, () => scene.scene.start(st.scene, st.data));
  },
});
