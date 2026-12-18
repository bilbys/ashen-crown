// v0.21 arms: spears, warhammers and (v0.27) daggers, which can be held two at once (weapon `class`, tuned in RR.WEAPON_CLASSES in src/entities/player.js),
// and offhand gear: shields (`block`: share of a blow stopped while raised) and lanterns (`light`: a bigger light around you).
// Art: assets/items/weapons/*, assets/items/offhand/* (tools/make-arms-art.js).
(() => {
  const W = (id, name, cls, rarity, stats, price, lore) => ({ id, name, type: 'weapon', class: cls, rarity, icon: `items/weapons/${id}`, stack: 1, stats, price, lore });
  const O = (id, name, kind, rarity, stats, price, lore, extra) => ({ id, name, type: 'offhand', offhand: kind, rarity, icon: `items/offhand/${id}`, stack: 1, stats, price, lore, ...extra });
  [
    W('iron_spear', 'Iron Spear', 'spear', 'common', { damage: 9, speed: 1, reach: 30 }, 50, 'A long ash pole with a leaf of iron. It keeps trouble a step further away.'),
    W('ashwood_pike', 'Ashwood Pike', 'spear', 'uncommon', { damage: 13, speed: 1, reach: 32 }, 130, 'Cut from a burnt tree that would not fall. The wood is black all the way through.'),
    W('bone_halberd', 'Bone Halberd', 'spear', 'rare', { damage: 19, speed: 0.92, reach: 31, critMult: 0.2 }, 330, 'An axe on a pole, carved from something that walked the Bone Fields on four legs.'),
    W('wyrmtooth_glaive', 'Wyrmtooth Glaive', 'spear', 'epic', { damage: 26, speed: 1, reach: 34, crit: 0.05 }, 760, 'A single tooth, longer than your arm, bound to a black haft. It still remembers biting.'),
    W('iron_maul', 'Iron Maul', 'hammer', 'common', { damage: 13, speed: 0.76, reach: 21 }, 60, 'A block of iron on a stick. Subtle as a landslide.'),
    W('stone_maul', 'Stone Maul', 'hammer', 'uncommon', { damage: 18, speed: 0.74, reach: 21, maxHp: 8 }, 140, 'The head was a gravestone. Nobody asks whose.'),
    W('ember_maul', 'Ember Maul', 'hammer', 'rare', { damage: 25, speed: 0.72, reach: 22, armor: 1 }, 350, 'Forged in the Lava Forge and never quite cooled. Your blows leave a smell of hot stone.'),
    W('oathbreaker', 'Oathbreaker', 'hammer', 'epic', { damage: 33, speed: 0.7, reach: 23, critMult: 0.3 }, 780, 'It broke the oath of a knight, then the knight, then the keep he swore it in.'),
    W('iron_dagger', 'Iron Dagger', 'dagger', 'common', { damage: 6, speed: 1.4, reach: 17 }, 35, 'A plain knife with ideas above its station. It likes company: carry two.'),
    W('bone_shiv', 'Bone Shiv', 'dagger', 'uncommon', { damage: 9, speed: 1.4, reach: 17, crit: 0.05 }, 110, 'Filed from a rib in a cell under Hollowmere. The owner did not need it any more.'),
    W('ashen_stiletto', 'Ashen Stiletto', 'dagger', 'rare', { damage: 13, speed: 1.45, reach: 18, crit: 0.08 }, 300, 'Thin as a rumour. It finds the gap in any armor and asks no questions.'),
    W('nightglass_kris', 'Nightglass Kris', 'dagger', 'epic', { damage: 18, speed: 1.45, reach: 18, critMult: 0.3 }, 720, 'A wavy blade of black glass from the Drowned Sky. Its edge is sharper than light.'),
    O('round_shield', 'Round Shield', 'shield', 'common', { armor: 2 }, 40, 'Planks and an iron rim. Hold it up and let the world knock.', { block: 0.5 }),
    O('kite_shield', 'Kite Shield', 'shield', 'uncommon', { armor: 3 }, 120, 'Painted with a red field. The emblem was scraped off long ago.', { block: 0.6 }),
    O('tower_shield', 'Tower Shield', 'shield', 'rare', { armor: 5, moveSpeed: -0.05 }, 320, 'A wall you carry. Heavy, slow and very hard to argue with.', { block: 0.75 }),
    O('bone_aegis', 'Bone Aegis', 'shield', 'epic', { armor: 4, maxHp: 15 }, 700, 'The shell of something from under the Hollow Sea. Blows ring off it like bells.', { block: 0.7 }),
    O('hooded_lantern', 'Hooded Lantern', 'lantern', 'common', { maxStamina: 5 }, 45, 'An old miner\'s lamp. Dark places are smaller with it.', { light: 1 }),
    O('soul_lantern', 'Soul Lantern', 'lantern', 'rare', { spellPower: 4, maxMana: 6 }, 340, 'Its flame is cold and blue, and it leans toward the dead.', { light: 2, undead: 0.12 }),
  ].forEach((it) => { RR.ITEMS[it.id] = it; });
  // Brann sells the plain ones and Pell the lantern (src/data/shops.js).
})();
