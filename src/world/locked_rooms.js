// RR.LockedRooms (v1.5): a mark on the floor of a dungeon room. Clear the room, step on it, and the ways out shut until three waves
// are dead (RR.Ambush does the fight). The last wave is led by an elite whose trait suits the place. Won once, then the mark is gone.
//   LIST {id: {place (dungeon id), at [tx, ty], r (px), kind (assets/passes/), title, lead [type, trait], waves [[type, ...] x3]}}
//   of(place) -> ids   won(id)   count() -> {won, of}   start(scene, id)   reset(id)       event room:won {id, place}
//   State: RR.ns('rooms').won {id: true}. The Hollow Throne has none: one hall, one king.
(() => {
  const T = RR.TILE || 16;
  Object.assign(RR.STRIPS, { 'props/room_mark': 4 });
  RR.ANIM_FPS['props/room_mark'] = 5;
  const M = RR.LockedRooms = {
    LIST: {
      crypt: { place: 'drowned_crypt', at: [31, 7], r: 78, kind: 'thorn', title: 'The water shuts the door', lead: ['ghoul', 'splitting'], waves: [['skeleton', 'skeleton', 'spider'], ['ghoul', 'ghoul', 'spider'], ['skeleton', 'ghoul']] },
      duskhold: { place: 'duskhold_cathedral', at: [23, 17], r: 84, kind: 'bone', title: 'The congregation rises', lead: ['cultist', 'mending'], waves: [['skeleton', 'skeleton', 'bat', 'bat'], ['wraith', 'wraith', 'cultist'], ['skeleton', 'skeleton', 'wraith']] },
      palace: { place: 'ice_palace', at: [25, 34], r: 78, kind: 'ice', title: 'The dancers take their places', lead: ['glass_sentinel', 'shielded'], waves: [['rime_dancer', 'rime_dancer'], ['hollow_stag', 'rime_dancer', 'rime_dancer'], ['rime_dancer', 'rime_dancer']] },
      forge: { place: 'lava_forge', at: [43, 36], r: 88, kind: 'barricade', title: 'The night shift', lead: ['slag_golem', 'molten'], waves: [['cinder_whelp', 'cinder_whelp', 'cinder_whelp'], ['forge_thrall', 'forge_thrall', 'cinder_whelp'], ['cinder_whelp', 'cinder_whelp']] },
      drowned: { place: 'drowned_cathedral', at: [24, 29], r: 80, kind: 'thorn', title: 'The choir is not finished', lead: ['anchor_husk', 'vortex'], waves: [['bell_thrall', 'bell_thrall', 'chorister'], ['drowned_sailor', 'drowned_sailor', 'chorister'], ['bell_thrall', 'chorister']] },
      keep: { place: 'blackspire_keep', at: [24, 17], r: 92, kind: 'pall', title: 'The King\'s own guard', lead: ['blight_knight', 'frenzied'], waves: [['skeleton', 'skeleton', 'cultist', 'skeleton'], ['wraith', 'ghoul', 'ghoul', 'cultist'], ['blight_knight', 'cultist']] },
      shelf: { place: 'uw_deep', at: [66, 52], r: 92, kind: 'pall', title: 'The Shelf remembers you', lead: ['uw_brute', 'molten'], waves: [['uw_imp', 'uw_imp', 'uw_imp'], ['uw_hound', 'uw_hound', 'uw_imp'], ['uw_imp', 'uw_hound']] },
      orchard: { place: 'uw_deep', at: [124, 68], r: 96, kind: 'bone', title: 'The trees lean in', lead: ['uw_brute', 'chained'], waves: [['uw_hound', 'uw_hound', 'uw_weeper'], ['uw_weeper', 'uw_imp', 'uw_imp', 'uw_hound'], ['uw_weeper', 'uw_hound']] },
      isles: { place: 'sky_isles', at: [62, 24], r: 92, kind: 'ice', title: 'The wind holds its breath', lead: ['sky_warden', 'mortar'], waves: [['sky_harpy', 'sky_harpy', 'sky_harpy'], ['sky_warden', 'sky_harpy', 'sky_harpy'], ['sky_harpy', 'sky_harpy']] },
      citadel: { place: 'sky_citadel', at: [78, 54], r: 92, kind: 'ice', title: 'The watch is called out', lead: ['sky_golem', 'shielded'], waves: [['sky_warden', 'sky_harpy', 'sky_harpy'], ['sky_warden', 'sky_warden', 'sky_harpy'], ['sky_warden', 'sky_harpy']] },
    },
    S: () => { const s = RR.ns('rooms', { won: {} }); s.won = s.won || {}; return s; },
    of(place) { return Object.keys(this.LIST).filter((id) => this.LIST[id].place === place); },
    won(id) { return !!this.S().won[id]; },
    count() { const ids = Object.keys(this.LIST); return { won: ids.filter((id) => this.won(id)).length, of: ids.length }; },
    spot(id) { const [x, y] = this.LIST[id].at; return { x: x * T + 8, y: y * T + 8 }; },
    reset(id) { delete this.S().won[id]; const s = RR.UIKit?.gameScene?.(); if (s?._rooms) this.mark(s, id); },

    mark(scene, id) {
      const d = this.LIST[id], old = scene._rooms[id], p = this.spot(id);
      old?.img?.destroy(); old?.light?.destroy();
      delete scene._rooms[id];
      if (d.place !== scene.dungeonId || this.won(id)) return;
      const key = 'props/room_mark', img = scene.add.sprite(p.x, p.y, key, 0).setDepth(2);
      img.noShadow = true;
      if (scene.anims.exists(key)) img.play(key);
      scene._rooms[id] = { img, light: RR.Lights.add(scene, { x: p.x, y: p.y }, { radius: 46, color: 0xc04040, intensity: 0.6, flicker: 'magic' }) };
    },
    // something still lives in the room, or another fight is on
    busy(scene, id) {
      const p = this.spot(id), r = this.LIST[id].r;
      return !!RR.Travel.inBossFight(scene) || !!scene._under?.keepers || !!scene._under?.mourners || !!scene._sky?.keepers
        || scene.enemies.getChildren().some((e) => e.active && !e.dead && !e.ally && Math.hypot(e.x - p.x, e.y - p.y) < r);
    },
    start(scene, id) {
      const d = this.LIST[id], p = this.spot(id), m = scene._rooms?.[id];
      if (!m || this.won(id)) return null;
      const lead = (s, x, y) => {
        const e = RR.spawnEnemy(s, d.lead[0], x, y, { elite: true, traits: [d.lead[1]] });
        if (!e) return null;
        e.ambushed = true;
        if (s.player.state !== 'dead') e.target = s.player;
        RR.FX.burst(s, x, y, 'fx/dust', { count: 8, speed: 40, life: 450 });
        return e;
      };
      const A = RR.Ambush.start(scene, { x: p.x, y: p.y, r: d.r, kind: d.kind, title: d.title, waves: [d.waves[0], d.waves[1], [lead, ...d.waves[2]]],
        onDone: ({ won }) => {
          if (!won) { m.img.setAlpha(1); return; }
          this.S().won[id] = true;
          const tier = RR.dungeons[d.place].tier;
          RR.Loot.drop(scene, p.x, p.y, 'chest', { tier, bonus: 1 });
          RR.Loot.drop(scene, p.x, p.y + 8, 'crown_splinter', { qty: 1 });
          RR.Progress?.addXp?.(25 * tier, 'room');
          this.mark(scene, id);
          RR.bus.emit('toast', { text: 'The ways out open again', icon: 'ui/icon_quest' });
          RR.bus.emit('room:won', { id, place: d.place });
          RR.Save?.requestSave?.();
        } });
      if (A) { m.img.setAlpha(0.35); if (scene._roomNote?.active) scene._roomNote.setVisible(false); } // the title takes its place
      return A;
    },
  };

  RR.addWorldPlugin({
    name: 'locked-rooms',
    create(scene) {
      scene._rooms = null;
      if (!scene.isDungeon || RR.EDITOR) return;
      scene._rooms = {}; scene._roomAt = 0; scene._roomSaid = 0;
      M.of(scene.dungeonId).forEach((id) => M.mark(scene, id));
    },
    update(scene, time) {
      const p = scene.player;
      if (!scene._rooms || RR.Wilds.off || !p?.active || p.state === 'dead' || p.falling || time < scene._roomAt || RR.Interact.locked) return;
      scene._roomAt = time + 200;
      for (const id in scene._rooms) {
        const s = M.spot(id);
        if (Math.abs(s.x - p.x) > 14 || Math.abs(s.y - p.y) > 14 || RR.Ambush.active(scene)) continue;
        if (!M.busy(scene, id)) { M.start(scene, id); return; }
        if (time > scene._roomSaid) { scene._roomSaid = time + 4000; scene._roomNote = RR.worldMessage(scene, p.x, p.y - 30, 'The mark waits until the room is quiet', '#e0a0a0'); }
      }
    },
    shutdown(scene) { scene._rooms = null; },
  });
})();
