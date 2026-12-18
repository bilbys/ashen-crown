// Item database (ITEMS team). Icons are texture keys = PNG paths under assets/ without ".png".
// To add an item: add an entry here, drop a 16x16 PNG in assets/items/..., rebuild.
// Armor-set pieces live in src/data/sets.js; MAGIC's relics in src/data/relics.js (both add to RR.ITEMS).
//
// Stat units (RR.Stats sums them; see src/systems/inventory.js):
//   damage     weapon base damage per light hit (rings/relics/affixes add flat damage)
//   speed      attack speed multiplier (1 = normal; weapons set it, affixes add to it)
//   reach      swing reach in px (weapons set it)
//   armor      armor points (COMBAT: damage x 100 / (100 + armor x 4))
//   maxHp, maxStamina, maxMana   flat bonus on top of the player's base
//   crit       crit chance added (0.05 = +5%); critMult added to the base 1.5x
//   rolls      extra dodge rolls that can be chained without waiting
//   moveSpeed  move speed multiplier delta (0.05 = +5%)
//   manaRegen  mana per second added; spellPower % added to spell damage (MAGIC scales by 1 + sp/100)
//   lifesteal  fraction of melee damage dealt returned as health; poisonResist 0..1 (1 = immune)
// Optional per-item fields: tint (icon tint), legendary/effect, set, tier (loot), use {heal, stamina, mana, buff, teleport}.
//
// Balance (contract "Balance targets"): an at-level weapon kills same-tier trash in 3-5 light hits.
// Weapon damage by tier: T1 ~10, T2 ~14, T3 ~20, T4 ~26. Legendaries sit a tier above where the story hands them out.

RR.RARITY = {
  common:    { name: 'Common',    color: 0x9a948c, css: '#9a948c', order: 0 },
  uncommon:  { name: 'Uncommon',  color: 0x6f9a5a, css: '#6f9a5a', order: 1 },
  rare:      { name: 'Rare',      color: 0x5a82c4, css: '#5a82c4', order: 2 },
  epic:      { name: 'Epic',      color: 0x9b62c6, css: '#9b62c6', order: 3 },
  legendary: { name: 'Legendary', color: 0xdcaa44, css: '#dcaa44', order: 4 },
};

// Display labels and formatting for tooltips and stat sheets.
RR.STAT_INFO = {
  damage:       { label: 'Damage',        short: 'Damage',   fmt: (v) => `${Math.round(v)}` },
  speed:        { label: 'Attack Speed',  short: 'Speed',    fmt: (v) => `${Math.round(v * 100)}%` },
  reach:        { label: 'Reach',         short: 'Reach',    fmt: (v) => `${Math.round(v)}` },
  armor:        { label: 'Armor',         short: 'Armor',    fmt: (v) => `${Math.round(v)}` },
  maxHp:        { label: 'Health',        short: 'Health',   fmt: (v) => `${Math.round(v)}` },
  maxStamina:   { label: 'Stamina',       short: 'Stamina',  fmt: (v) => `${Math.round(v)}` },
  maxMana:      { label: 'Mana',          short: 'Mana',     fmt: (v) => `${Math.round(v)}` },
  manaRegen:    { label: 'Mana Regen',    short: 'Mana/s',   fmt: (v) => `${Math.round(v * 10) / 10}/s` },
  spellPower:   { label: 'Spell Power',   short: 'Spell Pw', fmt: (v) => `${Math.round(v)}%` },
  crit:         { label: 'Crit Chance',   short: 'Crit',     fmt: (v) => `${Math.round(v * 100)}%` },
  critMult:     { label: 'Crit Damage',   short: 'Crit Dmg', fmt: (v) => `${Math.round(v * 100)}%` },
  moveSpeed:    { label: 'Move Speed',    short: 'Move',     fmt: (v) => `${Math.round(v * 100)}%` },
  lifesteal:    { label: 'Lifesteal',     short: 'Leech',    fmt: (v) => `${Math.round(v * 100)}%` },
  rolls:        { label: 'Extra Rolls',   short: 'Rolls',    fmt: (v) => `${Math.round(v)}` },
  poisonResist: { label: 'Poison Resist', short: 'Poison R', fmt: (v) => (v >= 1 ? 'Immune' : `${Math.round(v * 100)}%`) },
};
RR.STAT_KEYS = Object.keys(RR.STAT_INFO);

RR.ITEM_TYPES = {
  weapon: 'Weapon', helm: 'Helm', chest: 'Armor', gloves: 'Gloves', boots: 'Boots', ring: 'Ring', relic: 'Relic',
  consumable: 'Consumable', key: 'Key', material: 'Material',
};
// Gear types (can be equipped). Loot pickups of these show a beam and need E or walk-over.
RR.GEAR_TYPES = ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots', 'ring', 'relic'];

// Random affixes rolled onto non-legendary gear drops. `types` limits where they can appear.
// Prefix affixes go before the name ("Keen Iron Sword"), suffixes after ("... of Vigor").
RR.AFFIXES = {
  keen:     { name: 'Keen',      prefix: true,  types: ['weapon', 'ring', 'gloves'],                roll: (t) => ({ crit: 0.02 + 0.01 * t }) },
  heavy:    { name: 'Heavy',     prefix: true,  types: ['weapon'],                                  roll: (t) => ({ damage: 1 + t, speed: -0.08 }) },
  swift:    { name: 'Swift',     prefix: true,  types: ['weapon', 'chest', 'ring', 'boots'],        roll: () => ({ speed: 0.05, moveSpeed: 0.03 }) },
  warded:   { name: 'Warded',    prefix: true,  types: ['helm', 'chest', 'gloves', 'boots', 'relic', 'offhand'], roll: (t) => ({ armor: 1 + Math.floor(t / 2) }) },
  cruel:    { name: 'Cruel',     prefix: true,  types: ['weapon', 'relic', 'gloves'],               roll: (t) => ({ critMult: 0.1 + 0.05 * t }) },
  arcane:   { name: 'Arcane',    prefix: true,  types: ['helm', 'ring', 'relic', 'gloves'],         roll: (t) => ({ spellPower: 3 + 2 * t }) },
  vigor:    { name: 'of Vigor',  prefix: false, types: ['helm', 'chest', 'ring', 'relic', 'weapon', 'boots', 'offhand'], roll: (t) => ({ maxHp: 5 + 4 * t }) },
  endurance:{ name: 'of Endurance', prefix: false, types: ['helm', 'chest', 'ring', 'relic', 'boots'], roll: (t) => ({ maxStamina: 6 + 4 * t }) },
  wisdom:   { name: 'of Wisdom', prefix: false, types: ['helm', 'chest', 'ring', 'relic'],          roll: (t) => ({ maxMana: 6 + 4 * t, manaRegen: 0.3 * t }) },
  leech:    { name: 'of the Leech', prefix: false, types: ['weapon', 'ring', 'gloves'],             roll: (t) => ({ lifesteal: 0.01 + 0.005 * t }) },
};

(() => {
  const W = (id, name, rarity, icon, stats, price, lore, extra) => ({ id, name, type: 'weapon', rarity, icon, stack: 1, stats, price, lore, ...extra });
  const A = (id, type, name, rarity, icon, stats, price, lore, extra) => ({ id, name, type, rarity, icon, stack: 1, stats, price, lore, ...extra });
  const C = (id, name, rarity, icon, use, price, lore, stack = 10) => ({ id, name, type: 'consumable', rarity, icon, stack, stats: {}, use, price, lore });
  const K = (id, name, rarity, icon, price, lore) => ({ id, name, type: 'key', rarity, icon, stack: 1, stats: {}, price, lore, noSell: true });
  const M = (id, name, rarity, icon, price, lore) => ({ id, name, type: 'material', rarity, icon, stack: 20, stats: {}, price, lore });
  const LEG = (id, name, stats, lore) => W(id, name, 'legendary', `items/swords/${id}`, stats, 3000, lore, { legendary: true, effect: id, noSell: true });

  const list = [
    // ---- weapons (T1 common, T2 uncommon, T3 rare, T4 epic)
    W('rusty_sword', 'Rusty Sword', 'common', 'items/swords/rusty_sword', { damage: 7, speed: 1.05, reach: 20 }, 10, 'Pitted and dull. It has outlived three owners and wants a fourth.'),
    W('iron_sword', 'Iron Sword', 'common', 'items/swords/iron_sword', { damage: 10, speed: 1, reach: 22 }, 40, 'Plain Hollowmere iron. It does not sing, but it does not break.'),
    W('cultist_dagger', 'Cultist Dagger', 'uncommon', 'items/weapons/cultist_dagger', { damage: 9, speed: 1.35, reach: 17, crit: 0.08 }, 110, 'Curved for the ritual cut. The grip is still warm.', { class: 'dagger' }),
    W('bone_axe', 'Bone Axe', 'uncommon', 'items/weapons/bone_axe', { damage: 16, speed: 0.8, reach: 22 }, 120, 'Carved from a jaw too large to belong to any man.'),
    W('iron_mace', 'Iron Mace', 'uncommon', 'items/weapons/iron_mace', { damage: 14, speed: 0.9, reach: 20, critMult: 0.25 }, 110, 'Armor is a promise. The mace breaks promises.'),
    W('knight_longsword', 'Knight\'s Longsword', 'rare', 'items/weapons/knight_longsword', { damage: 18, speed: 1, reach: 26, armor: 1 }, 300, 'Sworn to a king whose name the rain has worn from every stone.'),
    W('frost_mace', 'Frost Mace', 'rare', 'items/weapons/frost_mace', { damage: 20, speed: 0.85, reach: 21, maxStamina: 10 }, 320, 'Its head is a lump of glacier that never learned to melt.'),
    W('ember_axe', 'Ember Axe', 'rare', 'items/weapons/ember_axe', { damage: 23, speed: 0.78, reach: 23 }, 340, 'Quenched in the Ashen Wood. The edge still glows when it is angry.'),
    W('sorrowsteel', 'Sorrowsteel', 'epic', 'items/weapons/knight_longsword', { damage: 25, speed: 1.05, reach: 26, crit: 0.06 }, 700, 'Forged from the melted helms of a fallen order. It weeps rust in the rain.', { tint: 0xb4a4d8 }),
    W('executioner_blade', 'Executioner\'s Blade', 'epic', 'items/weapons/executioner_blade', { damage: 31, speed: 0.72, reach: 27, critMult: 0.5 }, 740, 'No point, no mercy. It was never meant for duels.'),
    // ---- legendary swords (effects in src/legendaries/). Strength follows the story order they are found in.
    LEG('brisingr', 'Brisingr', { damage: 22, speed: 1.05, reach: 28, crit: 0.08 },
      'Its name means fire in the ancient tongue. Speak it, and the blade answers in blue flame.'),
    LEG('soulthirst', 'Soulthirst', { damage: 24, speed: 1.1, reach: 25, crit: 0.1, lifesteal: 0.03 },
      'It drinks before you do. Each wound it opens closes one of yours.'),
    LEG('rimeheart', 'Rimeheart', { damage: 27, speed: 0.95, reach: 27, armor: 3, maxHp: 20 },
      'A queen of the peaks froze her own heart into this blade so that grief could not reach it.'),
    LEG('stormbrand', 'Stormbrand', { damage: 27, speed: 1.2, reach: 26, moveSpeed: 0.08 },
      'Branded by the same bolt that split the old cathedral bell. It still hums the note.'),
    LEG('grave_oath', 'Grave Oath', { damage: 29, speed: 0.85, reach: 28, maxHp: 30 },
      'The dead swore fealty to whoever lifts it. They have been waiting a very long time.'),
    LEG('duskreaver', 'Duskreaver', { damage: 30, speed: 1.15, reach: 26, crit: 0.15, critMult: 0.5 },
      'Cut from the last hour of a dying sun. Where it passes, the light forgets to return.'),
    // The special sword: only Corrupted Isildur drops it (COMBAT). Effect 'anduril' is RR.Legendaries.anduril.
    W('anduril', 'Andúril', 'legendary', 'items/swords/anduril', { damage: 38, speed: 1.1, reach: 30, crit: 0.12, critMult: 0.4, maxHp: 25 }, 5000,
      'Flame of the West, reforged from the shards of a broken king\'s blade. It burns with a white fire that ash cannot smother.',
      { legendary: true, effect: 'anduril', noSell: true, special: true }),
    // ---- helms
    A('leather_hood', 'helm', 'Leather Hood', 'common', 'items/armor/leather_hood', { armor: 1 }, 25, 'Keeps the rain out. Keeps the stares out, too.'),
    A('iron_helm', 'helm', 'Iron Helm', 'uncommon', 'items/helm_icon', { armor: 3 }, 90, 'Dented above the left eye. Its last owner was right-handed.'),
    A('plague_mask', 'helm', 'Plague Mask', 'uncommon', 'items/armor/plague_mask', { armor: 2, maxStamina: 10, poisonResist: 0.25 }, 110, 'The beak is stuffed with dried fen herbs. They smell of better years.'),
    A('knight_helm', 'helm', 'Knight\'s Greathelm', 'rare', 'items/armor/knight_helm', { armor: 5, maxHp: 10 }, 300, 'The gold cross was meant to guide the soul home. It did not.'),
    A('frost_crown', 'helm', 'Crown of Rime', 'epic', 'items/armor/frost_crown', { armor: 4, maxHp: 15, maxMana: 20, spellPower: 8 }, 720, 'Worn by the last queen of Frostfang. It is colder than the mountain.'),
    // ---- chest armor
    A('leather_jerkin', 'chest', 'Leather Jerkin', 'common', 'items/armor/leather_jerkin', { armor: 2 }, 30, 'Stitched and restitched until it is more thread than hide.'),
    A('chainmail', 'chest', 'Chainmail', 'uncommon', 'items/armor/chainmail', { armor: 4, moveSpeed: -0.03 }, 130, 'Ten thousand rings, every one of them a small vow.'),
    A('cultist_robe', 'chest', 'Cultist Robe', 'uncommon', 'items/armor/cultist_robe', { armor: 2, maxMana: 15, spellPower: 5 }, 120, 'The eye on the chest is embroidered. It still seems to follow you.'),
    A('knight_plate', 'chest', 'Knight\'s Plate', 'rare', 'items/armor/knight_plate', { armor: 7, maxHp: 15, moveSpeed: -0.06 }, 380, 'Heavy as a sin and twice as hard to shed.'),
    A('frost_mail', 'chest', 'Rimewoven Mail', 'epic', 'items/armor/frost_mail', { armor: 7, maxHp: 25 }, 760, 'Links of blue steel, each sealed with a breath of winter.'),
    // ---- gloves
    A('leather_gloves', 'gloves', 'Leather Gloves', 'common', 'items/armor/leather_gloves', { armor: 1 }, 20, 'Cracked at the knuckles. They remember every grip.'),
    A('iron_gauntlets', 'gloves', 'Iron Gauntlets', 'uncommon', 'items/armor/iron_gauntlets', { armor: 2, damage: 1 }, 100, 'A fist in iron is still a fist. Just a more convincing one.'),
    A('duelist_gloves', 'gloves', 'Duelist\'s Gloves', 'rare', 'items/armor/duelist_gloves', { crit: 0.04, speed: 0.05, armor: 1 }, 290, 'Thin kid leather. The left one is stained where it caught a blade.'),
    A('ember_gauntlets', 'gloves', 'Ember Gauntlets', 'epic', 'items/armor/ember_gauntlets', { armor: 3, damage: 3, crit: 0.03 }, 700, 'Coals glow in the knuckle plates. Your punches leave scorch marks.'),
    // ---- boots
    A('worn_boots', 'boots', 'Worn Boots', 'common', 'items/armor/worn_boots', { armor: 1, moveSpeed: 0.02 }, 20, 'They have walked to the edge of the map and back. Twice.'),
    A('iron_greaves', 'boots', 'Iron Greaves', 'uncommon', 'items/armor/iron_greaves', { armor: 3, moveSpeed: -0.02 }, 100, 'Loud on stone. Nobody sneaks in greaves, but nobody trips you either.'),
    A('wanderer_boots', 'boots', 'Wanderer\'s Boots', 'rare', 'items/armor/wanderer_boots', { moveSpeed: 0.07, maxStamina: 10 }, 290, 'Soft soles, long laces and a pocket for a lucky stone.'),
    A('shadowstep_boots', 'boots', 'Shadowstep Boots', 'epic', 'items/armor/shadowstep_boots', { armor: 1, moveSpeed: 0.1, crit: 0.03 }, 700, 'Your footsteps land a moment after you do.'),
    // ---- rings
    A('ring_bone', 'ring', 'Bone Ring', 'common', 'items/rings/ring_bone', { maxHp: 10 }, 45, 'A knucklebone, polished smooth by an anxious thumb.'),
    A('ring_jade', 'ring', 'Fen Jade Ring', 'uncommon', 'items/rings/ring_jade', { maxStamina: 10, poisonResist: 0.2 }, 90, 'Pulled from the bog with the hand still wearing it.'),
    A('ring_sapphire', 'ring', 'Sapphire Ring', 'uncommon', 'items/rings/ring_sapphire', { maxMana: 15, manaRegen: 0.5 }, 110, 'It catches light that is not there.'),
    A('ring_ruby', 'ring', 'Ruby Signet', 'rare', 'items/ring_ruby', { damage: 2, lifesteal: 0.02 }, 280, 'The seal of a house that drowned its rivals in their own wine.'),
    A('ring_onyx', 'ring', 'Onyx Band', 'rare', 'items/rings/ring_onyx', { crit: 0.05, critMult: 0.25 }, 290, 'Black as a closed eye. It sees your enemy\'s weakness for you.'),
    A('ring_ember', 'ring', 'Ember Ring', 'epic', 'items/rings/ring_ember', { damage: 3, crit: 0.04, spellPower: 6 }, 650, 'A coal that refuses to die, set in gold that refuses to cool.'),
    // ---- relics (MAGIC may redefine these with spells in src/data/relics.js)
    A('skull_relic', 'relic', 'Crowned Skull', 'rare', 'items/skull_relic', { maxHp: 15, damage: 2 }, 320, 'A saint\'s skull, crowned in mockery. Its eyes still burn with faith.'),
    A('frost_idol', 'relic', 'Frost Idol', 'rare', 'items/relics/frost_idol', { armor: 3, maxMana: 10 }, 300, 'The peak-folk prayed to it for a gentle winter. It never listened.'),
    A('ember_heart', 'relic', 'Ember Heart', 'epic', 'items/relics/ember_heart', { damage: 4, spellPower: 10 }, 700, 'The caged heart of an ash knight. It beats when blood is spilled.'),
    A('soul_lantern', 'relic', 'Soul Lantern', 'epic', 'items/relics/soul_lantern', { maxHp: 20, moveSpeed: 0.04, manaRegen: 1 }, 720, 'A wandering soul lights your path in return for the company.'),
    // ---- consumables (potion tiers: Crimson Draught 40, Greater 80, Soul Elixir 80 + regen)
    C('potion_health', 'Crimson Draught', 'common', 'items/potions/potion_health', { heal: 40 }, 25, 'Thick, warm and faintly coppery. Do not ask what it is distilled from.'),
    C('potion_health_greater', 'Greater Crimson Draught', 'uncommon', 'items/potions/potion_health_greater', { heal: 80 }, 70, 'Twice distilled, twice as dark. It mends bone as well as skin.'),
    C('potion_mana', 'Azure Tonic', 'common', 'items/potions/potion_mana', { mana: 40, stamina: 60 }, 25, 'Restores breath to tired limbs and fire to a tired mind. Tastes of cold iron and mint.'),
    C('potion_mana_greater', 'Greater Azure Tonic', 'uncommon', 'items/potions/potion_mana_greater', { mana: 90, stamina: 100 }, 70, 'It hums in the bottle. Drink it before it decides to leave.'),
    C('potion_soul', 'Soul Elixir', 'rare', 'items/potions/potion_soul', { heal: 80, buff: { id: 'soul_regen', regen: 3, duration: 15000 } }, 120, 'Bottled light from a soul bonfire. It mends what potions cannot.', 5),
    C('potion_poison', 'Venom Oil', 'uncommon', 'items/potions/potion_poison', { buff: { id: 'venom', stats: { damage: 4 }, duration: 45000 } }, 50, 'Coat the blade, not the tongue. Your strikes bite deeper for a while.', 5),
    C('ration', 'Black Bread', 'common', 'items/ration', { heal: 15 }, 6, 'Hard enough to block a sword. Nourishing enough to survive one.'),
    C('scroll_return', 'Scroll of Return', 'uncommon', 'items/scroll', { teleport: 'bonfire' }, 80, 'Read the words, and the last fire you knelt beside calls you home.', 5),
    // ---- keys
    K('old_key', 'Old Iron Key', 'common', 'items/key', 0, 'It opens something. Everything opens something.'),
    K('crypt_key', 'Crypt Key', 'rare', 'items/keys/crypt_key', 0, 'Carved from a finger bone. The crypt below the Bone Fields remembers its owner.'),
    K('cathedral_key', 'Cathedral Key', 'epic', 'items/keys/cathedral_key', 0, 'Gold, heavy and stained red at the teeth. The cathedral doors have been shut a hundred years.'),
    K('sigil_crown', 'Sigil of the Crown', 'epic', 'items/keys/sigil_crown', 0, 'Torn from the Ash Knight\'s breastplate. The gate of Blackspire Keep still answers to its king\'s seal.'),
    K('crown_shard', 'Shard of the Ashen Crown', 'legendary', 'items/keys/crown_shard', 0, 'All that is left of the crown that hollowed a king. It is cold now. Keep it that way.'),
    // ---- materials
    M('bone_dust', 'Bone Dust', 'common', 'items/materials/bone_dust', 4, 'What remains when the dead are finally done.'),
    M('ember_shard', 'Ember Shard', 'uncommon', 'items/materials/ember_shard', 15, 'A splinter of the fire that burned the Ashen Wood. Smiths pay well for it.'),
    M('frost_shard', 'Frost Shard', 'uncommon', 'items/materials/frost_shard', 15, 'Ice from the heart of a wraith. It does not melt in the hand.'),
    M('soul_essence', 'Soul Essence', 'rare', 'items/materials/soul_essence', 35, 'A wisp of someone. It hums a lullaby you almost recognise.'),
    M('rune_stone', 'Rune Stone', 'rare', 'items/rune_stone', 50, 'Etched in the ancient tongue. The words shift when you are not looking.'),
  ];
  RR.ITEMS = {};
  list.forEach((it) => { RR.ITEMS[it.id] = it; });
})();
