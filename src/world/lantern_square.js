// v1.2: Lantern Square, in front of the Last Lantern, the first place a new wanderer sees. Strings of hanging lanterns
// sag between the great lanterns and the lamp posts (RR.regions.hollowmere.strings: [ax, ay, bx, by] in region tiles),
// each lantern swaying a little, and embers drift up over the square. The props themselves are in the region file.
// Art: assets/town/hanging_lantern.png (tools/make-hollowmere-art.js).
RR.addWorldPlugin({
  name: 'lantern-square',
  create(scene) {
    if (scene.scene.key !== 'World') return;
    const R = RR.regions.hollowmere, o = RR.regionOrigin?.('hollowmere');
    if (!R?.strings || !o || !scene.textures.exists('town/hanging_lantern')) return;
    const T = RR.TILE, low = RR.lowFx?.() || RR.LOW_FX, DEPTH = 1e5; // over the heads of passers-by
    const g = scene.add.graphics().setDepth(DEPTH);
    let lit = 0;
    R.strings.forEach(([ax, ay, bx, by], s) => {
      const A = { x: (o.tx + ax) * T, y: (o.ty + ay) * T }, B = { x: (o.tx + bx) * T, y: (o.ty + by) * T };
      const len = Math.hypot(B.x - A.x, B.y - A.y), sag = Math.min(18, 4 + len * 0.08), at = (t) => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t + Math.sin(Math.PI * t) * sag });
      g.lineStyle(1, 0x5a4636, 1).beginPath(); // v1.3: a tarred rope that still reads at night
      for (let i = 0; i <= 24; i++) { const p = at(i / 24); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }
      g.strokePath();
      const n = Math.max(2, Math.round(len / 16));
      for (let k = 1; k < n; k++) {
        const p = at(k / n), l = scene.add.image(Math.round(p.x), Math.round(p.y), 'town/hanging_lantern').setOrigin(0.5, 0).setDepth(DEPTH + 1);
        scene.tweens.add({ targets: l, angle: { from: -6, to: 6 }, duration: 1600 + ((s * 7 + k * 13) % 9) * 120, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: (k * 170) % 900 });
        if (!low) {
          const glow = scene.add.image(p.x, p.y + 5, 'ui/glow').setScale(0.35).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5).setDepth(DEPTH);
          scene.tweens.add({ targets: glow, alpha: 0.32, duration: 300 + (k % 4) * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        }
        if ((k + s) % 2 === 0 && lit < 10) { lit++; RR.Lights?.add?.(scene, { x: p.x, y: p.y + 5 }, { radius: 30, color: 0xffb060, intensity: 0.55, flicker: 'fire' }); }
      }
    });
    // embers and the odd moth of light drifting up over the square
    if (!low && scene.textures.exists('fx/ember')) {
      scene.add.particles(0, 0, 'fx/ember', {
        x: { min: (o.tx + 13) * T, max: (o.tx + 33) * T }, y: { min: (o.ty + 12) * T, max: (o.ty + 20) * T },
        lifespan: 5200, speedY: { min: -14, max: -5 }, speedX: { min: -6, max: 6 }, frequency: 420,
        alpha: { start: 0.85, end: 0 }, scale: { start: 0.9, end: 0.4 }, blendMode: 'ADD', maxAliveParticles: 14,
      }).setDepth(DEPTH + 2);
    }
  },
});
