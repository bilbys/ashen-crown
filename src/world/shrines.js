// Legendary altars ('L' on the map). The sword on an altar is chosen by the region/dungeon it stands in.
// An altar is sealed (chains of light) until its dungeon boss is dead and its trial is done (src/world/trials.js).
// Taking a blade plays a short ceremony, adds it to the inventory, equips it and remembers it in RR.ns('world').
RR.ALTAR_SWORDS = {
  ashen_wood: 'brisingr', frostfang: 'rimeheart', bone_fields: 'grave_oath',
  drowned_crypt: 'soulthirst', duskhold_cathedral: 'duskreaver',
};
RR.SWORD_NAMES = { brisingr: 'Brisingr', rimeheart: 'Rimeheart', grave_oath: 'Grave Oath', soulthirst: 'Soulthirst', duskreaver: 'Duskreaver', stormbrand: 'Stormbrand' };
RR.worldState = () => RR.ns('world', { time: 0.3, legendariesTaken: {}, bossesKilled: {} });

RR.spawners.altar = (scene, s) => {
  const where = scene.isDungeon ? scene.dungeonId : RR.regionAt(s.x, s.y);
  const id = RR.ALTAR_SWORDS[where];
  const color = RR.Legendaries?.[id]?.color ?? 0xffe070;
  const by = s.y + 8;
  const altar = scene.add.sprite(s.x, by, 'props/altar_empty').setOrigin(0.5, 1).setDepth(by);
  const taken = () => !id || !!RR.worldState().legendariesTaken[id];
  // dungeon altars stay sealed until that dungeon's boss has fallen (if the map has a boss)
  const bossCh = scene.isDungeon && scene.world.spawns.find((sp) => (sp.ch === 'X' || sp.ch === 'O') && RR.LEGEND[sp.ch]?.spawn);
  const sealed = () => bossCh && !RR.worldState().bossesKilled[scene.dungeonId];
  const warded = () => sealed() || !RR.Trials.done(id);
  const deco = [];

  const dress = () => {
    deco.forEach((d) => d.destroy()); deco.length = 0;
    if (taken()) { altar.anims.stop(); altar.setTexture('props/altar_empty'); return; }
    if (id === 'brisingr') altar.play('props/altar_brisingr');
    else {
      const sword = scene.add.image(s.x, by - 22, `items/swords/${id}`).setRotation(Math.PI * 0.75).setDepth(by + 1);
      scene.tweens.add({ targets: sword, y: by - 25, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      deco.push(sword);
      if (!RR.lowFx()) {
        deco.push(scene.add.particles(s.x, by - 14, 'fx/blue_ember', {
          x: { min: -3, max: 3 }, speedY: { min: -30, max: -12 }, lifespan: 900, frequency: 110, maxAliveParticles: 10,
          tint: color, alpha: { start: 1, end: 0 }, blendMode: 'ADD',
        }).setDepth(by + 2));
      }
    }
    deco.push(RR.Lights.add(scene, { x: s.x, y: by - 16 }, { radius: 72, color, intensity: 1, flicker: 'magic' }));
    if (warded()) {
      const ward = scene.add.sprite(s.x, by, 'guardians/ward').setOrigin(0.5, 1).setDepth(by + 3).play('guardians/ward');
      scene.tweens.add({ targets: ward, alpha: 0.65, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      deco.push(ward);
    }
  };
  dress();

  // The chains break when the trial is won (or the boss that held the last of them falls).
  const unseal = () => {
    if (taken() || !deco.length) return;
    dress();
    if (warded()) return;
    RR.FX?.ring?.(scene, s.x, by - 14, { r0: 6, r1: 70, color, ms: 700 });
    RR.FX?.shake?.(scene, 0.005, 250);
    RR.LegendaryCore?.util.burst(scene, s.x, by - 14, 'fx/blue_ember', { count: 24, speed: 80, life: 800, tint: color });
    RR.worldMessage(scene, s.x, by - 34, 'The ward is broken', '#e8d8b0');
  };
  const onTrial = (e) => { if (e?.id === id) unseal(); };
  const onBoss = (e) => { if (bossCh && e?.killed && e.enemy?.scene === scene) scene.time.delayedCall(0, unseal); };
  RR.bus.on('trial:complete', onTrial);
  RR.bus.on('boss:end', onBoss);
  scene.events.once('shutdown', () => { RR.bus.off('trial:complete', onTrial); RR.bus.off('boss:end', onBoss); });

  RR.Interact.add(scene, altar, {
    label: () => (sealed() ? 'Sealed by a dark ward' : warded() ? RR.Trials.altarLabel(scene, id) : `Take ${RR.ITEMS?.[id]?.name || RR.SWORD_NAMES[id]}`),
    range: 26,
    enabled: () => !taken() && !scene._trials?.enc, // quiet while a trial is being fought
    onUse: () => {
      if (sealed()) { RR.worldMessage(scene, s.x, by - 34, 'Its guardian still lives', '#a3201c'); return; }
      if (warded()) { RR.Trials.useAltar(scene, id); return; }
      // Never empty the altar into a full satchel: the blade would be lost.
      if (RR.Inventory?.room && RR.Inventory.room(id) < 1) { RR.worldMessage(scene, s.x, by - 34, 'Your satchel is full', '#a3201c'); return; }
      RR.takeLegendary(scene, altar, id, color, dress);
    },
  });
  return altar;
};

RR.takeLegendary = (scene, altar, id, color, done) => {
  RR.worldState().legendariesTaken[id] = true;
  RR.Interact.locked = true;
  RR.bus.emit('interact:blur'); // the prompt would otherwise linger (focus is cleared silently on use)
  const cam = scene.cameras.main, p = scene.player, ax = altar.x, ay = altar.y - 16;
  const slow = () => { scene.physics.world.timeScale = 3; };
  const normal = () => { scene.physics.world.timeScale = 1; };
  p.setVelocity?.(0, 0);
  slow();
  // If the scene ends mid-ceremony (death, door), don't leave the game slowed or locked.
  scene.events.once('shutdown', () => { RR.Interact.locked = false; });
  cam.zoomTo(1.8, 700, 'Sine.easeInOut');

  const pillar = RR.Lights.add(scene, { x: ax, y: ay }, { radius: 40, color, intensity: 1, flicker: 'magic' });
  scene.tweens.add({ targets: pillar, radius: 150, duration: 900, ease: 'Quad.out' });
  RR.playOnce(scene, 'fx/level_up_pillar', ax, ay - 8, { scale: 2, fps: 9, depth: altar.y + 40 });
  scene.time.delayedCall(350, () => RR.playOnce(scene, 'fx/level_up_pillar', p.x, p.y - 12, { scale: 1.5, fps: 9, depth: p.y + 40 }));

  // the blade rises from the stone and flies into the bearer's hand
  const blade = scene.add.image(ax, ay, `items/swords/${id}`).setRotation(Math.PI * 0.75).setDepth(altar.y + 50).setScale(1.5);
  scene.tweens.chain({
    targets: blade,
    tweens: [
      { y: ay - 20, duration: 700, ease: 'Sine.out' },
      { x: () => p.x, y: () => p.y - 8, rotation: Math.PI * 2.75, scale: 1, duration: 450, ease: 'Quad.in' },
    ],
    onComplete: () => {
      blade.destroy();
      RR.Lights.flash(scene, 160);
      RR.FX?.shake?.(scene, 0.008, 300);
      RR.LegendaryCore?.util.burst(scene, p.x, p.y - 6, 'fx/blue_ember', { count: 24, speed: 90, life: 700, tint: color });
      done();
      // into the inventory and into the hand
      if (RR.Inventory?.add) {
        RR.Inventory.add(id);
        const idx = (RR.Inventory.grid || []).findIndex((sl) => sl && sl.id === id);
        if (idx >= 0) RR.Inventory.equip?.(idx);
      } else if (RR.LegendaryCore) { RR.LegendaryCore.forced = id; RR.LegendaryCore.sync(scene); }
      RR.bus.emit('legendary:taken', { id });
      scene.time.delayedCall(500, () => {
        normal();
        cam.zoomTo(1, 600, 'Sine.easeInOut');
        scene.tweens.add({ targets: pillar, radius: 0, duration: 800, onComplete: () => pillar.destroy() });
        scene.time.delayedCall(650, () => { RR.Interact.locked = false; RR.legendaryBanner(scene, id, color); });
      });
    },
  });
};

// Big centred title: the sword's name over "Legendary blade claimed".
RR.legendaryBanner = (scene, id, color, sub = 'Legendary blade claimed') => {
  const cx = RR.VIEW_W / 2, cy = 70;
  const name = (RR.ITEMS?.[id]?.name || RR.SWORD_NAMES[id] || id).toUpperCase();
  const css = '#' + color.toString(16).padStart(6, '0');
  const mk = (y, str, font, col, size) => (RR.UIKit?.text ? RR.UIKit.text(scene, cx, y, str, { font, color: col, align: 'center' })
    : scene.add.text(cx, y, str, { fontFamily: 'Georgia, serif', fontSize: size, color: col, stroke: '#07060a', strokeThickness: 3, resolution: 2 }));
  const a = mk(cy, name, 'title', css, '22px'), b = mk(cy + 26, sub, 'body', '#c8a040', '10px');
  const rule = scene.add.rectangle(cx, cy + 20, 140, 1, 0xc8a040);
  [a, b, rule].forEach((o) => { o.setOrigin?.(0.5); o.setScrollFactor(0).setDepth(1e6 + 10).setAlpha(0); });
  scene.tweens.add({ targets: [a, b, rule], alpha: 1, duration: 600, yoyo: true, hold: 2600, onComplete: () => [a, b, rule].forEach((o) => o.destroy()) });
};

// Remember dungeon bosses that died, so their altar unseals (also on later visits).
RR.addWorldPlugin({
  name: 'shrines',
  create(scene) {
    if (!scene.isDungeon) return;
    const onEnd = ({ killed, enemy }) => { if (killed && !enemy?.def?.guardian && scene.sys.isActive()) RR.worldState().bossesKilled[scene.dungeonId] = true; };
    RR.bus.on('boss:end', onEnd);
    scene.events.once('shutdown', () => RR.bus.off('boss:end', onEnd));
  },
});
