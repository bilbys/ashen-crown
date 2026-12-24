// RR.Cursed (v1.4): cursed chests, two in the wild ground of each land (RR.Wilds 'cursed'). Black chains and a red glow mark them.
// Breaking the seal (E) shuts you in with three waves. All dead within LIMIT: the chest opens a step richer, with more gold. Too
// late: an ordinary chest. Lose, and it seals itself again.   State: RR.ns('cursed').open {spot id: true}.
//   RR.Cursed.breakSeal(scene, c)  .reset()  scene._cursed = [{spot, img, zone, light}]
(() => {
  const LIMIT = 45000, T = RR.TILE || 16;
  Object.assign(RR.STRIPS, { 'props/chest_cursed': 4 });
  RR.ANIM_FPS['props/chest_cursed'] = 5;
  const C = RR.Cursed = {
    LIMIT,
    S: () => RR.ns('cursed', { open: {} }),
    breakSeal(scene, c) {
      const { spot } = c, tier = RR.regions[spot.region]?.tier || 1;
      if (this.S().open[spot.id] || RR.Ambush.active(scene)) return null;
      const w = RR.Ambush.waves(spot.region, spot.tx), f = RR.Wilds.foes(spot.region);
      const A = RR.Ambush.start(scene, {
        x: spot.x, y: spot.y, r: 96, tier, kind: 'pall', title: 'The chain was keeping something in', timeLimit: LIMIT, waves: [w[0], [...w[0], f[0]], w[1]],
        onDone: ({ won, inTime }) => {
          c.clock?.destroy(); c.clock = null;
          if (!won) { RR.worldMessage(scene, spot.x, spot.y - 26, 'The chains close again', '#c08080'); return; }
          this.S().open[spot.id] = true;
          this.dress(scene, c);
          RR.FX.ring(scene, spot.x, spot.y - 4, { r0: 6, r1: 40, color: inTime ? 0xffc24a : 0xa09080, ms: 420, width: 3 });
          RR.Loot.drop(scene, spot.x, spot.y + 12, 'chest_rich', { tier, bonus: inTime ? 2 : 0 });
          if (inTime) { RR.Loot.drop(scene, spot.x, spot.y + 12, 'gold', { qty: 60 * tier }); RR.Loot.drop(scene, spot.x, spot.y + 12, 'crown_splinter', { qty: 1 }); }
          RR.worldMessage(scene, spot.x, spot.y - 26, inTime ? 'The curse breaks clean' : 'The curse breaks, but it took its share', inTime ? '#ffd890' : '#b8a890');
          RR.Save?.requestSave?.();
        },
      });
      if (A) { c.clock = RR.UIKit.text(scene, spot.x, spot.y + 26, '', { font: 'small', color: 0xff8a7a, align: 'center', fx: 'outline' }).setOrigin(0.5, 1).setDepth(spot.y + 80); c.A = A; }
      return A;
    },
    dress(scene, c) {
      const open = !!this.S().open[c.spot.id];
      c.img.anims?.stop();
      if (open) c.img.setTexture('props/chest_open', 0); else if (scene.anims.exists('props/chest_cursed')) c.img.play('props/chest_cursed');
      c.light?.destroy(); c.light = open ? null : RR.Lights.add(scene, { x: c.spot.x, y: c.spot.y - 4 }, { radius: 46, color: 0xe03a30, intensity: 0.8, flicker: 'magic' });
    },
    reset() { this.S().open = {}; const s = RR.UIKit?.gameScene?.(); s?._cursed?.forEach((c) => this.dress(s, c)); },
  };
  RR.addWorldPlugin({
    name: 'cursed',
    create(scene) {
      scene._cursed = null;
      if (scene.scene.key !== 'World' || RR.EDITOR || !scene.textures.exists('props/chest_cursed')) return;
      const walls = scene.physics.add.staticGroup();
      scene._cursed = RR.Wilds.spots('cursed').map((spot) => {
        const img = scene.add.sprite(spot.x, spot.y + 2, 'props/chest_cursed', 0).setOrigin(0.5, 0.6).setDepth(spot.y + 8), wall = scene.add.zone(spot.x, spot.y + 3, 14, 8);
        scene.physics.add.existing(wall, true); walls.add(wall);
        const c = { spot, img }, zone = scene.add.zone(spot.x, spot.y + 2, T, T);
        zone.active = true;
        RR.Interact.add(scene, zone, { label: 'Break the seal', range: 24, enabled: () => !C.S().open[spot.id] && !RR.Ambush.active(scene), onUse: () => C.breakSeal(scene, c) });
        C.dress(scene, c);
        return c;
      });
      scene.physics.add.collider(scene.player, walls);
    },
    update(scene) { const c = scene._cursed?.find((q) => q.clock); if (c?.A?.active) { const s = Math.ceil((c.A.left ?? 0) / 1000); if (s !== c.shown) { c.shown = s; c.clock.setText(s ? `${s}` : 'too late'); } } },
    shutdown(scene) { scene._cursed = null; },
  });
})();
