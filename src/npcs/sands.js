// The people of the caravan camp (SANDS). Dialogue: src/data/dialogue_sands.js. Art: assets/sands/<id>_idle.png, portrait_<id>.png.
// Tamar and Fenn stand outdoors (map characters in regions/hollow_sea.js); the others live in the tents (interiors/sands_*.js).
{
const LIST = {
  caravan_master: { name: 'Ishra Vane', title: 'Caravan Master', wander: 0, home: { region: 'hollow_sea', interior: 'sands_pavilion' } },
  sands_trader: { name: 'Odd Bellam', title: 'Desert Trader', wander: 0, shop: 'sands_trader', home: { region: 'hollow_sea', interior: 'sands_bazaar' } },
  sands_water: { name: 'Old Nahl', title: 'Water-Seller', wander: 0, home: { region: 'hollow_sea', interior: 'sands_resthouse' } },
  sands_guard: { name: 'Tamar', title: 'Keeper of the Gate', ch: '\u00e6', tile: 'dry_dirt', wander: 10, home: { region: 'hollow_sea' } },
  sands_scholar: { name: 'Fenn Quill', title: 'Scholar of What Is Below', ch: '\u00e7', tile: 'dry_dirt', wander: 10, home: { region: 'hollow_sea' } },
};
Object.entries(LIST).forEach(([id, n]) => {
  const sprite = `sands/${id}_idle`;
  RR.NPCS[id] = Object.assign(n, { id, sprite, portrait: `sands/portrait_${id}`, dialogue: id });
  RR.SPAWN_SPRITES[`npc_${id}`] = sprite;
  RR.ANIM_FPS[sprite] = 2;
  RR.spawners[`npc_${id}`] = (scene, s) => { const npc = new RR.NPC(scene, s.x, s.y, id); (scene.npcs = scene.npcs || []).push(npc); return npc; };
});
Object.assign(RR.ANIM_FPS, { 'sands/cookfire': 8, 'sands/pack_beast': 1 });
}
