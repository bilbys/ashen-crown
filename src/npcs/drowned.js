// The people of Saltrest (DROWNED). Dialogue: src/data/dialogue_drowned.js. Art: assets/drowned/<id>_idle.png, <id>_portrait.png.
// Hester and Corran stand outdoors (map characters in regions/drowned_city.js); the others live in interiors/drowned_houses.js.
// harbour_elder is also the keeper of an Act IV chapter (src/npcs/act4.js puts its own pages in front of his).
{
const LIST = {
  harbour_elder: { name: 'Osric Thane', title: 'Harbour Elder, Drowned', wander: 0, home: { region: 'drowned_city', interior: 'drowned_elders_hall' } },
  dr_chandler: { name: 'Tobias Reave', title: 'Chandler', wander: 0, shop: 'dr_chandler', home: { region: 'drowned_city', interior: 'drowned_chandlery' } },
  dr_innkeeper: { name: 'Bettany Low', title: 'Keeper of the Low Tide', wander: 0, home: { region: 'drowned_city', interior: 'drowned_low_tide' } },
  dr_widow: { name: 'Hester Quill-Marsh', title: 'Net-Mender', ch: 'Т', tile: 'dr_plank', wander: 10, home: { region: 'drowned_city' } },
  dr_diver: { name: 'Corran Dace', title: 'Diver', ch: 'Х', tile: 'dr_plank', wander: 10, home: { region: 'drowned_city' } },
};
Object.entries(LIST).forEach(([id, n]) => {
  const sprite = `drowned/${id}_idle`;
  RR.NPCS[id] = Object.assign(n, { id, sprite, portrait: `drowned/${id}_portrait`, dialogue: id });
  RR.SPAWN_SPRITES[`npc_${id}`] = sprite;
  RR.ANIM_FPS[sprite] = 2;
  RR.spawners[`npc_${id}`] = (scene, s) => { const npc = new RR.NPC(scene, s.x, s.y, id); (scene.npcs = scene.npcs || []).push(npc); return npc; };
});
}
