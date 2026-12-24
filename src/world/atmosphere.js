// Atmosphere (ATMOS team): colour grade, light pools, cloud shadows and god rays.
//   RR.Atmos.sky(t?)          -> {night, dawn, day, dusk} weights (they add up to 1)
//   RR.Atmos.sun()            -> {dir: -1 | 1, k: 0..1} which way shadows fall and how long they are
//   RR.Atmos.maskKey(scene,r) -> texture of a dithered light hole for a light of radius r (used by lighting.js)
//   RR.Atmos.tinted(scene, key, color) -> key usable with setTint (WebGL) or a coloured copy (Canvas cannot tint)
// A region or dungeon file may set `grade: {gain: [r, g, b], sat}` to replace its tint from TINTS.
// Any light made with RR.Lights.add(scene, {x, y}, {color}) paints a pool on the ground; pass noPool: true to stop it.
RR.Atmos = {
  // what the hour does to the picture: channel gain, saturation, lift (added, 0..255), contrast
  HOURS: {
    night: { gain: [0.88, 0.97, 1.2], sat: 0.68, lift: [1, 3, 10], con: 1.04 },
    dawn: { gain: [1.16, 0.98, 0.98], sat: 0.88, lift: [9, 2, 7], con: 1.0 },
    day: { gain: [1.07, 1.04, 0.99], sat: 0.9, lift: [0, 0, 0], con: 1.06 },
    dusk: { gain: [1.22, 0.96, 0.84], sat: 0.96, lift: [9, 1, 3], con: 1.02 },
    inside: { gain: [1, 1, 1], sat: 0.8, lift: [0, 0, 0], con: 1.03 },
  },
  // region / dungeon tints, multiplied on top
  TINTS: {
    hollowmere: { gain: [1.0, 1.0, 1.0] },
    frostfang: { gain: [0.9, 1.0, 1.15], sat: 0.92 },
    ashen_wood: { gain: [1.12, 1.0, 0.84] },
    weeping_fen: { gain: [0.93, 1.08, 0.88] },
    blackspire: { gain: [1.18, 0.9, 0.86] },
    bone_fields: { gain: [1.06, 1.02, 0.92], sat: 0.85 },
    sunken_coast: { gain: [0.92, 1.02, 1.09] },
    elder_downs: { gain: [0.98, 1.05, 0.97] },
    drowned_crypt: { gain: [0.9, 1.06, 1.02] },
    duskhold_cathedral: { gain: [0.98, 0.95, 1.1] },
    blackspire_keep: { gain: [1.16, 0.92, 0.88] },
  },
  // hour -> phase curve: [t, phase]; between two stops they blend smoothly
  STOPS: [[0, 'night'], [0.19, 'night'], [0.255, 'dawn'], [0.34, 'day'], [0.66, 'day'], [0.745, 'dusk'], [0.815, 'night'], [1, 'night']],
  sky(t = RR.TimeOfDay.t) {
    const S = this.STOPS, out = { night: 0, dawn: 0, day: 0, dusk: 0 };
    let i = 0;
    while (i < S.length - 2 && t > S[i + 1][0]) i++;
    let f = Phaser.Math.Clamp((t - S[i][0]) / (S[i + 1][0] - S[i][0]), 0, 1);
    f = f * f * (3 - 2 * f);
    out[S[i][1]] += 1 - f; out[S[i + 1][1]] += f;
    return out;
  },
  sun() {
    const w = this.sky();
    return { dir: RR.TimeOfDay.t < 0.5 ? -1 : 1, k: Math.max(w.dawn, w.dusk) };
  },
  // The crown is laid to rest: the land is warmer from then on (saved with the world).
  dawnReturned: () => !!(RR.state.flags?.dawn_returned || RR.state.world?.dawnReturned),

  isInside: (scene) => !!(scene.isDungeon || scene.isInterior),
  // The grade the picture is moving towards: [r, g, b, sat, liftR, liftG, liftB, contrast]
  target(scene) {
    const inside = this.isInside(scene), id = scene.currentRegion, v = [0, 0, 0, 0, 0, 0, 0, 0];
    const w = inside ? { inside: 1 } : this.sky();
    Object.entries(w).forEach(([k, a]) => {
      if (!a) return;
      const h = this.HOURS[k];
      [...h.gain, h.sat, ...h.lift, h.con].forEach((n, i) => { v[i] += n * a; });
    });
    const t0 = RR.regions[id]?.grade || RR.dungeons[id]?.grade || this.TINTS[id] || (scene.isInterior ? { gain: [1.06, 1.0, 0.92], sat: 1.1 } : {});
    const t = !inside && !scene.dungeonId && RR.Beacons ? RR.Beacons.warm(id, t0) : t0; // a lit beacon warms its land (v1.4)
    (t.gain || []).forEach((g, i) => { v[i] *= g; });
    v[3] *= t.sat ?? 1;
    if (this.dawnReturned()) { v[0] *= 1.08; v[1] *= 1.03; v[2] *= 0.95; v[3] += 0.14; }
    return v;
  },
  matrix(v) {
    const [r, g, b, s, lr, lg, lb, c] = v, L = [0.299, 0.587, 0.114], gain = [r, g, b], lift = [lr, lg, lb], m = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) m.push((L[j] * (1 - s) + (i === j ? s : 0)) * gain[i] * c);
      m.push(0, lift[i] + 60 * (1 - c));
    }
    return m.concat([0, 0, 0, 1, 0]);
  },

  // ---- textures
  BAYER: [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  // Light holes are drawn on the half-resolution darkness layer. Scaling one dithered PNG would shimmer, so each size gets
  // its own small texture, made once from assets/fx/light_mask.png.
  maskKey(scene, radius) {
    const d = Phaser.Math.Clamp(Math.round(radius / 2) * 2, 8, 160), key = `atmos-mask-${d}`;
    if (scene.textures.exists(key)) return key;
    const tex = scene.textures.createCanvas(key, d, d), ctx = tex.getContext(), N = 7;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(scene.textures.get('fx/light_mask').getSourceImage(), 0, 0, d, d);
    const img = ctx.getImageData(0, 0, d, d), p = img.data;
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
      const i = (y * d + x) * 4, b = (this.BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      p[i] = p[i + 1] = p[i + 2] = 255;
      p[i + 3] = Math.min(255, Math.floor((p[i + 3] / 255) * N + b) / N * 255);
    }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
    return key;
  },
  tinted(scene, key, color) {
    if (scene.game.renderer.type === Phaser.WEBGL) return key;
    const out = `${key}#${color.toString(16)}`;
    if (scene.textures.exists(out)) return out;
    const src = scene.textures.get(key).getSourceImage(), tex = scene.textures.createCanvas(out, src.width, src.height), ctx = tex.getContext();
    ctx.drawImage(src, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
    ctx.fillRect(0, 0, src.width, src.height);
    tex.refresh();
    return out;
  },
  hash(x, y, s = 0) {
    let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },
};
RR.bus.on('story:epilogue', () => { RR.ns('world', { time: 0.3 }).dawnReturned = true; });

RR.addWorldPlugin({
  name: 'atmosphere',
  create(scene) {
    const at = scene.atmos = { v: null, pools: [], rays: [], cells: new Map(), windows: null, shafts: [] };
    at.webgl = scene.game.renderer.type === Phaser.WEBGL;
    const ADD = Phaser.BlendModes.ADD;
    for (let i = 0; i < 18; i++) at.pools.push(scene.add.image(0, 0, 'atmos/pool_m').setDepth(5.5).setBlendMode(ADD).setVisible(false));
    // plain multiply wash: Canvas, and WebGL on Low FX
    at.wash = scene.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0xffffff, 1).setOrigin(0).setScrollFactor(0).setDepth(899001).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
    if (scene.scene.key === 'World') {
      at.clouds = scene.add.tileSprite(0, 0, RR.VIEW_W, RR.VIEW_H, 'atmos/cloud_shadow').setOrigin(0).setScrollFactor(0).setDepth(899000).setTileScale(2).setAlpha(0).setVisible(false);
    }
    if (at.webgl) for (let i = 0; i < 8; i++) at.rays.push(scene.add.image(0, 0, 'atmos/god_ray').setDepth(899010).setBlendMode(ADD).setVisible(false));
    if (scene.isDungeon) { // openings: the stairs up, and stained windows
      const rows = scene.world.rows, T = RR.TILE;
      scene.world.spawns.filter((s) => s.type === 'dungeon_exit').forEach((s) => at.shafts.push({ x: s.x, y: s.y + 10, color: 0xd8c8a0, a: 0.3 }));
      if (RR.dungeons[scene.dungeonId]?.windows) rows.forEach((row, y) => [...row].forEach((ch, x) => {
        const below = (rows[y + 1] || '')[x];
        if (ch === '&' && below && !RR.LEGEND[below]?.solid && x % 4 === 1) at.shafts.push({ x: x * T + 8, y: y * T + 60, color: 0x7a8aff, a: 0.2, half: true });
      }));
    }
  },

  update(scene, time, delta) {
    const at = scene.atmos;
    if (!at) return;
    const A = RR.Atmos, low = RR.lowFx(), cam = scene.cameras.main, vx = cam.scrollX, vy = cam.scrollY;
    const inside = A.isInside(scene), sky = inside ? null : A.sky(), wx = RR.Weather?.cur || {};

    // ---- colour grade
    const want = A.target(scene);
    if (!at.v) at.v = want;
    else { const k = 1 - Math.exp(-Math.min(delta, 100) / 1400); for (let i = 0; i < 8; i++) at.v[i] += (want[i] - at.v[i]) * k; }
    const full = at.webgl && !low;
    if (full && !scene.grade) {
      const fx = cam.postFX;
      scene.vignette = fx.addVignette(0.5, 0.5, 0.9, 0.3);
      scene.grade = fx.addColorMatrix();
    }
    if (scene.grade) { scene.grade.active = full; scene.vignette.active = full; }
    if (full) scene.grade.set(A.matrix(at.v));
    at.wash.setVisible(!full);
    if (!full) {
      const top = Math.max(at.v[0], at.v[1], at.v[2]), c = [0, 1, 2].map((i) => Math.round(255 * at.v[i] / top));
      at.wash.setFillStyle(Phaser.Display.Color.GetColor(c[0], c[1], c[2]), 1);
    }

    // ---- light pools on the ground
    const dark = scene.isInterior ? 0.7 : scene._darkA ?? 0.5;
    let n = 0;
    const pool = (x, y, r, color, a) => {
      if (n >= at.pools.length || x + r < vx || x - r > vx + RR.VIEW_W || y + r < vy || y - r > vy + RR.VIEW_H) return;
      const img = at.pools[n++], size = r < 36 ? 's' : r < 66 ? 'm' : 'l';
      const key = A.tinted(scene, `atmos/pool_${size}`, color);
      if (img.texture.key !== key) img.setTexture(key);
      img.setPosition(Math.round(x), Math.round(y)).setAlpha(Phaser.Math.Clamp(a, 0, 0.6)).setVisible(true);
      if (at.webgl) img.setTint(color);
    };
    const strength = 0.08 + dark * 0.42;
    RR.Lights.list(scene).forEach((l) => {
      const t = l.target;
      if (l.dead || l.color == null || l.noPool || !t || t.scene || t.active === false) return; // moving lights keep their glow
      const f = l.flicker === 'fire' ? 0.94 + 0.06 * Math.sin(time * 0.011 + l.seed) + 0.04 * Math.sin(time * 0.027 + l.seed * 3)
        : l.flicker ? 0.92 + 0.08 * Math.sin(time * 0.0028 + l.seed) : 1;
      pool(t.x + (l.ox || 0), t.y + (l.oy || 0) + 8, l.radius, l.color, strength * l.intensity * f);
    });
    if (scene.scene.key === 'World') { // lit windows spill onto the street after dark
      if (!at.windows) {
        at.windows = scene.children.list.filter((o) => o.type === 'Image' && /^town\//.test(o.texture?.key || '') && o.width >= 56)
        .map((o) => ({ x: o.x + (0.5 - o.originX) * o.displayWidth, y: o.y + 8 }));
        at.windows.forEach((w) => RR.Lights.add(scene, { x: w.x, y: w.y - 10 }, { radius: 48, intensity: 0.6 }));
      }
      const a = 0.26 * Math.max(0, 1 - sky.day * 1.3);
      if (a > 0.01) at.windows.forEach((w) => pool(w.x, w.y, 50, 0xff9a4a, a));
    }
    for (; n < at.pools.length; n++) if (at.pools[n].visible) at.pools[n].setVisible(false);

    // ---- cloud shadows
    if (at.clouds) {
      const a = low ? 0 : 0.3 * (sky.day + 0.4 * (sky.dawn + sky.dusk)) * (1 - Math.min(1, (wx.gloom || 0) * 4));
      at.clouds.setVisible(a > 0.01);
      if (a > 0.01) {
        at.clouds.setAlpha(a);
        at.clouds.tilePositionX = Math.round(vx / 2 - time * 0.0045);
        at.clouds.tilePositionY = Math.round(vy / 2 - time * 0.0016);
      }
    }

    // ---- god rays (WebGL only)
    let k = 0;
    const ray = (x, y, color, a, flip, half) => {
      if (k >= at.rays.length || a < 0.012) return;
      at.rays[k++].setOrigin(flip ? 0.69 : 0.31, 0.9).setPosition(Math.round(x), Math.round(y)).setFlipX(flip).setTint(color).setAlpha(a).setScale(half ? 0.5 : 1).setVisible(true);
    };
    if (at.rays.length && !low) {
      if (scene.isDungeon) {
        at.shafts.forEach((s, i) => {
          if (s.x < vx - 70 || s.x > vx + RR.VIEW_W + 70 || s.y < vy - 20 || s.y > vy + RR.VIEW_H + 170) return;
          ray(s.x, s.y, s.color, s.a * (0.85 + 0.15 * Math.sin(time * 0.0007 + i)), false, s.half);
        });
      } else if (!inside) {
        const w = Math.max(sky.dawn, sky.dusk) * (1 - Math.min(1, (wx.rain || 0) * 1.5));
        if (w > 0.05) {
          const CW = 104, CH = 88, color = sky.dawn > sky.dusk ? 0xffd8a8 : 0xff9a58;
          for (let cy = Math.floor(vy / CH); cy <= Math.floor((vy + RR.VIEW_H + 150) / CH); cy++) {
            for (let cx = Math.floor((vx - 60) / CW); cx <= Math.floor((vx + RR.VIEW_W + 60) / CW); cx++) {
              const c = this.cell(scene, at, cx, cy, CW, CH);
              if (c.h > 0.6) continue;
              const media = c.trees >= 2 ? 1 : Math.min(1, (wx.fog || 0) * 1.4);
              ray(c.x, c.y, color, 0.26 * w * media * (0.6 + 0.4 * Math.sin(time * 0.0005 + c.h * 20)), sky.dusk > sky.dawn);
            }
          }
        }
      }
    }
    for (; k < at.rays.length; k++) if (at.rays[k].visible) at.rays[k].setVisible(false);
  },

  // A fixed spot per patch of ground, and how many trees stand around it.
  cell(scene, at, cx, cy, CW, CH) {
    const key = cx + ',' + cy;
    let c = at.cells.get(key);
    if (c) return c;
    const H = RR.Atmos.hash, T = RR.TILE;
    c = { h: H(cx, cy, 5), x: (cx + 0.2 + 0.6 * H(cx, cy, 6)) * CW, y: (cy + 0.2 + 0.6 * H(cx, cy, 7)) * CH, trees: 0 };
    const tx = Math.floor(c.x / T), ty = Math.floor(c.y / T);
    for (let y = ty - 3; y <= ty + 3; y++) for (let x = tx - 3; x <= tx + 3; x++) {
      if (/tree|pine/.test(RR.LEGEND[(scene.world.rows[y] || '')[x]]?.tile || '')) c.trees++;
    }
    at.cells.set(key, c);
    return c;
  },
  shutdown(scene) { scene.atmos = null; scene.grade = null; scene.vignette = null; },
});
