// Foliage (NATURE): trees split into trunk + canopy, plants that sway and bend, small scatter on open ground.
// Purely visual: tree tiles stay solid and the map is untouched (only the drawn tile index under a tree becomes ground).
//   Sheets: assets/nature/trees/<type>_{trunk,canopy}.png, plants/<kind>.png, scatter/<set>.png (see assets/nature/README.md).
//   scene.foliage = { trees, live } while the overworld is running (trees: [{x, y, type, tx, ty}], y = foot of the trunk).
// Only what is near the camera has a game object: images come from a pool and are handed on as the camera moves.
// Low FX: plants stand still.
RR.Foliage = {
  // tree tile -> type; a region may use another type for the same tile
  TREE: { dead_tree: 'dead', burnt_tree: 'burnt', pine: 'pine' },
  // v1.3: every land has its own trees (a list is mixed by a stable hash per tile)
  REGION_TREE: {
    weeping_fen: { dead_tree: 'willow' }, blackspire: { dead_tree: 'blight' },
    hollowmere: { dead_tree: ['oak', 'oak', 'dead'] }, elder_downs: { dead_tree: ['oak', 'oak', 'oak', 'dead'] },
    bone_fields: { dead_tree: 'bleached' }, hollow_sea: { dead_tree: 'acacia' }, sunken_coast: { dead_tree: ['windswept', 'windswept', 'oak'] },
    ashen_wood: { dead_tree: 'burnt' }, wyrmspine: { dead_tree: 'burnt' },
  },
  // ground drawn under a tree that has no open ground beside it
  REGION_GROUND: { weeping_fen: 'mud', blackspire: 'blight', ashen_wood: 'ash', frostfang: 'snow' },

  // tile -> [plant chance, kinds, scatter chance, scatter set]
  GROUND: {
    grass: [0.2, ['grass', 'grass', 'tall'], 0.07, 'meadow'],
    grass2: [0.4, ['tall', 'grass', 'fern'], 0.06, 'meadow'],
    mud: [0.14, ['fern', 'grass'], 0.08, 'fen'],
    ash: [0.11, ['ash'], 0.08, 'ash'],
    snow: [0.08, ['frost'], 0.06, 'snow'],
    sand: [0.08, ['dune'], 0.08, 'coast'],
    dry_dirt: [0.1, ['dry'], 0.07, 'bone'],
    blight: [0.12, ['thorn'], 0.08, 'blight'],
    reeds: [1, ['reed'], 0, 'fen'],
  },
  REGION: {
    sunken_coast: { grass: [0.2, ['dune', 'grass'], 0.05, 'coast'], grass2: [0.35, ['dune', 'tall'], 0.05, 'coast'], dry_dirt: [0.12, ['dune'], 0.06, 'coast'] },
    weeping_fen: { grass: [0.3, ['tall', 'fern'], 0.08, 'fen'] },
    // v1.3: ground cover as thick as the Fen's, each land with its own plants
    blackspire: { dry_dirt: [0.18, ['thorn', 'dry'], 0.08, 'blight'], ash: [0.2, ['thorn', 'thorn', 'ash'], 0.08, 'blight'], blight: [0.26, ['thorn', 'thorn', 'ash'], 0.08, 'blight'] },
    ashen_wood: { grass: [0.22, ['ash', 'dry'], 0.07, 'ash'], ash: [0.24, ['ash', 'ash', 'dry'], 0.1, 'ash'] },
    wyrmspine: { ash: [0.12, ['ash'], 0.08, 'ash'] },
    hollowmere: { grass: [0.28, ['grass', 'tall', 'fern', 'bluebell'], 0.08, 'meadow'], grass2: [0.42, ['tall', 'grass', 'fern'], 0.06, 'meadow'] },
    elder_downs: { grass: [0.34, ['tall', 'grass', 'heather', 'heather'], 0.07, 'meadow'], grass2: [0.46, ['heather', 'tall', 'fern', 'bluebell'], 0.06, 'meadow'] },
    bone_fields: { dry_dirt: [0.26, ['dry', 'dry', 'tall'], 0.11, 'bone'], grass: [0.26, ['dry', 'tall'], 0.09, 'bone'] },
    hollow_sea: { sand: [0.12, ['dune', 'dry'], 0.07, 'coast'], dry_dirt: [0.14, ['dry', 'dune'], 0.06, 'bone'] },
  },

  hash(x, y, s) { // stable 0..1 value per cell
    let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(s + 13, 1540483477);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },

  // Tiles that must stay clear: spawns (with a margin around anything but enemies), doors, props and decor.
  blocked(scene) {
    const { width: W, height: H, spawns } = scene.world, b = new Uint8Array(W * H);
    const mark = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) b[y * W + x] = 1; };
    spawns.forEach((s) => { const m = /^(skeleton|wolf|bog_slime|ghoul|wraith|cultist|spider|bat)$/.test(s.type) ? 0 : 1; mark(s.tx - m, s.ty - m, s.tx + m, s.ty + m); });
    RR.eachRegion((id, { tx: ox, ty: oy }) => {
      const r = RR.regions[id];
      (r.doors || []).forEach((d) => mark(ox + d.tx - 1, oy + d.ty - 1, ox + d.tx + 1, oy + d.ty + 2));
      [...(r.props || []), ...(r.decor || [])].forEach((p) => { const tx = ox + Math.floor(p.tx), ty = oy + Math.floor(p.ty); mark(tx - 1, ty - 1, tx + 1, ty); });
    });
    return b;
  },

  build(scene) {
    const T = RR.TILE, { rows, width: W, height: H, layer } = scene.world, h = this.hash;
    const cells = new Map(), trees = [];
    const put = (tx, ty, item) => { const k = ty * W + tx, a = cells.get(k); if (a) a.push(item); else cells.set(k, [item]); };
    const tileOf = (x, y) => RR.LEGEND[(rows[y] || '')[x]]?.tile;
    const blocked = this.blocked(scene);
    const region = (x, y) => RR.regionAt(x * T, y * T);
    const has = (k) => scene.textures.exists(k);

    // trees: pick the ground under all of them first, then swap the drawn tiles
    const NEAR = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [0, -2], [2, 0], [-2, 0]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const tile = tileOf(x, y);
      if (!this.TREE[tile]) continue;
      const id = region(x, y), want = this.REGION_TREE[id]?.[tile] || this.TREE[tile], type = Array.isArray(want) ? want[Math.floor(h(x, y, 4) * want.length)] : want;
      if (!has(`nature/trees/${type}_trunk`) || !has(`nature/trees/${type}_canopy`)) continue;
      const n = {};
      NEAR.forEach(([dx, dy], i) => {
        const d = RR.LEGEND[(rows[y + dy] || '')[x + dx]];
        if (d && !d.solid && !d.spawn && this.GROUND[d.tile] && d.tile !== 'reeds') n[d.tile] = (n[d.tile] || 0) + (i < 4 ? 2 : 1);
      });
      const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
      const ground = best ? best[0] : this.REGION_GROUND[id] || { burnt_tree: 'ash', pine: 'snow' }[tile] || 'grass';
      trees.push({
        kind: 'tree', type, tx: x, ty: y, ground, x: x * T + 8 + Math.round((h(x, y, 2) - 0.5) * 5), y: y * T + T,
        f: Math.floor(h(x, y, 1) * 3), flip: h(x, y, 3) < 0.5, a: 1, base: 1, up: true,
      });
    }
    const names = RR.tileNames();
    trees.forEach((t) => {
      const cell = layer.getTileAt(t.tx, t.ty), i = RR.Terrain?.index?.get(t.ground) ?? names.indexOf(t.ground);
      // only the picture changes: collision flags are set per tile and do not depend on Tile.index
      if (cell && i >= 0) cell.index = RR.Terrain?.resolve ? RR.Terrain.resolve(scene, i, t.tx, t.ty) : i;
      put(t.tx, t.ty, t);
    });

    // plants and scatter
    const isWater = (x, y) => { const ch = (rows[y] || '')[x]; return RR.Terrain?.isWater ? RR.Terrain.isWater(ch) : ['water', 'bog', 'sea', 'surf'].includes(RR.LEGEND[ch]?.tile); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = RR.LEGEND[rows[y][x]];
      if (!d || d.solid || d.spawn || blocked[y * W + x]) continue;
      const g = this.REGION[region(x, y)]?.[d.tile] || this.GROUND[d.tile];
      if (!g) continue;
      const plant = (kind, s) => {
        if (has(`nature/plants/${kind}`)) put(x, y, { kind: 'plant', key: `nature/plants/${kind}`, x: x * T + 3 + Math.floor(h(x, y, s) * 11), y: y * T + 7 + Math.floor(h(x, y, s + 1) * 9), fr: 2 });
      };
      if (d.tile === 'reeds') { plant('reed', 10); plant('reed', 12); continue; }
      const shore = (d.tile === 'mud' || d.tile === 'grass') && (isWater(x, y - 1) || isWater(x, y + 1) || isWater(x - 1, y) || isWater(x + 1, y));
      if (shore && h(x, y, 5) < 0.4) { plant('reed', 14); continue; }
      const patch = 0.35 + 1.5 * h(Math.floor(x / 3), Math.floor(y / 3), 4); // thick in some places, bare in others
      const r = h(x, y, 6);
      if (r < g[0] * patch) {
        plant(g[1][Math.floor(h(x, y, 7) * g[1].length)], 16);
        if (h(x, y, 8) < 0.3 * patch) plant(g[1][0], 18);
      } else if (r > 1 - g[2] && has(`nature/scatter/${g[3]}`)) {
        const n = RR.frameCount(scene.textures.get(`nature/scatter/${g[3]}`));
        put(x, y, { kind: 'scatter', key: `nature/scatter/${g[3]}`, f: Math.floor(h(x, y, 9) * n), flip: h(x, y, 20) < 0.5, x: x * T + 8, y: y * T + 8 });
      }
    }
    return { cells, trees, live: new Set(), pool: [], win: '', ready: false, tick: 0 };
  },

  // Runs once every plugin has spawned its things: clears the ground around interactables and puts buildings in front of the trees behind them.
  settle(scene, F) {
    const T = RR.TILE, W = scene.world.width;
    F.ready = true;
    const spots = (RR.Interact?.list || []).filter((e) => e.scene === scene && e.target && e.target !== scene.player).map((e) => e.target);
    spots.forEach((t) => {
      const tx = Math.floor(t.x / T), ty = Math.floor(t.y / T);
      for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
        const a = F.cells.get(y * W + x);
        if (a) F.cells.set(y * W + x, a.filter((i) => i.kind === 'tree'));
      }
    });
    const big = scene.children.list.filter((o) => o.type === 'Image' && o.depth > 10 && o.depth < 1e5 && o.width >= 40 && o.height >= 40 && o.scrollFactorX === 1);
    F.trees.forEach((t) => {
      t.up = !big.some((o) => { // a building that stands in front of this tree
        const l = o.x - o.displayOriginX, top = o.y - o.displayOriginY;
        return o.depth > t.y && t.x + 20 > l && t.x - 20 < l + o.width && t.y - 12 > top && t.y - 60 < top + o.height;
      });
      if (spots.some((s) => Math.abs(s.x - t.x) < 22 && s.y > t.y - 58 && s.y < t.y - 6)) t.base = 0.5; // never bury a chest or a door
    });
  },

  take(scene, F, key, frame) {
    const img = F.pool.pop() || scene.add.image(0, 0, key, frame);
    return img.setTexture(key, frame).setVisible(true).setAlpha(1).setOrigin(0.5, 1).setFlipX(false);
  },
  show(scene, F, i) {
    F.live.add(i);
    if (i.kind === 'tree') {
      i.a = i.base;
      i.img = this.take(scene, F, `nature/trees/${i.type}_trunk`, i.f).setPosition(i.x, i.y + 1).setFlipX(i.flip).setDepth(i.y - 4);
      i.can = this.take(scene, F, `nature/trees/${i.type}_canopy`, i.f).setPosition(i.x, i.y - 11).setFlipX(i.flip).setDepth(i.up ? i.y + 300 : i.y + 1).setAlpha(i.a);
    } else if (i.kind === 'plant') i.img = this.take(scene, F, i.key, (i.fr = 2)).setPosition(i.x, i.y).setDepth(i.y - 4);
    else i.img = this.take(scene, F, i.key, i.f).setOrigin(0.5).setPosition(i.x, i.y).setFlipX(i.flip).setDepth(7);
  },
  release(F, i) {
    if (!F.live.delete(i)) return;
    for (const k of ['img', 'can']) if (i[k]) { i[k].setVisible(false); F.pool.push(i[k]); i[k] = null; }
  },

  // Hands images to the items around the camera; only does work when the view crosses into a new tile.
  stream(scene, F) {
    const T = RR.TILE, cam = scene.cameras.main, W = scene.world.width, H = scene.world.height;
    const x0 = Math.floor(cam.scrollX / T) - 2, y0 = Math.floor(cam.scrollY / T) - 1, x1 = x0 + Math.ceil(RR.VIEW_W / T) + 4, y1 = y0 + Math.ceil(RR.VIEW_H / T) + 6;
    const win = `${x0},${y0}`;
    if (win === F.win) return;
    F.win = win;
    F.live.forEach((i) => { const tx = Math.floor(i.x / T), ty = Math.floor((i.y - 1) / T); if (tx < x0 || tx > x1 || ty < y0 || ty > y1) this.release(F, i); });
    for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
      const a = F.cells.get(y * W + x);
      if (a) for (const i of a) if (!i.img) this.show(scene, F, i);
    }
  },
};

RR.addWorldPlugin({
  name: 'foliage',
  create(scene) {
    scene.foliage = scene.scene.key === 'World' && scene.world?.rows ? RR.Foliage.build(scene) : null;
  },
  update(scene, time, delta) {
    const F = scene.foliage;
    if (!F) return;
    if (!F.ready) RR.Foliage.settle(scene, F);
    RR.Foliage.stream(scene, F);
    const low = RR.LOW_FX || !!RR.Settings?.get?.().lowFx, cam = scene.cameras.main;
    const movers = [scene.player];
    scene.enemies?.getChildren().forEach((e) => {
      if (e.active && e.x > cam.scrollX - 20 && e.x < cam.scrollX + RR.VIEW_W + 20 && e.y > cam.scrollY - 20 && e.y < cam.scrollY + RR.VIEW_H + 60) movers.push(e);
    });
    const weather = RR.regions[scene.currentRegion]?.weather;
    const amp = weather === 'storm' || weather === 'blizzard' ? 1.5 : weather === 'fog' ? 0.55 : 0.95, push = amp > 1 ? 0.5 : 0;
    const ease = Math.min(1, delta / 140), turn = F.tick++ % 4;
    let n = 0;
    F.live.forEach((i) => {
      if (i.kind === 'tree') { // fade while the player (or, less so, an enemy) is under the branches
        let want = i.base;
        for (let m = 0; m < movers.length; m++) {
          const e = movers[m];
          if (Math.abs(e.x - i.x) < 21 && e.y > i.y - 54 && e.y < i.y - 2) { want = Math.min(want, m ? 0.6 : 0.35); if (!m) break; }
        }
        if (i.a !== want) { i.a = Math.abs(want - i.a) < 0.02 ? want : i.a + (want - i.a) * ease; i.can.setAlpha(i.a); }
        return;
      }
      if (i.kind !== 'plant' || low || n++ % 4 !== turn) return; // a quarter of the plants each frame
      let f = 2 + Math.round(push + Math.sin(time * 0.0017 + i.x * 0.035 + i.y * 0.02) * amp * (0.65 + 0.5 * Math.sin(time * 0.0006 + i.x * 0.008)));
      for (const e of movers) {
        const dx = i.x - e.x;
        if (dx > -10 && dx < 10 && Math.abs(i.y - e.y - 4) < 8) { f = dx >= 0 ? 4 : 0; break; }
      }
      f = f < 0 ? 0 : f > 4 ? 4 : f;
      if (f !== i.fr) i.img.setFrame((i.fr = f));
    });
  },
  shutdown(scene) { scene.foliage = null; },
});
