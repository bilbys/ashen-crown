// Items of the Drowned City (DROWNED): the legendary sword and the quest pieces. The set is in sets_drowned.js.
Object.assign(RR.ITEMS, {
  ninthbell: {
    id: 'ninthbell', name: 'Ninthbell', type: 'weapon', rarity: 'legendary', icon: 'drowned/ninthbell', stack: 1,
    stats: { damage: 32, speed: 1.08, reach: 27, crit: 0.1, critMult: 0.2 }, price: 3000, legendary: true, effect: 'ninthbell', noSell: true, special: true,
    lore: 'Arnmouth had eight bells and money for a ninth. The founder poured it as a sword instead, because he said he knew what was coming. Every third blow tolls. A heavy blow is the answer.',
  },
  name_token: {
    id: 'name_token', name: 'Brass Name-Tag', type: 'key', rarity: 'uncommon', icon: 'drowned/name_token', stack: 5, stats: {}, price: 0, noSell: true, special: true,
    lore: 'The ringers of Arnmouth wore their names on their wrists, so that the bells would know whose hands they were in.',
  },
  wreck_papers: {
    id: 'wreck_papers', name: 'The Wrecker\'s Accounts', type: 'key', rarity: 'rare', icon: 'drowned/wreck_papers', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Two columns: lamp oil bought, cargo landed. On the last page only one entry. "Patience. Nothing saved. Nobody saved. I put the lamp out after. T. Reave."',
  },
});
