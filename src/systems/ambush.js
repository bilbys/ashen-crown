// RR.Ambush (v1.4): a fight that shuts you in. A ring of barrier pieces rises round the hero, waves of foes come up inside it, and
// it falls when the last one is dead (or when the hero dies, gets away or leaves).
//   RR.Ambush.start(scene, {x, y, r (px, 96), waves: [[type, 'type!' (elite), (scene, x, y) => enemy, ...], ...], tier,
//     kind (art in assets/passes/), title, timeLimit (ms), onDone({won, timeMs, inTime})}) -> {active, wave, foes, stop(won)} or null
//   RR.Ambush.active(scene) -> that handle or null     events ambush:start {x, y, title}, ambush:wave {n, of}, ambush:done {x, y, won}
// Standing ambushes: two in the wild ground of each land (RR.Wilds 'ambush'), sprung once each; RR.ns('ambush').sprung.
(() => {
  const T = RR.TILE || 16, RISE = 550;
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const TINT = { thorn: 0x9a5ab0, ice: 0xa8dcff, bone: 0xd8cdb4, pall: 0xa860e0, barricade: 0xc09060 };
  // every tile walked to from the hero within r of the middle (shut passes stand)
  const inside = (scene, o) => {
    const shut = new Set((scene._passes?.gates || []).flatMap((g) => g.parts.map((q) => `${Math.floor(q.wall.x / T)},${Math.floor(q.wall.y / T)}`)));
    const open = (tx, ty) => { const t = scene.solids?.getTileAt(tx, ty); return !!t && !t.collides && !shut.has(`${tx},${ty}`); };
    const p = scene.player, sx = Math.floor(p.x / T), sy = Math.floor(p.y / T), seen = new Set([`${sx},${sy}`]), q = [[sx, sy]];
    for (let n = 0; n < q.length; n++) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tx = q[n][0] + i, ty = q[n][1] + j, k = `${tx},${ty}`;
      if (seen.has(k) || !open(tx, ty) || dist(tx * T + 8, ty * T + 8, o.x, o.y) > o.r) continue;
      seen.add(k); q.push([tx, ty]);
    }
    return { cells: q.map(([tx, ty]) => ({ tx, ty, x: tx * T + 8, y: ty * T + 8 })), seen, open };
  };

  RR.Ambush = {
    active: (scene) => (scene?._ambush?.active ? scene._ambush : null),

    start(scene, opts) {
      if (!scene?.player?.active || this.active(scene)) return null;
      const o = { r: 96, kind: 'pall', ...opts }, I = inside(scene, o), key = `passes/${o.kind}`, t0 = scene.time.now;
      const A = scene._ambush = { active: true, wave: -1, foes: [], coming: 0, imgs: [], o, group: scene.physics.add.staticGroup(), timers: [] };
      const ring = new Set();
      I.cells.forEach((c) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const tx = c.tx + i, ty = c.ty + j, k = `${tx},${ty}`;
        if (I.seen.has(k) || ring.has(k) || !I.open(tx, ty)) continue;
        ring.add(k);
        const w = scene.add.zone(tx * T + 8, ty * T + 8, T, T);
        scene.physics.add.existing(w, true); A.group.add(w); w.removeFromDisplayList();
        if (!scene.textures.exists(key)) continue;
        const im = scene.add.image(w.x, ty * T + T, key).setOrigin(0.5, 1).setDepth(ty * T + T).setFlipX((tx + ty) % 2 === 0).setScale(1, 0.1);
        scene.tweens.add({ targets: im, scaleY: 1, duration: 260, delay: 20 * ((tx * 7 + ty * 3) % 12), ease: 'Back.out' });
        A.imgs.push(im);
      } });
      const cols = [scene.physics.add.collider(scene.player, A.group), scene.enemies && scene.physics.add.collider(scene.enemies, A.group)].filter(Boolean);
      // foes come up apart from each other and not on the hero's toes
      const place = (used) => {
        const p = scene.player;
        let best = I.cells[0], bv = -1e9;
        for (let n = 0; n < 24; n++) { const c = Phaser.Utils.Array.GetRandom(I.cells), dp = dist(c.x, c.y, p.x, p.y), v = Math.min(dp, 56) + Math.min(40, ...used.map((u) => dist(u.x, u.y, c.x, c.y))) - (dist(c.x, c.y, o.x, o.y) > o.r - 14 ? 20 : 0); if (v > bv) { bv = v; best = c; } }
        used.push(best);
        return best;
      };
      const next = () => {
        const used = [], list = o.waves[++A.wave] || [];
        A.foes = [];
        RR.bus.emit('ambush:wave', { n: A.wave + 1, of: o.waves.length });
        list.forEach((w, n) => {
          const at = place(used);
          if (typeof w === 'function') { const e = w(scene, at.x, at.y); if (e) A.foes.push(e); return; }
          A.coming++;
          RR.FX.ring(scene, at.x, at.y, { r0: 14, r1: 4, color: TINT[o.kind] || 0xa860e0, ms: RISE });
          A.timers.push(scene.time.delayedCall(RISE + n * 60, () => {
            A.coming--;
            if (!A.active) return;
            const elite = w.endsWith('!'), e = RR.spawnEnemy(scene, elite ? w.slice(0, -1) : w, at.x, at.y, { elite, ...(o.tier ? { tier: o.tier } : {}) });
            if (!e) return;
            e.ambushed = true;
            RR.FX.burst(scene, at.x, at.y, 'fx/dust', { count: 5, speed: 30, life: 400 });
            if (scene.player.state !== 'dead') e.target = scene.player;
            A.foes.push(e);
          }));
        });
      };
      const tick = () => {
        const p = scene.player;
        if (!p?.active || p.state === 'dead' || dist(p.x, p.y, o.x, o.y) > o.r + 160) { A.stop(false); return; }
        A.left = o.timeLimit ? Math.max(0, o.timeLimit - (scene.time.now - t0)) : null;
        if (!A.coming && A.foes.every((e) => !e.active || e.dead)) { if (A.wave + 1 < o.waves.length) next(); else A.stop(true); }
      };
      const close = (won, quiet) => {
        if (!A.active) return;
        A.active = false;
        scene.events.off('update', tick); scene.events.off('shutdown', gone);
        A.timers.forEach((t) => t.remove(false));
        if (scene._ambush === A) scene._ambush = null;
        if (quiet) return; // the scene is going: its objects go with it
        cols.forEach((c) => c.destroy());
        A.group.destroy(true);
        A.imgs.forEach((im) => { scene.tweens.killTweensOf(im); scene.tweens.add({ targets: im, alpha: 0, scaleY: 0.2, duration: 380, onComplete: () => im.destroy() }); });
        if (!won) A.foes.forEach((e) => { if (e.active && !e.dead) e.destroy(); });
        const timeMs = Math.round(scene.time.now - t0);
        RR.bus.emit('ambush:done', { x: o.x, y: o.y, won });
        o.onDone?.({ won, timeMs, inTime: won && (!o.timeLimit || timeMs <= o.timeLimit) });
      };
      const gone = () => close(false, true);
      A.stop = (won = false) => close(won);
      if (o.title) RR.worldMessage?.(scene, scene.player.x, scene.player.y - 34, o.title, '#e0a0a0');
      RR.FX.shake(scene, 0.004, 260);
      RR.bus.emit('ambush:start', { x: o.x, y: o.y, title: o.title || '' });
      scene.events.on('update', tick); scene.events.once('shutdown', gone);
      next();
      return A;
    },

    // ---------------------------------------------------------------- the ones that wait out there
    KIND: { elder_downs: 'barricade', ashen_wood: 'barricade', weeping_fen: 'thorn', sunken_coast: 'thorn', bone_fields: 'bone', frostfang: 'ice', pale_wood: 'ice', blackspire: 'pall', hollow_sea: 'bone', wyrmspine: 'pall' },
    CALL: ['They were waiting for you', 'The ground was not empty', 'Too quiet here', 'Something closes behind you'],
    S: () => RR.ns('ambush', { sprung: {} }),
    waves(region, seed = 0) {
      const f = RR.Wilds.foes(region), tier = RR.regions[region]?.tier || 1, pick = (n) => f[(n + seed) % f.length], two = [pick(0), pick(1), pick(2)];
      if (tier > 1) two.push(pick(3));
      const job = RR.JOB_FOES[region];
      if (job) two[two.length - 1] = job;
      return [two, [`${pick(1)}!`, pick(0), ...(tier > 2 ? [pick(2)] : [])]];
    },
    spring(scene, spot) {
      this.S().sprung[spot.id] = true;
      const n = Number(spot.id.split(':')[2]);
      return this.start(scene, { x: spot.x, y: spot.y, r: 92, waves: this.waves(spot.region, n), tier: RR.regions[spot.region]?.tier, kind: this.KIND[spot.region], title: this.CALL[(n + spot.tx) % 4],
        onDone: ({ won }) => {
          if (won) { RR.Loot.drop(scene, scene.player.x, scene.player.y + 10, 'chest', { tier: RR.regions[spot.region]?.tier }); RR.Save?.requestSave?.(); } else delete this.S().sprung[spot.id];
        } });
    },
  };

  RR.addWorldPlugin({
    name: 'ambush',
    create(scene) { scene._ambushAt = 0; },
    update(scene, time) {
      if (scene.scene.key !== 'World' || RR.EDITOR || RR.Wilds.off || time < scene._ambushAt || !scene.player?.active) return;
      scene._ambushAt = time + 300;
      const p = scene.player;
      if (RR.Ambush.active(scene) || RR.Wardens?.fight || p.state === 'dead' || RR.Interact?.locked) return;
      const s = RR.Wilds.spots('ambush').find((q) => Math.abs(q.x - p.x) < 30 && Math.abs(q.y - p.y) < 30 && !RR.Ambush.S().sprung[q.id]);
      if (s && !RR.Beacons?.quietAt?.(s.x, s.y)) RR.Ambush.spring(scene, s);
    },
  });
})();
