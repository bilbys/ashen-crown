// Duskreaver: a black-purple smear; every 3rd hit looses a glowing crescent that cuts through enemies.
(() => {
  const U = RR.LegendaryCore.util;
  const DARK = 0x3a1660, GLOW = 0xa860e0;

  const crescent = (scene, p) => {
    const t = U.tip(p, 10);
    const s = scene.add.sprite(t.x, t.y, 'fx/crescent').setRotation(t.a).setBlendMode(Phaser.BlendModes.ADD).setScale(1.4);
    if (scene.anims.exists('fx/crescent')) s.play('fx/crescent');
    const light = RR.Lights.add(scene, s, { radius: 34, color: GLOW, intensity: 0.9, flicker: 'magic', noGlow: true });
    const hitSet = new Set();
    scene.tweens.add({
      targets: s, x: t.x + Math.cos(t.a) * 150, y: t.y + Math.sin(t.a) * 150, duration: 600,
      onUpdate: () => {
        s.setDepth(s.y + 20);
        U.near(scene, s.x, s.y, 14).forEach((e) => {
          if (hitSet.has(e)) return;
          hitSet.add(e);
          U.hit(p, e, 14, { weapon: 'duskreaver_crescent' });
        });
      },
      onComplete: () => scene.tweens.add({ targets: s, alpha: 0, duration: 120, onComplete: () => { light.destroy(); s.destroy(); } }),
    });
    U.proc('duskreaver', 'crescent', t.x, t.y);
  };

  RR.Legendaries.duskreaver = {
    name: 'Duskreaver', color: GLOW,
    onEquip(scene, p) {
      scene._dusk = {
        hits: 0,
        light: RR.Lights.add(scene, p, { radius: 50, color: GLOW, intensity: 0.7, flicker: 'magic', oy: -4 }),
        smoke: U.aura(scene, p, 'fx/ash', { speedY: { min: -10, max: -3 }, lifespan: 900, frequency: 120, maxAliveParticles: 10, tint: [DARK, GLOW], scale: { start: 2, end: 0.5 } }),
      };
    },
    update(scene, p) { scene._dusk?.smoke?.setDepth(p.y + 1); },
    onUnequip(scene) { const st = scene._dusk; if (st) { st.light.destroy(); st.smoke?.destroy(); } scene._dusk = null; },
    onSwing({ scene, player, heavy }) {
      U.arc(scene, player, DARK, { blend: Phaser.BlendModes.NORMAL, scale: heavy ? 1.3 : 1.1, alpha: 0.85 });
      scene.time.delayedCall(40, () => U.arc(scene, player, GLOW, { scale: heavy ? 1.2 : 1, alpha: 0.6 }));
    },
    onHit({ scene, player, weapon }) {
      const st = scene._dusk;
      if (!st || weapon === 'duskreaver_crescent') return;
      if (++st.hits % 3 === 0) crescent(scene, player);
    },
    onKill({ scene, x, y }) { U.burst(scene, x, y - 4, 'fx/ash', { count: 12, speed: 50, life: 700, tint: GLOW }); },
  };
})();
