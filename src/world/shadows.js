// Soft shadows (ATMOS team). Everything that stands on the ground gets one blob at depth 6.
// - The player and some enemies bring their own `shadow` image: it is adopted (depth, dawn/dusk stretch), never doubled.
// - Other enemies, NPCs and standing props share a small pool of images, so nothing is drawn off-screen.
// - Trees come from scene.foliage.trees (NATURE), or from the map tiles when that is missing.
// - Props are found by texture folder once per scene (see FOLDERS). Set `obj.noShadow = true` to opt out.
//   RR.Shadows.add(scene, {x, y, w, obj?})  a shadow w px wide at the foot point (x, y); it goes away when obj is destroyed.
RR.Shadows = {
  MAX: 140, CELL: 256,
  FOLDERS: /^(props|town|interior|decor|dungeon|keep)\//,
  add(scene, c) {
    const st = scene._shadows;
    if (!st) return null;
    const key = Math.floor(c.x / this.CELL) + ',' + Math.floor(c.y / this.CELL);
    if (!st.grid.has(key)) st.grid.set(key, []);
    st.grid.get(key).push(c);
    return c;
  },
  // Standing props: upright sprites sorted by their foot line. Flat decals and things hung on walls are skipped.
  scan(scene) {
    scene.children.list.forEach((o) => {
      if ((o.type !== 'Image' && o.type !== 'Sprite') || o.noShadow || o.body || o.depth <= 7 || o.depth > 800000 || !this.FOLDERS.test(o.texture?.key || '')) return;
      const foot = o.y + (1 - o.originY) * o.displayHeight, w = o.displayWidth;
      if (Math.abs(foot - o.depth) > 10 || w < 6) return;
      this.add(scene, { x: o.x + (0.5 - o.originX) * w, y: foot - 1, w: w > 44 ? w : w * 0.85, wide: w > 44, obj: o });
    });
    if (scene.foliage?.trees) scene.foliage.trees.forEach((t) => this.add(scene, { x: t.x, y: t.y - 1, w: 24 }));
    else {
      const T = RR.TILE;
      scene.world.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (RR.Terrain?.solidKind(ch) === 'tree') this.add(scene, { x: x * T + 8, y: y * T + T - 2, w: 16 }); }));
    }
  },
};

RR.addWorldPlugin({
  name: 'shadows',
  create(scene) {
    const st = scene._shadows = { grid: new Map(), pool: [], scanned: false };
    for (let i = 0; i < RR.Shadows.MAX; i++) st.pool.push(scene.add.image(0, 0, 'atmos/shadow_soft').setDepth(6).setVisible(false));
  },
  update(scene) {
    const st = scene._shadows;
    if (!st) return;
    if (!st.scanned) { st.scanned = true; RR.Shadows.scan(scene); } // first frame: every plugin has placed its props by now
    const sun = RR.Atmos.isInside(scene) ? { dir: 1, k: 0 } : RR.Atmos.sun();
    const cam = scene.cameras.main, x0 = cam.scrollX - 40, y0 = cam.scrollY - 20, x1 = x0 + RR.VIEW_W + 80, y1 = y0 + RR.VIEW_H + 40;
    const C = RR.Shadows.CELL, long = 1 + 0.8 * sun.k, rot = sun.dir * sun.k * 0.14;
    let n = 0;
    const put = (x, y, w, alpha, wide) => {
      if (n >= st.pool.length || x + w < x0 || x - w > x1 || y < y0 || y > y1) return;
      const s = st.pool[n++], key = wide ? 'atmos/shadow_wide' : 'atmos/shadow_soft';
      if (s.texture.key !== key) s.setTexture(key);
      if (wide) s.setOrigin(0.5, 0.2).setPosition(Math.round(x + sun.dir * sun.k * 5), Math.round(y)).setScale((w + 2) / 64, 1 + sun.k * 0.4).setRotation(0);
      else s.setOrigin(0.5, 0.5).setPosition(Math.round(x + sun.dir * sun.k * w * 0.4), Math.round(y)).setScale((w / 24) * long, Math.max(0.5, Math.min(1.6, w / 22))).setRotation(rot);
      s.setAlpha(alpha).setVisible(true);
    };
    const adopt = (e) => {
      const s = e.shadow;
      if (!s.active) return;
      if (s._w == null) { s._w = s.scaleX; s.setDepth(6); }
      s.setScale(s._w * long, s.scaleY).setRotation(rot);
      s.x = Math.round(e.x + sun.dir * sun.k * s.width * s._w * 0.4);
    };
    const p = scene.player;
    if (p?.active) { if (p.shadow) adopt(p); else put(p.x, p.y + 3, 13, 0.9); }
    scene.enemies?.getChildren().forEach((e) => {
      if (!e.active || e.dead || e.x < x0 - 60 || e.x > x1 + 60 || e.y < y0 - 60 || e.y > y1 + 60) return;
      if (e.shadow) { adopt(e); return; }
      if (!e.visible || e.alpha < 0.2 || !e.body) return;
      put(e.body.center.x, e.body.bottom, Math.max(10, e.body.width * 1.5), Math.min(1, e.alpha));
    });
    (scene.npcs || []).forEach((c) => { if (c.active && c.visible && !c.shadow) put(c.x, c.y + 4, 13, c.alpha); });
    for (let cy = Math.floor(y0 / C); cy <= Math.floor(y1 / C); cy++) for (let cx = Math.floor((x0 - 80) / C); cx <= Math.floor((x1 + 80) / C); cx++) {
      const list = st.grid.get(cx + ',' + cy);
      if (list) for (const c of list) if (!c.obj || (c.obj.active && c.obj.visible)) put(c.x, c.y, c.w, c.obj ? c.obj.alpha : 1, c.wide);
    }
    for (; n < st.pool.length; n++) if (st.pool[n].visible) st.pool[n].setVisible(false);
  },
  shutdown(scene) { scene._shadows = null; },
});
