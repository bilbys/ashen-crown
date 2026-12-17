// Saelith, last Warden of the Pale Wood (PALE). Dialogue: src/data/dialogue_pale.js. Art: assets/pale/warden_idle.png, warden_portrait.png.
// She stands at the fire of the Warden's Vigil (map character φ in regions/pale_wood.js).
{
const id = 'pale_warden', sprite = 'pale/warden_idle';
RR.NPCS[id] = { id, name: 'Saelith', title: 'Warden of the Pale Wood', ch: 'φ', tile: 'snow', wander: 8, home: { region: 'pale_wood' }, sprite, portrait: 'pale/warden_portrait', dialogue: id };
RR.SPAWN_SPRITES[`npc_${id}`] = sprite;
RR.ANIM_FPS[sprite] = 2;
RR.spawners[`npc_${id}`] = (scene, s) => { const npc = new RR.NPC(scene, s.x, s.y, id); (scene.npcs = scene.npcs || []).push(npc); return npc; };
}
