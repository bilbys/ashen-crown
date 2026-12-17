// Raiment of the Undertow, the legendary set of the Drowned City (DROWNED). Shape: src/data/sets.js. Effects: src/world/drowned_set.js.
// places is empty on purpose: its pieces never come from ordinary chests.
(() => {
const id = 'undertow';
const pieces = {
  helm: ['Crown of the Undertow', { armor: 5, maxHp: 15 }, 'She wore it over the veil. It is the only part of her that the sea did not change.'],
  chest: ['Mantle of the Undertow', { armor: 8, maxStamina: 20 }, 'Osric was married in it. He says it has always dried quickly.'],
  gloves: ['Grips of the Undertow', { armor: 3, damage: 3 }, 'A diver\'s gloves. They close by themselves, a little, when the tide turns.'],
  boots: ['Waders of the Undertow', { armor: 4, maxStamina: 15 }, 'The bishop kept them by the door of his cell. He had been expecting water for years, and nobody had listened.'],
};
// the item type of each slot is copied from a set that already works
const typeOf = (slot) => RR.ITEMS[`hollow_king_${slot}`]?.type || slot;
Object.entries(pieces).forEach(([slot, [name, stats, lore]]) => {
  RR.ITEMS[`${id}_${slot}`] = { id: `${id}_${slot}`, name, type: typeOf(slot), rarity: 'legendary', icon: `drowned/${id}_${slot}`, stack: 1, stats, price: 4000, lore, set: id, tier: 4, noSell: true, noAffix: true };
});
RR.SETS[id] = {
  id, name: 'Raiment of the Undertow', legendary: true, color: 0x40e0c8, tier: 4, places: [], pieces: Object.keys(pieces).map((s) => `${id}_${s}`),
  bonuses: {
    2: { stats: { maxStamina: 20 }, text: '+20 Stamina. A dodge roll leaves a whirlpool that drags foes together and chills them (every 1.8 s).', effect: 'undertow_wake' },
    4: { stats: { damage: 4 }, text: '+4 Damage. Ten hits bring High Tide: for 8 s every swing sends a wave through all foes before you and heals a little.', effect: 'undertow_tide' },
  },
  hint: 'helm: the Drowned Queen; boots: a secret in the Drowned Cathedral; gloves: Corran the diver, in Saltrest; chest: the harbour elder, for the Queen\'s rest.',
};
})();
