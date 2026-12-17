// Ninthbell: every third hit tolls. The toll is a ring that hurts everything near the struck foe and leaves them ringing.
// A heavy blow answers: every ringing foe in earshot bursts, harder for each toll it carries (up to 3), and the bursts ring on
// into their neighbours. One foe alone rings quietly; a crowd is a carillon.
(() => {
  const U = RR.LegendaryCore.util, SEA = 0x40e0c8, GOLD = 0xe0c070, LIFE = 9000, MAX = 3, R = 46;
  const dmg = () => RR.Stats?.get?.().damage || 33;
  const mark = (scene, target) => {
    const st = scene._ninth, m = st.marks.get(target);
    if (m) { m.n = Math.min(MAX, m.n + 1); m.until = scene.time.now + LIFE; m.img.setScale(0.35 + m.n * 0.1); return; }
    if (st.marks.size >= 14) return;
    const img = scene.add.image(target.x, target.y - 26, 'drowned/tide_bell').setScale(0.45).setTint(GOLD);
    img.noShadow = true;
    st.marks.set(target, { n: 1, img, until: scene.time.now + LIFE });
  };
  const unmark = (st, e) => { st.marks.get(e)?.img.destroy(); st.marks.delete(e); };

  const toll = (scene, p, target) => {
    const x = target.x, y = target.y;
    U.proc('ninthbell', 'toll', x, y);
    RR.Audio?.play?.('bell', { x, y, vol: 0.28, pitch: 1.5 });
    RR.FX.ring(scene, x, y - 4, { r0: 6, r1: R, color: GOLD, ms: 320, width: 2 });
    U.near(scene, x, y, R).forEach((e) => {
      if (e !== target) U.hit(p, e, dmg() * 0.4, { weapon: 'ninthbell_toll', kind: 'spell', knock: 60, color: GOLD });
      if (e.active && !e.dead) mark(scene, e);
    });
  };
  const answer = (scene, p) => {
    const st = scene._ninth, list = [...st.marks].filter(([e]) => e.active && !e.dead && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 230);
    if (!list.length) return;
    U.proc('ninthbell', 'answer', p.x, p.y);
    RR.Audio?.play?.('bell', { vol: 0.45, pitch: 0.6 });
    RR.FX.shake(scene, 0.004, 180);
    list.forEach(([e, m], i) => {
      const n = m.n;
      unmark(st, e);
      scene.time.delayedCall(i * 60, () => {
        if (!RR.FX.alive(scene) || !e.active || e.dead) return;
        const x = e.x, y = e.y;
        RR.FX.ring(scene, x, y - 4, { r0: 4, r1: 26 + n * 6, color: SEA, ms: 300, width: 3 });
        U.burst(scene, x, y - 8, 'fx/spark', { count: 8, speed: 80, life: 400, tint: GOLD });
        U.hit(p, e, dmg() * (0.45 + 0.4 * n), { weapon: 'ninthbell_toll', kind: 'spell', knock: 150, color: SEA });
        U.near(scene, x, y, 26 + n * 6).forEach((o) => { if (o !== e) U.hit(p, o, dmg() * 0.25, { weapon: 'ninthbell_toll', kind: 'spell', knock: 60, color: SEA }); });
      });
    });
  };

  RR.Legendaries.ninthbell = {
    name: 'Ninthbell', color: SEA,
    onEquip(scene, p) { scene._ninth = { hits: 0, marks: new Map(), light: RR.Lights.add(scene, p, { radius: 46, color: SEA, intensity: 0.6, flicker: 'magic', oy: -4 }) }; },
    onUnequip(scene) { const st = scene._ninth; if (st) { st.light.destroy(); st.marks.forEach((m) => m.img.destroy()); } scene._ninth = null; },
    update(scene, p, time) {
      const st = scene._ninth;
      if (!st) return;
      st.marks.forEach((m, e) => {
        if (time > m.until || !e.active || e.dead) { unmark(st, e); return; }
        m.img.setPosition(e.x, e.y - (e.hitRadius || 8) * 2 - 8).setDepth(e.y + 40).setAngle(Math.sin(time / 130) * 9 * m.n);
      });
    },
    onSwing({ scene, player, heavy }) { U.arc(scene, player, heavy ? GOLD : SEA, { scale: heavy ? 1.35 : 1, alpha: 0.7 }); },
    onHeavy({ scene, player }) { scene.time.delayedCall(160, () => { if (scene._ninth && player.active) answer(scene, player); }); },
    onHit({ scene, player, target, heavy, weapon, kind }) {
      const st = scene._ninth;
      if (!st || heavy || weapon === 'ninthbell_toll' || (kind && kind !== 'melee')) return;
      if (++st.hits % 3 === 0) toll(scene, player, target);
    },
  };
  if (RR.WEAPON_TINT) RR.WEAPON_TINT.ninthbell = 0x80f0dc;
})();
