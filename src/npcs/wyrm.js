// Hesk, the hermit of the Wyrmspine (WYRM team). Map character х. Dialogue: src/data/dialogue_wyrm.js.
{
const id = 'wyrm_hermit';
RR.NPCS[id] = { id, name: 'Hesk', title: 'Hermit of the Wyrmspine', ch: 'х', tile: 'ash', wander: 14, home: { region: 'wyrmspine' }, sprite: 'wyrm/npc_hermit_idle', portrait: 'wyrm/portrait_hermit', dialogue: id };
RR.SPAWN_SPRITES[`npc_${id}`] = RR.NPCS[id].sprite;
RR.ANIM_FPS[RR.NPCS[id].sprite] = 2;
RR.LEGEND['х'] = { tile: 'ash', spawn: `npc_${id}` };
RR.spawners[`npc_${id}`] = (scene, s) => {
  const npc = new RR.NPC(scene, s.x, s.y, id);
  (scene.npcs = scene.npcs || []).push(npc);
  return npc;
};
}
