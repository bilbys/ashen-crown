// Crafting recipes (CRAFT team). A recipe's id is the id of the item it makes.
//   RR.RECIPES[id] = {id, out, qty, station: 'forge'|'alchemy', cat, tier, gold, start, needs: [[itemId, n], ...]}
//   start: known from the beginning. The rest are learned from scrolls ('recipe_<id>' items), which drop in places of
//   the recipe's tier or above. A piece of gear in `needs` is used up; its reforge level and affixes carry over.
//   gold is at least what the result sells for, so crafting is never a way to mint money.
// Legendary items can never be crafted: RR.Craft refuses them even if one is added here.
RR.CRAFT_STATIONS = {
  forge: { name: 'The Workbench', sub: 'Ashforge Smithy', verb: 'Forge', cats: [['weapon', 'Weapons'], ['armor', 'Armor'], ['trinket', 'Rings'], ['upgrade', 'Upgrades']] },
  alchemy: { name: 'The Alembic', sub: 'Nettle\'s Apothecary', verb: 'Brew', cats: [['brew', 'Potions'], ['bomb', 'Bombs'], ['oil', 'Oils']] },
};
RR.RECIPES = {};
(() => {
  const R = (station, cat, tier, start, gold, id, qty, needs) => { RR.RECIPES[id] = { id, out: id, qty, station, cat, tier, gold, start: !!start, needs }; };
  const F = 'forge', A = 'alchemy';
  // ---- forge: station, category, tier, known at start, gold, item, quantity, ingredients
  R(F, 'weapon', 1, 1, 45, 'ash_spear', 1, [['driftwood', 4], ['iron_ore', 4], ['beast_hide', 1]]);
  R(F, 'weapon', 2, 0, 110, 'serpent_fang', 1, [['iron_ore', 6], ['venom_sac', 5], ['beast_hide', 2]]);
  R(F, 'weapon', 3, 0, 140, 'rimefang_spear', 1, [['driftwood', 5], ['dark_ore', 4], ['frost_shard', 6]]);
  R(F, 'weapon', 4, 0, 300, 'blacksteel_greatsword', 1, [['dark_ore', 14], ['beast_hide', 4], ['soul_essence', 3], ['rune_stone', 1]]);
  R(F, 'armor', 1, 1, 40, 'hide_coat', 1, [['beast_hide', 5], ['iron_ore', 2]]);
  R(F, 'armor', 1, 1, 35, 'hunter_boots', 1, [['beast_hide', 4], ['driftwood', 1]]);
  R(F, 'armor', 2, 0, 40, 'herbalist_gloves', 1, [['beast_hide', 2], ['grimleaf', 6], ['venom_sac', 2]]);
  R(F, 'armor', 3, 0, 110, 'wraithveil_hood', 1, [['beast_hide', 2], ['soul_essence', 2], ['frost_shard', 4]]);
  R(F, 'armor', 3, 0, 105, 'ashsilk_wraps', 1, [['beast_hide', 2], ['ember_shard', 4], ['soul_essence', 2]]);
  R(F, 'armor', 4, 0, 310, 'blacksteel_plate', 1, [['dark_ore', 16], ['beast_hide', 4], ['rune_stone', 2]]);
  R(F, 'trinket', 2, 0, 40, 'ring_venomward', 1, [['iron_ore', 3], ['venom_sac', 4], ['fen_cap', 3]]);
  R(F, 'trinket', 3, 0, 115, 'ring_soulbound', 1, [['dark_ore', 2], ['soul_essence', 3], ['rune_stone', 1]]);
  R(F, 'upgrade', 1, 1, 45, 'tempered_sword', 1, [['iron_sword', 1], ['iron_ore', 5], ['beast_hide', 1]]);
  R(F, 'upgrade', 2, 0, 95, 'reinforced_helm', 1, [['iron_helm', 1], ['iron_ore', 6], ['beast_hide', 2]]);
  R(F, 'upgrade', 3, 0, 130, 'warded_mail', 1, [['chainmail', 1], ['dark_ore', 5], ['rune_stone', 1]]);
  // ---- alchemy
  R(A, 'brew', 1, 1, 10, 'potion_health', 1, [['grimleaf', 3], ['fen_cap', 1]]);
  R(A, 'brew', 1, 1, 10, 'potion_mana', 1, [['fen_cap', 3], ['bone_dust', 1]]);
  R(A, 'brew', 1, 1, 8, 'antidote', 1, [['grimleaf', 2], ['venom_sac', 1]]);
  R(A, 'brew', 1, 1, 8, 'hunters_stew', 1, [['ration', 1], ['fen_cap', 2], ['grimleaf', 1]]);
  R(A, 'brew', 2, 0, 24, 'potion_health_greater', 1, [['potion_health', 1], ['grimleaf', 4], ['ember_shard', 1]]);
  R(A, 'brew', 2, 0, 24, 'potion_mana_greater', 1, [['potion_mana', 1], ['fen_cap', 4], ['frost_shard', 1]]);
  R(A, 'brew', 2, 0, 20, 'ironhide_draught', 1, [['iron_ore', 2], ['grimleaf', 3], ['beast_hide', 1]]);
  R(A, 'brew', 2, 0, 18, 'swift_tonic', 1, [['beast_hide', 1], ['fen_cap', 3], ['grimleaf', 2]]);
  R(A, 'brew', 3, 0, 32, 'wrath_draught', 1, [['ember_shard', 2], ['venom_sac', 1], ['soul_essence', 1]]);
  R(A, 'brew', 3, 0, 40, 'potion_soul', 1, [['potion_health_greater', 1], ['soul_essence', 2]]);
  R(A, 'bomb', 1, 1, 22, 'bomb_fire', 2, [['ember_shard', 1], ['driftwood', 1], ['iron_ore', 1]]);
  R(A, 'bomb', 2, 0, 24, 'bomb_poison', 2, [['venom_sac', 1], ['fen_cap', 3], ['iron_ore', 1]]);
  R(A, 'bomb', 2, 0, 24, 'bomb_shrapnel', 2, [['bone_dust', 4], ['iron_ore', 2], ['driftwood', 1]]);
  R(A, 'bomb', 3, 0, 28, 'bomb_frost', 2, [['frost_shard', 2], ['iron_ore', 1]]);
  R(A, 'oil', 1, 1, 15, 'oil_fire', 1, [['ember_shard', 1], ['grimleaf', 2]]);
  R(A, 'oil', 2, 0, 15, 'potion_poison', 1, [['venom_sac', 2], ['fen_cap', 2]]);
  R(A, 'oil', 2, 0, 15, 'oil_bleed', 1, [['bone_dust', 3], ['venom_sac', 1]]);
  R(A, 'oil', 3, 0, 16, 'oil_frost', 1, [['frost_shard', 2], ['grimleaf', 2]]);

  // One scroll per learnable recipe. Picking it up (or buying it) teaches the recipe at once; it never keeps a slot.
  Object.values(RR.RECIPES).forEach((r) => {
    const it = RR.ITEMS[r.out];
    if (r.start || !it) return;
    RR.ITEMS[`recipe_${r.id}`] = {
      id: `recipe_${r.id}`, name: `Recipe: ${it.name}`, type: 'material', rarity: r.tier >= 3 ? 'rare' : 'uncommon', icon: 'craft/recipe_scroll',
      stack: 1, stats: {}, price: 40 + 40 * r.tier, noSell: true, recipe: r.id,
      lore: r.station === 'forge' ? 'A smith\'s notes, singed at the edges.' : 'Nettle\'s handwriting, or somebody imitating it.',
    };
  });
})();
