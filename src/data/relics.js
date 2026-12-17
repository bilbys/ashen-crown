// Relics (MAGIC team): equippable in relic1 (Q) / relic2 (R); each grants one spell (src/data/spells.js) plus small
// magic stats. Icons: assets/spells/relics/<id>.png (tools/make-magic-art.js).
// Relics of rarity uncommon..epic join ITEMS' '@gear' loot pools automatically (type 'relic');
// RR.MagicLoot.install() adds the legendary ones and a few others to boss and rich-chest tables.
RR.STARTER_RELIC = 'cinder_charm';

// ITEMS' older relics (no `spell` field) still grant a spell when socketed.
RR.RELIC_SPELLS = { ember_heart: 'fire_nova', frost_idol: 'glacial_ring', soul_lantern: 'soul_siphon', skull_relic: 'shadow_grasp' };

(() => {
  const PRICE = { uncommon: 120, rare: 260, epic: 520, legendary: 2000 };
  const R = (id, name, rarity, spell, stats, lore, extra) => ({
    id, name, type: 'relic', rarity, spell, icon: `spells/relics/${id}`, stack: 1, stats, price: PRICE[rarity], lore, ...extra,
  });
  RR.ITEMS = RR.ITEMS || {};
  Object.assign(RR.ITEMS, {
    // fire
    cinder_charm: R('cinder_charm', 'Cinder Charm', 'uncommon', 'ember_bolt', { spellPower: 4, maxMana: 5 },
      'An iron locket packed with hearth-ash from the Last Lantern. It is never quite cold.'),
    ashen_brazier: R('ashen_brazier', 'Ashen Brazier', 'rare', 'fire_nova', { spellPower: 8, maxMana: 10 },
      'A censer from the cathedral at Duskhold. The ash inside it was once a congregation.'),
    // frost
    rime_shard: R('rime_shard', 'Rime Shard', 'uncommon', 'frost_lance', { spellPower: 5, manaRegen: 0.3 },
      'A splinter of the glacier that never thaws. It cuts the hand that holds it, gently.'),
    glacier_idol: R('glacier_idol', 'Glacier Idol', 'rare', 'glacial_ring', { spellPower: 6, maxMana: 12 },
      'The peak-folk buried these idols under cairns so the winter would sleep. Someone dug this one up.'),
    winters_heart: R('winters_heart', 'Winter\'s Heart', 'epic', 'frost_lance', { spellPower: 14, maxMana: 15, manaRegen: 0.5 },
      'Cut from the same frozen vein as Rimeheart. In the dark it beats, slowly, once a minute.'),
    // storm
    storm_feather: R('storm_feather', 'Stormcrow Feather', 'uncommon', 'storm_step', { maxMana: 8, manaRegen: 0.3 },
      'Shed by a crow that flew through a lightning storm and kept flying. It crackles when stroked.'),
    thunder_horn: R('thunder_horn', 'Thunder Horn', 'rare', 'chain_lightning', { spellPower: 8, manaRegen: 0.4 },
      'A ram\'s horn banded in brass. Blown on the Elder Downs, it answers with thunder.'),
    tempest_ring: R('tempest_ring', 'Tempest Seal', 'epic', 'chain_lightning', { spellPower: 15, maxMana: 10, manaRegen: 0.6 },
      'The seal-ring of Stormbrand\'s first bearer. Brann swears the sword hums when it is near.'),
    // shadow
    grave_talisman: R('grave_talisman', 'Grave Talisman', 'uncommon', 'shadow_grasp', { spellPower: 5, maxMana: 6 },
      'A sexton\'s ward against the restless dead, written backwards. It works the wrong way round.'),
    siphon_vial: R('siphon_vial', 'Siphon Vial', 'rare', 'soul_siphon', { spellPower: 7, maxMana: 10, maxHp: 5 },
      'Old Nettle sells these to no one. The violet inside is not a liquid.'),
    hollow_skull: R('hollow_skull', 'Hollow Saint\'s Skull', 'epic', 'soul_siphon', { spellPower: 14, maxMana: 18, maxHp: 10 },
      'The thirst that lives in Soulthirst began here, in a saint who would not stop praying.'),
    // holy
    dawn_reliquary: R('dawn_reliquary', 'Dawn Reliquary', 'rare', 'radiant_ward', { spellPower: 6, maxMana: 10, armor: 2 },
      'Holds a sliver of the last sunrise before the Sundering. Mother Ysolde would very much like it back.'),
    pilgrims_tome: R('pilgrims_tome', 'Pilgrim\'s Tome', 'rare', 'consecrate', { spellPower: 8, manaRegen: 0.5 },
      'Every page is a prayer for a road that no longer exists. Read aloud, the ground remembers.'),
    // nature
    thornwood_idol: R('thornwood_idol', 'Thornwood Idol', 'uncommon', 'thorn_snare', { spellPower: 4, maxMana: 8 },
      'Carved from a blackthorn that grew through a grave. The fen-folk leave it offerings of teeth.'),
    plague_censer: R('plague_censer', 'Plague Censer', 'rare', 'rot_swarm', { spellPower: 9, maxMana: 8 },
      'Swung by the plague doctors of the Weeping Fen to drive the sickness out. The flies stayed.'),
    // legendary
    wyrm_scale: R('wyrm_scale', 'Scale of the Blue Wyrm', 'legendary', 'dragonfire', { spellPower: 22, maxMana: 25, manaRegen: 1 },
      'Shed by the dragon whose fire was forged into Brisingr. Hold it near the blade and both burn blue.', { noSell: true }),
    westflame_shard: R('westflame_shard', 'Shard of the Westflame', 'legendary', 'westflame', { spellPower: 25, maxMana: 20, manaRegen: 0.8 },
      'A fragment of the light that Andúril was kindled from. Isildur carried it into the dark, and the dark could not put it out.', { noSell: true }),
    oathsworn_tome: R('oathsworn_tome', 'Oathsworn Ledger', 'legendary', 'raise_oathsworn', { spellPower: 18, maxMana: 30, maxHp: 15 },
      'The muster-roll of the Grave Oath\'s company. Every name is crossed out, and every name still answers.', { noSell: true }),
  });

  // Loot: legendary relics from the story bosses, a few rare ones in rich chests (extends ITEMS' tables, guarded).
  RR.MagicLoot = {
    installed: false,
    install() {
      const T = RR.Loot?.TABLES;
      if (this.installed || !T) return;
      this.installed = true;
      const guarantee = (table, id) => { const t = T[table]; if (t && !(t.guaranteed || []).includes(id)) t.guaranteed = [...(t.guaranteed || []), id]; };
      const entry = (table, id, w) => { const t = T[table]; if (t?.entries && !t.entries.some((e) => e[0] === id)) t.entries.push([id, w]); };
      guarantee('boss_ash_knight', 'wyrm_scale');
      guarantee('boss_bone_colossus', 'oathsworn_tome');
      if (T.boss_isildur) guarantee('boss_isildur', 'westflame_shard');
      else T.boss_isildur = { rolls: 0, chance: 1, guaranteed: ['westflame_shard'], entries: [['westflame_shard', 1]] };
      guarantee('boss_bone_colossus', '@once:ring_coil');
      entry('chest_rich', 'fleeing_hourglass', 0.4);
      entry('chest_rich', 'hollow_skull', 0.4);
      entry('chest_rich', 'tempest_ring', 0.4);
      entry('chest_rich', 'winters_heart', 0.4);
      entry('cultist', 'ashen_brazier', 0.3);
      entry('wraith', 'grave_talisman', 0.4);
      entry('bog_slime', 'plague_censer', 0.2);
    },
  };
})();
