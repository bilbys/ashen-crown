// RR.Heroes (v1.4): foes with a name, a title and a sure drop.
//   RR.Heroes.make(scene, {id, type, name, title, traits, hpMul, dmgMul, scale, drop: id or [ids, '@gear'], gold: n or [min, max], xp}, x, y)
//   RR.Heroes.slain(id)   RR.ns('heroes').slain   event hero:slain {id, def, x, y}
//   RR.HEROES = two for each land, at the spots RR.Wilds 'hero' gives; each has its own enemy type `named_<id>`, so the bestiary
//     keeps a page for it ("Named Foes"). Slain ones stay dead until New Game+.
(() => {
  const H = (region, id, type, name, title, traits, mates, lore) => ({ region, id, type, name, title, traits, mates, lore });
  const LIST = [
    H('elder_downs', 'old_tam', 'barrow_wight', 'Old Tam', 'Who Dug His Own Barrow', ['mending'], ['skeleton', 'skeleton'], 'He dug it big, for the family. The family moved away.'),
    H('elder_downs', 'grin', 'wolf', 'Grin', 'Terror of Nine Folds', ['frenzied'], ['wolf', 'wolf'], 'Nine shepherds put a price on it. It has met all nine.'),
    H('ashen_wood', 'charwife', 'wraith', 'The Charwife', 'Who Went Back for the Cat', ['molten'], ['skeleton', 'skeleton'], 'The house was already burning. She is still looking under the beds.'),
    H('ashen_wood', 'forester_lunt', 'skeleton', 'Forester Lunt', 'Last to Leave the Wood', ['chained'], ['skeleton', 'wraith'], 'He counted the trees every evening. Now it does not take him long.'),
    H('weeping_fen', 'mother_mire', 'bog_slime', 'Mother Mire', 'Who Swallowed the Causeway', ['vortex'], ['bog_slime', 'spider'], 'There were four carts on it at the time.'),
    H('weeping_fen', 'the_ferryman', 'ghoul', 'Pike the Ferryman', 'Paid in Full', ['frenzied'], ['ghoul', 'ghoul'], 'He never let a passenger owe him. He has kept every one.'),
    H('sunken_coast', 'red_annie', 'drowned_sailor', 'Red Annie', 'Mutineer', ['molten'], ['drowned_sailor', 'drowned_sailor'], 'She took the ship an hour before it sank. She says it was worth it.'),
    H('sunken_coast', 'cook_barrow', 'drowned_sailor', 'Cook Barrow', 'Of the Grey Gull', ['mortar'], ['ghoul', 'drowned_sailor'], 'Nobody aboard ever dared to complain about the soup.'),
    H('bone_fields', 'drummer_boy', 'skeleton', 'The Drummer', 'Who Kept the Beat', ['mending', 'chained'], ['skeleton', 'skeleton'], 'Both armies marched to him in the end. He only knew the one tune.'),
    H('bone_fields', 'sister_ash', 'cultist', 'Sister Marrow', 'Gleaner of the Field', ['shielded', 'mortar'], ['skeleton', 'cultist'], 'She collects them by size.'),
    H('frostfang', 'white_ear', 'wolf', 'White-Ear', 'Who Hunts Hunters', ['frenzied', 'vortex'], ['wolf', 'wolf'], 'The Lodge has its picture on the wall. It has a hunter\'s glove in its den.'),
    H('frostfang', 'the_climber', 'wraith', 'The Climber', 'Four Steps From the Top', ['shielded', 'chained'], ['wolf', 'wolf'], 'He asks everyone how far it is.'),
    H('blackspire', 'ser_ilvane', 'blight_knight', 'Ser Ilvane', 'Who Held the Stair', ['shielded', 'frenzied'], ['cultist', 'blight_knight'], 'Nobody ever came to tell him which side had won.'),
    H('blackspire', 'tallow', 'cultist', 'Tallow', 'Lighter of the King\'s Candles', ['molten', 'mortar'], ['blight_knight', 'ghoul'], 'He makes them himself. It is best not to ask from what.'),
    H('pale_wood', 'lady_rime', 'rime_dancer', 'Lady Isolde Rime', 'Who Would Not Sit Out a Dance', ['vortex', 'frenzied'], ['rime_dancer', 'pale_hound'], 'The music stopped two hundred years ago. She has not noticed.'),
    H('pale_wood', 'bellwether', 'hollow_stag', 'Bellwether', 'First of the Hollow Herd', ['chained', 'mending'], ['hollow_stag', 'pale_hound'], 'The herd follows the bell. The bell follows something else.'),
    H('hollow_sea', 'the_assessor', 'ash_djinn', 'The Assessor', 'Who Weighed the Sea', ['mortar', 'shielded'], ['sand_husk', 'sand_husk'], 'It came up short. He has been recounting ever since.'),
    H('hollow_sea', 'water_seller', 'sand_husk', 'Bashir', 'Last Seller of Water', ['frenzied', 'splitting'], ['sand_husk', 'sand_husk'], 'His jars are empty and his prices have not changed.'),
    H('wyrmspine', 'clinker', 'slag_golem', 'Clinker', 'Poured Twice', ['molten', 'vortex'], ['cinder_whelp', 'cinder_whelp'], 'The first casting had a flaw. The smiths found out what it was.'),
    H('wyrmspine', 'yrsa', 'forge_thrall', 'Yrsa Coalhand', 'Who Let the Fire Out', ['mortar', 'chained'], ['forge_thrall', 'cinder_whelp'], 'It was only meant to be for a moment.'),
  ];
  RR.HEROES = Object.fromEntries(LIST.filter((h) => RR.ENEMY_TYPES[h.type]).map((h) => [h.id, h]));
  Object.values(RR.HEROES).forEach((h) => {
    const base = RR.ENEMY_TYPES[h.type];
    RR.ENEMY_TYPES[`named_${h.id}`] = { ...base, name: h.name, bestiary: { ...(base.bestiary || {}), group: 'Named Foes', need: [1, 1, 1], lore: `${h.title}. ${h.lore}` } };
  });

  const M = RR.Heroes = {
    S: () => RR.ns('heroes', { slain: {} }),
    slain(id) { return !!this.S().slain[id]; },
    make(scene, d, x, y) {
      const e = RR.spawnEnemy(scene, d.type, x, y, { elite: true, traits: d.traits || [], packed: true, ...(d.tier ? { tier: d.tier } : {}) });
      if (!e) return null;
      e.hero = d;
      e.displayName = `${d.name}\n${d.title}`;
      if (e.tr) e.tr.near = false; // the label is written again with the name
      if (d.hpMul) e.hp = e.maxHp = Math.round(e.maxHp * d.hpMul);
      if (d.dmgMul) e.dmg *= d.dmgMul;
      if (d.hpMul && e.maxPoise) e.poise = e.maxPoise = e.maxHp * 0.25;
      if (e.tr?.wardMax) e.tr.ward = e.tr.wardMax = Math.round(e.maxHp * 0.15);
      e.baseScale = (e.def.scale ?? 1) * (d.scale || 1.35);
      e.setScale(e.baseScale);
      return e;
    },
    reward(e, x, y) {
      const d = e.hero, scene = e.scene || RR.UIKit.gameScene(), tier = RR.Loot.tierOf(scene, x, y);
      [].concat(d.drop || '@gear').forEach((id, i) => {
        const got = id === '@gear' ? RR.Loot.resolve('@gear', tier, { rarityBonus: 3 }, scene) : id;
        if (got) RR.Loot.drop(scene, x + i * 6, y, got, { tier });
      });
      const g = Array.isArray(d.gold) ? Phaser.Math.Between(...d.gold) : d.gold;
      if (g) RR.Loot.drop(scene, x, y, 'gold', { qty: g });
      if (d.xp) RR.Progress?.addXp?.(d.xp, 'hero');
      this.S().slain[d.id] = true;
      RR.bus.emit('hero:slain', { id: d.id, def: d, x, y });
    },
    // One of RR.HEROES with its mates. `near`: beside the hero (console).
    call(scene, id, x, y) {
      const h = RR.HEROES[id], tier = RR.regions[h?.region]?.tier || 1;
      if (!h) return null;
      const e = this.make(scene, { ...h, type: `named_${id}`, hpMul: 2.4, dmgMul: 1.15, drop: ['@gear', ...(tier > 2 ? ['@gear'] : [])], gold: [25 * tier, 45 * tier], xp: 40 * tier }, x, y);
      if (!e) return null;
      const pals = h.mates.filter((m) => RR.ENEMY_TYPES[m]).map((m, i) => { const a = i * Math.PI + 0.6, at = { x: x + Math.cos(a) * 26, y: y + Math.sin(a) * 20 }; return RR.openAt(scene, at.x, at.y) ? RR.spawnEnemy(scene, m, at.x, at.y, { packed: true }) : null; }).filter(Boolean);
      if (pals.length) RR.Packs?.make?.([e, ...pals]);
      return e;
    },
    spot(id) { const h = RR.HEROES[id], of = Object.values(RR.HEROES).filter((q) => q.region === h.region); return RR.Wilds.spots('hero').filter((s) => s.region === h.region)[of.indexOf(h)] || null; },
  };
  RR.bus.on('enemy:killed', ({ enemy, x, y }) => { if (enemy?.hero) M.reward(enemy, x, y); });
  RR.bus.on('hero:slain', ({ id }) => {
    if (!RR.HEROES[id]) return;
    const all = Object.keys(RR.HEROES), n = all.filter((k) => M.slain(k)).length;
    RR.bus.emit('toast', { text: `${RR.HEROES[id].name} is dead. ${n} of ${all.length} named foes slain`, icon: 'ui/icon_quest' });
    RR.Save?.requestSave?.();
  });
  // They are called up when the hero comes near, and stay until the area is left.
  RR.addWorldPlugin({
    name: 'heroes',
    create(scene) { scene._heroes = {}; scene._heroAt = 0; },
    update(scene, time) {
      const p = scene.player;
      if (scene.scene.key !== 'World' || RR.EDITOR || RR.Wilds.off || !p?.active || time < scene._heroAt) return;
      scene._heroAt = time + 500;
      for (const id in RR.HEROES) {
        if (M.slain(id) || scene._heroes[id]?.active) continue;
        const s = M.spot(id);
        if (!s || Math.abs(s.x - p.x) > 420 || Math.abs(s.y - p.y) > 340) { if (scene._heroes[id]) delete scene._heroes[id]; continue; }
        if (id in scene._heroes) continue; // it died or was cleared here: not again until you have been away
        scene._heroes[id] = M.call(scene, id, s.x, s.y);
      }
    },
    shutdown(scene) { scene._heroes = null; },
  });
})();
