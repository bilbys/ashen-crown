// Feats (achievements, GROWTH team). Kept in localStorage 'rr-feats', outside the save, so they survive a new game.
//   RR.Feats.earn(id), has(id), list() -> [{id, name, text, earned, have, need}], count() -> {have, need}
//   Event: feat:earned {id, feat}. The HUD shows the pop-up; the title menu has the page.
RR.FEATS = {
  first_blood:   { name: 'First Blood', text: 'Slay a foe.', stat: 'kills', need: 1 },
  ash_reaper:    { name: 'Reaper of Ash', text: 'Slay 250 foes.', stat: 'kills', need: 250 },
  thousand:      { name: 'A Thousand Graves', text: 'Slay 1000 foes.', stat: 'kills', need: 1000 },
  elite_hunter:  { name: 'Champion\'s Bane', text: 'Slay 15 elite foes.', stat: 'elites', need: 15 },
  perfect_one:   { name: 'A Hair\'s Breadth', text: 'Dodge a blow at the last moment.', stat: 'perfect', need: 1 },
  perfect_many:  { name: 'Untouchable', text: 'Land 50 perfect dodges.', stat: 'perfect', need: 50 },
  colossus:      { name: 'Giant, Fallen', text: 'Defeat the Bone Colossus.' },
  ash_knight:    { name: 'The Knight\'s Rest', text: 'Defeat the Ash Knight.' },
  isildur:       { name: 'The Crown Shatters', text: 'Defeat Corrupted Isildur.' },
  isildur_again: { name: 'The Crown Shatters Twice', text: 'Defeat Corrupted Isildur in New Game+.' },
  flawless:      { name: 'Not a Scratch', text: 'Defeat a boss without being hurt.' },
  first_blade:   { name: 'Bearer', text: 'Claim a legendary blade.' },
  six_blades:    { name: 'All Six Blades', text: 'Claim all six blades in one journey.' },
  white_flame:   { name: 'Flame of the West', text: 'Wield Andúril.' },
  level_10:      { name: 'Seasoned', text: 'Reach level 10.' },
  level_30:      { name: 'Legend of Arnhollow', text: 'Reach level 30.' },
  level_100:     { name: 'Beyond All Songs', text: 'Reach level 100.' },
  capstone:      { name: 'A Star Completed', text: 'Learn the last perk of a branch.' },
  cheat_death:   { name: 'Not Yet', text: 'Survive a killing blow with Last Stand.' },
  secrets_5:     { name: 'Keen Eye', text: 'Find 5 secrets.', stat: 'secrets', need: 5 },
  secrets_25:    { name: 'Nothing Hidden', text: 'Find 25 secrets.', stat: 'secrets', need: 25 },
  all_regions:   { name: 'Edge of the Map', text: 'Set foot in every region.' },
  quests_10:     { name: 'Helping Hand', text: 'Complete 10 quests.', stat: 'quests', need: 10 },
  full_set:      { name: 'Matched Steel', text: 'Wear four pieces of one armor set.' },
  masterwork:    { name: 'Masterwork', text: 'Reforge an item to +5.' },
  wealthy:       { name: 'Dragon\'s Share', text: 'Carry 2000 gold at once.' },
  spells_200:    { name: 'Well-Worn Words', text: 'Cast 200 spells.', stat: 'spells', need: 200 },
  old_friend:    { name: 'Old Friend of the Ash', text: 'Die 10 times.', stat: 'deaths', need: 10 },
  // v1.5: read from the save (peaks below), so what was done before counts
  first_hold:    { name: 'Won Back', text: 'Win a stronghold.', stat: 'holds', need: 1 },
  all_holds:     { name: 'No Banner Left', text: 'Win all ten strongholds.', stat: 'holds', need: 10 },
  all_beacons:   { name: 'The Lantern Road', text: 'Light every beacon.', stat: 'beacons', need: 10 },
  first_hamlet:  { name: 'Somebody\'s Home', text: 'Raise an outpost to a hamlet.', stat: 'hamlets', need: 1 },
  named_10:      { name: 'Known by Name', text: 'Slay 10 named foes.', stat: 'named', need: 10 },
  named_20:      { name: 'Nobody Left to Name', text: 'Slay all 20 named foes.', stat: 'named', need: 20 },
  hunter:        { name: 'Struck from the Ledger', text: 'Slay a cult hunter for good.', stat: 'hunters', need: 1 },
  all_shards:    { name: 'Clear Skies', text: 'Break every crown-shard.', stat: 'shards', need: 27 },
  all_rooms:     { name: 'The Door Opens Again', text: 'Win every marked room.', stat: 'rooms', need: 10 },
};

RR.Feats = {
  KEY: 'rr-feats',
  _s: null,
  get s() {
    if (!this._s) {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { d = null; }
      this._s = { earned: d?.earned || {}, stats: d?.stats || {} };
    }
    return this._s;
  },
  store() { try { localStorage.setItem(this.KEY, JSON.stringify(this.s)); } catch (e) { /* storage blocked: kept in memory */ } },
  // Counters change with every kill, so they are written at most every 5 s (and when the page closes).
  storeSoon() { this._t = this._t || setTimeout(() => { this._t = null; this.store(); }, 5000); },

  has(id) { return !!this.s.earned[id]; },
  earn(id) {
    const feat = RR.FEATS[id];
    if (!feat || this.has(id) || RR.EDITOR) return false;
    this.s.earned[id] = Date.now();
    this.store();
    RR.bus.emit('feat:earned', { id, feat });
    return true;
  },
  bump(stat, n = 1) {
    if (RR.EDITOR) return;
    const v = (this.s.stats[stat] = (this.s.stats[stat] || 0) + n);
    Object.entries(RR.FEATS).forEach(([id, f]) => { if (f.stat === stat && v >= f.need) this.earn(id); });
    this.storeSoon();
  },
  // The most ever reached in one journey, for things a save counts by itself.
  peak(stat, v) { const have = this.s.stats[stat] || 0; if (v > have) this.bump(stat, v - have); },
  list() {
    return Object.entries(RR.FEATS).map(([id, f]) => ({ id, name: f.name, text: f.text, earned: this.has(id), need: f.need || 0, have: f.need ? Math.min(f.need, this.s.stats[f.stat] || 0) : 0 }));
  },
  count() { const ids = Object.keys(RR.FEATS); return { have: ids.filter((id) => this.has(id)).length, need: ids.length }; },
};

(() => {
  const F = RR.Feats, on = (ev, fn) => RR.bus.on(ev, fn);
  let hurtInFight = true; // has the player been hurt since the current boss fight began
  on('enemy:killed', (e) => {
    if (!e?.byPlayer || e.enemy?.ally || e.noLoot) return;
    F.bump('kills');
    if (e.elite) F.bump('elites');
  });
  on('player:perfect_dodge', () => F.bump('perfect'));
  on('boss:start', () => { hurtInFight = false; });
  on('player:hurt', () => { hurtInFight = true; });
  on('boss:end', (e) => {
    if (!e?.killed) return;
    if (!hurtInFight) F.earn('flawless');
    const type = e.enemy?.type;
    if (type === 'boss_bone_colossus') F.earn('colossus');
    if (type === 'boss_ash_knight') F.earn('ash_knight');
    if (type === 'boss_isildur') { F.earn('isildur'); if (RR.Progress?.ngPlus > 0) F.earn('isildur_again'); }
  });
  on('legendary:taken', () => {
    F.earn('first_blade');
    if ((RR.Quests?.blades?.() || 0) >= (RR.BLADES?.length || 6)) F.earn('six_blades');
  });
  on('item:added', (e) => {
    if (RR.BLADES?.includes(e?.id)) F.earn('first_blade');
    if (RR.BLADES?.includes(e?.id) && (RR.Quests?.blades?.() || 0) >= RR.BLADES.length) F.earn('six_blades');
  });
  on('equip:changed', (e) => { if (e?.slot === 'weapon' && e.item?.id === 'anduril') F.earn('white_flame'); });
  on('level:up', (e) => { if (e.level >= 10) F.earn('level_10'); if (e.level >= 30) F.earn('level_30'); if (e.level >= 100) F.earn('level_100'); });
  on('perk:taken', (e) => { if (RR.SKILLS?.[e?.id]?.capstone) F.earn('capstone'); });
  on('perk:last_stand', () => F.earn('cheat_death'));
  on('secret:found', () => F.bump('secrets'));
  on('quest:completed', () => F.bump('quests'));
  on('region:enter', (e) => {
    const ids = Object.keys(RR.regions || {}).filter((id) => (RR.WORLD?.layout || []).flat().includes(id));
    if (ids.length && ids.every((id) => id === e?.id || RR.state.atlas?.visited?.[id])) F.earn('all_regions');
  });
  on('set:changed', (e) => { if (e?.count >= 4) F.earn('full_set'); });
  on('item:upgraded', (e) => { if (e?.up >= (RR.MAX_UPGRADE || 5)) F.earn('masterwork'); });
  on('gold:changed', (e) => { if (e?.gold >= 2000) F.earn('wealthy'); });
  on('spell:cast', () => F.bump('spells'));
  on('player:died', () => F.bump('deaths'));
  const wins = () => {
    const n = (o) => Object.values(o).filter(Boolean).length;
    F.peak('holds', n(RR.Strongholds.S().won)); F.peak('beacons', RR.Beacons.count().lit); F.peak('hamlets', Object.keys(RR.OUTPOSTS).filter((id) => RR.Outposts.level(id) >= RR.Outposts.MAX).length);
    F.peak('named', Object.keys(RR.HEROES).filter((id) => RR.Heroes.slain(id)).length); F.peak('hunters', RR.Nemesis.S().i); F.peak('shards', n(RR.Shards.S().broken)); F.peak('rooms', RR.LockedRooms.count().won);
  };
  ['game:loaded', 'stronghold:won', 'beacon:lit', 'outpost:grown', 'hero:slain', 'nemesis:slain', 'shard:broken', 'room:won'].forEach((ev) => on(ev, wins));
  window.addEventListener('pagehide', () => { if (F._s) F.store(); });
})();
