// Stormbrand: hits (always on heavy, sometimes on light) chain jagged lightning to up to 3 more enemies.
(() => {
  const U = RR.LegendaryCore.util;
  const VOLT = 0xa8c0ff;

  const jag = (g, x0, y0, x1, y1) => {
    const n = 6, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, px = -dy / len, py = dx / len;
    g.beginPath(); g.moveTo(x0, y0);
    for (let i = 1; i < n; i++) { const o = (Math.random() - 0.5) * 10; g.lineTo(x0 + (dx * i) / n + px * o, y0 + (dy * i) / n + py * o); }
    g.lineTo(x1, y1); g.strokePath();
  };

  const chain = (scene, p, first) => {
    const pts = [first];
    const hit = new Set([first]);
    for (let i = 0; i < 3; i++) {
      const from = pts[pts.length - 1];
      const next = U.near(scene, from.x, from.y, 80).filter((e) => !hit.has(e))
        .sort((a, b) => Phaser.Math.Distance.Between(from.x, from.y, a.x, a.y) - Phaser.Math.Distance.Between(from.x, from.y, b.x, b.y))[0];
      if (!next) break;
      hit.add(next); pts.push(next);
    }
    const g = scene.add.graphics().setDepth(first.y + 60).setBlendMode(Phaser.BlendModes.ADD);
    const draw = () => {
      g.clear();
      for (let i = 1; i < pts.length; i++) {
        g.lineStyle(3, VOLT, 0.35); jag(g, pts[i - 1].x, pts[i - 1].y - 6, pts[i].x, pts[i].y - 6);
        g.lineStyle(1, 0xffffff, 1); jag(g, pts[i - 1].x, pts[i - 1].y - 6, pts[i].x, pts[i].y - 6);
      }
    };
    draw();
    const timer = scene.time.addEvent({ delay: 30, repeat: 4, callback: draw });
    scene.time.delayedCall(160, () => { timer.remove(); g.destroy(); });
    pts.slice(1).forEach((e) => { U.hit(p, e, 8, { weapon: 'stormbrand_chain' }); RR.playOnce(scene, 'fx/lightning_strike', e.x, e.y - 12, { fps: 20, depth: e.y + 30 }); });
    // one-frame white flash
    const f = scene.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0xffffff, 0.14).setOrigin(0).setScrollFactor(0).setDepth(1e6 + 1);
    scene.time.delayedCall(34, () => f.destroy());
    RR.Lights.flash(scene, 50);
    U.proc('stormbrand', 'chain', first.x, first.y);
  };

  RR.Legendaries.stormbrand = {
    name: 'Stormbrand', color: VOLT,
    onEquip(scene, p) {
      scene._storm = {
        light: RR.Lights.add(scene, p, { radius: 52, color: VOLT, intensity: 0.75, flicker: 'magic', oy: -4 }),
        sparks: U.aura(scene, p, 'fx/ember', { speed: { min: 10, max: 30 }, lifespan: 250, frequency: 160, quantity: 2, maxAliveParticles: 8, tint: [VOLT, 0xffffff], blendMode: 'ADD' }),
      };
    },
    update(scene, p) {
      const st = scene._storm;
      if (!st?.sparks) return;
      const a = U.aim(p);
      st.sparks.followOffset.set(Math.cos(a) * 10, -4 + Math.sin(a) * 10);
      st.sparks.setDepth(p.y + 2);
    },
    onUnequip(scene) { const st = scene._storm; if (st) { st.light.destroy(); st.sparks?.destroy(); } scene._storm = null; },
    onSwing({ scene, player, heavy }) { U.arc(scene, player, VOLT, { scale: heavy ? 1.3 : 1 }); },
    onHit({ scene, player, target, heavy, weapon }) {
      if (weapon === 'stormbrand_chain' || !(heavy || Math.random() < 0.35)) return;
      RR.playOnce(scene, 'fx/lightning_strike', target.x, target.y - 12, { fps: 20, depth: target.y + 30 });
      chain(scene, player, target);
    },
    onKill() {},
  };
})();
