// Brisingr: blue fire. Burning hits, blue flame bursts on kills, and "Ignite" (heavy attack at full stamina).
(() => {
  const U = RR.LegendaryCore.util;
  const BLUE = 0x5aa0e8, PALE = 0xbfe4ff;

  RR.Legendaries.brisingr = {
    name: 'Brisingr', color: BLUE, skin: 'characters/brisingr_knight',

    onEquip(scene, p) {
      const st = scene._brisingr = {};
      st.light = RR.Lights.add(scene, p, { radius: 84, color: BLUE, intensity: 1, flicker: 'fire', oy: -4 });
      st.flames = U.aura(scene, p, 'fx/blue_ember', {
        speedY: { min: -34, max: -12 }, speedX: { min: -8, max: 8 }, lifespan: { min: 300, max: 700 },
        frequency: 35, maxAliveParticles: 26, scale: { start: 1.5, end: 0.5 }, tint: [BLUE, PALE, 0xffffff], blendMode: 'ADD',
      });
    },

    update(scene, p) {
      const st = scene._brisingr;
      if (!st?.flames) return;
      const a = U.aim(p);
      st.flames.followOffset.set(Math.cos(a) * 9, -4 + Math.sin(a) * 9);
      st.flames.setDepth(p.y + 2);
    },

    onUnequip(scene) {
      const st = scene._brisingr;
      if (!st) return;
      st.light?.destroy(); st.flames?.destroy();
      scene._brisingr = null;
    },

    onSwing({ scene, player, heavy }) {
      U.arc(scene, player, BLUE, { scale: heavy ? 1.3 : 1 });
      const t = U.tip(player, 14);
      U.burst(scene, t.x, t.y, 'fx/blue_ember', { count: 6, speed: 40, life: 350, tint: PALE });
    },

    onHit({ scene, target }) {
      U.status(target, 'burn', { dps: 5, duration: 3000, color: BLUE });
      RR.playOnce(scene, 'fx/brisingr_flame', target.x, target.y - 4, { scale: 0.5, fps: 16, depth: target.y + 5, blend: Phaser.BlendModes.ADD });
      U.proc('brisingr', 'burn', target.x, target.y);
    },

    onKill({ scene, x, y }) {
      RR.playOnce(scene, 'fx/brisingr_flame', x, y - 8, { fps: 14, depth: y + 10, blend: Phaser.BlendModes.ADD });
      U.burst(scene, x, y - 4, 'fx/blue_ember', { count: 14, speed: 70, life: 600, tint: PALE });
      // floor fire that lingers a few seconds
      const fire = scene.add.sprite(x, y + 2, 'fx/floor_fire_blue').setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
      if (scene.anims.exists('fx/floor_fire_blue')) fire.play('fx/floor_fire_blue');
      const light = RR.Lights.add(scene, fire, { radius: 30, color: BLUE, intensity: 0.8, flicker: 'fire', noGlow: true });
      scene.tweens.add({ targets: fire, alpha: 0, delay: 3200, duration: 800, onComplete: () => { light.destroy(); fire.destroy(); } });
      U.proc('brisingr', 'kill', x, y);
    },

    // Ignite: a cone of blue fire rolling outward along the aim.
    onHeavy({ scene, player, fullStamina }) {
      if (!fullStamina) return;
      const a = U.aim(player), x0 = player.x, y0 = player.y - 4;
      for (let i = 0; i < 6; i++) {
        scene.time.delayedCall(i * 55, () => {
          const d = 16 + i * 12;
          for (let k = 0; k < (i < 2 ? 1 : 2); k++) {
            const aa = a + (Math.random() - 0.5) * (0.25 + i * 0.1);
            RR.playOnce(scene, 'fx/brisingr_flame', x0 + Math.cos(aa) * d, y0 + Math.sin(aa) * d,
              { scale: 0.6 + i * 0.08, fps: 18, depth: y0 + Math.sin(aa) * d + 20, blend: Phaser.BlendModes.ADD });
          }
        });
      }
      const flash = RR.Lights.add(scene, { x: x0 + Math.cos(a) * 40, y: y0 + Math.sin(a) * 40 }, { radius: 110, color: BLUE, intensity: 1, flicker: 'fire' });
      scene.time.delayedCall(500, () => flash.destroy());
      U.near(scene, x0, y0, 86).forEach((e) => {
        const diff = Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(x0, y0, e.x, e.y) - a));
        if (diff > 0.6) return;
        scene.time.delayedCall(Phaser.Math.Distance.Between(x0, y0, e.x, e.y) * 4, () => {
          U.hit(player, e, 18, { heavy: true, weapon: 'brisingr_ignite' });
          U.status(e, 'burn', { dps: 7, duration: 4000, color: BLUE });
        });
      });
      RR.FX?.shake?.(scene, 0.006, 220);
      U.proc('brisingr', 'ignite', x0, y0);
    },
  };
})();
