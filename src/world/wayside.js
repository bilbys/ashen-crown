// RR.Wayside (v1.4): what you meet on the way.
//   Sights: two small scenes in the wild ground of each land (RR.Wilds 'sight'): look (E) for a line of what happened there and a
//   small find, once.  RR.SIGHTS[region] = [[decor keys], line, find].  State: RR.ns('wayside').seen.
//   Travellers: now and then somebody rests by the road ahead (npc 'wayfarer', src/npcs/wayfarer.js) and tells you what lies near:
//   RR.Wayside.hint(x, y) -> a sentence about the closest thing left to do in this land.
(() => {
  const T = RR.TILE || 16, EVERY = [150000, 270000];
  const D = (r, ...n) => n.map((k) => (k.includes('/') ? k : `${r}/${k}`));
  RR.SIGHTS = {
    elder_downs: [[D('elder_downs', 'cairn', 'heather', 'heather'), 'A cairn, with a child\'s wooden sheep on top. Somebody dusts it.', 'gold'], [D('elder_downs', 'fallen_menhir', 'mossy_log'), 'A standing stone, lying down. The grass under it is still green.', 'grimleaf']],
    ashen_wood: [[D('ashen_wood', 'charred_log', 'ash_drift'), 'Two sets of footprints go in. The ash has kept them. One comes out.', 'ember_shard'], [D('ashen_wood', 'ember_stump', 'ash_drift'), 'A stump with a hundred and four rings, and then a black one.', 'gold']],
    weeping_fen: [[D('weeping_fen', 'rotten_planks', 'fungus_log'), 'A raft, half built. The rope is tied in very good knots.', 'fen_cap'], [D('weeping_fen', 'skull_totem', 'gnarled_root'), 'Somebody has hung reeds on the skull, plaited, like hair.', 'gold']],
    sunken_coast: [[D('sunken_coast', 'driftwood', 'shells'), 'A name is spelled out in shells. The tide has taken all but the last letter.', 'driftwood'], [D('sunken_coast', 'seaweed', 'driftwood'), 'A dry boot, a wet boot.', 'gold']],
    bone_fields: [[D('bone_fields', 'fallen_shields', 'rusted_swords'), 'Two shields, leaned together to keep the rain off a lamp.', 'iron_ore'], [D('bone_fields', 'ribcage', 'bone_litter'), 'A bird has nested in the ribs. It does not know what they are.', 'gold']],
    frostfang: [[D('frostfang', 'snow_cairn', 'frozen_log'), 'A climber\'s marker. The arrow points down.', 'frost_shard'], [D('frostfang', 'wolf_tracks', 'snow_drift'), 'Wolf tracks, and beside them small bare feet, walking together.', 'gold']],
    blackspire: [[D('blackspire', 'ruined_column', 'red_vein'), 'Tally marks on the column, in fives. They stop in the middle of one.', 'dark_ore'], [D('blackspire', 'fallen_masonry', 'black_thorns'), 'A mason signed this block on the side nobody was meant to see.', 'gold']],
    pale_wood: [[D('pale_wood', 'moonpetals', 'column_fallen'), 'A dancing slipper, frozen to the ground on its point.', 'frost_shard'], [D('pale_wood', 'column', 'moonpetals'), 'The petals turn to follow the moon. Tonight they are all facing you.', 'gold']],
    hollow_sea: [[D('hollow_sea', 'waymark', 'tiny_bones'), 'The waymark says: water, one day. The bones are on the near side of it.', 'bone_dust'], [D('hollow_sea', 'giant_rib', 'dune_ripple'), 'A ship\'s rib, or a whale\'s. There is a tidemark on it higher than your head.', 'gold']],
    wyrmspine: [[D('wyrmspine', 'obsidian', 'ashen_wood/ember_stump'), 'Your face in the black glass, and behind it, for a moment, wings.', 'dark_ore'], [D('wyrmspine', 'obsidian', 'ashen_wood/cinder_crack'), 'A smith\'s apron, folded, with the tools laid out on it in order of size.', 'gold']],
  };
  const dirOf = (dx, dy) => ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
  const key = (k) => (RR.Wayside.texture(k));
  const Y = RR.Wayside = {
    S: () => RR.ns('wayside', { seen: {} }),
    texture: (k) => `decor/${k}`,
    look(scene, s, n) {
      const [, line, find] = RR.SIGHTS[s.region][n], tier = RR.regions[s.region]?.tier || 1, seen = this.S().seen;
      RR.worldMessage(scene, s.x, s.y - 26, line, '#d8cdb4');
      if (seen[s.id]) return;
      seen[s.id] = true;
      if (find === 'gold') RR.Loot.drop(scene, s.x, s.y + 8, 'gold', { qty: 12 * tier }); else RR.Loot.drop(scene, s.x, s.y + 8, find, { qty: 2 });
      RR.Progress?.addXp?.(6 * tier, 'sight');
      RR.bus.emit('wayside:seen', { id: s.id });
    },
    hint(x, y) {
      const land = RR.regionAt(x, y), near = (list) => list.map((q) => ({ ...q, d: Math.hypot(q.x - x, q.y - y) })).sort((a, b) => a.d - b.d)[0], W = RR.Wilds.spots, out = [];
      const say = (q, f) => { if (q) out.push([q.d, f(dirOf(q.x - x, q.y - y), q)]); }, of = (k, ok) => near(W(k).filter((q) => q.region === land && ok(q)));
      say(of('stronghold', () => !RR.Strongholds.won(land)), (d) => `They hold ${RR.STRONGHOLDS[land].place}, ${d} of here. Nobody has asked them to leave yet.`);
      say(of('shard', (q) => !RR.Shards.S().broken[q.id]), (d) => `There is a thing like a purple tooth out to the ${d}. It hums. The dead sit round it.`);
      say(of('cursed', (q) => !RR.Cursed.S().open[q.id]), (d) => `I saw a chest in chains, ${d} of here. I kept walking. You might not.`);
      const h = Object.values(RR.HEROES).filter((q) => q.region === land && !RR.Heroes.slain(q.id)).map((q) => ({ ...RR.Heroes.spot(q.id), who: q })).filter((q) => q.x);
      say(near(h), (d, q) => `Keep away from the ${d}. ${q.who.name} is there, and that one has a name for a reason.`);
      return out.length ? out.sort((a, b) => a[0] - b[0])[Math.floor(Math.random() * Math.min(2, out.length))][1] : 'Quiet country, this, now. I hear that was you.';
    },
    // Somebody resting beside the road, a little way ahead.
    visit(scene) {
      const p = scene.player, R = RR.Realm.get(RR.USE_DRAFTS), n = RR.Realm.SIZE, px = Math.floor(p.x / T), py = Math.floor(p.y / T), c = [];
      for (let j = -14; j <= 14; j++) for (let i = -20; i <= 20; i++) {
        const x = px + i, y = py + j, d = Math.hypot(i, j * 1.3);
        if (d < 15 || d > 20 || x < 2 || y < 2 || x >= n - 2 || y >= n - 2 || R.road[y * n + x]) continue;
        if ([1, -1, n, -n].some((s) => R.road[y * n + x + s]) && RR.openAt(scene, x * T + 8, y * T + 8) && !scene._wet?.(x, y)) c.push([x, y]);
      }
      if (!c.length || !RR.NPCS.wayfarer) return null;
      const [x, y] = Phaser.Utils.Array.GetRandom(c), npc = new RR.NPC(scene, x * T + 8, y * T + 8, Math.random() < 0.5 ? 'wayfarer' : 'wayfarer_b');
      (scene.npcs = scene.npcs || []).push(npc);
      return (scene._farer = npc);
    },
    leave(scene) { const o = scene._farer; if (!o) return; scene.npcs = (scene.npcs || []).filter((q) => q !== o); RR.Interact.remove?.(o); o.label?.destroy?.(); o.marker?.destroy?.(); o.destroy(); scene._farer = null; },
  };
  RR.addWorldPlugin({
    name: 'wayside',
    create(scene) {
      scene._farer = null; scene._farerAt = scene.time.now + 60000; scene._wayAt = 0;
      if (scene.scene.key !== 'World' || RR.EDITOR) return;
      RR.Wilds.spots('sight').forEach((s) => {
        const n = Number(s.id.split(':')[2]), keys = RR.SIGHTS[s.region]?.[n]?.[0];
        if (!keys) return;
        keys.forEach((k, i) => { if (scene.textures.exists(key(k))) { const y = s.y + (i ? 9 - i * 14 : 0); scene.add.image(s.x + [0, -20, 20][i], y + 6, key(k)).setOrigin(0.5, 1).setDepth(y); } });
        const z = scene.add.zone(s.x, s.y + 4, T, T);
        z.active = true;
        RR.Interact.add(scene, z, { label: 'Look closer', range: 24, enabled: () => !Y.S().seen[s.id], onUse: () => Y.look(scene, s, n) });
      });
    },
    update(scene, time) {
      const p = scene.player;
      if (scene.scene.key !== 'World' || RR.EDITOR || RR.Wilds.off || !p?.active || time < scene._wayAt) return;
      scene._wayAt = time + 1000;
      if (scene._farer) { if (Math.hypot(scene._farer.x - p.x, scene._farer.y - p.y) > 460) { Y.leave(scene); scene._farerAt = time + Phaser.Math.Between(...EVERY); } return; }
      const at = RR.regionAt(p.x, p.y);
      if (time < scene._farerAt || at === 'hollowmere' || !RR.Wilds.LANDS.includes(at) || RR.Ambush.active(scene) || RR.Travel.inBossFight(scene)) return;
      if (!Y.visit(scene)) scene._farerAt = time + 8000;
    },
    shutdown(scene) { scene._farer = null; },
  });
})();
