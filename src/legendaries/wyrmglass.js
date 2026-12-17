// Wyrmglass: light hits leave splinters of glass in a foe (up to 5). A heavy blow calls every splinter home: each tears out
// of its wound, cuts whatever stands between, and gives stamina back. The temper chosen with Hesk decides the rest:
//   fury (default)            the splinters tear out harder
//   mercy (wyrmglass_mercy)   each splinter that comes home also heals a little
(() => {
  const U = RR.LegendaryCore.util, BLUE = 0x5aa8ff, MAX = 5, LIFE = 14000;
  const mercy = () => !!RR.Cond.flags().wyrmglass_mercy;
  const drop = (st, s) => { s.img.destroy(); st.list = st.list.filter((q) => q !== s); };

  const stick = (scene, p, target) => {
    const st = scene._wglass, mine = st.list.filter((s) => s.target === target);
    if (mine.length >= MAX) { mine.forEach((s) => { s.until = scene.time.now + LIFE; }); return; }
    if (st.list.length >= 20) drop(st, st.list[0]);
    const a = U.aim(p) + Phaser.Math.FloatBetween(-0.5, 0.5);
    const img = scene.add.image(target.x, target.y, 'wyrm/splinter').setRotation(a).setOrigin(0.8, 0.5);
    img.noShadow = true;
    st.list.push({ target, img, ox: Phaser.Math.Between(-5, 5), oy: -Phaser.Math.Between(3, 11), until: scene.time.now + LIFE });
  };
  const recall = (scene, p) => {
    const st = scene._wglass, out = st.list.filter((s) => Phaser.Math.Distance.Between(s.img.x, s.img.y, p.x, p.y) < 240);
    if (!out.length) return;
    st.list = st.list.filter((s) => !out.includes(s));
    U.proc('wyrmglass', 'recall', p.x, p.y);
    const dmg = (RR.Stats?.get?.().damage || 33) * (mercy() ? 0.24 : 0.36);
    out.forEach((s, i) => {
      const { img, target } = s, x0 = img.x, y0 = img.y, seen = new Set([target]), o = { t: 0 };
      scene.time.delayedCall(i * 35, () => {
        if (!RR.FX.alive(scene)) return;
        if (target.active && !target.dead) U.hit(p, target, dmg, { weapon: 'wyrmglass_splinter', knock: 20, kind: 'spell', color: BLUE });
        U.burst(scene, x0, y0, 'fx/blue_ember', { count: 4, speed: 40, life: 350 });
        scene.tweens.add({
          targets: o, t: 1, duration: 300, ease: 'Quad.in',
          onUpdate: () => {
            if (!img.active) return;
            const x = x0 + (p.x - x0) * o.t, y = y0 + (p.y - 6 - y0) * o.t;
            img.setRotation(Math.atan2(p.y - 6 - y0, p.x - x0)).setPosition(x, y).setDepth(y + 30);
            U.near(scene, x, y, 11).forEach((e) => { if (!seen.has(e)) { seen.add(e); U.hit(p, e, dmg, { weapon: 'wyrmglass_splinter', knock: 40, kind: 'spell', color: BLUE }); } });
          },
          onComplete: () => { img.destroy(); if (!p.active || p.state === 'dead') return; p.restoreStamina?.(5); if (mercy()) p.heal?.(2); },
        });
      });
    });
  };

  RR.Legendaries.wyrmglass = {
    name: 'Wyrmglass', color: BLUE,
    onEquip(scene, p) {
      scene._wglass = { list: [], light: RR.Lights.add(scene, p, { radius: 46, color: BLUE, intensity: 0.65, flicker: 'magic', oy: -4 }) };
    },
    onUnequip(scene) { const st = scene._wglass; if (st) { st.light.destroy(); st.list.forEach((s) => s.img.destroy()); } scene._wglass = null; },
    update(scene, p, time) {
      const st = scene._wglass;
      if (!st) return;
      st.list.slice().forEach((s) => {
        if (time > s.until) { drop(st, s); return; }
        if (s.target.active && !s.target.dead) s.img.setPosition(s.target.x + s.ox, s.target.y + s.oy).setDepth(s.target.y + 12); // else the host fell: the glass lies there
      });
    },
    onSwing({ scene, player, heavy }) { U.arc(scene, player, BLUE, { scale: heavy ? 1.3 : 1, alpha: 0.7 }); },
    onHeavy({ scene, player }) { scene.time.delayedCall(140, () => { if (scene._wglass && player.active) recall(scene, player); }); },
    onHit({ scene, player, target, heavy, weapon, kind }) {
      if (!scene._wglass || heavy || weapon === 'wyrmglass_splinter' || (kind && kind !== 'melee')) return;
      stick(scene, player, target);
    },
  };
  if (RR.WEAPON_TINT) RR.WEAPON_TINT.wyrmglass = 0x8ac0ff;
})();
