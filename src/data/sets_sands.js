// SANDS items and the Dunestalker set. The set's effects live in src/world/sands_set.js.
// `places: []` on purpose: its pieces never drop from chests or elites. Where they are:
//   helm   Endless Crypt floor 5: kill the Warden, offer 3 grave seals        chest   floor 10: the same with 5 seals
//   gloves the Fifth Grave: find the Hollow Sea's four other secrets, then beat what is buried there
//   boots  Tamar's quest "The Bell Below"
{
const K = (id, name, rarity, icon, lore, extra) => ({ id, name, type: 'key', rarity, icon, stack: 1, stats: {}, price: 0, lore, noSell: true, ...extra });
Object.assign(RR.ITEMS, {
  grave_seal: K('grave_seal', 'Grave Seal', 'rare', 'sands/grave_seal', 'A promise pressed in green bronze: stay down. The dead who carry it are the ones who did not.', { stack: 20 }),
  caravan_ledger: K('caravan_ledger', 'Caravan Ledger', 'uncommon', 'sands/caravan_ledger', 'Nine wagons of salt, oil and cloth. On the last page, six names and no price.'),
  spiced_water: {
    id: 'spiced_water', name: 'Spiced Well-Water', type: 'consumable', rarity: 'uncommon', icon: 'sands/spiced_water', stack: 10, stats: {}, price: 45,
    use: { heal: 45, stamina: 60 }, lore: 'Cinnamon, salt, and something that hides the taste of the well. Do not ask what it hides.',
  },
  desert_draught: {
    id: 'desert_draught', name: 'Caravan Draught', type: 'consumable', rarity: 'rare', icon: 'sands/water_skin', stack: 5, stats: {}, price: 90,
    use: { buff: { id: 'desert_draught', stats: { moveSpeed: 0.14, armor: 4 }, duration: 60000 } }, lore: 'Drunk by caravan runners before a crossing. The ones who make it recommend it warmly.',
  },
});

const pieces = {
  helm: ['Dunestalker\'s Mask', { armor: 6, crit: 0.05, maxStamina: 10 }, 'Linen wound nine times. The tenth is the one that goes over the eyes, and is done for you.'],
  chest: ['Dunestalker\'s Wrappings', { armor: 11, maxHp: 25 }, 'Burrower plate on grave linen. The worm gave up the plate. The linen is on loan.'],
  gloves: ['Dunestalker\'s Claws', { armor: 5, damage: 4, crit: 0.04 }, 'For digging in, the maker wrote. And then, smaller: for digging out.'],
  boots: ['Dunestalker\'s Treads', { armor: 5, moveSpeed: 0.08, maxStamina: 10 }, 'They leave no track. Tamar\'s brother wore them the night nobody came back to say so.'],
};
const ids = Object.entries(pieces).map(([slot, [name, stats, lore]]) => {
  const id = `dunestalker_${slot}`;
  RR.ITEMS[id] = { id, name, type: slot, rarity: 'legendary', icon: `sands/${id}`, stack: 1, stats, price: 4000, lore, set: 'dunestalker', tier: 4, noSell: true, noAffix: true };
  return id;
});
RR.SETS.dunestalker = {
  id: 'dunestalker', name: 'The Dunestalker', legendary: true, color: 0xd8b070, tier: 4, places: [], pieces: ids,
  bonuses: {
    2: { stats: { maxStamina: 15 }, text: '+15 Stamina. Rolling throws up ash that slows foes and breaks their stride', effect: 'dunestalker_ash' },
    4: { stats: { crit: 0.08 }, text: '+8% Crit. Stand still after a roll to sink into the ash, untouchable; attack to burst out for triple damage', effect: 'dunestalker_bury' },
  },
  hint: 'The Endless Crypt\'s fifth and tenth floors, Tamar of the caravan, and a grave in the Hollow Sea that nobody finished counting.',
};
}
