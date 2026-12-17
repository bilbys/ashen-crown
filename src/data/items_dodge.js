// Gear that grants extra dodge rolls (stat `rolls`): that many more rolls can be chained before the roll has to recover.
// Icons: assets/dodge/. Found through drops (the first two), shops (src/data/shops.js) and RR.MagicLoot (src/data/relics.js).
(() => {
  const D = (id, type, name, rarity, stats, price, lore, extra) => { RR.ITEMS[id] = { id, name, type, rarity, icon: `dodge/${id}`, stack: 1, stats, price, lore, ...extra }; };
  D('ring_windrunner', 'ring', 'Windrunner\'s Band', 'rare', { rolls: 1, maxStamina: 8 }, 300, 'A courier wore it for thirty years. No one ever learned what the letters said.');
  D('dancers_soles', 'boots', 'Ash Dancer\'s Soles', 'epic', { rolls: 1, moveSpeed: 0.05, maxStamina: 12 }, 680, 'They danced on the coals so the village would be spared. The coals remember the steps.');
  D('ring_coil', 'ring', 'Ring of the Endless Coil', 'epic', { rolls: 2 }, 700, 'A serpent that has been swallowing itself since before the crown. It is in no hurry.', { special: true });
  D('fleeing_hourglass', 'relic', 'The Fleeing Hourglass', 'epic', { rolls: 1, maxMana: 10 }, 620, 'The sand runs upward. Whoever made it wanted one moment back, and got only that.', { special: true, spell: 'storm_step' });
})();
