// Camera culling (v1.3 optimisation). Phaser draws every visible image each frame, on screen or not, and the open world
// holds about 2000 of them (props of every land, shadows, sleeping foes, nodes, glows). Five times a second this
// hides from the main camera what lies well outside its view, through the camera filter (the `visible` flag and
// all game logic stay untouched, so nothing that shows or hides things itself is disturbed).
// Only plain Images and Sprites in world space are culled; containers, particles, text, graphics and the HUD are not.
// RR.Cull.off = true turns it off (admin, tests); scene.cull = {n, hidden} for checks.
RR.Cull = { off: false, MARGIN: 96, EVERY: 200 };
RR.addWorldPlugin({
  name: 'cull',
  create(scene) { scene.cull = { at: 0, n: 0, hidden: 0, x: NaN, y: NaN }; },
  update(scene, time) {
    const C = scene.cull, cam = scene.cameras?.main;
    if (!C || !cam) return;
    const v = cam.worldView, moved = Math.abs(v.x - C.x) + Math.abs(v.y - C.y);
    if (time - C.at < RR.Cull.EVERY && moved < 48 && !RR.Cull.off === C.on) return;
    C.at = time; C.x = v.x; C.y = v.y; C.on = !RR.Cull.off;
    const id = cam.id, M = RR.Cull.MARGIN, x0 = v.x - M, y0 = v.y - M, x1 = v.right + M, y1 = v.bottom + M, list = scene.children.list;
    let n = 0, hidden = 0;
    for (let i = 0; i < list.length; i++) {
      const o = list[i], t = o.type;
      if (t !== 'Image' && t !== 'Sprite' && !o.anims) continue;
      if (o.scrollFactorX !== 1 || o.scrollFactorY !== 1 || o.noCull) continue;
      if (o._cf0 === undefined) o._cf0 = o.cameraFilter & id; // already kept from this camera on purpose: leave it so
      if (o._cf0) continue;
      n++;
      const w = o.displayWidth || 0, h = o.displayHeight || 0, l = o.x - w * o.originX, tp = o.y - h * o.originY;
      const out = C.on && (l > x1 || l + w < x0 || tp > y1 || tp + h < y0);
      if (out) { o.cameraFilter |= id; hidden++; } else o.cameraFilter &= ~id;
    }
    C.n = n; C.hidden = hidden;
  },
});
