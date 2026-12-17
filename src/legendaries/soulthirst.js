// Soulthirst: teal wisps fly from each corpse into the player and heal them, with a pulse ring.
(() => {
  const U = RR.LegendaryCore.util;
  const TEAL = 0x40e0c8;

  const pulse = (scene, p) => {
    const g = scene.add.graphics().setDepth(p.y + 40).setBlendMode(Phaser.BlendModes.ADD);
    const o = { r: 4, a: 0.9 };
    scene.tweens.add({
      targets: o, r: 26, a: 0, duration: 450, ease: 'Quad.out',
      onUpdate: () => { g.clear().lineStyle(1, TEAL, o.a).strokeCircle(p.x, p.y - 4, o.r); },
      onComplete: () => g.destroy(),
    });
    RR.playOnce(scene, 'fx/heal_rise', p.x, p.y - 8, { fps: 14, depth: p.y + 41, tint: TEAL });
  };

  RR.Legendaries.soulthirst = {
    name: 'Soulthirst', color: TEAL,
    onEquip(scene, p) {
      const st = scene._soul = { light: RR.Lights.add(scene, p, { radius: 54, color: TEAL, intensity: 0.75, flicker: 'magic', oy: -4 }) };
      if (!RR.lowFx() && scene.textures.exists('fx/soul_orbit')) {
        st.orbit = scene.add.sprite(p.x, p.y, 'fx/soul_orbit').setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD);
        if (scene.anims.exists('fx/soul_orbit')) st.orbit.play('fx/soul_orbit');
      }
    },
    update(scene, p) { const o = scene._soul?.orbit; if (o) o.setPosition(p.x, p.y - 2).setDepth(p.y + 1); },
    onUnequip(scene) { const st = scene._soul; if (st) { st.light.destroy(); st.orbit?.destroy(); } scene._soul = null; },
    onSwing({ scene, player, heavy }) { U.arc(scene, player, TEAL, { scale: heavy ? 1.3 : 1, alpha: 0.8 }); },
    onHit() {},
    onKill({ scene, player, x, y }) {
      let arrived = 0;
      for (let i = 0; i < 3; i++) {
        const w = scene.add.image(x + Phaser.Math.Between(-6, 6), y - 6 + Phaser.Math.Between(-4, 4), 'fx/wisp').setBlendMode(Phaser.BlendModes.ADD);
        const sx = w.x, sy = w.y, side = (i - 1) * 30;
        const o = { t: 0 };
        scene.tweens.add({
          targets: o, t: 1, duration: 650 + i * 90, delay: 120 + i * 70, ease: 'Sine.in',
          onUpdate: () => {
            const k = o.t, tx = player.x, ty = player.y - 6;
            const nx = -(ty - sy), ny = tx - sx, n = Math.hypot(nx, ny) || 1;
            const bow = Math.sin(k * Math.PI) * side / n;
            w.setPosition(sx + (tx - sx) * k + nx * bow, sy + (ty - sy) * k + ny * bow).setDepth(w.y + 30);
          },
          onComplete: () => {
            w.destroy();
            if (player.active && player.heal) player.heal(3);
            if (++arrived === 1) pulse(scene, player);
          },
        });
      }
      U.proc('soulthirst', 'drain', x, y);
    },
  };
})();
