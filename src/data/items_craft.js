// Crafting items (CRAFT team): new materials, craft-only gear, thrown bombs, weapon oils and brews.
// Adds to RR.ITEMS (src/data/items.js). Recipes: src/data/recipes.js. Icons: assets/craft/ (tools/make-craft-art.js).
//
// use.bomb = {kind, r, dmg} and use.oil / use.cure are run by src/systems/crafting.js; everything else in `use`
// is the normal consumable format. `crafted: true` keeps gear out of random '@gear' drops (src/items/loot.js).
(() => {
  const add = (it) => { RR.ITEMS[it.id] = it; return it; };
  const M = (id, name, rarity, price, lore) => add({ id, name, type: 'material', rarity, icon: `craft/materials/${id}`, stack: 99, stats: {}, price, lore });
  const G = (id, type, name, rarity, stats, price, lore) => add({ id, name, type, rarity, icon: `craft/gear/${id}`, stack: 1, stats, price, lore, crafted: true });
  const C = (id, name, rarity, use, price, lore) => add({ id, name, type: 'consumable', rarity, icon: `craft/brews/${id}`, stack: 10, stats: {}, use, price, lore });

  // ---- materials (anything with `stack` above 1 piles up to RR.STACK_MAX per slot)
  M('iron_ore', 'Iron Ore', 'common', 4, 'Red-streaked stone. Brann says it bleeds because it remembers being a mountain.');
  M('dark_ore', 'Blacksteel Ore', 'uncommon', 14, 'It drinks the light of the forge and gives none of it back.');
  M('grimleaf', 'Grimleaf', 'common', 3, 'Grows best where something was buried in a hurry.');
  M('fen_cap', 'Fen Cap', 'common', 3, 'Pale, cold and faintly luminous. The gills close when you speak.');
  M('driftwood', 'Driftwood', 'common', 3, 'Salt-cured and light as bone. Some of it still has ship\'s paint.');
  M('beast_hide', 'Beast Hide', 'common', 6, 'Thick, rank and stubborn. So was the beast.');
  M('venom_sac', 'Venom Sac', 'uncommon', 8, 'Handle it gently. Then wash your hands. Then wash them again.');
  ['bone_dust', 'ember_shard', 'frost_shard', 'soul_essence', 'rune_stone'].forEach((id) => { if (RR.ITEMS[id]) RR.ITEMS[id].stack = 99; });

  // ---- gear: fills the steps between drops (reach weapons, light armor, poison wards, a caster's kit)
  G('tempered_sword', 'weapon', 'Tempered Sword', 'uncommon', { damage: 12, speed: 1.04, reach: 23 }, 120, 'The same iron, taught twice. It holds its edge and its tongue.');
  G('ash_spear', 'weapon', 'Ashwood Spear', 'uncommon', { damage: 11, speed: 0.95, reach: 32 }, 120, 'Keeps the dead at the length of a long regret.');
  G('serpent_fang', 'weapon', 'Serpent Fang', 'rare', { damage: 13, speed: 1.35, reach: 18, crit: 0.08 }, 280, 'A dagger with a hollow tooth. It prefers the space between ribs.');
  G('rimefang_spear', 'weapon', 'Rimefang Spear', 'rare', { damage: 18, speed: 0.95, reach: 34 }, 330, 'Tipped with ice that has never once seen summer.');
  G('blacksteel_greatsword', 'weapon', 'Blacksteel Greatsword', 'epic', { damage: 29, speed: 0.8, reach: 30, armor: 1 }, 720, 'It casts a shadow even in the dark.');
  G('reinforced_helm', 'helm', 'Reinforced Helm', 'rare', { armor: 4, maxHp: 8 }, 260, 'The dent above the left eye is gone. The lesson stays.');
  G('wraithveil_hood', 'helm', 'Wraithveil Hood', 'rare', { armor: 2, maxMana: 15, spellPower: 6 }, 290, 'Sewn from what a wraith leaves behind. It weighs less than a doubt.');
  G('hide_coat', 'chest', 'Hunter\'s Hide Coat', 'uncommon', { armor: 3, maxStamina: 8 }, 110, 'The fur side goes in. The claw marks stay out.');
  G('warded_mail', 'chest', 'Warded Mail', 'rare', { armor: 6, maxHp: 8, moveSpeed: -0.03 }, 340, 'A rune stone was ground to powder and quenched into every ring.');
  G('blacksteel_plate', 'chest', 'Blacksteel Plate', 'epic', { armor: 8, maxHp: 15, moveSpeed: -0.05 }, 750, 'Blades slide off it, as if they had thought better of it.');
  G('herbalist_gloves', 'gloves', 'Herbalist\'s Gloves', 'uncommon', { armor: 1, poisonResist: 0.15, manaRegen: 0.5 }, 100, 'Green to the wrist, and it does not wash out.');
  G('ashsilk_wraps', 'gloves', 'Ashsilk Wraps', 'rare', { armor: 1, spellPower: 5, maxMana: 10 }, 280, 'Spun from fen-spider thread and dyed in cold ash.');
  G('hunter_boots', 'boots', 'Trailworn Boots', 'uncommon', { armor: 1, moveSpeed: 0.04, maxStamina: 5 }, 100, 'Resoled with hide. They know every path that ends badly.');
  G('ring_venomward', 'ring', 'Venomward Band', 'uncommon', { poisonResist: 0.3, maxHp: 8 }, 95, 'A drop of venom sealed in glass, so the rest will know its place.');
  G('ring_soulbound', 'ring', 'Soulbound Ring', 'rare', { maxMana: 15, spellPower: 5, manaRegen: 0.5 }, 300, 'Somebody is still holding the other side of it.');

  // ---- brews (the lore line states the effect where the tooltip has no line of its own for it)
  C('antidote', 'Bitterroot Antidote', 'common', { cure: ['poison', 'bleed'], buff: { id: 'antidote', stats: { poisonResist: 0.5 }, duration: 60000 }, desc: 'Cures poison and bleeding' }, 22,
    'Cures poison and bleeding at once. The taste is the price.');
  C('hunters_stew', 'Hunter\'s Stew', 'common', { heal: 20, buff: { id: 'stew', regen: 1, duration: 20000 } }, 18, 'Wolf, mushroom and whatever was already in the pot.');
  C('ironhide_draught', 'Ironhide Draught', 'uncommon', { buff: { id: 'ironhide', stats: { armor: 4 }, duration: 60000 } }, 55, 'Your skin goes grey and quiet. Blows land somewhere else.');
  C('swift_tonic', 'Swiftfoot Tonic', 'uncommon', { buff: { id: 'swiftfoot', stats: { moveSpeed: 0.08, maxStamina: 15 }, duration: 60000 } }, 50, 'Distilled from a wolf\'s last sprint.');
  C('wrath_draught', 'Draught of Wrath', 'rare', { buff: { id: 'wrath', stats: { damage: 2, crit: 0.05 }, duration: 45000 } }, 95, 'It tastes of copper, and of everything you did not say.');

  // ---- bombs: thrown at the cursor from the hotbar. dmg is for tier 1 and grows with the tier of the place.
  C('bomb_fire', 'Fire Bomb', 'uncommon', { bomb: { kind: 'fire', r: 34, dmg: 20 }, desc: 'Throw: explodes and sets foes alight' }, 35, 'Throw it: it bursts and sets foes alight. Do not keep it near the bread.');
  C('bomb_frost', 'Frost Bomb', 'uncommon', { bomb: { kind: 'frost', r: 36, dmg: 12 }, desc: 'Throw: freezes foes for a moment' }, 45, 'Throw it: foes freeze where they stand. Even bosses slow down.');
  C('bomb_poison', 'Miasma Bomb', 'uncommon', { bomb: { kind: 'poison', r: 32, dmg: 8 }, desc: 'Throw: leaves a poison cloud' }, 40, 'Throw it: a poison cloud lingers for five seconds. Stand upwind.');
  C('bomb_shrapnel', 'Bonesplinter Bomb', 'uncommon', { bomb: { kind: 'shrapnel', r: 42, dmg: 16 }, desc: 'Throw: wide blast, causes bleeding' }, 40, 'Throw it: a wide burst of splinters that leaves foes bleeding.');

  // ---- weapon oils: one coating at a time
  const oil = (kind, desc) => ({ buff: { id: 'weapon_oil', oil: kind, duration: 45000 }, oil: kind, desc });
  C('oil_fire', 'Emberpitch Oil', 'uncommon', oil('burn', 'Strikes burn for 45s'), 45, 'For 45 seconds your strikes burn. Coat the blade, then mind your sleeves.');
  C('oil_frost', 'Rimefrost Oil', 'uncommon', oil('freeze', 'Strikes chill and may freeze for 45s'), 50, 'For 45 seconds your strikes chill, and now and then freeze a foe solid.');
  if (RR.ITEMS.serpent_fang) RR.ITEMS.serpent_fang.class = 'dagger'; // a dagger: it can be held in the off hand
  C('oil_bleed', 'Barbed Oil', 'uncommon', oil('bleed', 'Strikes cause bleeding for 45s'), 45, 'For 45 seconds your strikes leave wounds that will not close. Bones do not bleed.');
})();
