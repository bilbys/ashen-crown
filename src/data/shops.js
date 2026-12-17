// Shops opened from dialogue ({shop: id}). Buy prices are set here; items come from src/data/items.js.
// The Shop screen should skip stock whose id is missing from RR.ITEMS.
RR.SHOPS = {
  blacksmith: {
    name: "Brann's Forge", npc: 'blacksmith',
    stock: [
      { id: 'iron_sword', price: 40 },
      { id: 'iron_mace', price: 100 },
      { id: 'bone_axe', price: 110 },
      { id: 'knight_longsword', price: 280 },
      { id: 'leather_hood', price: 25 },
      { id: 'iron_helm', price: 85 },
      { id: 'leather_jerkin', price: 30 },
      { id: 'chainmail', price: 125 },
      { id: 'knight_plate', price: 360 },
      { id: 'leather_gloves', price: 22 },
      { id: 'iron_gauntlets', price: 110 },
      { id: 'worn_boots', price: 22 },
      { id: 'iron_greaves', price: 110 },
    ],
  },
  merchant: {
    name: "Pell's Sundries", npc: 'merchant',
    stock: [
      { id: 'potion_health', price: 30 },
      { id: 'potion_mana', price: 28 },
      { id: 'potion_health_greater', price: 85 },
      { id: 'potion_mana_greater', price: 80 },
      { id: 'ration', price: 8 },
      { id: 'scroll_return', price: 90 },
      { id: 'crypt_key', price: 150 },
      { id: 'bramble_root', price: 130 },
      { id: 'ring_bone', price: 45 },
      { id: 'ring_jade', price: 90 },
      { id: 'ring_windrunner', price: 320 },
    ],
  },
  witch: {
    name: "Nettle's Cauldron", npc: 'witch',
    stock: [
      { id: 'potion_health', price: 26 },
      { id: 'potion_health_greater', price: 80 },
      { id: 'potion_mana_greater', price: 75 },
      { id: 'potion_soul', price: 135 },
      { id: 'potion_poison', price: 50 },
      { id: 'rune_stone', price: 120 },
      { id: 'storm_rod', price: 280 },
      { id: 'skull_relic', price: 300 },
      { id: 'frost_idol', price: 285 },
      { id: 'soul_lantern', price: 660 },
      { id: 'fleeing_hourglass', price: 680 },
    ],
  },
};
