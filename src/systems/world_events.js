// World events (v0.22): every few minutes out in the open world something happens.
//   ash_storm   heavy ash in this region for 3 minutes: foes see half as far, and ash caches (heaps with embers) rise
//               around you; search one for gold and an item.
//   blood_moon  only by night, until dawn: a red sky, foes have 30% more health and hit 20% harder, but give 25% more XP
//               and their loot is one step richer (RR.Loot.bonus).
//   peddler     a wandering merchant (npc 'peddler', src/npcs/peddler.js) stops on a road near you for 5 minutes, with
//               rare wares. The Atlas marks where.
//   RR.WorldEvents.start(id) forces one (tests, admin); .active() -> {id, until, region, ...} or null; .is(id).
//   Events: 'worldevent:start' {id}, 'worldevent:end' {id}. State: RR.ns('worldEvents', {next, active}).
RR.WORLD_EVENTS = {
  ash_storm: { name: 'Ash Storm', ms: 180000, text: 'An ash storm rolls in. Foes cannot see far in it, and it uncovers old caches.', color: 0xb8b0c8 },
  blood_moon: { name: 'Blood Moon', night: true, text: 'A blood moon rises. Foes grow stronger, and their spoils richer.', color: 0xe04030 },
  peddler: { name: 'Wandering Merchant', ms: 300000, text: 'A wandering merchant has stopped on the road nearby.', color: 0xe0b060 },
};

RR.WorldEvents = {
  GAP: [6 * 60000, 10 * 60000], // ms between events
  S: () => RR.ns('worldEvents', { next: 0, active: null }),
  active() { const a = this.S().active; return a && (a.until == null || Date.now() < a.until) ? a : null; },
  is(id) { return this.active()?.id === id; },

  start(id, scene = RR.UIKit?.gameScene?.()) {
    const def = RR.WORLD_EVENTS[id];
    if (!def || !scene || scene.scene.key !== 'World') return false;
    if (this.active()) this.end(scene);
    const a = this.S().active = { id, region: scene.currentRegion, until: def.ms ? Date.now() + def.ms : null };
    if (id === 'ash_storm') { RR.Weather.set('ashgust', def.ms); this.caches(scene); }
    if (id === 'blood_moon') RR.Loot.bonus = 1;
    if (id === 'peddler') { a.stock = this.peddlerStock(); this.placePeddler(scene); }
    RR.bus.emit('toast', { text: `${def.name}. ${def.text}`, color: def.color, icon: 'ui/icon_quest' });
    RR.bus.emit('worldevent:start', { id });
    return true;
  },

  end(scene = RR.UIKit?.gameScene?.()) {
    const a = this.S().active;
    if (!a) return;
    this.S().active = null;
    RR.Loot.bonus = 0;
    if (scene) this.clear(scene);
    if (a.id === 'ash_storm' && RR.Weather.now[a.region]) RR.Weather.now[a.region].until = Date.now();
    RR.bus.emit('worldevent:end', { id: a.id });
  },

  clear(scene) {
    (scene.eventThings || []).forEach((o) => o.active && o.destroy());
    scene.eventThings = [];
    scene.peddler?.destroy(); scene.peddler = null;
    if (scene.moonWash) scene.moonWash.setVisible(false);
  },

  // A free tile (not solid, not a spawn) about `dist` px from the player; roads first when asked.
  spot(scene, dist, road) {
    const p = scene.player, T = RR.TILE, rows = scene.world.rows;
    let best = null;
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, r = dist * (0.7 + Math.random() * 0.6);
      const tx = Math.floor((p.x + Math.cos(a) * r) / T), ty = Math.floor((p.y + Math.sin(a) * r) / T);
      const ch = (rows[ty] || '')[tx], L = RR.LEGEND[ch];
      if (!L || L.solid || L.spawn) continue;
      if (!road || ch === '=') return { x: tx * T + 8, y: ty * T + 8 };
      best = best || { x: tx * T + 8, y: ty * T + 8 };
    }
    return best;
  },

  // Ash caches: three heaps near you; searching one gives gold and an item.
  caches(scene) {
    scene.eventThings = scene.eventThings || [];
    for (let i = 0; i < 3; i++) {
      const at = this.spot(scene, 110 + i * 50);
      if (!at) continue;
      const img = scene.add.image(at.x, at.y, 'events/ash_cache').setDepth(at.y).setOrigin(0.5, 0.75);
      img.active = true;
      scene.eventThings.push(img);
      const glow = RR.Lights.add(scene, { x: at.x, y: at.y - 2 }, { radius: 26, color: 0xff7a2a, intensity: 0.7, flicker: 'fire', noGlow: true });
      img.once('destroy', () => glow.destroy());
      RR.Interact.add(scene, img, {
        label: 'Search the ash', range: 22,
        onUse: () => {
          RR.Loot.dropGold(scene, img.x, img.y, Phaser.Math.Between(15, 40) * Math.max(1, RR.tierAt(scene, img.x, img.y)));
          RR.Loot.drop(scene, img.x, img.y, { entries: [['@gear', 3], ['@material', 2], ['@potion', 1]], rolls: 1, rarityBonus: 1 });
          RR.FX.dust(scene, img.x, img.y, { count: 8, speed: 30 });
          RR.bus.emit('worldevent:cache', {});
          img.destroy();
        },
      });
    }
  },

  // The wandering merchant's wares: potions, a recipe or two and rare or better gear.
  peddlerStock() {
    const gear = Object.values(RR.ITEMS).filter((it) => !it.legendary && !it.set && !it.special && !it.noSell && !it.crafted && ['rare', 'epic'].includes(it.rarity) && RR.GEAR_TYPES.includes(it.type));
    const pick = Phaser.Utils.Array.Shuffle(gear.slice()).slice(0, 5).map((it) => ({ id: it.id, price: Math.round((it.price || 200) * 1.4) }));
    return [{ id: 'potion_health_greater', price: 70 }, { id: 'potion_mana_greater', price: 70 }, { id: 'scroll_return', price: 80 }, ...pick].filter((s) => RR.ITEMS[s.id]);
  },
  placePeddler(scene) {
    const a = this.active();
    if (!a || a.id !== 'peddler' || scene.peddler || scene.scene.key !== 'World' || scene.currentRegion !== a.region) return;
    const at = a.at || (a.at = this.spot(scene, 120, true));
    if (!at) return;
    RR.SHOPS.peddler.stock = a.stock || [];
    scene.peddler = RR.spawnNPC(scene, 'peddler', at.x, at.y);
  },

  update(scene, time) {
    if (scene.scene.key !== 'World' || !scene.player || time < (scene._evAt || 0)) return;
    scene._evAt = time + 1000;
    const S = this.S(), a = S.active, now = Date.now(), night = RR.TimeOfDay.phase === 'night';
    if (!S.next) S.next = now + Phaser.Math.Between(...this.GAP) / 2;
    if (a) {
      const over = (a.until != null && now > a.until) || (a.id === 'blood_moon' && !night && RR.TimeOfDay.phase !== 'dusk');
      if (over) { this.end(scene); S.next = now + Phaser.Math.Between(...this.GAP); return; }
      if (a.id === 'blood_moon') RR.Loot.bonus = 1;
      if (a.id === 'peddler') this.placePeddler(scene);
      return;
    }
    if (now < S.next || RR.UIKit.stack.length) return;
    const id = night && Math.random() < 0.5 ? 'blood_moon' : Math.random() < 0.5 ? 'ash_storm' : 'peddler';
    if (RR.WORLD_EVENTS[id].night && !night) return;
    this.start(id, scene);
  },
};

// Hooks into foes: the blood moon makes them tougher and richer, the ash storm blinds them.
RR.addWorldPlugin({
  name: 'world-events',
  create(scene) {
    scene.eventThings = [];
    if (scene.scene.key !== 'World') return;
    scene.moonWash = scene.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x9a1810, 1).setOrigin(0).setScrollFactor(0).setDepth(899800).setAlpha(0).setVisible(false);
    if (!RR.WorldEvents.is('blood_moon')) RR.Loot.bonus = 0;
  },
  update(scene, time) {
    const W = RR.WorldEvents;
    W.update(scene, time);
    if (scene.scene.key !== 'World') return;
    const a = W.active(), moon = a?.id === 'blood_moon', ash = a?.id === 'ash_storm' && scene.currentRegion === a.region;
    if (scene.moonWash) { scene.moonWash.setVisible(moon); if (moon) scene.moonWash.setAlpha(0.2 + Math.sin(time / 1400) * 0.03); }
    scene.enemies?.getChildren().forEach((e) => {
      if (e.ally || e.dead) return;
      if (moon && !e._moon) {
        e._moon = true;
        e.maxHp = Math.round(e.maxHp * 1.3); e.hp = Math.round(e.hp * 1.3); e.dmg *= 1.2; e.xpMul = 1.25;
      }
      e.aggroMul = ash ? 0.5 : 1;
    });
  },
  shutdown(scene) { scene.eventThings = []; scene.peddler = null; },
});
