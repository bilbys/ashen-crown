// Items of the Wyrmspine (WYRM team): the reforged blade, what it is made from, and a few finds.
Object.assign(RR.ITEMS, {
  wyrmglass: {
    id: 'wyrmglass', name: 'Wyrmglass', type: 'weapon', rarity: 'legendary', icon: 'wyrm/items/wyrmglass', stack: 1,
    stats: { damage: 33, speed: 1.12, reach: 26, crit: 0.1, critMult: 0.25 }, price: 3000, legendary: true, effect: 'wyrmglass', noSell: true,
    lore: 'Glass that was a dragon\'s breath, around a heart that was a dragon\'s. It breaks in every wound, and it always comes home.',
  },
  wyrmglass_hilt: {
    id: 'wyrmglass_hilt', name: 'The Smith\'s Own Hilt', type: 'key', rarity: 'epic', icon: 'wyrm/items/wyrmglass_hilt', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Made for a sword that was never ordered. A stump of black glass is still seated in it, and the edge is still sharp.',
  },
  wyrm_heart: {
    id: 'wyrm_heart', name: 'Heart of the Blue Wyrm', type: 'key', rarity: 'legendary', icon: 'wyrm/items/wyrm_heart', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Heavy as an anvil, and still warm. If you hold it long enough, it starts to keep time with yours.',
  },
  cinder_scale: {
    id: 'cinder_scale', name: 'Cinder Scale', type: 'material', rarity: 'uncommon', icon: 'wyrm/items/cinder_scale', stack: 20, stats: {}, price: 14,
    lore: 'Shed by a whelp. Smiths line their gloves with them.',
  },
  ring_caldera: {
    id: 'ring_caldera', name: 'Ring of the Caldera', type: 'ring', rarity: 'epic', icon: 'wyrm/items/ring_caldera', stack: 1, stats: { damage: 3, maxStamina: 15, armor: 2 }, price: 620, special: true,
    lore: 'It was thrown into the fire as an offering, and it was sent back.',
  },
});
