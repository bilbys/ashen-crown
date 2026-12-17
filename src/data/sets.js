// Armor sets (ITEMS team): RR.SETS and their pieces (added to RR.ITEMS). Runtime: src/items/sets.js.
//   RR.SETS[id] = {name, legendary, pieces: [item ids], bonuses: {2: {stats, text}, 4: {stats, text, effect}},
//                  places: [region / dungeon ids where pieces drop], color (tooltip accent)}
// Every piece is helm, chest, gloves, boots: id `<set>_<slot>`. Legendary set pieces never roll affixes,
// cannot be bought, sold or dropped. Where each piece should be placed is listed in `hint` (for REALM / STORY).
(() => {
  const SLOT_NAMES = { helm: 'helm', chest: 'chest', gloves: 'gloves', boots: 'boots' };
  const sets = {
    // ---------------- legendary sets
    speedster: {
      name: 'Speedster\'s Regalia', legendary: true, color: 0x8ec8ff, tier: 3, places: ['frostfang', 'elder_downs'],
      pieces: {
        helm: ['Speedster\'s Circlet', { moveSpeed: 0.06, armor: 2, crit: 0.03 }, 'A silver band that crackles in a dry wind. Your thoughts arrive before you do.'],
        chest: ['Speedster\'s Stormcoat', { moveSpeed: 0.06, armor: 4, maxStamina: 15 }, 'Stitched from a sail that outran a storm, and then caught it.'],
        gloves: ['Speedster\'s Grips', { moveSpeed: 0.05, speed: 0.08, armor: 1 }, 'Every knuckle is a little lightning rod.'],
        boots: ['Speedster\'s Striders', { moveSpeed: 0.08, armor: 2, maxStamina: 10 }, 'The soles are scorched in the shape of a running man.'],
      },
      bonuses: {
        2: { stats: { moveSpeed: 0.12, speed: 0.06 }, text: '+12% Move Speed, +6% Attack Speed' },
        4: { stats: { moveSpeed: 0.15 }, text: '+15% Move Speed. You leave a trail of lightning that shocks foes who cross it.', effect: 'lightning_trail' },
      },
      hint: 'helm: Elder Downs watchtower secret; chest: Frostfang secret; gloves: Elder Downs standing stones secret; boots: Frostfang peak secret.',
    },
    hollow_king: {
      name: 'Hollow King\'s Plate', legendary: true, color: 0xc04848, tier: 4, places: ['blackspire', 'blackspire_keep'],
      pieces: {
        helm: ['Hollow King\'s Visage', { armor: 5, maxHp: 20 }, 'A face of black iron with nothing behind the eye slits. It fits anyone. That is the horror of it.'],
        chest: ['Hollow King\'s Hauberk', { armor: 8, maxHp: 30, moveSpeed: -0.03 }, 'The plate the king wore when he first took up the crown. It never stopped feeling the cold.'],
        gloves: ['Hollow King\'s Gauntlets', { armor: 3, damage: 2, lifesteal: 0.02 }, 'They close around a hilt like a hand around a throat.'],
        boots: ['Hollow King\'s Sabatons', { armor: 4, maxHp: 15 }, 'Each step leaves a print of frost and ash.'],
      },
      bonuses: {
        2: { stats: { armor: 5, lifesteal: 0.04 }, text: '+5 Armor, +4% Lifesteal' },
        4: { stats: { lifesteal: 0.06, maxHp: 30 }, text: '+6% Lifesteal, +30 Health. Each kill feeds you 5 health.', effect: 'hollow_feast' },
      },
      hint: 'helm + gloves: Blackspire Keep (chests / secret room); chest: Corrupted Isildur (guaranteed while missing); boots: Blackspire region secret.',
    },
    fenwarden: {
      name: 'Fenwarden Mantle', legendary: true, color: 0x7ec84a, tier: 2, places: ['weeping_fen', 'drowned_crypt'],
      pieces: {
        helm: ['Fenwarden Hood', { spellPower: 8, maxMana: 15, poisonResist: 0.15, armor: 1 }, 'Moss grows in the lining. It whispers the names of drowned herbs.'],
        chest: ['Fenwarden Mantle', { spellPower: 10, maxMana: 20, poisonResist: 0.15, armor: 3 }, 'Woven from reeds by wardens who kept the fen before it learned to hate.'],
        gloves: ['Fenwarden Wraps', { spellPower: 8, manaRegen: 0.8, poisonResist: 0.1 }, 'Green-stained linen that smells of rain on a grave.'],
        boots: ['Fenwarden Treads', { spellPower: 6, moveSpeed: 0.04, poisonResist: 0.1, armor: 1 }, 'They do not sink. Not in mud, not in water, not in grief.'],
      },
      bonuses: {
        2: { stats: { spellPower: 15, manaRegen: 1.5 }, text: '+15% Spell Power, +1.5 Mana/s' },
        4: { stats: { poisonResist: 1, spellPower: 20, maxMana: 30 }, text: 'Immune to poison. +20% Spell Power, +30 Mana.' },
      },
      hint: 'helm: Weeping Fen secret; chest: Bone Colossus (guaranteed while missing); gloves: Drowned Crypt secret; boots: Weeping Fen secret.',
    },
    // ---------------- lesser sets
    ashguard: {
      name: 'Ashguard', legendary: false, rarity: 'rare', color: 0xd87a3a, tier: 1, places: ['ashen_wood'],
      pieces: {
        helm: ['Ashguard Helm', { armor: 3, maxHp: 5 }, 'The soot never washes out. The wardens stopped trying.'],
        chest: ['Ashguard Cuirass', { armor: 5 }, 'Scorched plate from the last patrol of the burning wood.'],
        gloves: ['Ashguard Gloves', { armor: 1, damage: 1 }, 'Singed at the fingertips from beating out embers.'],
        boots: ['Ashguard Boots', { armor: 2, moveSpeed: 0.02 }, 'Thick soles for walking on hot ash.'],
      },
      bonuses: {
        2: { stats: { damage: 2 }, text: '+2 Damage' },
        4: { stats: { armor: 4, crit: 0.05 }, text: '+4 Armor, +5% Crit Chance' },
      },
      hint: 'Ashen Wood chests, elites and secrets.',
    },
    saltworn: {
      name: 'Saltworn', legendary: false, rarity: 'rare', color: 0x6ab0b8, tier: 2, places: ['sunken_coast'],
      pieces: {
        helm: ['Saltworn Tricorne', { armor: 2, maxStamina: 10 }, 'A drowned captain\'s hat. It still smells of the sea floor.'],
        chest: ['Saltworn Coat', { armor: 3, maxStamina: 10, moveSpeed: 0.02 }, 'Stiff with salt and old storms.'],
        gloves: ['Saltworn Grips', { armor: 1, speed: 0.04 }, 'Rope-burned leather, good on a slick rail or a slick hilt.'],
        boots: ['Saltworn Boots', { armor: 1, moveSpeed: 0.04 }, 'They squelch. Forever.'],
      },
      bonuses: {
        2: { stats: { moveSpeed: 0.05 }, text: '+5% Move Speed' },
        4: { stats: { speed: 0.08, maxStamina: 20 }, text: '+8% Attack Speed, +20 Stamina' },
      },
      hint: 'Sunken Coast chests, shipwrecks, lighthouse cellar.',
    },
    bonewright: {
      name: 'Bonewright', legendary: false, rarity: 'epic', color: 0xd8cdb4, tier: 3, places: ['bone_fields', 'duskhold_cathedral'],
      pieces: {
        helm: ['Bonewright Skullcap', { armor: 3, maxHp: 10 }, 'Somebody\'s forehead, lined with somebody\'s leather.'],
        chest: ['Bonewright Ribcage', { armor: 5, maxHp: 15 }, 'Ribs lashed over mail. The dead armour the living.'],
        gloves: ['Bonewright Knuckles', { armor: 2, critMult: 0.15 }, 'Finger bones set as studs. They click when you make a fist.'],
        boots: ['Bonewright Greaves', { armor: 3, maxHp: 10 }, 'Shin bones for shin guards. It is a grim kind of humour.'],
      },
      bonuses: {
        2: { stats: { maxHp: 20 }, text: '+20 Health' },
        4: { stats: { critMult: 0.3, lifesteal: 0.03 }, text: '+30% Crit Damage, +3% Lifesteal' },
      },
      hint: 'Bone Fields and Duskhold Cathedral chests and elites.',
    },
    frostborne: {
      name: 'Frostborne', legendary: false, rarity: 'epic', color: 0x9cd8ff, tier: 3, places: ['frostfang'],
      pieces: {
        helm: ['Frostborne Helm', { armor: 3, maxMana: 10 }, 'Rimed steel with a fur lining that never quite dries.'],
        chest: ['Frostborne Hauberk', { armor: 6, maxStamina: 10 }, 'Mail of the peak-folk, blued by a hundred winters.'],
        gloves: ['Frostborne Mittens', { armor: 2, maxStamina: 10 }, 'Fur outside, iron inside. Practical, like the folk who made them.'],
        boots: ['Frostborne Boots', { armor: 3, maxStamina: 5 }, 'Iron spikes on the heels for ice and for kicking.'],
      },
      bonuses: {
        2: { stats: { maxStamina: 20 }, text: '+20 Stamina' },
        4: { stats: { armor: 5, maxMana: 20, spellPower: 10 }, text: '+5 Armor, +20 Mana, +10% Spell Power' },
      },
      hint: 'Frostfang chests and elites; Hunter\'s Lodge reward.',
    },
  };

  const prices = { rare: 260, epic: 600, legendary: 4000 };
  RR.SETS = {};
  Object.entries(sets).forEach(([id, s]) => {
    const rarity = s.legendary ? 'legendary' : s.rarity;
    const pieces = Object.entries(s.pieces).map(([slot, [name, stats, lore]]) => {
      const pid = `${id}_${slot}`;
      RR.ITEMS[pid] = {
        id: pid, name, type: SLOT_NAMES[slot], rarity, icon: `items/sets/${pid}`, stack: 1, stats, price: prices[rarity], lore,
        set: id, tier: s.tier, ...(s.legendary ? { noSell: true, noAffix: true } : {}),
      };
      return pid;
    });
    RR.SETS[id] = { id, name: s.name, legendary: s.legendary, color: s.color, tier: s.tier, places: s.places, pieces, bonuses: s.bonuses, hint: s.hint };
  });
})();
