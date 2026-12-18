// The bounty board in Reeve's Hall (v0.22): three bounties a day (the real date), posted when you first read the board.
// Two are "slay N of a kind" (kinds fit your level), one is a world boss (src/entities/world_bosses.js). Kills count
// once posted; a finished bounty is claimed at the board for gold and Hollowmere standing.
//   RR.Bounties.list() -> today's bounties (posts them if needed)   .claim(i) -> bool   .ready() -> how many to claim
//   State: RR.ns('bounties', {day, list: [{type, name, n, got, gold, rep, claimed}]}). Screen: src/scenes/Bounties.js.
RR.BOUNTY_POOL = [ // [enemy type, tier, how many]
  ['skeleton', 1, 10], ['wolf', 1, 8], ['ghoul', 1, 8], ['bat', 1, 10], ['spider', 2, 8], ['bog_slime', 2, 8], ['cultist', 2, 8],
  ['wraith', 2, 6], ['drowned_sailor', 3, 8], ['barrow_wight', 3, 6], ['blight_knight', 3, 3], ['slag_golem', 4, 3],
];

RR.Bounties = {
  S: () => RR.ns('bounties', { day: '', list: [] }),
  today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },

  list() {
    const S = this.S();
    if (S.day !== this.today()) { S.day = this.today(); S.list = this.post(); }
    return S.list;
  },

  post() {
    const lvl = RR.Progress?.level || 1, top = Math.min(4, 1 + Math.floor(lvl / 6));
    const pool = RR.BOUNTY_POOL.filter(([t, tier]) => RR.ENEMY_TYPES[t] && tier <= top && tier >= top - 1);
    const kinds = Phaser.Utils.Array.Shuffle(pool.slice()).slice(0, 2).map(([type, tier, n]) => ({
      type, name: RR.ENEMY_TYPES[type].name, n, got: 0, gold: 40 + 45 * tier + n * 4, rep: 2 + tier, claimed: false,
    }));
    const bosses = Object.keys(RR.WORLD_BOSSES || {});
    if (bosses.length) {
      const id = Phaser.Utils.Array.GetRandom(bosses);
      kinds.push({ type: id, name: RR.WORLD_BOSSES[id].name, n: 1, got: 0, gold: 450, rep: 8, claimed: false, boss: true });
    }
    return kinds;
  },

  ready() { return this.S().list.filter((b) => b.got >= b.n && !b.claimed).length; },

  claim(i) {
    const b = this.S().list[i];
    if (!b || b.claimed || b.got < b.n) return false;
    b.claimed = true;
    RR.Inventory.addGold(b.gold);
    RR.Rep?.add('hollowmere', b.rep);
    RR.bus.emit('toast', { text: `Bounty paid: ${b.gold} gold`, color: 0xffd34a, icon: 'ui/icon_coin' });
    RR.bus.emit('bounty:claimed', { type: b.type });
    return true;
  },

  onKill(type) {
    const S = this.S();
    if (S.day !== this.today()) return; // yesterday's posters are gone; today's are posted at the board
    S.list.forEach((b) => {
      if (b.type !== type || b.got >= b.n) return;
      b.got++;
      if (b.got >= b.n) RR.bus.emit('toast', { text: `Bounty done: ${b.name}. Claim it at Reeve's Hall`, color: 0xffd34a, icon: 'ui/icon_quest' });
    });
  },
};

RR.bus.on('enemy:killed', ({ enemy, byPlayer }) => { if (enemy && byPlayer && !enemy.ally) RR.Bounties.onKill(enemy.type); });
