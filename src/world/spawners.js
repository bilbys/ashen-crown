// Default spawners. Later files (entities/, items/, npcs/...) may replace any of these.
RR.spawners.bonfire = (scene, s) => {
  const fire = scene.add.sprite(s.x, s.y, 'props/bonfire').setOrigin(0.5, 0.75).play('props/bonfire');
  fire.setDepth(s.y);
  scene.add.particles(s.x, s.y - 6, 'fx/ember', {
    speedY: { min: -30, max: -12 }, speedX: { min: -6, max: 6 },
    lifespan: { min: 600, max: 1400 }, frequency: 90, maxAliveParticles: 20,
    alpha: { start: 1, end: 0 }, scale: { start: 1, end: 0.5 },
  }).setDepth(s.y + 1);
  if (scene.webgl) {
    const glow = scene.add.pointlight(s.x, s.y - 4, 0xff7a2a, 60, 0.12, 0.08).setDepth(s.y + 2);
    scene.tweens.add({ targets: glow, intensity: 0.17, duration: 140, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  return fire;
};

RR.spawners.skeleton = (scene, s) => {
  const e = new RR.Skeleton(scene, s.x, s.y);
  scene.enemies.add(e);
  return e;
};

// Region weather (ambient particles) + bleak color grading. A lighting system may add more.
RR.addWorldPlugin({
  name: 'ambient',
  create(scene) {
    const W = RR.VIEW_W, H = RR.VIEW_H;
    const mk = (key, cfg) => scene.add.particles(0, 0, key, { emitting: false, maxAliveParticles: 120, ...cfg }).setScrollFactor(0).setDepth(1e6);
    scene.ambients = {
      ash: mk('fx/ash', { x: { min: 0, max: W }, y: -4, speedY: { min: 6, max: 16 }, speedX: { min: -8, max: 4 }, lifespan: 20000, frequency: 160, alpha: { start: 0.7, end: 0 } }),
      ember: mk('fx/ember', { x: { min: 0, max: W }, y: H + 4, speedY: { min: -18, max: -6 }, speedX: { min: -6, max: 6 }, lifespan: 14000, frequency: 120, alpha: { start: 0.9, end: 0 } }),
      snow: mk('fx/snow', { x: { min: -40, max: W }, y: -4, speedY: { min: 20, max: 40 }, speedX: { min: 4, max: 14 }, lifespan: 9000, frequency: 40, alpha: { start: 0.9, end: 0.2 } }),
      spore: mk('fx/spore', { x: { min: 0, max: W }, y: { min: 0, max: H }, speedY: { min: -4, max: 4 }, speedX: { min: -4, max: 4 }, lifespan: 6000, frequency: 120, alpha: { start: 0, end: 0.8, ease: 'Sine.inOut' } }),
    };
    if (scene.webgl && !RR.LOW_FX) {
      const fx = scene.cameras.main.postFX;
      scene.vignette = fx.addVignette(0.5, 0.5, 0.9, 0.35);
      scene.grade = fx.addColorMatrix();
      scene.grade.saturate(-0.25);
    }
    const onRegion = ({ region, scene: s }) => {
      if (s !== scene) return;
      Object.entries(scene.ambients).forEach(([k, e]) => (k === region.ambient && !RR.LOW_FX ? e.start() : e.stop()));
    };
    RR.bus.on('region:enter', onRegion);
    scene.events.once('shutdown', () => RR.bus.off('region:enter', onRegion));
  },
});
