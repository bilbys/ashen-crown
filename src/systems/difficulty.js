// Difficulty (v0.36), picked when a new game is made (CharacterCreator) and kept through New Game+.
//   RR.DIFFICULTIES[id] = {name, tag, text, hp, dmg, boss, cd, heal, reward}
//     hp / dmg   foe health and damage      boss   extra health for bosses (on top of hp)
//     cd         foe attack cooldowns (lower is more pressing)     heal   potions and food     reward   XP and gold
//   RR.Difficulty.id / .def / .set(id)        State: RR.ns('run') = {difficulty}. Saves from before v0.36 are Pilgrim (the old game).
// Foes never scale with the player's level: their strength comes from the land (RR.dangerAt in _enemy.js) and this choice.
RR.DIFFICULTIES = {
  pilgrim: { name: 'Pilgrim', tag: 'Easy', text: 'For the story. Foes hit softly and fall quickly; potions heal in full.', hp: 1, dmg: 1, boss: 1, cd: 1, heal: 1, reward: 1 },
  ashen: { name: 'Ashen', tag: 'Normal', text: 'The game as it is meant to be played. Foes are tougher and quicker, and bosses test your gear.', hp: 1.3, dmg: 1.35, boss: 1.15, cd: 0.88, heal: 0.85, reward: 1.1 },
  hollowed: { name: 'Hollowed', tag: 'Hard', text: 'Every fight matters. Foes hit hard and often; healing is scarce. Rewards are richer.', hp: 1.65, dmg: 1.7, boss: 1.25, cd: 0.78, heal: 0.7, reward: 1.25 },
  crownless: { name: 'Crownless', tag: 'Extreme', text: 'The ash takes no prisoners. Two mistakes are a death; bosses are walls. For those who have won before.', hp: 2.1, dmg: 2.2, boss: 1.35, cd: 0.68, heal: 0.55, reward: 1.4 },
};
RR.Difficulty = {
  DEFAULT: 'ashen', // what a new game offers first
  get s() { return RR.ns('run', { difficulty: 'pilgrim' }); },
  get id() { return RR.DIFFICULTIES[this.s.difficulty] ? this.s.difficulty : 'pilgrim'; },
  get def() { return RR.DIFFICULTIES[this.id]; },
  set(id) { if (!RR.DIFFICULTIES[id]) return false; this.s.difficulty = id; RR.bus.emit('difficulty:changed', { id }); return true; },
  heal(n) { return Math.max(1, Math.round(n * this.def.heal)); },
};
