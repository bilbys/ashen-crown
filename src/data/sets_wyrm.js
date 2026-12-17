// Wyrmscale, the legendary set of the Wyrmspine (WYRM team). Shape: src/data/sets.js. Effects: src/world/wyrm_gear.js.
// places is empty on purpose: its pieces never come from ordinary chests.
(() => {
const id = 'wyrmscale';
const pieces = {
  helm: ['Wyrmscale Helm', { armor: 5, crit: 0.04 }, 'Hesk boiled the scales for a week. He says they complained.'],
  chest: ['Wyrmscale Hauberk', { armor: 8, maxHp: 25 }, 'It is warm on the inside. It has been warm for four hundred years.'],
  gloves: ['Wyrmscale Claws', { armor: 3, damage: 3 }, 'The smiths wore them to reach into the fire. Some of them reached too far.'],
  boots: ['Wyrmscale Greaves', { armor: 4, maxStamina: 15 }, 'Made for a man whose work was to stand where nobody should stand.'],
};
// the item type of each slot is copied from a set that already works
const typeOf = (slot) => RR.ITEMS[`hollow_king_${slot}`]?.type || slot;
Object.entries(pieces).forEach(([slot, [name, stats, lore]]) => {
  RR.ITEMS[`${id}_${slot}`] = { id: `${id}_${slot}`, name, type: typeOf(slot), rarity: 'legendary', icon: `wyrm/items/${id}_${slot}`, stack: 1, stats, price: 4000, lore, set: id, tier: 4, noSell: true, noAffix: true };
});
RR.SETS[id] = {
  id, name: 'Wyrmscale', legendary: true, color: 0x7aa0d8, tier: 4, places: [], pieces: Object.keys(pieces).map((s) => `${id}_${s}`),
  bonuses: {
    2: { stats: { armor: 4 }, text: '+4 Armor. Fire and lava hurt 70% less, and every burn restores stamina.', effect: 'wyrm_hide' },
    4: { stats: { damage: 4 }, text: '+4 Damage. A dodge roll ends in a burst of blue fire (every 2.5 s).', effect: 'wyrm_landing' },
  },
  hint: 'gloves: a secret on the Wyrmspine; boots: a secret in the Lava Forge; chest: the Wyrm of the Blue Fire; helm: Hesk, for the wyrm\'s end.',
};
})();
