// RR.Beacons (v1.4): light returns. Every land has a cold beacon beside its first bonfire. Win that land's great deed and
// its stronghold back (src/world/strongholds.js), and you may light it (E). A lit beacon changes its land for good:
//   - the picture there turns a little warmer (src/world/atmosphere.js asks RR.Beacons.warm; the Weeping Fen keeps its look)
//   - foes no longer gather within QUIET tiles of its roads (src/npcs/lampwright.js wraps RR.spawnFromRecord)
//   - a lamp-keeper comes to tend it and sells travelling wares (npc 'lampwright')
//   RR.BEACONS[region] = { deed: cond, need: what the cold beacon says, noWarm }
//   RR.Beacons.isLit(region)  .ready(region)  .light(region, quiet)  .douse(region)  .count() -> {lit, of}
//   State: RR.ns('beacons', { lit: {region: true} }). Events: 'beacon:lit' {region}. Art: assets/beacons/ (tools/make-beacon-art.js).
(() => {
  const done = (q) => ({ quest: q, is: 'done' });
  RR.BEACONS = {
    elder_downs: { deed: done('mq_last_lantern'), need: 'Clear the dead from the north road for Maren' },
    ashen_wood: { deed: { blade: 'brisingr' }, need: 'Claim Brisingr' },
    weeping_fen: { deed: { boss: 'boss_bone_colossus' }, need: 'Destroy the Bone Colossus', noWarm: true },
    sunken_coast: { deed: done('wick_light'), need: 'Help Old Wick with the Drowned Light' },
    bone_fields: { deed: { boss: 'boss_ash_knight' }, need: 'Slay the Ash Knight' },
    frostfang: { deed: { blade: 'rimeheart' }, need: 'Claim Rimeheart' },
    blackspire: { deed: { boss: 'boss_isildur' }, need: 'End the Hollow King' },
    pale_wood: { deed: { boss: 'pale_huntsman' }, need: 'End the Pale Huntsman\'s hunt' },
    hollow_sea: { deed: { boss: 'crypt_warden' }, need: 'Bring down the Crypt Warden' },
    wyrmspine: { deed: { boss: 'wyrm_blue_fire' }, need: 'Slay the wyrm of blue fire' },
  };
  const T = RR.TILE || 16;
  Object.assign(RR.STRIPS, { 'beacons/beacon_lit': 4 });
  RR.ANIM_FPS['beacons/beacon_lit'] = 7;
  const test = (c) => (c.blade ? !!RR.Quests?.S?.().seen?.blades?.[c.blade] || !!RR.Inventory?.has?.(c.blade)
    : c.boss ? !!RR.state.world?.bossesKilled?.[c.boss] || !!RR.Quests?.S?.().seen?.bosses?.[c.boss] : RR.Cond.test(c));

  RR.Beacons = {
    QUIET: 5, // tiles from a road that a lit beacon keeps clear of foes
    S: () => RR.ns('beacons', { lit: {} }),
    isLit(id) { return !!this.S().lit[id]; },
    deed(id) { return !!RR.BEACONS[id] && test(RR.BEACONS[id].deed); },
    ready(id) { return this.deed(id) && RR.Strongholds.won(id); }, // the great deed, and the stronghold won back
    need(id, x, y) { return this.deed(id) ? `${RR.STRONGHOLDS[id].place}, to the ${RR.Strongholds.where(id, x, y)}, is still held against you` : RR.BEACONS[id].need; },
    count() { return { lit: Object.keys(RR.BEACONS).filter((id) => this.isLit(id)).length, of: Object.keys(RR.BEACONS).length }; },

    // Where a land's beacon stands: beside its first bonfire in the open world. {x, y, fire} in pixels, or null.
    spot(scene, id) {
      const fire = RR.Travel?.all?.().find((f) => f.scene === 'World' && f.region === id && !/^(camp|outpost):/.test(f.id));
      if (!fire) return null;
      const free = (dx, dy) => { const t = scene.solids?.getTileAtWorldXY(fire.x + dx, fire.y + dy); return t && !t.collides ? { x: Math.floor((fire.x + dx) / T) * T + T / 2, y: Math.floor((fire.y + dy) / T) * T + T / 2 } : null; };
      const at = free(2 * T, 0) || free(-2 * T, 0) || free(0, 2 * T) || free(2 * T, 2 * T) || free(-2 * T, 2 * T) || free(0, -2 * T);
      const keeper = at && (free(-2 * T, T) || free(2 * T, T) || free(T, 2 * T) || free(-T, 2 * T) || free(3 * T, 0));
      return at && { ...at, fire, keeper: keeper && (keeper.x !== at.x || keeper.y !== at.y) ? keeper : null };
    },

    light(id, quiet) {
      if (!RR.BEACONS[id] || this.isLit(id)) return false;
      this.S().lit[id] = true;
      const scene = RR.UIKit?.gameScene?.(), b = scene?._beacons?.[id];
      if (b) this.dress(scene, b);
      if (!quiet) {
        const name = (RR.regions[id]?.name || id).replace(/^The /, 'the ');
        RR.bus.emit('toast', { text: `The beacon of ${name} burns. Its roads grow quiet, and a lamp-keeper will come.`, color: 0xffc24a, icon: 'ui/icon_quest' });
        RR.Progress?.addXp?.(60 + 40 * (RR.regions[id]?.tier || 1), 'beacon');
        RR.Rep?.add('hollowmere', 5);
        RR.Audio?.play?.('quest_note');
        if (b && scene) { RR.FX?.ring?.(scene, b.x, b.y - 26, { r0: 6, r1: 60, color: 0xffc24a, ms: 600 }); RR.FX?.burst?.(scene, b.x, b.y - 28, 'fx/spark', { count: 12, speed: 50, life: 600, tint: 0xffc24a }); }
      }
      this.stamp++; // foes standing near its roads leave (see sweep)
      RR.bus.emit('beacon:lit', { region: id });
      return true;
    },
    douse(id) { delete this.S().lit[id]; this.stamp++; RR.bus.emit('beacon:doused', { region: id }); const s = RR.UIKit?.gameScene?.(); if (s?._beacons?.[id]) this.dress(s, s._beacons[id]); },

    // Foes of the map (and the mates of their packs) that stand near a lit land's road leave, unless they are in a fight.
    // Each foe is looked at once per change of the beacons.
    stamp: 1,
    sweep(scene) {
      const list = scene.enemies?.getChildren() || [];
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (e._beaconStamp === this.stamp || !e.active || e.dead) continue;
        if (e.state !== 'idle' && e.state !== 'wander') continue; // looked at again once it calms down
        e._beaconStamp = this.stamp;
        if (!e.boss && !e.ally && e.opts?.mapSpawn && this.quietAt(e.home?.x ?? e.x, e.home?.y ?? e.y)) e.destroy();
      }
    },

    // Is this spot kept clear by a lit beacon? (near a road of a land whose beacon burns)
    quietAt(px, py) {
      if (RR.Strongholds.quietAt(px, py)) return true;
      const R = RR.Realm.get(RR.USE_DRAFTS), n = RR.Realm.SIZE, tx = Math.floor(px / T), ty = Math.floor(py / T), id = RR.Realm.ownerAt(tx, ty);
      if (!id || !this.isLit(id)) return false;
      const q = this.QUIET;
      for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) {
        const x = tx + i, y = ty + j;
        if (x < 0 || y < 0 || x >= n || y >= n || i * i + j * j > q * q) continue;
        if (R.road[y * n + x] || (R.core[y * n + x] && R.rows[y][x] === '=')) return true;
      }
      return false;
    },

    // The grade of a land with a lit beacon: a little warmer and fuller.
    warm(id, t) {
      if (!this.isLit(id) || RR.BEACONS[id]?.noWarm) return t;
      const g = t.gain || [1, 1, 1];
      return { ...t, gain: [g[0] * 1.06, g[1] * 1.02, g[2] * 0.95], sat: (t.sat ?? 1) + 0.1 };
    },

    // Puts the beacon's look, light and keeper in step with its state.
    dress(scene, b) {
      const lit = this.isLit(b.id);
      b.img.anims?.stop();
      if (lit && scene.anims.exists('beacons/beacon_lit')) b.img.play('beacons/beacon_lit'); else b.img.setTexture(lit ? 'beacons/beacon_lit' : 'beacons/beacon_cold', 0);
      b.light?.destroy(); b.light = null;
      if (lit) b.light = RR.Lights.add(scene, { x: b.x, y: b.y - 22 }, { radius: 110, color: 0xffb050, intensity: 1, flicker: 'fire' });
      if (lit && !b.npc && b.keeper && RR.NPCS?.lampwright) { b.npc = new RR.NPC(scene, b.keeper.x, b.keeper.y, 'lampwright'); (scene.npcs = scene.npcs || []).push(b.npc); }
      if (!lit && b.npc) { scene.npcs = (scene.npcs || []).filter((n) => n !== b.npc); b.npc.label?.destroy(); b.npc.marker?.destroy(); b.npc.destroy(); b.npc = null; }
    },

    build(scene) {
      scene._beacons = {};
      const walls = scene.physics.add.staticGroup();
      Object.keys(RR.BEACONS).forEach((id) => {
        const at = this.spot(scene, id);
        if (!at || !scene.textures.exists('beacons/beacon_cold')) return;
        const img = scene.add.sprite(at.x, at.y + 6, 'beacons/beacon_cold', 0).setOrigin(0.5, 1).setDepth(at.y + 6);
        const wall = scene.add.zone(at.x, at.y + 2, 10, 6);
        scene.physics.add.existing(wall, true); walls.add(wall);
        const b = scene._beacons[id] = { id, img, x: at.x, y: at.y, keeper: at.keeper, light: null, npc: null };
        const zone = scene.add.zone(at.x, at.y, T, T);
        zone.active = true;
        RR.Interact.add(scene, zone, {
          range: 26, enabled: () => !this.isLit(id),
          label: () => (this.ready(id) ? 'Light the beacon' : 'Cold beacon'),
          onUse: () => { if (this.ready(id)) this.light(id); else RR.worldMessage(scene, at.x, at.y - 40, `It will not catch yet. ${this.need(id, at.x, at.y)}.`, '#d8cdb4'); },
        });
        this.dress(scene, b);
      });
      scene.physics.add.collider(scene.player, walls);
    },
  };

  RR.addWorldPlugin({
    name: 'beacons',
    create(scene) { if (scene.scene.key === 'World' && !RR.EDITOR) RR.Beacons.build(scene); },
    update(scene, time) { if (scene._beacons && time > (scene._beaconSweep || 0)) { scene._beaconSweep = time + 1500; if (RR.Beacons.count().lit) RR.Beacons.sweep(scene); } },
    shutdown(scene) { scene._beacons = null; },
  });
})();
