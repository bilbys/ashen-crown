// Emberwick (v0.38): the town of the dead on the Cinder Shelf, in the Underworld (src/world/under.js places them).
//   uw_warden   Ossery Tallow, the Lampwarden: keeps the town lit; sends you to the soul chains (mq5_chains)
//   uw_trader   Mother Cinder: trades in last things          uw_smith   Gharr, the bone-smith: arms for the deep
//   uw_mourner  the Mourner: stands at the well, knows the old songs
//   uw_pim      Pim: a child behind a false wall in the west of town, who has lost her name (the secret questline)
// Dialogue: src/data/dialogue_under.js. Quests: src/data/quests_under.js. Art: tools/make-under-town-art.js.
{
const folk = {
  uw_warden: { name: 'Ossery Tallow', title: 'Lampwarden of Emberwick', wander: 0 },
  uw_trader: { name: 'Mother Cinder', title: 'Trader of Last Things', wander: 0, shop: 'uw_trader' },
  uw_smith: { name: 'Gharr', title: 'Bone-smith', wander: 0, shop: 'uw_smith' },
  uw_mourner: { name: 'The Mourner', title: 'Singer at the Well', wander: 16 },
  uw_pim: { name: 'Pim', title: 'A Lost Child', wander: 6 },
};
Object.entries(folk).forEach(([id, n]) => {
  RR.NPCS[id] = { id, ...n, home: { region: 'hollowmere' }, sprite: `npcs/${id}_idle`, portrait: `portraits/${id}`, dialogue: id };
  RR.SPAWN_SPRITES[`npc_${id}`] = `npcs/${id}_idle`;
  RR.ANIM_FPS[`npcs/${id}_idle`] = 2;
  RR.spawners[`npc_${id}`] = (scene, s) => { const npc = new RR.NPC(scene, s.x, s.y, id); (scene.npcs = scene.npcs || []).push(npc); return npc; };
});
RR.SHOPS.uw_trader = {
  name: 'Mother Cinder\'s Stall', npc: 'uw_trader',
  stock: [
    { id: 'potion_health_greater', price: 80 }, { id: 'potion_soul', price: 150 }, { id: 'potion_mana_greater', price: 80 }, { id: 'ration', price: 10 },
    { id: 'soul_essence', price: 95 }, { id: 'rune_stone', price: 170 }, { id: 'ember_shard', price: 36 }, { id: 'scroll_return', price: 80 }, { id: 'soul_lantern', price: 420 },
  ],
};
RR.SHOPS.uw_smith = {
  name: 'Gharr\'s Anvil', npc: 'uw_smith',
  stock: [
    { id: 'executioner_blade', price: 950 }, { id: 'blacksteel_greatsword', price: 980 }, { id: 'oathbreaker', price: 1040 }, { id: 'wyrmtooth_glaive', price: 1000 },
    { id: 'nightglass_kris', price: 940 }, { id: 'tower_shield', price: 520 },
  ].filter((s) => RR.ITEMS[s.id]),
};
}
