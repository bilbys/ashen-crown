// Rimeheart: frost mist; hits freeze (pale tint + paused animation); frozen enemies shatter on death.
(() => {
  const U = RR.LegendaryCore.util;
  const ICE = 0xa8dcff, FROST = 0xe0f4ff;

  RR.Legendaries.rimeheart = {
    name: 'Rimeheart', color: ICE,
    onEquip(scene, p) {
      scene._rime = {
        light: RR.Lights.add(scene, p, { radius: 60, color: ICE, intensity: 0.8, flicker: 'magic', oy: -4 }),
        mist: U.aura(scene, p, 'fx/frost_mist', {
          x: { min: -10, max: 10 }, y: { min: -2, max: 6 }, speedX: { min: -6, max: 6 }, speedY: { min: -4, max: 2 },
          lifespan: 1400, frequency: 220, maxAliveParticles: 8, alpha: { start: 0.45, end: 0 }, scale: { start: 0.6, end: 1.3 },
        }),
      };
    },
    update(scene, p) { scene._rime?.mist?.setDepth(p.y + 1); },
    onUnequip(scene) { const st = scene._rime; if (st) { st.light.destroy(); st.mist?.destroy(); } scene._rime = null; },
    onSwing({ scene, player, heavy }) { U.arc(scene, player, FROST, { scale: heavy ? 1.3 : 1 }); },
    onHit({ scene, target }) {
      const ms = 1300;
      target._frozenUntil = scene.time.now + ms;
      if (RR.Combat?.applyStatus) U.status(target, 'freeze', { duration: ms, color: ICE });
      else if (target.setTint) { // fallback freeze look when COMBAT has no status system
        target.setTint(0xbfe8ff); target.anims?.pause();
        scene.time.delayedCall(ms, () => { if (target.active && scene.time.now >= target._frozenUntil) { target.clearTint(); target.anims?.resume(); } });
      }
      U.burst(scene, target.x, target.y - 4, 'fx/ice_shard', { count: 5, speed: 40, life: 400 });
      U.proc('rimeheart', 'freeze', target.x, target.y);
    },
    onKill({ scene, enemy, x, y }) {
      if (!enemy || !(enemy._frozenUntil > scene.time.now)) return;
      RR.playOnce(scene, 'fx/ice_shatter', x, y - 6, { fps: 16, depth: y + 10 });
      U.burst(scene, x, y - 4, 'fx/ice_shard', { count: 16, speed: 90, life: 650 });
      U.proc('rimeheart', 'shatter', x, y);
    },
  };
})();
