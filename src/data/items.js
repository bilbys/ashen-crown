// Item database (ITEMS team). Icons are texture keys = PNG paths under assets/ without ".png".
// To add an item: add an entry here, drop a 16x16 PNG in assets/items/..., rebuild.
//
// Stat units (RR.Stats sums them; see src/systems/inventory.js):
//   damage     weapon base damage per light hit (rings/relics/affixes add flat damage)
//   speed      attack speed multiplier (1 = normal; weapons set it, affixes add to it)
//   reach      swing reach in px (weapons set it)
//   armor      armor points (suggested reduction: armor / (armor + 30))
//   maxHp, maxStamina   flat bonus on top of the player's base 100
//   crit       crit chance added (0.05 = +5%); critMult added to the base 1.5x
//   moveSpeed  move speed multiplier delta (0.05 = +5%)
// Optional per-item fields: tint (icon tint, 0xRRGGBB), legendary/effect, use {heal, stamina, buff, teleport}.

RR.RARITY = {
  common:    { name: 'Common',    color: 0x9a948c, css: '#9a948c', order: 0 },
  uncommon:  { name: 'Uncommon',  color: 0x6f9a5a, css: '#6f9a5a', order: 1 },
  rare:      { name: 'Rare',      color: 0x5a82c4, css: '#5a82c4', order: 2 },
  epic:      { name: 'Epic',      color: 0x9b62c6, css: '#9b62c6', order: 3 },
  legendary: { name: 'Legendary', color: 0xdcaa44, css: '#dcaa44', order: 4 },
};

// Display labels and formatting for tooltips and stat sheets.
RR.STAT_INFO = {
  damage:     { label: 'Damage',      fmt: (v) => `${Math.round(v)}` },
  speed:      { label: 'Attack Speed', fmt: (v) => `${Math.round(v * 100)}%` },
  reach:      { label: 'Reach',       fmt: (v) => `${Math.round(v)}` },
  armor:      { label: 'Armor',       fmt: (v) => `${Math.round(v)}` },
  maxHp:      { label: 'Health',      fmt: (v) => `${Math.round(v)}` },
  maxStamina: { label: 'Stamina',     fmt: (v) => `${Math.round(v)}` },
  crit:       { label: 'Crit Chance', fmt: (v) => `${Math.round(v * 100)}%` },
  critMult:   { label: 'Crit Damage', fmt: (v) => `${Math.round(v * 100)}%` },
  moveSpeed:  { label: 'Move Speed',  fmt: (v) => `${Math.round(v * 100)}%` },
};
RR.STAT_KEYS = Object.keys(RR.STAT_INFO);

RR.ITEM_TYPES = {
  weapon: 'Weapon', helm: 'Helm', chest: 'Armor', ring: 'Ring', relic: 'Relic',
  consumable: 'Consumable', key: 'Key', material: 'Material',
};

// Random affixes rolled onto non-legendary gear drops. `types` limits where they can appear.
// Prefix affixes go before the name ("Keen Iron Sword"), suffixes after ("... of Vigor").
RR.AFFIXES = {
  keen:     { name: 'Keen',      prefix: true,  types: ['weapon', 'ring'],                 roll: (t) => ({ crit: 0.02 + 0.01 * t }) },
  heavy:    { name: 'Heavy',     prefix: true,  types: ['weapon'],                         roll: (t) => ({ damage: 1 + t, speed: -0.08 }) },
  swift:    { name: 'Swift',     prefix: true,  types: ['weapon', 'chest', 'ring'],        roll: () => ({ speed: 0.06, moveSpeed: 0.03 }) },
  warded:   { name: 'Warded',    prefix: true,  types: ['helm', 'chest', 'relic'],         roll: (t) => ({ armor: 1 + Math.ceil(t / 2) }) },
  cruel:    { name: 'Cruel',     prefix: true,  types: ['weapon', 'relic'],                roll: (t) => ({ critMult: 0.1 + 0.05 * t }) },
  vigor:    { name: 'of Vigor',  prefix: false, types: ['helm', 'chest', 'ring', 'relic', 'weapon'], roll: (t) => ({ maxHp: 6 + 4 * t }) },
  endurance:{ name: 'of Endurance', prefix: false, types: ['helm', 'chest', 'ring', 'relic'], roll: (t) => ({ maxStamina: 8 + 4 * t }) },
};

(() => {
  const W = (id, name, rarity, icon, stats, price, lore, extra) => ({ id, name, type: 'weapon', rarity, icon, stack: 1, stats, price, lore, ...extra });
  const A = (id, type, name, rarity, icon, stats, price, lore, extra) => ({ id, name, type, rarity, icon, stack: 1, stats, price, lore, ...extra });
  const C = (id, name, rarity, icon, use, price, lore, stack = 10) => ({ id, name, type: 'consumable', rarity, icon, stack, stats: {}, use, price, lore });
  const K = (id, name, rarity, icon, price, lore) => ({ id, name, type: 'key', rarity, icon, stack: 1, stats: {}, price, lore, noSell: true });
  const M = (id, name, rarity, icon, price, lore) => ({ id, name, type: 'material', rarity, icon, stack: 20, stats: {}, price, lore });
  const LEG = (id, name, stats, lore) => W(id, name, 'legendary', `items/swords/${id}`, stats, 2500, lore, { legendary: true, effect: id, noSell: true });

  const list = [
    // ---- weapons
    W('rusty_sword', 'Rusty Sword', 'common', 'items/swords/rusty_sword', { damage: 7, speed: 1.05, reach: 20 }, 8, 'Pitted and dull. It has outlived three owners and wants a fourth.'),
    W('iron_sword', 'Iron Sword', 'common', 'items/swords/iron_sword', { damage: 10, speed: 1, reach: 22 }, 25, 'Plain Hollowmere iron. It does not sing, but it does not break.'),
    W('cultist_dagger', 'Cultist Dagger', 'uncommon', 'items/weapons/cultist_dagger', { damage: 8, speed: 1.35, reach: 17, crit: 0.08 }, 60, 'Curved for the ritual cut. The grip is still warm.'),
    W('bone_axe', 'Bone Axe', 'uncommon', 'items/weapons/bone_axe', { damage: 15, speed: 0.8, reach: 22 }, 70, 'Carved from a jaw too large to belong to any man.'),
    W('iron_mace', 'Iron Mace', 'uncommon', 'items/weapons/iron_mace', { damage: 13, speed: 0.9, reach: 20, critMult: 0.25 }, 65, 'Armor is a promise. The mace breaks promises.'),
    W('knight_longsword', 'Knight\'s Longsword', 'rare', 'items/weapons/knight_longsword', { damage: 16, speed: 1, reach: 26, armor: 1 }, 180, 'Sworn to a king whose name the rain has worn from every stone.'),
    W('frost_mace', 'Frost Mace', 'rare', 'items/weapons/frost_mace', { damage: 17, speed: 0.85, reach: 21, maxStamina: 10 }, 200, 'Its head is a lump of glacier that never learned to melt.'),
    W('ember_axe', 'Ember Axe', 'rare', 'items/weapons/ember_axe', { damage: 20, speed: 0.8, reach: 23 }, 220, 'Quenched in the Ashen Wood. The edge still glows when it is angry.'),
    W('sorrowsteel', 'Sorrowsteel', 'epic', 'items/weapons/knight_longsword', { damage: 24, speed: 1.05, reach: 26, crit: 0.06 }, 420, 'Forged from the melted helms of a fallen order. It weeps rust in the rain.', { tint: 0xb4a4d8 }),
    W('executioner_blade', 'Executioner\'s Blade', 'epic', 'items/weapons/executioner_blade', { damage: 28, speed: 0.7, reach: 27, critMult: 0.5 }, 450, 'No point, no mercy. It was never meant for duels.'),
    // ---- legendary swords (effects implemented by WORLD in src/legendaries/)
    LEG('brisingr', 'Brisingr', { damage: 32, speed: 1.05, reach: 28, crit: 0.08 },
      'Its name means fire in the ancient tongue. Speak it, and the blade answers in blue flame.'),
    LEG('duskreaver', 'Duskreaver', { damage: 30, speed: 1.15, reach: 26, crit: 0.15, critMult: 0.5 },
      'Cut from the last hour of a dying sun. Where it passes, the light forgets to return.'),
    LEG('rimeheart', 'Rimeheart', { damage: 31, speed: 0.95, reach: 27, armor: 3, maxHp: 20 },
      'A queen of the peaks froze her own heart into this blade so that grief could not reach it.'),
    LEG('soulthirst', 'Soulthirst', { damage: 29, speed: 1.1, reach: 25, crit: 0.1 },
      'It drinks before you do. Each wound it opens closes one of yours.'),
    LEG('stormbrand', 'Stormbrand', { damage: 30, speed: 1.2, reach: 26, moveSpeed: 0.08 },
      'Branded by the same bolt that split the old cathedral bell. It still hums the note.'),
    LEG('grave_oath', 'Grave Oath', { damage: 33, speed: 0.85, reach: 28, maxHp: 30 },
      'The dead swore fealty to whoever lifts it. They have been waiting a very long time.'),
    // ---- helms
    A('leather_hood', 'helm', 'Leather Hood', 'common', 'items/armor/leather_hood', { armor: 1 }, 15, 'Keeps the rain out. Keeps the stares out, too.'),
    A('iron_helm', 'helm', 'Iron Helm', 'uncommon', 'items/helm_icon', { armor: 3 }, 55, 'Dented above the left eye. Its last owner was right-handed.'),
    A('plague_mask', 'helm', 'Plague Mask', 'uncommon', 'items/armor/plague_mask', { armor: 2, maxStamina: 15 }, 70, 'The beak is stuffed with dried fen herbs. They smell of better years.'),
    A('knight_helm', 'helm', 'Knight\'s Greathelm', 'rare', 'items/armor/knight_helm', { armor: 5, maxHp: 10 }, 190, 'The gold cross was meant to guide the soul home. It did not.'),
    A('frost_crown', 'helm', 'Crown of Rime', 'epic', 'items/armor/frost_crown', { armor: 4, maxHp: 20, maxStamina: 20 }, 480, 'Worn by the last queen of Frostfang. It is colder than the mountain.'),
    // ---- chest armor
    A('leather_jerkin', 'chest', 'Leather Jerkin', 'common', 'items/armor/leather_jerkin', { armor: 2 }, 20, 'Stitched and restitched until it is more thread than hide.'),
    A('chainmail', 'chest', 'Chainmail', 'uncommon', 'items/armor/chainmail', { armor: 5, moveSpeed: -0.03 }, 80, 'Ten thousand rings, every one of them a small vow.'),
    A('cultist_robe', 'chest', 'Cultist Robe', 'uncommon', 'items/armor/cultist_robe', { armor: 2, maxStamina: 20, crit: 0.03 }, 75, 'The eye on the chest is embroidered. It still seems to follow you.'),
    A('knight_plate', 'chest', 'Knight\'s Plate', 'rare', 'items/armor/knight_plate', { armor: 9, maxHp: 15, moveSpeed: -0.06 }, 240, 'Heavy as a sin and twice as hard to shed.'),
    A('frost_mail', 'chest', 'Rimewoven Mail', 'epic', 'items/armor/frost_mail', { armor: 8, maxHp: 25 }, 500, 'Links of blue steel, each sealed with a breath of winter.'),
    // ---- rings
    A('ring_bone', 'ring', 'Bone Ring', 'common', 'items/rings/ring_bone', { maxHp: 10 }, 30, 'A knucklebone, polished smooth by an anxious thumb.'),
    A('ring_jade', 'ring', 'Fen Jade Ring', 'uncommon', 'items/rings/ring_jade', { maxStamina: 15 }, 60, 'Pulled from the bog with the hand still wearing it.'),
    A('ring_sapphire', 'ring', 'Sapphire Ring', 'uncommon', 'items/rings/ring_sapphire', { crit: 0.05 }, 70, 'It catches light that is not there.'),
    A('ring_ruby', 'ring', 'Ruby Signet', 'rare', 'items/ring_ruby', { damage: 3 }, 160, 'The seal of a house that drowned its rivals in their own wine.'),
    A('ring_onyx', 'ring', 'Onyx Band', 'rare', 'items/rings/ring_onyx', { crit: 0.06, critMult: 0.3 }, 170, 'Black as a closed eye. It sees your enemy\'s weakness for you.'),
    A('ring_ember', 'ring', 'Ember Ring', 'epic', 'items/rings/ring_ember', { damage: 4, crit: 0.04 }, 380, 'A coal that refuses to die, set in gold that refuses to cool.'),
    // ---- relics
    A('skull_relic', 'relic', 'Crowned Skull', 'rare', 'items/skull_relic', { maxHp: 15, damage: 2 }, 200, 'A saint\'s skull, crowned in mockery. Its eyes still burn with faith.'),
    A('frost_idol', 'relic', 'Frost Idol', 'rare', 'items/relics/frost_idol', { armor: 4, maxStamina: 10 }, 190, 'The peak-folk prayed to it for a gentle winter. It never listened.'),
    A('ember_heart', 'relic', 'Ember Heart', 'epic', 'items/relics/ember_heart', { damage: 5 }, 420, 'The caged heart of an ash knight. It beats when blood is spilled.'),
    A('soul_lantern', 'relic', 'Soul Lantern', 'epic', 'items/relics/soul_lantern', { maxHp: 25, moveSpeed: 0.05 }, 440, 'A wandering soul lights your path in return for the company.'),
    // ---- consumables
    C('potion_health', 'Crimson Draught', 'common', 'items/potions/potion_health', { heal: 40 }, 20, 'Thick, warm and faintly coppery. Do not ask what it is distilled from.'),
    C('potion_mana', 'Azure Tonic', 'common', 'items/potions/potion_mana', { stamina: 100 }, 18, 'Restores breath to tired limbs. Tastes of cold iron and mint.'),
    C('potion_soul', 'Soul Elixir', 'rare', 'items/potions/potion_soul', { heal: 80, buff: { id: 'soul_regen', regen: 3, duration: 15000 } }, 90, 'Bottled light from a soul bonfire. It mends what potions cannot.', 5),
    C('potion_poison', 'Venom Oil', 'uncommon', 'items/potions/potion_poison', { buff: { id: 'venom', stats: { damage: 4 }, duration: 45000 } }, 35, 'Coat the blade, not the tongue. Your strikes bite deeper for a while.', 5),
    C('ration', 'Black Bread', 'common', 'items/ration', { heal: 15 }, 5, 'Hard enough to block a sword. Nourishing enough to survive one.'),
    C('scroll_return', 'Scroll of Return', 'uncommon', 'items/scroll', { teleport: 'bonfire' }, 60, 'Read the words, and the last fire you knelt beside calls you home.', 5),
    // ---- keys
    K('old_key', 'Old Iron Key', 'common', 'items/key', 0, 'It opens something. Everything opens something.'),
    K('crypt_key', 'Crypt Key', 'rare', 'items/keys/crypt_key', 0, 'Carved from a finger bone. The crypt below the Bone Fields remembers its owner.'),
    K('cathedral_key', 'Cathedral Key', 'epic', 'items/keys/cathedral_key', 0, 'Gold, heavy and stained red at the teeth. The cathedral doors have been shut a hundred years.'),
    // ---- materials
    M('bone_dust', 'Bone Dust', 'common', 'items/materials/bone_dust', 3, 'What remains when the dead are finally done.'),
    M('ember_shard', 'Ember Shard', 'uncommon', 'items/materials/ember_shard', 12, 'A splinter of the fire that burned the Ashen Wood. Smiths pay well for it.'),
    M('frost_shard', 'Frost Shard', 'uncommon', 'items/materials/frost_shard', 12, 'Ice from the heart of a wraith. It does not melt in the hand.'),
    M('soul_essence', 'Soul Essence', 'rare', 'items/materials/soul_essence', 30, 'A wisp of someone. It hums a lullaby you almost recognise.'),
    M('rune_stone', 'Rune Stone', 'rare', 'items/rune_stone', 40, 'Etched in the ancient tongue. The words shift when you are not looking.'),
  ];
  RR.ITEMS = {};
  list.forEach((it) => { RR.ITEMS[it.id] = it; });
})();
