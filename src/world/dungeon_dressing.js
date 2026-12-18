// Depths (DEPTHS team): walls, floors and dressing of dungeons and interiors. Purely visual: the map, its tiles and
// all collision stay as they are.
//
// Everything static is painted once, when the scene starts, into a few canvas textures:
//   ground (0.55)     dungeon floors, carpets, shallow water, worn paths, channels, contact shadows, light from windows
//   walls (0.95)      wall tops with lit rims, tall front faces, and what hangs on them; in interiors: trim and floor wear
//   atlas             the pieces that need their own image: wall lips (y + 300, they fade while the player is behind
//                     them), fake walls (G) and cracked walls (Q)
// Pillars, pews and bunks are sprites sorted by y.
// Art: assets/dungeon/ (sheet layouts in its README.md). A dungeon without walls.png + floor.png keeps its plain tiles.
RR.Depths = (() => {
  const T = 16;
  // pool: what hangs on the walls. every: share of the free spots used. channels: [x0, y0, x1, y1] tile lines.
  const THEMES = {
    drowned_crypt: {
      pool: ['alcove_crypt', 'roots', 'banner_drowned', 'roots', 'drip_pipe', 'chain', 'sconce', 'roots'], every: 0.6, webs: 0.35, sconce: 0x8ad0b0,
      channels: [[13, 4, 13, 7], [9, 4, 17, 4], [32, 4, 32, 11], [8, 26, 19, 26], [23, 26, 32, 26], [8, 24, 8, 26], [32, 24, 32, 26]],
    },
    duskhold_cathedral: { pool: ['alcove_saint', 'banner_dusk', 'sconce', 'alcove_saint', 'chain', 'banner_dusk'], every: 0.45, webs: 0.6, sconce: 0xffa858, glass: 'window', light: 'glass' },
    blackspire_keep: { pool: ['alcove_knight', 'chain', 'weapons', 'sconce', 'chain', 'weapons'], every: 0.45, webs: 0.25, sconce: 0xff6a3a, glass: 'window_red', light: 'glass_red' },
    // v0.7
    ice_palace: { pool: ['alcove_saint', 'sconce', 'window', 'alcove_saint', 'sconce'], every: 0.35, webs: 0, sconce: 0x88c8ff, glass: 'window', light: 'glass' },
    lava_forge: { pool: ['chain', 'weapons', 'sconce', 'chain', 'weapons'], every: 0.45, webs: 0, sconce: 0xff6a3a },
    endless_crypt: { pool: ['alcove_crypt', 'chain', 'sconce', 'alcove_crypt'], every: 0.45, webs: 0.6, sconce: 0xe0b070 },
    drowned_cathedral: { pool: ['alcove_saint', 'banner_drowned', 'drip_pipe', 'sconce', 'chain'], every: 0.5, webs: 0.1, sconce: 0x8ad0b0, glass: 'window', light: 'glass' },
    uw_shelf: { pool: ['chain', 'chain', 'weapons'], every: 0.3, webs: 0, sconce: 0xff6a3a },
    uw_orchard: { pool: ['alcove_crypt', 'roots', 'chain', 'roots'], every: 0.45, webs: 0.4, sconce: 0xe0a080 },
    uw_sun: { pool: ['alcove_knight', 'chain', 'chain'], every: 0.35, webs: 0, sconce: 0xff5a3a },
    sky_isles: { pool: [], every: 0, webs: 0, sconce: 0xe0ecff },
    occ_pit: { pool: ['chain', 'sconce', 'chain', 'roots'], every: 0.35, webs: 0, sconce: 0x50e040 },
    sky_citadel: { pool: [], every: 0, webs: 0, sconce: 0x8ab0ff },
    sky_throne: { pool: [], every: 0, webs: 0, sconce: 0xe0ecff },
    hollow_throne: { pool: ['alcove_knight', 'chain', 'sconce', 'chain'], every: 0.4, webs: 0.3, sconce: 0x9a8ad0 },
  };
  const MAX_SCONCES = 12;
  const hash = (x, y, s) => RR.Terrain.hash(x, y, s + 200);
  const key = (scene, part) => `depths_${part}_${scene.scene.key}`;
  const img = (scene, k) => (scene.textures.exists(k) ? scene.textures.get(k).getSourceImage() : null);

  const canvas = (scene, part, w, h) => {
    const k = key(scene, part);
    if (scene.textures.exists(k)) scene.textures.remove(k);
    const tex = scene.textures.createCanvas(k, w, h);
    scene._depths.keys.push(k);
    return tex;
  };
  // Small pieces packed left to right into one texture. add(w, h, draw(ctx, x, y)) -> frame name.
  const atlas = (scene, part = 'atlas') => {
    const tex = canvas(scene, part, 512, 512), ctx = tex.getContext();
    let x = 0, y = 0, rowH = 0, n = 0;
    return { key: tex.key, done: () => tex.refresh(), add(w, h, draw) {
      if (x + w > 512) { x = 0; y += rowH + 1; rowH = 0; }
      draw(ctx, x, y);
      tex.add(`p${n}`, 0, x, y, w, h);
      x += w + 1; rowH = Math.max(rowH, h);
      return `p${n++}`;
    } };
  };
  const start = (scene) => (scene._depths = { keys: [], images: [], fade: [], cracked: [], motes: null });
  const place = (scene, x, y, k, frame, depth) => {
    const i = scene.add.image(x, y, k, frame).setOrigin(0).setDepth(depth);
    i.noShadow = true;
    scene._depths.images.push(i);
    return i;
  };
  // An image that turns see-through while the player stands behind it. base: the y where it meets the ground.
  const fading = (scene, i, base) => { scene._depths.fade.push({ i, x0: i.x - i.displayOriginX, y0: i.y - i.displayOriginY, w: i.width, h: i.height, base }); return i; };
  // Wall lips: runs of up to 4 cells that share one image. has(x, y) -> draw this cell's lip; alone(x, y) -> its own image.
  const lips = (scene, A, has, alone, draw, h, X0 = 0, Y0 = 0, X1 = scene.world.width, Y1 = scene.world.height) => {
    const found = [];
    for (let y = Math.max(1, Y0); y < Y1; y++) for (let x = X0; x < X1; x++) {
      if (!has(x, y)) continue;
      let n = 1;
      if (!alone(x, y)) while (n < 4 && x + n < X1 && has(x + n, y) && !alone(x + n, y)) n++;
      const frame = A.add(n * T, h, (ctx, ax, ay) => { for (let k = 0; k < n; k++) draw(ctx, x + k, y, ax + k * T, ay); });
      const i = fading(scene, place(scene, x * T, y * T - h, A.key, frame, y * T + 300), y * T);
      found.push({ x, y, i });
      x += n - 1;
    }
    return found;
  };

  // ================================================================ dungeons
  const dressDungeon = (scene, id, def) => {
    // sheets: one pair for the dungeon, or (def.sheetAt(x, y) -> land id) one pair per biome of a big land (v0.38)
    const sheet = (k) => ({ W: img(scene, `dungeon/${k}/walls`), F: img(scene, `dungeon/${k}/floor`) });
    const base = sheet(id), kinds = {}, C = THEMES[id] || THEMES[def.theme] || THEMES.duskhold_cathedral;
    const S = def.sheetAt ? (x, y) => { const k = def.sheetAt(x, y); if (!kinds[k]) { const q = sheet(k); kinds[k] = q.W && q.F ? q : base; } return kinds[k]; } : () => base;
    if (!def.sheetAt && (!base.W || !base.F)) return;
    const big = !!def.chunked;
    const st = start(scene), { rows, width, height } = scene.world, low = RR.lowFx();
    const at = (x, y) => (rows[y] || '')[x];
    const isWall = (x, y) => { const ch = at(x, y); return ch === undefined || '&tGQ'.includes(ch); };
    // ground kind under a cell: spawns and props take it from their neighbours, as Dungeon.decorate() does
    const kind = (x, y) => {
      const ch = at(x, y);
      if ('@;:~<'.includes(ch)) return ch;
      const l = at(x - 1, y), r = at(x + 1, y);
      return '@;:'.includes(l || '#') ? l : '@;:'.includes(r || '#') ? r : '@';
    };
    // 'lo' / 'hi' = lower and upper half of a front face, 'top' = seen from above
    const part = (x, y) => (!isWall(x, y) ? null : !isWall(x, y + 1) ? 'lo' : !isWall(x, y + 2) ? 'hi' : 'top');
    const baseRow = (x, y) => ({ lo: y, hi: y + 1, top: 1e3 })[part(x, y)] ?? -1;
    const stamp = (ctx, sheet, cx, cy, x, y) => ctx.drawImage(sheet, cx * T, cy * T, T, T, x, y, T, T);

    // ---- the wall art of one cell, drawn at (px, py)
    const wallCell = (ctx, x, y, px, py) => {
      const p = part(x, y), W = S(x, y).W;
      if (p === 'top') {
        stamp(ctx, W, hash(x, y, 1) < 0.16 ? 4 + Math.floor(hash(x, y, 2) * 4) : Math.floor(hash(x, y, 2) * 4), 0, px, py);
        const same = (dx, dy) => part(x + dx, y + dy) === 'top';
        if (!same(1, 0)) stamp(ctx, W, 1, 1, px, py);
        if (!same(-1, 0)) stamp(ctx, W, 3, 1, px, py);
        if (!same(0, 1)) stamp(ctx, W, 2, 1, px, py);
        else {
          if (same(1, 0) && !same(1, 1)) stamp(ctx, W, 5, 1, px, py);
          if (same(-1, 0) && !same(-1, 1)) stamp(ctx, W, 6, 1, px, py);
        }
        return;
      }
      const row = p === 'hi' ? 2 : 3, base = baseRow(x, y);
      stamp(ctx, W, Math.floor(hash(x, base, 3) * 4), row, px, py); // both halves of a face use the same variant
      const l = baseRow(x - 1, y), r = baseRow(x + 1, y);
      if (l < base) stamp(ctx, W, 4, row, px, py); else if (l > base) stamp(ctx, W, 6, row, px, py);
      if (r < base) stamp(ctx, W, 5, row, px, py); else if (r > base) stamp(ctx, W, 7, row, px, py);
    };

    // ---- floors
    const channel = new Set();
    (C.channels || []).forEach(([x0, y0, x1, y1]) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!isWall(x, y) && kind(x, y) === '@' && at(x, y) !== '?') channel.add(x + ',' + y);
    });
    const worn = big ? new Set() : wornPath(rows, isWall);
    const paintGround = (g, X0, Y0, X1, Y1) => { for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      const ch = at(x, y), secret = ch === 'G' || ch === 'Q', F = S(x, y).F;
      if ((isWall(x, y) && !secret) || ch === '<' || ch === 'ѵ' || ch === 'ѫ') continue; // open sky and bridges: src/world/sky.js
      const px = x * T, py = y * T, k = secret ? '@' : kind(x, y), h = hash(x, y, 4), h2 = hash(x, y, 5);
      const floor = () => {
        stamp(g, F, h < 0.84 ? Math.floor(h2 * 4) : h < 0.97 ? 4 + Math.floor(h2 * 3) : 7, 0, px, py);
        if (worn.has(x + ',' + y)) stamp(g, F, Math.floor(h2 * 4), 1, px, py);
      };
      const edges = (row, same) => [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy], i) => { if (!same(x + dx, y + dy)) stamp(g, F, 4 + i, row, px, py); });
      if (k === ':') {
        stamp(g, F, h < 0.8 ? (h2 < 0.7 ? 0 : 1) : h < 0.93 ? 2 : 3, 2, px, py);
        edges(2, (a, b) => !isWall(a, b) && (kind(a, b) === ':' || at(a, b) === '<'));
      } else if (k === ';') {
        stamp(g, F, (x % 2) + (h2 < 0.5 ? 0 : 2), 3, px, py);
        edges(3, (a, b) => isWall(a, b) || ';~<'.includes(kind(a, b)) || channel.has(a + ',' + b));
      } else if (k === '~') stamp(g, F, (x % 2) + (h2 < 0.5 ? 0 : 2), 4, px, py);
      else {
        floor();
        if (channel.has(x + ',' + y)) {
          const joins = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => channel.has(`${x + dx},${y + dy}`) || (!isWall(x + dx, y + dy) && ';~'.includes(kind(x + dx, y + dy))));
          joins.forEach((on, i) => { if (on) stamp(g, F, i, 5, px, py); });
          joins.forEach((on, i) => { if (on) stamp(g, F, 4 + i, 5, px, py); });
        } else if (ch === '@') {
          const d = hash(x, y, 6);
          if (d < 0.012) stamp(g, F, 4, 1, px, py); else if (d < 0.022) stamp(g, F, 5, 1, px, py);
          else if (d < 0.05) stamp(g, F, 6, 1, px, py);
          else if (d < 0.14 && (isWall(x - 1, y) || isWall(x + 1, y) || isWall(x, y - 1))) stamp(g, F, 7, 1, px, py); // rubble gathers along walls
        }
      }
      if (isWall(x, y - 1)) stamp(g, F, 4, 4, px, py);
      if (isWall(x - 1, y)) stamp(g, F, 5, 4, px, py);
      if (isWall(x + 1, y)) stamp(g, F, 6, 4, px, py);
    } };
    const gTex = big ? null : canvas(scene, 'ground', width * T, height * T), g = gTex?.getContext();
    if (!big) paintGround(g, 0, 0, width, height);

    // ---- walls
    const wTex = big ? null : canvas(scene, 'walls', width * T, height * T), w = wTex?.getContext();
    const paintWallCells = (w, X0, Y0, X1, Y1) => { for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      if (isWall(x, y) && at(x, y) !== 'G' && at(x, y) !== 'Q') wallCell(w, x, y, x * T, y * T);
    } };
    if (!big) paintWallCells(w, 0, 0, width, height);

    // ---- what hangs on the walls. Columns used by the dungeon's own decor, torches and secrets stay free.
    const taken = new Set();
    const beam = (k, x, y, gc = g) => { // light from a window, on the floor in front of it
      const s = img(scene, `dungeon/light/${k}`);
      if (!s) return;
      if (!gc) return;
      gc.globalCompositeOperation = 'lighter'; gc.globalAlpha = 0.6;
      gc.drawImage(s, Math.round(x - s.width / 2), y);
      gc.globalCompositeOperation = 'source-over'; gc.globalAlpha = 1;
    };
    (def.decor || []).forEach((d) => {
      const s = img(scene, d.key);
      if (!s || d.flat) return;
      const n = s.width / T / 2;
      for (let x = Math.ceil(d.tx + 0.5 - n - 0.4); x <= d.tx - 0.5 + n + 0.4; x++) taken.add(`${x},${d.ty}`);
      if (d.key.endsWith('rose_window')) beam('rose', (d.tx + 0.5) * T, (d.ty + 1) * T);
    });
    let sconces = 0;
    const paintHangings = (w, g, X0, Y0, X1, Y1) => { for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      if (part(x, y) !== 'lo' || at(x, y) !== '&' || taken.has(`${x},${y}`)) continue;
      const tall = isWall(x, y - 1) && at(x, y - 1) === '&', cx = x * T + 8;
      const below = RR.LEGEND[at(x, y + 1)];
      if (def.windows && C.glass && x % 4 === 1 && below && !below.solid) { // the same columns as the god rays in atmosphere.js
        const s = img(scene, `dungeon/props/${C.glass}`);
        if (!s) continue;
        if (tall) w.drawImage(s, x * T, (y - 1) * T); else w.drawImage(s, 0, 3, T, 13, x * T, y * T + 2, T, 13);
        beam(C.light, cx, (y + 1) * T, g);
        if (!low || x % 8 === 1) RR.Lights.add(scene, { x: cx, y: y * T + 26 }, { radius: 32, color: C.glass === 'window' ? 0x7a8aff : 0xb02828, intensity: 0.6, flicker: 'magic' });
        continue;
      }
      if (!tall) continue;
      const l = baseRow(x - 1, y) > y, r = baseRow(x + 1, y) > y;
      if ((l || r) && hash(x, y, 7) < C.webs) { const s = img(scene, `dungeon/props/cobweb_${l ? 'l' : 'r'}`); if (s) w.drawImage(s, x * T, (y - 1) * T + 2); continue; }
      if (x % 2 || l || r || at(x - 1, y) === 't' || at(x + 1, y) === 't' || hash(x, y, 8) > C.every) continue;
      const name = C.pool[Math.floor(hash(x, y, 9) * C.pool.length)], s = img(scene, `dungeon/props/${name}`);
      if (!s || (name === 'sconce' && sconces >= MAX_SCONCES)) continue;
      w.drawImage(s, x * T, (y - 1) * T);
      if (name === 'sconce') { sconces++; if (!low && !big) RR.Lights.add(scene, { x: cx, y: y * T }, { radius: 34, color: C.sconce, intensity: 0.7, flicker: 'fire' }); }
    } };
    if (!big) {
      paintHangings(w, g, 0, 0, width, height);
      gTex.refresh(); wTex.refresh();
      place(scene, 0, 0, gTex.key, undefined, 0.55);
      place(scene, 0, 0, wTex.key, undefined, 0.95);
    }

    // ---- lips: a wall is taller than its footprint, so its top edge covers the feet of whoever stands behind it
    const A = atlas(scene);
    const lipHas = (x, y) => isWall(x, y) && !isWall(x, y - 1) && at(x, y - 1) !== '<', lipAlone = (x, y) => at(x, y) === 'Q';
    const lipDraw = (ctx, x, y, ax, ay) => {
      const draw = (n) => ctx.drawImage(S(x, y).W, n * T, 4 * T + 8, T, 8, ax, ay, T, 8);
      draw(Math.floor(hash(x, y, 10) * 4));
      if (!isWall(x - 1, y)) draw(4);
      if (!isWall(x + 1, y)) draw(5);
    };
    const found = big ? [] : lips(scene, A, lipHas, lipAlone, lipDraw, 8);

    // ---- secrets: a fake wall is the very same wall art; a cracked one adds its cracks, and leaves a ragged gap
    const cellFrame = (s) => A.add(T, T, (ctx, ax, ay) => wallCell(ctx, s.tx, s.ty, ax, ay));
    (scene._fakeWalls || []).forEach((f) => f.img.setTexture(A.key, cellFrame(f.s)));
    scene.world.spawns.filter((s) => s.ch === 'Q').forEach((s) => {
      const c = (scene._crackedWalls || []).find((q) => q.s === s && !q.broken), through = !isWall(s.tx, s.ty + 1); // through: the gap runs north-south
      const gap = A.add(T, T, (ctx, ax, ay) => (through ? [[6, 4], [7, 4]] : [[2, 5], [3, 5]]).forEach(([cx, cy]) => stamp(ctx, S(s.tx, s.ty).W, cx, cy, ax, ay)));
      const lip = found.find((q) => q.x === s.tx && q.y === s.ty)?.i;
      const open = () => { lip?.setVisible(false); st.fade = st.fade.filter((q) => q.i !== lip); place(scene, s.tx * T, s.ty * T, A.key, gap, 2.9); };
      if (!c) { open(); return; }
      const wall = place(scene, s.tx * T, s.ty * T, A.key, cellFrame(s), 0.96);
      c.cracks.setTexture(A.key, A.add(T, T, (ctx, ax, ay) => stamp(ctx, S(s.tx, s.ty).W, part(s.tx, s.ty) === 'top' ? 1 : 0, 5, ax, ay)));
      st.cracked.push({ x: s.x, y: s.y, open: () => { wall.setVisible(false); open(); } });
    });
    A.done();

    // ---- pillars, pews and bunks
    const frames = (k, n, fw) => { const t = scene.textures.exists(k) && scene.textures.get(k); if (t) for (let i = 0; i < n; i++) if (!t.has(`c${i}`)) t.add(`c${i}`, 0, i * fw, 0, fw, t.getSourceImage().height); return !!t; };
    const pk = `dungeon/${id}/pillar`, bk = `dungeon/${id}/pew`, pillars = frames(pk, 2, T), pews = frames(bk, 4, T);
    const stands = new Set((def.decor || []).filter((d) => !d.flat).map((d) => `${d.tx},${d.ty}`));
    const tile = img(scene, 'tiles/pew');
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const bottom = (y + 1) * T;
      if (ch === '?' && pillars && !stands.has(`${x},${y}`)) {
        const i = place(scene, x * T, bottom - 40, pk, `c${hash(x, y, 11) < 0.7 ? 0 : 1}`, bottom);
        i.noShadow = false;
        fading(scene, i, bottom - 8);
      } else if (ch === '>' && pews) {
        const l = at(x - 1, y) === '>', r = at(x + 1, y) === '>';
        place(scene, x * T, bottom - 24, bk, `c${l && r ? 1 : l ? 2 : r ? 0 : 3}`, bottom - 2);
      } else if (ch === '>' && tile && g) g.drawImage(tile, x * T, y * T);
    }));

    // ---- a big land (def.chunked): painted in chunks round the player as they walk, far chunks let go
    if (big) {
      const CH = 32, loaded = new Map(), M = 96;
      const make = (cx, cy) => {
        const X0 = cx * CH, Y0 = cy * CH, X1 = Math.min(width, X0 + CH), Y1 = Math.min(height, Y0 + CH), tag = `${cx}_${cy}`;
        const gT = canvas(scene, `g_${tag}`, (X1 - X0) * T, (Y1 - Y0) * T), gc = gT.getContext();
        gc.save(); gc.translate(-X0 * T, -Y0 * T); paintGround(gc, X0, Y0, X1, Y1); gc.restore();
        const wT = canvas(scene, `w_${tag}`, (X1 - X0) * T, (Y1 - Y0) * T), wc = wT.getContext();
        wc.save(); wc.translate(-X0 * T, -Y0 * T); paintWallCells(wc, X0, Y0, X1, Y1); paintHangings(wc, null, X0, Y0, X1, Y1); wc.restore();
        gT.refresh(); wT.refresh();
        const LA = atlas(scene, `a_${tag}`), lf = lips(scene, LA, lipHas, lipAlone, lipDraw, 8, X0, Y0, X1, Y1);
        LA.done();
        loaded.set(tag, { keys: [gT.key, wT.key, LA.key], imgs: [place(scene, X0 * T, Y0 * T, gT.key, undefined, 0.55), place(scene, X0 * T, Y0 * T, wT.key, undefined, 0.95), ...lf.map((q) => q.i)] });
      };
      const drop = (tag) => {
        const c = loaded.get(tag), gone = new Set(c.imgs);
        c.imgs.forEach((i) => i.destroy());
        st.images = st.images.filter((i) => !gone.has(i)); st.fade = st.fade.filter((q) => !gone.has(q.i));
        c.keys.forEach((k) => { if (scene.textures.exists(k)) scene.textures.remove(k); });
        st.keys = st.keys.filter((k) => !c.keys.includes(k));
        loaded.delete(tag);
      };
      // all = paint every missing chunk now (the first frame); else one a frame
      st.stream = (all) => {
        const p = scene.player;
        if (!p) return;
        const hw = RR.VIEW_W / 2 + M, hh = RR.VIEW_H / 2 + M, span = CH * T;
        const cx0 = Math.max(0, Math.floor((p.x - hw) / span)), cx1 = Math.floor(Math.min(width * T - 1, p.x + hw) / span);
        const cy0 = Math.max(0, Math.floor((p.y - hh) / span)), cy1 = Math.floor(Math.min(height * T - 1, p.y + hh) / span);
        const want = new Set(), here = `${Math.floor(p.x / span)}_${Math.floor(p.y / span)}`;
        if (!loaded.has(here)) all = true; // a jump (a fire, a fall): paint the view at once
        for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) want.add(`${cx}_${cy}`);
        let made = 0;
        for (const tag of want) if (!loaded.has(tag) && (all || made < 1)) { const [cx, cy] = tag.split('_').map(Number); make(cx, cy); made++; }
        loaded.forEach((c, tag) => { // let go of chunks well out of sight
          const [cx, cy] = tag.split('_').map(Number);
          if (cx < cx0 - 1 || cx > cx1 + 1 || cy < cy0 - 1 || cy > cy1 + 1) drop(tag);
        });
      };
      st.chunks = loaded;
      st.stream(true);
    }
  };

  // Cells along the shortest walk from the stairs to each boss and altar: the floor there is polished by feet.
  const wornPath = (rows, isWall) => {
    const out = new Set(), from = new Map(), queue = [], goals = [];
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '<') { queue.push([x, y]); from.set(x + ',' + y, null); }
      if ('XOIL'.includes(ch)) goals.push(x + ',' + y);
    }));
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const k = `${x + dx},${y + dy}`, ch = (rows[y + dy] || '')[x + dx];
        if (from.has(k) || isWall(x + dx, y + dy) || '?>%~'.includes(ch)) continue;
        from.set(k, x + ',' + y);
        queue.push([x + dx, y + dy]);
      }
    }
    goals.forEach((k) => { for (let c = k; c; c = from.get(c)) { out.add(c); const [x, y] = c.split(',').map(Number); if (hash(x, y, 12) < 0.6) out.add(`${x + 1},${y}`); if (hash(x, y, 13) < 0.3) out.add(`${x},${y + 1}`); } });
    return out;
  };

  // ================================================================ interiors
  const SKY = { day: '#ffeec4', dawn: '#ffc090', dusk: '#ff9a58', night: '#7a98ff' };
  const dressInterior = (scene) => {
    const S = img(scene, 'dungeon/interior/trim');
    if (!S) return;
    const st = start(scene), { rows, width, height, layer } = scene.world, low = RR.lowFx();
    const at = (x, y) => (rows[y] || '')[x];
    const isWall = (x, y) => { const ch = at(x, y); return ch === undefined || 'hn}([])G'.includes(ch); };
    const part = (x, y) => (!isWall(x, y) ? null : !isWall(x, y + 1) ? 'lo' : !isWall(x, y + 2) ? 'hi' : 'top');
    const stone = (x, y) => 'n})G'.includes(at(x, y) || 'n') || (at(x, y) === '(' && rows[0][0] === 'n');
    const stamp = (ctx, cx, cy, x, y) => ctx.drawImage(S, cx * T, cy * T, T, T, x, y, T, T);

    // trim of one wall cell, over its tile
    const trim = (ctx, x, y, px, py) => {
      const p = part(x, y), m = stone(x, y) ? 1 : 0, ch = at(x, y);
      if (p === 'top') {
        if (part(x, y + 1) !== 'top') stamp(ctx, 4, m, px, py);
        if (x > 0 && part(x - 1, y) !== 'top') stamp(ctx, 5, m, px, py);
        if (x < width - 1 && part(x + 1, y) !== 'top') stamp(ctx, 6, m, px, py);
        return;
      }
      if (p === 'hi' && ch !== ')') stamp(ctx, 3, m, px, py);
      if (p === 'lo' && ch !== ']') stamp(ctx, 0, m, px, py);
      const other = (dx) => part(x + dx, y) !== p, plain = ch === 'h' || ch === 'n';
      if (other(-1) || (plain && x % 6 === 3)) stamp(ctx, 1, m, px, py); // corner posts, and one every six tiles
      if (other(1)) stamp(ctx, 2, m, px, py);
    };

    const tex = canvas(scene, 'trim', width * T, height * T), g = tex.getContext();
    const A = atlas(scene), windows = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const px = x * T, py = y * T, ch = at(x, y), h = hash(x, y, 20), h2 = hash(x, y, 21);
      if (isWall(x, y) && ch !== 'G') {
        trim(g, x, y, px, py);
        if (ch === '[' || ch === ')') { // the first floor tile under a window catches its light
          const fy = [1, 2, 3].map((d) => y + d).find((yy) => at(x, yy) !== undefined && !isWall(x, yy));
          if (fy) windows.push([x, fy]);
        }
        continue;
      }
      if (ch === 'p') continue;
      const name = RR.Terrain.tileName(scene, x, y);
      if (name === 'in_plank') {
        if (h < 0.3) stamp(g, Math.floor(h * 10), 2, px, py);
        if (y % 4 === 1) { g.fillStyle = 'rgba(6,3,4,0.16)'; g.fillRect(px, py + 5, T, 5); } // shadow of a roof beam
      } else if (name === 'in_flagstone') { if (h < 0.24) stamp(g, h < 0.1 ? 3 : 4, 2, px, py); }
      else if (name === 'in_rug') {
        if (h2 < 0.2) stamp(g, 4, 3, px, py);
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy], i) => { if (RR.Terrain.tileName(scene, x + dx, y + dy) !== 'in_rug') stamp(g, i, 3, px, py); });
      }
      if (isWall(x, y - 1)) stamp(g, 5, 2, px, py);
      if (isWall(x - 1, y)) stamp(g, 6, 2, px, py);
      if (isWall(x + 1, y)) stamp(g, 7, 2, px, py);
    }
    tex.refresh();
    place(scene, 0, 0, tex.key, undefined, 0.95);

    // the near wall rises a little over the floor behind it
    lips(scene, A, (x, y) => part(x, y) === 'top' && at(x, y - 1) !== undefined && !isWall(x, y - 1), () => false,
      (ctx, x, y, ax, ay) => ctx.drawImage(S, 7 * T, (stone(x, y) ? 1 : 0) * T + 10, T, 6, ax, ay, T, 6), 6);

    // fake walls copy the wall beside them, trim included
    const sheet = img(scene, 'tileset'), COLS = RR.Terrain.pixels?.COLS || 32;
    (scene._fakeWalls || []).forEach((f) => {
      const { tx, ty } = f.s, side = [-1, 1].find((d) => at(tx + d, ty) !== undefined && isWall(tx + d, ty)), t = side && layer.getTileAt(tx + side, ty);
      if (!t) return;
      f.img.setTexture(A.key, A.add(T, T, (ctx, ax, ay) => {
        ctx.drawImage(sheet, (t.index % COLS) * T, Math.floor(t.index / COLS) * T, T, T, ax, ay, T, T);
        trim(ctx, tx, ty, ax, ay);
      }));
    });

    // daylight or moonlight on the floor (coloured here, because Canvas cannot tint)
    const beam = img(scene, 'dungeon/light/window'), color = SKY[RR.TimeOfDay.phase] || SKY.day;
    if (beam && windows.length) {
      const frame = A.add(beam.width, beam.height, (ctx, ax, ay) => {
        const c = document.createElement('canvas');
        c.width = beam.width; c.height = beam.height;
        const q = c.getContext('2d');
        q.drawImage(beam, 0, 0);
        q.globalCompositeOperation = 'source-atop'; q.fillStyle = color; q.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(c, ax, ay);
      });
      windows.forEach(([x, y]) => {
        place(scene, x * T + 8 - beam.width / 2, y * T, A.key, frame, 0.96).setBlendMode(Phaser.BlendModes.ADD).setAlpha(RR.TimeOfDay.phase === 'night' ? 0.28 : 0.42);
        if (!low) RR.Lights.add(scene, { x: x * T + 10, y: y * T + 20 }, { radius: 34, intensity: 0.4, noGlow: true });
      });
    }
    A.done();

    // dust in the air: under the darkness, so it only shows where there is light
    if (!low && scene.textures.exists('dungeon/interior/mote')) {
      st.motes = scene.add.particles(0, 0, 'dungeon/interior/mote', {
        x: { min: T, max: (width - 1) * T }, y: { min: 2 * T, max: (height - 1) * T }, speedX: { min: -3, max: 4 }, speedY: { min: -4, max: 2 },
        lifespan: { min: 5000, max: 9000 }, frequency: 220, maxAliveParticles: 30, alpha: { values: [0, 0.7, 0.5, 0] }, advance: 6000,
      }).setDepth(898000);
    }
  };

  RR.addWorldPlugin({
    name: 'depths',
    create(scene) {
      const onBroken = ({ x, y } = {}) => scene._depths?.cracked.forEach((c) => { if (c.x === x && c.y === y) c.open(); });
      RR.bus.on('secret:wall_broken', onBroken);
      scene.events.once('shutdown', () => RR.bus.off('secret:wall_broken', onBroken));
    },
    update(scene) {
      const st = scene._depths, p = scene.player;
      if (!st || !p) return;
      st.stream?.();
      const cam = scene.cameras.main, vx = cam.scrollX, vy = cam.scrollY;
      for (const f of st.fade) {
        const seen = f.x0 < vx + RR.VIEW_W && f.x0 + f.w > vx && f.y0 < vy + RR.VIEW_H && f.y0 + f.h > vy;
        if (f.i.visible !== seen) f.i.setVisible(seen);
        if (!seen) continue;
        const behind = p.y < f.base && p.x + 6 > f.x0 && p.x - 6 < f.x0 + f.w && p.y + 4 > f.y0 && p.y - 15 < f.y0 + f.h, want = behind ? 0.35 : 1, a = f.i.alpha;
        if (a !== want) f.i.setAlpha(Math.abs(a - want) < 0.03 ? want : a + (want - a) * 0.2);
      }
    },
    shutdown(scene) {
      const st = scene._depths;
      scene._depths = null;
      if (!st) return;
      st.motes?.destroy();
      st.images.forEach((i) => i.destroy());
      // fake and cracked walls of the secrets system also use the atlas; they go with the scene in this same shutdown
      st.keys.forEach((k) => { if (scene.textures.exists(k)) scene.textures.remove(k); });
    },
  });
  return { THEMES, dressDungeon, dressInterior };
})();
