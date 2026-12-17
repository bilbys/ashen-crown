// Grave Oath: the fallen rise as allied skeletons (green eye glow) from green-black smoke. Max 3, 30 s each.
(() => {
  const U = RR.LegendaryCore.util;
  const GREEN = 0x60e070;

  RR.Legendaries.grave_oath = {
    name: 'Grave Oath', color: GREEN,
    onEquip(scene, p) {
      scene._oath = {
        allies: [],
        light: RR.Lights.add(scene, p, { radius: 46, color: GREEN, intensity: 0.6, flicker: 'magic', oy: -4 }),
        smoke: U.aura(scene, p, 'fx/ash', { x: { min: -5, max: 5 }, y: 4, speedY: { min: -8, max: -2 }, lifespan: 900, frequency: 150, maxAliveParticles: 8, tint: [0x14201a, GREEN], scale: { start: 2, end: 0.5 } }),
      };
    },
    update(scene, p) { scene._oath?.smoke?.setDepth(p.y - 1); },
    onUnequip(scene) { const st = scene._oath; if (st) { st.light.destroy(); st.smoke?.destroy(); } scene._oath = null; },
    onSwing({ scene, player, heavy }) { U.arc(scene, player, GREEN, { scale: heavy ? 1.3 : 1, alpha: 0.7 }); },
    onHit() {},
    onKill({ scene, x, y }) {
      const st = scene._oath;
      if (!st) return;
      st.allies = st.allies.filter((e) => e.active);
      if (st.allies.length >= 3 || Math.random() > 0.4) return;
      RR.playOnce(scene, 'fx/death_smoke', x, y - 6, { fps: 12, depth: y + 10, tint: 0x40a050 });
      U.burst(scene, x, y, 'fx/ash', { count: 10, speed: 30, life: 700, tint: GREEN });
      U.proc('grave_oath', 'raise', x, y);
      scene.time.delayedCall(450, () => {
        if (!scene._oath || !RR.spawnEnemy) return;
        const e = RR.spawnEnemy(scene, 'skeleton', x, y, { ally: true });
        if (!e) return;
        e.ally = true;
        e.setTint?.(0xb8ffc0);
        st.allies.push(e);
        RR.Lights.add(scene, e, { radius: 18, color: GREEN, intensity: 0.8, flicker: 'magic', oy: -8, noGlow: true });
        scene.time.delayedCall(30000, () => {
          if (!e.active) return;
          RR.playOnce(scene, 'fx/death_smoke', e.x, e.y - 6, { fps: 12, depth: e.y + 10, tint: 0x40a050 });
          if (e.die) e.die(false); else e.destroy();
        });
      });
    },
  };
})();
