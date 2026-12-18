// The wandering merchant of the world events (src/systems/world_events.js): Vesk, who turns up on the roads with rare
// wares (RR.SHOPS.peddler.stock is rolled when the event starts). Art: npcs/peddler_idle.png, portraits/peddler.png.
{
RR.NPCS.peddler = { id: 'peddler', name: 'Vesk', title: 'Wandering Merchant', wander: 0, sprite: 'npcs/peddler_idle', portrait: 'portraits/peddler', dialogue: 'peddler' };
RR.SPAWN_SPRITES.npc_peddler = 'npcs/peddler_idle';
RR.ANIM_FPS['npcs/peddler_idle'] = 2;
RR.spawners.npc_peddler = (scene, s) => { const npc = new RR.NPC(scene, s.x, s.y, 'peddler'); (scene.npcs = scene.npcs || []).push(npc); return npc; };
RR.SHOPS.peddler = { name: 'Vesk\'s Pack', npc: 'peddler', stock: [] };

const D = RR.DIALOGUE;
D.peddler = { branch: [{ if: { met: false }, to: 'peddler.first' }, { to: 'peddler.hub' }] };
D['peddler.first'] = { text: 'Vesk. I go where the roads go, and I never stay. Buy now, or buy never.', next: 'peddler.hub' };
D['peddler.hub'] = {
  text: ['Everything here walked a long way to meet you.', 'Rare things, fair prices. Mostly fair.', 'The pack is lighter every town. Help it along.'],
  choices: [
    { text: 'Show me the pack.', do: { shop: 'peddler' }, kind: 'shop' },
    { text: 'Where did you find all this?', to: 'peddler.where' },
    { text: 'Safe roads.', kind: 'leave' },
  ],
};
D['peddler.where'] = { text: 'On people who no longer needed it. I ask the roads, not the owners.', next: 'peddler.hub' };
}
