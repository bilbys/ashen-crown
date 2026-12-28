// RR.LooseFloors (v1.4): cracked flagstones in the dungeons. Step on them and they shake, then fall away; whoever stands there goes
// down. The hero climbs back out at the last firm floor, hurt; a common foe does not come back. After OPEN ms the stones grind
// back, so no way is ever closed for good. Roll across, or lead the dead over them.
//   scene._loose = [{x, y (the middle, px), state: 'firm'|'shake'|'open', img, hole}]
(() => {
  const T = RR.TILE || 16, SHAKE = 700, OPEN = 5000, HURT = 0.12, NOT = /^(sky_|uw_|occ_|hollow_throne|endless)/;
  const L = RR.LooseFloors = {
    // where they lie: 2x2 tiles with plain floor all round, the same on every visit
    spots(id, rows, spawns) {
      const out = [], floor = (x, y) => '@;:'.includes(rows[y]?.[x] || '#'), far = (x, y) => spawns.every((s) => Math.hypot(s.tx - x - 0.5, s.ty - y - 0.5) > (/boss|guardian/.test(s.type || '') ? 9 : s.ch === '<' ? 6 : 2.4));
      const all = [];
      let salt = 0;
      for (const c of id) salt = (salt * 31 + c.charCodeAt(0)) & 0xffff;
      rows.forEach((r, y) => [...r].forEach((_, x) => all.push([RR.Realm.hash(x, y, salt), x, y])));
      all.sort((a, b) => a[0] - b[0]);
      for (const m of [1, 0]) for (const [, x, y] of all) { // tight halls: floor right up to the wall will do
        if (out.length >= (m ? 7 : 4)) break;
        let ok = true;
        for (let j = -m; j <= 1 + m && ok; j++) for (let i = -m; i <= 1 + m && ok; i++) ok = floor(x + i, y + j);
        if (ok && far(x, y) && out.every((o) => Math.hypot(o[0] - x, o[1] - y) > 9)) out.push([x, y]);
      }
      return out.map(([x, y]) => ({ x: (x + 1) * T, y: (y + 1) * T }));
    },
    on: (f, o, m = 0) => { const b = o.body; return b && Math.abs(b.center.x - f.x) < T - m && Math.abs(b.bottom - 2 - f.y) < T - m; },
    shake(scene, f) {
      f.state = 'shake';
      scene.tweens.add({ targets: f.img, x: { from: f.x - 1, to: f.x + 1 }, duration: 50, yoyo: true, repeat: 6 });
      RR.FX.burst(scene, f.x, f.y, 'fx/dust', { count: 5, speed: 20, life: 400 });
      scene.time.delayedCall(SHAKE, () => {
        f.state = 'open'; f.img.setVisible(false); f.hole.setVisible(true);
        RR.FX.shake(scene, 0.004, 160); RR.FX.burst(scene, f.x, f.y, 'fx/dust', { count: 9, speed: 45, life: 500 });
        RR.bus.emit('floor:fall', { x: f.x, y: f.y });
        scene.time.delayedCall(OPEN, () => { f.state = 'firm'; f.img.setX(f.x).setVisible(true); f.hole.setVisible(false); });
      });
    },
    drop(scene, p) {
      p.falling = true; p.cancelAction?.(); p.setVelocity(0, 0);
      const sx = p.scaleX, sy = p.scaleY, at = scene._firm;
      scene.tweens.add({ targets: p, scaleX: sx * 0.3, scaleY: sy * 0.3, alpha: 0, duration: 420, ease: 'Quad.easeIn', onComplete: () => {
        if (!p.active) return;
        p.setScale(sx, sy).setAlpha(1); p.body.reset(at.x, at.y); p.falling = false;
        p.hurt(Math.round(p.maxHp * HURT), null, { dot: true, kind: 'hazard' });
        if (p.state !== 'dead') { p.iframesUntil = scene.time.now + 900; RR.worldMessage(scene, p.x, p.y - 30, 'You climb back out', '#c8c0b4'); }
      } });
    },
  };
  RR.addWorldPlugin({
    name: 'loose-floors',
    create(scene) {
      scene._loose = null;
      if (!scene.isDungeon || NOT.test(scene.dungeonId) || !scene.textures.exists('dungeon/loose/cracks')) return;
      scene._loose = L.spots(scene.dungeonId, scene.world.rows, scene.world.spawns || []).filter((s) => !(RR.LockedRooms?.of(scene.dungeonId) || []).some((id) => { const q = RR.LockedRooms.spot(id); return Math.hypot(q.x - s.x, q.y - s.y) < RR.LockedRooms.LIST[id].r + 20; })).map((s) => ({
        ...s, state: 'firm', img: scene.add.image(s.x, s.y, 'dungeon/loose/cracks').setDepth(3), hole: scene.add.image(s.x, s.y, 'dungeon/loose/hole').setDepth(3).setVisible(false) }));
      scene._firm = { x: scene.player.x, y: scene.player.y }; scene._firmAt = 0;
    },
    update(scene, time) {
      const F = scene._loose, p = scene.player;
      if (!F?.length || !p?.active || p.state === 'dead' || p.falling) return;
      const near = F.find((f) => L.on(f, p, -6));
      if (!near && time > scene._firmAt) { scene._firmAt = time + 200; scene._firm = { x: p.x, y: p.y }; }
      for (const f of F) {
        if (f.state === 'firm') { if (L.on(f, p, 3)) L.shake(scene, f); continue; }
        if (f.state !== 'open') continue;
        if (p.state !== 'roll' && L.on(f, p, 4)) { L.drop(scene, p); return; }
        scene.enemies?.getChildren().slice().forEach((e) => {
          if (!e.active || e.dead || e.boss || e.elite || e.ally || e.def?.float || e.def?.immovable || !L.on(f, e, 3)) return;
          RR.Combat.hit(p, e, { dmg: e.hp + 999, crit: false, knock: 0, kind: 'hazard', spell: 'fall' });
        });
      }
    },
    shutdown(scene) { scene._loose = null; },
  });
})();
