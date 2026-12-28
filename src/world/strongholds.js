// RR.Strongholds (v1.4): one place in each land that its foes hold (RR.Wilds 'stronghold'), behind stakes and a war banner.
//   held     guards stand there; tearing down the banner (E) starts a siege of three waves, the last led by the captain
//   won      the ground is quiet, the fire ring lies cold. The land's beacon only catches once its stronghold is won.
//   outpost  won and the beacon lit: a bonfire (rest, fast travel), tents, a settler who talks. It grows: src/systems/outposts.js
//   RR.STRONGHOLDS[region] = {place, name, title, type, traits, lore}
//   RR.Strongholds.state(id) 'held' | 'won' | 'outpost'  .won(id)  .siege(scene, id)  .win(id)  .lose(id)  .where(id, x, y) -> 'north-east'
//   State: RR.ns('strongholds').won. Event: stronghold:won {region}.
(() => {
  const T = RR.TILE || 16;
  RR.STRONGHOLDS = {
    elder_downs: { place: 'Barrow Watch', name: 'Hob the Digger', title: 'Captain of Barrow Watch', type: 'skeleton', traits: ['shielded'], lore: 'Shepherds folded their flocks here once.' },
    ashen_wood: { place: 'Charcoal Camp', name: 'Master Collier', title: 'Captain of Charcoal Camp', type: 'skeleton', traits: ['molten'], lore: 'The burners kept one fire going for sixty years.' },
    weeping_fen: { place: 'The Eel Landing', name: 'Slough', title: 'Captain of the Eel Landing', type: 'ghoul', traits: ['mending'], lore: 'The only dry ground for a mile, and the eels knew it.' },
    sunken_coast: { place: 'Wreckers\' Rest', name: 'First Mate Gull', title: 'Captain of Wreckers\' Rest', type: 'drowned_sailor', traits: ['vortex'], lore: 'They hung false lights here. Then a true one, for shame.' },
    bone_fields: { place: 'The Last Picket', name: 'Corporal Ash', title: 'Captain of the Last Picket', type: 'skeleton', traits: ['chained'], lore: 'The order to stand down is still on its way.' },
    frostfang: { place: 'Hunters\' Shelf', name: 'Split-Tongue', title: 'Captain of Hunters\' Shelf', type: 'wolf', traits: ['frenzied'], lore: 'The Lodge smoked its meat here before the long winter.' },
    blackspire: { place: 'The Low Bailey', name: 'Castellan Morrow', title: 'Captain of the Low Bailey', type: 'blight_knight', traits: ['shielded', 'mortar'], lore: 'The king\'s grooms slept here, over the horses.' },
    pale_wood: { place: 'Moonwell Glade', name: 'The Understudy', title: 'Captain of Moonwell Glade', type: 'rime_dancer', traits: ['vortex', 'mending'], lore: 'Travellers left a coin and took a cup.' },
    hollow_sea: { place: 'Salt Caravanserai', name: 'Toll-Taker', title: 'Captain of the Caravanserai', type: 'ash_djinn', traits: ['mortar', 'molten'], lore: 'Forty camels could kneel in this yard.' },
    wyrmspine: { place: 'The Cooling Yard', name: 'Quench', title: 'Captain of the Cooling Yard', type: 'slag_golem', traits: ['molten', 'shielded'], lore: 'Blades were left here a year before anyone was allowed to touch them.' },
  };
  const NEAR = { stakes: [[-4, -1], [-4, 1], [4, -1], [4, 1], [-2, -4], [2, -4]], tents: [[-3, -2], [3, -2]] };

  const H = RR.Strongholds = {
    S: () => RR.ns('strongholds', { won: {} }),
    spot: (id) => RR.Wilds.spots('stronghold').find((s) => s.region === id) || null,
    won(id) { return !!this.S().won[id]; },
    state(id) { return !this.won(id) ? 'held' : RR.Beacons.isLit(id) ? 'outpost' : 'won'; },
    where(id, x, y) {
      const s = this.spot(id);
      if (!s) return 'somewhere near';
      const a = Math.round(Math.atan2(s.y - y, s.x - x) / (Math.PI / 4));
      return ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(a + 8) % 8];
    },
    // Won ground stays empty of foes.
    quietAt(px, py) { return RR.Wilds.spots('stronghold').some((s) => Math.abs(s.x - px) < 8 * T && Math.abs(s.y - py) < 8 * T && this.won(s.region)); },

    siege(scene, id) {
      const s = this.spot(id), d = RR.STRONGHOLDS[id], tier = RR.regions[id]?.tier || 1;
      if (!s || this.won(id) || RR.Ambush.active(scene)) return null;
      const w = RR.Ambush.waves(id, s.tx), f = RR.Wilds.foes(id);
      const captain = (sc, x, y) => RR.Heroes.make(sc, { ...d, id: `captain_${id}`, hpMul: 2.2, dmgMul: 1.1, drop: '@gear', gold: [30 * tier, 50 * tier], xp: 45 * tier, tier }, x, y);
      return RR.Ambush.start(scene, { x: s.x, y: s.y, r: 116, tier, kind: 'barricade', title: `${d.place} wakes`, waves: [[...w[0], f[0]], w[1], [captain, f[0], f[1 % f.length]]],
        onDone: ({ won }) => { if (won) this.win(id); else RR.worldMessage(scene, s.x, s.y - 40, 'The banner still stands', '#c08080'); } });
    },
    win(id, quiet) {
      if (!RR.STRONGHOLDS[id] || this.won(id)) return false;
      this.S().won[id] = true;
      this.redress(id);
      if (!quiet) {
        const s = this.spot(id), scene = RR.UIKit.gameScene(), tier = RR.regions[id]?.tier || 1;
        RR.bus.emit('toast', { text: `${RR.STRONGHOLDS[id].place} is won. ${RR.Beacons.isLit(id) ? 'Settlers are moving in.' : 'Light the beacon of this land and people will come.'}`, icon: 'ui/icon_quest', color: 0xffc24a });
        RR.Loot.drop(scene, s.x, s.y + 14, 'chest_rich', { tier });
        RR.Progress?.addXp?.(50 * tier, 'stronghold');
        RR.Rep?.add('hollowmere', 5);
        RR.Save?.requestSave?.();
      }
      RR.bus.emit('stronghold:won', { region: id });
      return true;
    },
    lose(id) { delete this.S().won[id]; this.redress(id); RR.bus.emit('stronghold:lost', { region: id }); },
    redress(id) { const s = RR.UIKit?.gameScene?.(); if (s?._strongholds?.[id]) this.dress(s, id); },

    dress(scene, id) {
      const old = scene._strongholds[id], s = this.spot(id), st = this.state(id), d = RR.STRONGHOLDS[id];
      if (old) { old.objs.forEach((o) => { RR.Interact.remove?.(o); if (scene.npcs) scene.npcs = scene.npcs.filter((n) => n !== o); o.label?.destroy?.(); o.marker?.destroy?.(); o.destroy?.(); }); }
      const b = scene._strongholds[id] = { objs: [], state: st, guards: old?.guards };
      const put = (key, dx, dy, solid) => {
        if (!scene.textures.exists(key)) return null;
        const x = s.x + dx * T, y = s.y + dy * T, im = scene.add.image(x, y + 8, key).setOrigin(0.5, 1).setDepth(y + 6);
        b.objs.push(im);
        if (solid) { const z = scene.add.zone(x, y + 8 - solid[1] / 2, ...solid); scene.physics.add.existing(z, true); scene._strongWalls.add(z); b.objs.push(z); }
        return im;
      };
      NEAR.stakes.forEach(([x, y]) => put('camp/stake', x, y, [6, 4]));
      if (st === 'held') {
        const banner = put('decor/bone_fields/war_banner', 0, 0, [8, 5]);
        if (banner) RR.Interact.add(scene, banner, { label: 'Tear down their banner', range: 28, enabled: () => !RR.Ambush.active(scene), onUse: () => this.siege(scene, id) });
        return;
      }
      const ring = put('camp/fire_ring', 0, 0);
      ring?.setDepth(s.y - 12);
      if (st !== 'outpost') return;
      const fire = RR.spawners.bonfire(scene, { x: s.x, y: s.y, tx: s.tx, ty: s.ty, type: 'bonfire', ch: 'B' });
      if (fire) b.objs.push(fire);
      b.objs.push(RR.Lights.add(scene, { x: s.x, y: s.y - 4 }, { radius: 80, color: 0xff9a40, intensity: 0.9, flicker: 'fire' }));
      const lv = RR.Outposts.level(id);
      NEAR.tents.forEach(([x, y], i) => (i && lv > 1 ? put('camp/camp_outside', x + 0.2, y, [44, 14]) : put(i ? 'camp/tent_b' : 'camp/tent', x, y, [30, 10])));
      put('camp/banner', -1.6, -2, [6, 4]);
      const kind = Object.keys(RR.STRONGHOLDS).indexOf(id) % 2 ? 'settler_b' : 'settler_a';
      if (RR.NPCS[kind]) { const n = new RR.NPC(scene, s.x + 2 * T, s.y + T, kind); n.outpost = id; (scene.npcs = scene.npcs || []).push(n); b.objs.push(n); }
      if (lv > 0) { // a post: the trader behind a stall
        put('town/market_stall', -3, 2.2, [30, 8]);
        put('town/barrel', -1.4, 2.2, [12, 6]);
        const n = new RR.NPC(scene, s.x - 3 * T, s.y + 1.3 * T, 'outpost_trader');
        scene.npcs.push(n); b.objs.push(n);
      }
      if (lv > 1) { // a hamlet: a hut for the second tent, a well, flowers, guards
        put('town/well', 0.4, -3, [14, 8]);
        put('town/planter', 1, -1.7);
        const glow = { x: s.x + 3.9 * T, y: s.y - 2 * T };
        b.objs.push(RR.Lights.add(scene, glow, { radius: 34, color: 0xffb860, intensity: 0.6, flicker: 'fire' }));
        [-1.6, 1.6].forEach((x) => { const g = RR.spawnEnemy(scene, 'outpost_guard', s.x + x * T, s.y + 3.4 * T, { ally: true, noLoot: true, elite: false, tier: RR.regions[id]?.tier || 1 }); if (g) { g.outpost = id; b.objs.push(g); } });
      }
    },
  };

  RR.addWorldPlugin({
    name: 'strongholds',
    create(scene) {
      scene._strongholds = null;
      if (scene.scene.key !== 'World' || RR.EDITOR) return;
      scene._strongholds = {}; scene._strongAt = 0;
      scene._strongWalls = scene.physics.add.staticGroup();
      Object.keys(RR.STRONGHOLDS).forEach((id) => { if (H.spot(id)) H.dress(scene, id); });
      scene.physics.add.collider(scene.player, scene._strongWalls);
    },
    // The guards are called up when the hero comes near, once per visit.
    update(scene, time) {
      const p = scene.player;
      if (!scene._strongholds || RR.Wilds.off || !p?.active || time < scene._strongAt) return;
      scene._strongAt = time + 500;
      for (const id in scene._strongholds) {
        const s = H.spot(id), b = scene._strongholds[id], near = Math.abs(s.x - p.x) < 400 && Math.abs(s.y - p.y) < 320;
        if (!near) { b.guards = false; continue; }
        if (b.guards || b.state !== 'held' || RR.Ambush.active(scene)) continue;
        b.guards = true;
        RR.Packs.spawnAt(scene, RR.Wilds.foes(id)[0], s.x + 20, s.y + 24, { size: 3, tier: RR.regions[id]?.tier });
      }
    },
    shutdown(scene) { scene._strongholds = null; },
  });
  // resting brings back guards who fell
  RR.bus.on('bonfire:rest', ({ scene } = {}) => { for (const id in scene?._strongholds || {}) if (H.state(id) === 'outpost' && scene._strongholds[id].objs.some((o) => o.type === 'outpost_guard' && (o.dead || !o.active))) H.dress(scene, id); });
  RR.bus.on('beacon:lit', ({ region }) => H.redress(region));
  RR.bus.on('beacon:doused', ({ region }) => H.redress(region));
})();
