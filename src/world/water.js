// Water (NATURE): animated surfaces with foam that follows the coast, depth shading, reflections and wading rings.
// Purely visual: one extra tilemap layer (depth 0.6) over the water and ice tiles. Its tiles are painted once, pixel by
// pixel, from assets/nature/water/*.png into one texture per animation frame; animating = swapping that texture.
// WebGL: wobbling reflections of the player, NPCs, enemies and coloured lights (depth 0.7). Canvas: still, flat reflections.
// Low FX: one still frame and no reflections.
RR.Water = {
  FRAMES: 6, FRAME_MS: 210, COLS: 32,
  KINDS: ['sea', 'surf', 'lake', 'fen', 'cinder', 'blight', 'ice'], // band order in depth.png and foam.png
  TILE_KIND: { sea: 'sea', surf: 'surf', water: 'lake', bog: 'fen', ice: 'ice' },
  REGION_KIND: { ashen_wood: { water: 'cinder' }, blackspire: { bog: 'blight', water: 'blight' }, drowned_crypt: { water: 'fen' }, blackspire_keep: { water: 'blight' } },
  WADE: new Set(['surf', 'flooded_floor']),
  // ground that stays square at the water's edge; any other land gets a ragged bank
  HARD: /^(path|cobble|floor|wall|roof|door|keep_wall|crypt_|pillar|carpet|pew|flooded_floor|in_|missing|ledge)/,
  cache: {},

  low: () => RR.LOW_FX || !!RR.Settings?.get?.().lowFx,
  tileAt(scene, tx, ty) { return RR.LEGEND[(scene.world.rows[ty] || '')[tx]]?.tile; },
  kindAt(scene, tx, ty) {
    const tile = this.tileAt(scene, tx, ty), k = this.TILE_KIND[tile];
    if (!k) return null;
    const id = scene.isDungeon ? scene.dungeonId : RR.regionAt(tx * RR.TILE, ty * RR.TILE);
    return this.REGION_KIND[id]?.[tile] || k;
  },
  // does this point show a reflection (water, ice, or the flooded crypt floor)?
  shiny(scene, px, py) { const t = this.tileAt(scene, Math.floor(px / RR.TILE), Math.floor(py / RR.TILE)); return !!this.TILE_KIND[t] || t === 'flooded_floor'; },

  hash(x, y, s) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 7, 1440662683);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },
  noise(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = this.hash;
    const a = h(ix, iy, s), b = h(ix + 1, iy, s), c = h(ix, iy + 1, s), d = h(ix + 1, iy + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  },
  pixels(src) {
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, 0);
    return { w: src.width, h: src.height, d: g.getImageData(0, 0, src.width, src.height).data };
  },

  // -> { data: tile indexes (-1 = none), keys: one texture key per finished frame, paint: adds the next frame (null when all
  // are done) }, or null when there is nothing to draw. Only the first frame is painted here; update() paints the others.
  // Kept per map, so coming back to the overworld costs nothing.
  bake(scene) {
    const T = RR.TILE, { rows, width: W, height: H, layer } = scene.world, K = this.KINDS;
    const id = scene.scene.key + (scene.dungeonId || scene.interiorId || ''), nf = this.low() ? 1 : this.FRAMES;
    const text = rows.join('\n'), old = this.cache[id];
    if (old && old.text === text && old.nf >= nf) return old.keys ? old : null;
    const done = (o) => { this.cache[id] = { text, nf, ...o }; return o.keys ? this.cache[id] : null; };

    // mist (v1.4) lies over the sea: no water is drawn there, and it makes no shore
    const kind = rows.map((_, y) => Array.from({ length: W }, (_v, x) => this.kindAt(scene, x, y) || (rows[y][x] === 'Ɱ' ? 'mist' : null)));
    const body = (k) => (k === 'surf' || k === 'mist' ? 'sea' : k);
    const used = new Set(kind.flat().filter((k) => k && k !== 'mist')), sheets = {};
    if (used.has('sea')) used.add('surf');
    for (const k of used) if (scene.textures.exists(`nature/water/${k}`)) sheets[k] = this.pixels(scene.textures.get(`nature/water/${k}`).getSourceImage());
    if (!used.size || [...used].some((k) => !sheets[k]) || !scene.textures.exists('nature/water/depth') || !scene.textures.exists('nature/water/foam')) return done({ keys: null });
    const depth = this.pixels(scene.textures.get('nature/water/depth').getSourceImage()), foam = this.pixels(scene.textures.get('nature/water/foam').getSourceImage());
    const dBand = depth.h / K.length, fRow = foam.h / (K.length * this.FRAMES);

    // one atlas cell per shore tile; open water repeats every 4x4 tiles
    // Only a tile close enough to change a pixel makes a cell its own: beyond the depth and foam ramps all water looks the same.
    const R = 3, data = [], jobs = [], seen = new Map();
    const gapTo = (dx, dy) => Math.hypot(Math.max(0, Math.abs(dx) - 1) * T, Math.max(0, Math.abs(dy) - 1) * T), reachLand = Math.max(depth.w + 2, foam.w + 1) + 6, reachSurf = Math.max(20, depth.w - 14);
    for (let y = 0; y < H; y++) {
      const line = [];
      data.push(line);
      for (let x = 0; x < W; x++) {
        const k = kind[y][x];
        if (!k || k === 'mist') { line.push(-1); continue; }
        const land = [], surf = [];
        for (let yy = Math.max(0, y - R); yy <= Math.min(H - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(W - 1, x + R); xx++) {
          const o = kind[yy][xx], gap = gapTo(xx - x, yy - y);
          if (body(o) !== body(k)) { if (gap < reachLand) land.push([xx, yy, !this.HARD.test(this.tileAt(scene, xx, yy) || 'missing')]); } else if (k === 'sea' && o === 'surf' && gap < reachSurf) surf.push([xx, yy]);
        }
        const key = land.length || surf.length ? `${x},${y}` : `${k}:${x & 3}:${y & 3}`;
        if (!seen.has(key)) { seen.set(key, jobs.length); jobs.push({ x, y, k, land, surf }); }
        line.push(seen.get(key));
      }
    }

    const aw = this.COLS * T, ah = Math.ceil(jobs.length / this.COLS) * T;
    // worked out once per pixel: the bank's colours, and which sheet / depth column / foam column the water uses (255 = none)
    const bank = new Uint8ClampedArray(aw * ah * 4), surface = new Uint8Array(aw * ah).fill(255), tint = new Uint8Array(aw * ah), edge = new Uint8Array(aw * ah), edgeKind = new Uint8Array(aw * ah);
    const tiles = new Map(); // tileset image -> pixels, to continue the neighbouring ground over the bank
    const groundPixel = (tx, ty, px, py) => {
      const t = layer.getTileAt(tx, ty), set = t?.tileset, at = set?.getTileTextureCoordinates(t.index);
      if (!at) return null;
      const img = set.image.getSourceImage();
      if (!tiles.has(img)) tiles.set(img, this.pixels(img));
      const s = tiles.get(img), o = ((at.y + (py & 15)) * s.w + at.x + (px & 15)) * 4;
      return s.d[o + 3] > 200 ? [s.d[o], s.d[o + 1], s.d[o + 2]] : null;
    };
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const near = (list, px, py) => { // distance from a pixel centre to the nearest tile of a list, and that tile
      let best = 1e9, hit = null;
      for (const c of list) {
        const l = c[0] * T, t = c[1] * T, dx = px < l ? l - px : px > l + T ? px - l - T : 0, dy = py < t ? t - py : py > t + T ? py - t - T : 0, d = dx * dx + dy * dy;
        if (d < best) { best = d; hit = c; }
      }
      return [Math.sqrt(best), hit];
    };
    // Only the tiles that can be nearest to some pixel of this one (same result, far fewer distances to take).
    const closest = (list, j) => {
      const gap = (d) => Math.max(0, Math.abs(d) - 1) * T, far = (d) => (d ? Math.abs(d) * T : 0);
      let reach = 1e9;
      for (const c of list) reach = Math.min(reach, far(c[0] - j.x) ** 2 + far(c[1] - j.y) ** 2);
      return list.filter((c) => gap(c[0] - j.x) ** 2 + gap(c[1] - j.y) ** 2 <= reach);
    };
    jobs.forEach((j, n) => {
      const ax = (n % this.COLS) * T, ay = Math.floor(n / this.COLS) * T, shore = j.land.length > 0 || j.surf.length > 0;
      const land = closest(j.land, j), surf = closest(j.surf, j);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const wx = j.x * T + x, wy = j.y * T + y, o = (ay + y) * aw + ax + x;
        const n1 = shore ? this.noise(wx / 6, wy / 6, 1) : 0.5, n2 = shore ? this.noise(wx / 9, wy / 9, 2) : 0.5;
        const ds = surf.length ? near(surf, wx + 0.5, wy + 0.5)[0] : 99;
        let [dl, hit] = land.length ? near(land, wx + 0.5, wy + 0.5) : [99, null];
        if (hit && hit[2]) dl -= n1 * 5.5 - 0.5;
        if (dl < 0) { // the bank reaches into the water tile
          const g = groundPixel(hit[0], hit[1], wx, wy);
          if (g) {
            const lip = hit[1] < j.y && dl > -1.6 ? 0.5 : dl > -1 ? 0.75 : 1; // a dark edge, deeper where the bank faces the viewer
            for (let i = 0; i < 3; i++) bank[o * 4 + i] = g[i] * lip;
            bank[o * 4 + 3] = 255;
            continue;
          }
          dl = 0;
        }
        const k = j.k === 'sea' && ds < n1 * 6 ? 'surf' : j.k, ki = K.indexOf(k);
        const b = BAYER[(wy & 3) * 4 + (wx & 3)] / 16 - 0.5;
        const dc = Math.max(0, Math.min(depth.w - 1, Math.floor(Math.min(dl, ds + 16) + b * 4)));
        let fc = Math.max(0, Math.floor(dl + (n2 - 0.5) * 2)), fk = ki;
        if (fc > 5 && n2 > 0.6) fc = -1; // the outer lines break up
        if (j.k === 'sea' && dl > 14 && ds < 20) { fc = n2 > 0.62 ? -1 : Math.floor(ds - n1 * 6 + 1); fk = 0; } // breakers where the shallows end
        surface[o] = ki; tint[o] = dc; edge[o] = fc >= 0 && fc < foam.w ? fc : 255; edgeKind[o] = fk;
      }
    });

    const byKind = K.map((k) => sheets[k]), keys = [];
    let work = null; // the frame being painted
    const cell = (n, j, f, d, D, F) => {
      const ax = (n % this.COLS) * T, ay = Math.floor(n / this.COLS) * T;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const i = (ay + y) * aw + ax + x, ki = surface[i];
        if (ki === 255) continue;
        const sheet = byKind[ki], so = (((j.y * T + y) & 63) * sheet.w + (f * 64) % sheet.w + ((j.x * T + x) & 63)) * 4;
        let r = sheet.d[so], g = sheet.d[so + 1], b = sheet.d[so + 2];
        let q = (Math.floor((ki + 0.5) * dBand) * depth.w + tint[i]) * 4, a = D[q + 3] / 255;
        r += (D[q] - r) * a; g += (D[q + 1] - g) * a; b += (D[q + 2] - b) * a;
        if (edge[i] !== 255) {
          q = (Math.floor((edgeKind[i] * this.FRAMES + f + 0.5) * fRow) * foam.w + edge[i]) * 4; a = F[q + 3] / 255;
          r += (F[q] - r) * a; g += (F[q + 1] - g) * a; b += (F[q + 2] - b) * a;
        }
        d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
      }
    };
    const paint = (sc, budget = Infinity) => { // ms it may take now; call it again until `paint` is null
      work = work || { d: new Uint8ClampedArray(bank), n: 0 };
      const f = keys.length, d = work.d, D = depth.d, F = foam.d, end = performance.now() + budget;
      for (; work.n < jobs.length; work.n++) {
        const n = work.n, j = jobs[n];
        if ((n & 7) === 7 && performance.now() > end) { work.n++; cell(n, j, f, d, D, F); return; }
        cell(n, j, f, d, D, F);
      }
      work = null;
      const key = `nature_water_${id}_${f}`;
      if (sc.textures.exists(key)) sc.textures.remove(key);
      const tex = sc.textures.createCanvas(key, aw, ah);
      tex.getContext().putImageData(new ImageData(d, aw, ah), 0, 0);
      tex.refresh();
      keys.push(key);
      if (keys.length === nf) this.cache[id].paint = null; // frees the working arrays
    };
    const baked = done({ data, keys: [], paint });
    baked.keys = keys;
    paint(scene);
    return baked;
  },

  ring(scene, w, x, y) {
    if (!scene.anims.exists('nature/ring')) return;
    let r = w.rings.find((s) => !s.visible);
    if (!r) {
      if (w.rings.length >= 12) return;
      r = scene.add.sprite(0, 0, 'nature/ring', 0).setDepth(0.8);
      r.on('animationcomplete', () => r.setVisible(false));
      w.rings.push(r);
    }
    r.setPosition(Math.round(x), Math.round(y)).setVisible(true).play({ key: 'nature/ring', repeat: 0 });
  },

  // Mirrors a sprite below its feet in 2 px slices: each slice only shows where there is water, and wobbles on its own.
  reflect(scene, w, e, time, gl) {
    if (!e.visible || !e.frame || e.alpha < 0.2) return;
    const foot = Math.round(e.y + e.displayHeight * (1 - e.originY)), x = Math.round(e.x);
    if (!this.shiny(scene, x, foot + 1) && !this.shiny(scene, x, foot + 12)) return;
    const fw = e.frame.width, fh = e.frame.height, sy = Math.abs(e.scaleY), step = 2;
    for (let s = 0; s * step < fh && w.used < 90; s++) {
      const y = foot + s * step * sy;
      if (!this.shiny(scene, x, y + 1) || !this.shiny(scene, x, y - 3)) continue; // not on the bank either
      const img = w.slices[w.used] || (w.slices[w.used] = scene.add.image(0, 0, e.texture.key).setDepth(0.7));
      w.used++;
      const wob = gl ? Math.round(Math.sin(time * 0.005 + s * 1.2) * (0.6 + s * 0.12)) : 0;
      img.setTexture(e.texture.key, e.frame.name).setCrop(0, fh - (s + 1) * step, fw, step).setOrigin(e.originX, 1).setScale(e.scaleX, -sy).setFlipX(e.flipX)
        .setPosition(x + wob, foot).setAlpha((gl ? 0.46 : 0.26) * (1 - s * step / fh * 0.6)).setVisible(true);
      if (gl) img.setTint(0x9ab8cc);
    }
  },

  reflectLights(scene, w, time) {
    const cam = scene.cameras.main;
    for (const l of RR.Lights?.list?.(scene) || []) {
      if (w.streaksUsed >= 10) break;
      const t = l.target;
      if (l.dead || l.color == null || !t || t.active === false || t === scene.player) continue;
      const x = t.x + (l.ox || 0), y = t.y;
      if (x < cam.scrollX - 10 || x > cam.scrollX + RR.VIEW_W + 10 || y < cam.scrollY - 50 || y > cam.scrollY + RR.VIEW_H) continue;
      let y0 = -1;
      for (let d = 6; d <= 46; d += 8) if (this.shiny(scene, x, y + d)) { y0 = Math.ceil((y + d - 7) / 8) * 8; break; }
      if (y0 < 0) continue;
      const s = w.streaks[w.streaksUsed] || (w.streaks[w.streaksUsed] = scene.add.image(0, 0, 'nature/light_streak').setOrigin(0.5, 0).setDepth(0.7).setBlendMode(Phaser.BlendModes.ADD));
      w.streaksUsed++;
      s.setCrop(0, 0, 12, this.shiny(scene, x, y0 + 26) ? 24 : 12).setPosition(x + Math.round(Math.sin(time * 0.004 + x)), y0 + 3)
        .setScale(1 + Math.sin(time * 0.007 + y) * 0.2, 1).setTint(l.color).setAlpha(0.5 * Math.min(1, l.intensity ?? 1)).setVisible(true);
    }
  },
};
RR.ANIM_FPS['nature/ring'] = 9;

RR.addWorldPlugin({
  name: 'water',
  create(scene) {
    scene.water = null;
    if (!scene.world?.rows || !scene.world.layer) return;
    const A = RR.Water;
    if (!scene.world.rows.some((r) => [...r].some((ch) => { const t = RR.LEGEND[ch]?.tile; return A.TILE_KIND[t] || t === 'flooded_floor'; }))) return;
    const w = scene.water = { frame: 0, next: 0, rings: [], slices: [], used: 0, streaks: [], streaksUsed: 0, steps: new Map() };
    const baked = A.bake(scene);
    if (!baked) return;
    w.baked = baked;
    w.keys = baked.keys;
    const map = scene.make.tilemap({ data: baked.data, tileWidth: RR.TILE, tileHeight: RR.TILE });
    w.set = map.addTilesetImage('nature_water', baked.keys[0], RR.TILE, RR.TILE, 0, 0);
    w.layer = map.createLayer(0, w.set, 0, 0).setDepth(0.6);
  },
  update(scene, time) {
    const w = scene.water, A = RR.Water;
    if (!w) return;
    const low = A.low(), cam = scene.cameras.main, p = scene.player, gl = scene.game.renderer.type === Phaser.WEBGL;
    if (w.baked?.paint && !low) w.baked.paint(scene, 3); // the other animation frames, a few ms per tick; the water stands still until they are done
    else if (w.set && !low && w.keys.length > 1 && time > w.next) {
      w.next = time + A.FRAME_MS;
      w.frame = (w.frame + 1) % w.keys.length;
      w.set.setImage(scene.textures.get(w.keys[w.frame]));
    }
    const actors = [p];
    const inView = (e) => e && e.active && e.x > cam.scrollX - 16 && e.x < cam.scrollX + RR.VIEW_W + 16 && e.y > cam.scrollY - 40 && e.y < cam.scrollY + RR.VIEW_H + 8;
    scene.enemies?.getChildren().forEach((e) => { if (inView(e)) actors.push(e); });
    (scene.npcs || []).forEach((n) => { if (inView(n) && n.frame) actors.push(n); });

    // rings around feet in walkable shallows: one per stride, and a slow one while the player stands still
    for (const e of actors) {
      if (!A.WADE.has(A.tileAt(scene, Math.floor(e.x / RR.TILE), Math.floor((e.y + 3) / RR.TILE)))) continue;
      let s = w.steps.get(e);
      if (!s) { s = { x: e.x, y: e.y, t: 0 }; w.steps.set(e, s); e.once('destroy', () => w.steps.delete(e)); }
      const moved = Math.abs(e.x - s.x) + Math.abs(e.y - s.y);
      if ((moved > (low ? 18 : 10) && time - s.t > 130) || (e === p && time - s.t > 1100)) { s.x = e.x; s.y = e.y; s.t = time; A.ring(scene, w, e.x, e.y + 3); }
    }

    const hadSlices = w.used, hadStreaks = w.streaksUsed;
    w.used = w.streaksUsed = 0;
    if (!low) {
      for (const e of actors) A.reflect(scene, w, e, time, gl);
      if (gl && scene.textures.exists('nature/light_streak')) A.reflectLights(scene, w, time);
    }
    for (let i = w.used; i < hadSlices; i++) w.slices[i].setVisible(false);
    for (let i = w.streaksUsed; i < hadStreaks; i++) w.streaks[i].setVisible(false);
  },
  shutdown(scene) { scene.water = null; },
});
