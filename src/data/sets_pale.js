// PALE items and the Regalia of the Pale Hunt. The set's effects live in src/world/pale_set.js.
// `places: []` on purpose: its pieces never drop from chests or elites. Where they are:
//   helm   the Pale Huntsman's first death          chest  the Warden's quest "The Last Hunt"
//   gloves the Ice Palace: a fake wall north of the choir, then a moon door that opens once the Huntsman is dead
//   boots  the White Mother's hollow, opened with the Huntsman's horn
{
Object.assign(RR.ITEMS, {
  huntsman_horn: { id: 'huntsman_horn', name: 'Horn of the Pale Hunt', type: 'key', rarity: 'epic', icon: 'pale/huntsman_horn', stack: 1, stats: {}, price: 0, noSell: true, lore: 'One note. Everything that has ever been chased remembers it.' },
  hollow_antler: { id: 'hollow_antler', name: 'Hollow Antler', type: 'key', rarity: 'uncommon', icon: 'pale/hollow_antler', stack: 10, stats: {}, price: 0, noSell: true, lore: 'Hold it to your ear. That is not the wind, and it is not the sea.' },
  ring_moonpetal: { id: 'ring_moonpetal', name: 'Moonpetal Ring', type: 'ring', rarity: 'epic', icon: 'pale/ring_moonpetal', stack: 1, stats: { crit: 0.06, maxStamina: 12, moveSpeed: 0.04 }, price: 600, special: true, lore: 'The flower has been open for four hundred years. It is waiting for a morning it likes.' },
  wardens_lantern: { id: 'wardens_lantern', name: 'Warden\'s Lamp-Charm', type: 'ring', rarity: 'epic', icon: 'pale/wardens_lantern', stack: 1, stats: { maxHp: 24, armor: 4 }, price: 600, special: true, lore: 'A lantern small enough to wear. Four stags walk around and around inside it.' },
});
const pieces = {
  helm: ['Antlers of the Pale Hunt', { armor: 8, crit: 0.05 }, 'A king\'s helm. The antlers were a joke between him and his daughter, once.'],
  chest: ['Coat of the Pale Hunt', { armor: 13, maxHp: 30 }, 'Saelith sewed it the winter he rode out. She had finished it before she understood that he would not be back for it.'],
  gloves: ['Archer\'s Hands of the Pale Hunt', { armor: 5, damage: 5 }, 'Two fingers are worn through. He never stopped practising. There was nothing else to do.'],
  boots: ['Snowstep Boots of the Pale Hunt', { armor: 5, moveSpeed: 0.08, maxStamina: 10 }, 'The White Mother kept them dry for him. She thought that he would come home on foot.'],
};
const ids = Object.entries(pieces).map(([slot, [name, stats, lore]]) => {
  const id = `palehunt_${slot}`;
  RR.ITEMS[id] = { id, name, type: slot, rarity: 'legendary', icon: `pale/${id}`, stack: 1, stats, price: 4000, lore, set: 'palehunt', tier: 3, noSell: true, noAffix: true };
  return id;
});
RR.SETS.palehunt = {
  id: 'palehunt', name: 'Regalia of the Pale Hunt', legendary: true, color: 0xa8d0ff, tier: 3, places: [], pieces: ids,
  bonuses: {
    2: { stats: { moveSpeed: 0.05 }, text: '+5% Move Speed. Rolling leaves a pale double that foes turn on; it shatters and chills them', effect: 'palehunt_double' },
    4: { stats: { damage: 5 }, text: '+5 Damage. A pale hound hunts beside you, heavy attacks loose a piercing moon-arrow, and ice never slips under you', effect: 'palehunt_hunt' },
  },
  hint: 'The Pale Huntsman, the Warden\'s last favour, a palace room that waits for a death, and a white tree that waits for a horn.',
};
}
