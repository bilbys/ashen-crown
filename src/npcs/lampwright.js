// The lamp-keepers (v1.4): one comes to every lit beacon (src/world/beacons.js) and sells what a traveller needs.
// Also here, because it must load after the foes: lit beacons keep foes off their roads (RR.spawnFromRecord is wrapped).
{
RR.NPCS.lampwright = { id: 'lampwright', name: 'Lamp-keeper', title: 'Of the Lantern Road', wander: 0, sprite: 'npcs/lampwright_idle', portrait: 'portraits/lampwright', dialogue: 'lampwright' };
RR.SPAWN_SPRITES.npc_lampwright = 'npcs/lampwright_idle';
RR.ANIM_FPS['npcs/lampwright_idle'] = 2;
RR.SHOPS.lampwright = { name: 'The Keeper\'s Pack', npc: 'lampwright', stock: [
  { id: 'potion_health', price: 30 }, { id: 'potion_mana', price: 35 }, { id: 'potion_health_greater', price: 90 }, { id: 'ration', price: 12 }, { id: 'scroll_return', price: 60 },
] };
const D = RR.DIALOGUE;
D.lampwright = { branch: [{ if: { met: false }, to: 'lampwright.first' }, { to: 'lampwright.hub' }] };
D['lampwright.first'] = { text: 'I saw it catch from the far side of the hills. Somebody has to keep it fed. It may as well be me.', next: 'lampwright.hub' };
D['lampwright.hub'] = {
  text: ['The road is quieter since it lit. The dead do not like to be seen.', () => { const c = RR.Beacons.count(); return `${c.lit} of ${c.of} beacons burn. I count them every night.`; }, 'Rest at the fire. I will watch.'],
  choices: [
    { text: 'What do you have?', do: { shop: 'lampwright' }, kind: 'shop' },
    { text: 'Which beacons are still cold?', to: 'lampwright.cold' },
    { text: 'Keep it burning.', kind: 'leave' },
  ],
};
D['lampwright.cold'] = { text: () => { const cold = Object.keys(RR.BEACONS).filter((id) => !RR.Beacons.isLit(id) && RR.Passes.isOpen(id)).map((id) => RR.regions[id].name.replace(/^The /, 'the ')); return cold.length ? `Cold still: ${cold.join(', ')}. Each wants a deed done in its own land first.` : 'None that you can reach. The rest lie behind roads that are still shut.'; }, next: 'lampwright.hub' };

// foes that would stand near the road of a lit land stay away
const base = RR.spawnFromRecord;
RR.spawnFromRecord = (scene, rec) => {
  const def = RR.ENEMY_TYPES[rec.type];
  if (scene.scene.key === 'World' && def && !def.boss && rec.s && RR.Beacons.quietAt(rec.s.x, rec.s.y)) return null;
  return base(scene, rec);
};
}
