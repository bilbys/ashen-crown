// Gathering nodes and crafting stations (CRAFT team). Both are added at runtime: no region or interior map is edited.
// Nodes: RR.Nodes.PLAN says how many of each kind a region holds. The spots come from a seeded shuffle of that region's
// free, reachable ground, so they are the same on every load and for every player. E gathers; resting regrows them.
// State: RR.ns('craft').gathered['<region>:<kind>:<n>'] (cleared in src/systems/crafting.js on bonfire:rest).
// Art: assets/craft/nodes/<kind>.png, two 16x16 frames: ready, gathered. Event: node:gather {kind, region, x, y}.
RR.Nodes = {
  // tiles: ground names it grows on; near: ground or wall names it prefers to stand beside; give: [item, min, max]; bonus: [item, chance]
  KINDS: {
    iron_vein: { label: 'Mine iron ore', tiles: ['grass', 'grass2', 'ash', 'mud', 'dry_dirt', 'sand', 'snow'], near: ['rock', 'wall'], give: ['iron_ore', 2, 3], bonus: ['rune_stone', 0.03], chip: 'fx/bone_chip', tint: 0x8a8494 },
    dark_vein: { label: 'Mine blacksteel', tiles: ['dry_dirt', 'snow', 'blight', 'ash'], near: ['rock', 'wall'], give: ['dark_ore', 2, 3], bonus: ['rune_stone', 0.06], chip: 'fx/bone_chip', tint: 0x4a4460 },
    cinder_vein: { label: 'Pry out the ember', tiles: ['ash'], near: ['burnt_tree'], give: ['ember_shard', 1, 2], chip: 'fx/ember' },
    herb: { label: 'Pick grimleaf', tiles: ['grass', 'grass2', 'mud', 'reeds', 'dry_dirt', 'blight'], give: ['grimleaf', 2, 3], chip: 'fx/spore', tint: 0x7a9a5a },
    mushroom: { label: 'Pick fen caps', tiles: ['mud', 'reeds', 'ash', 'grass', 'grass2'], near: ['dead_tree', 'burnt_tree', 'bog'], give: ['fen_cap', 2, 3], chip: 'fx/spore', tint: 0xa8c8b0 },
    driftwood: { label: 'Gather driftwood', tiles: ['sand', 'mud'], near: ['sea', 'surf', 'water', 'bog'], give: ['driftwood', 2, 4], chip: 'fx/dust' },
    frost_crystal: { label: 'Break off a crystal', tiles: ['snow', 'ice', 'blight'], near: ['ice', 'rock'], give: ['frost_shard', 1, 2], chip: 'fx/ice_shard', light: 0x88c8ec },
  },
  PLAN: {
    hollowmere: { herb: 3, mushroom: 1, iron_vein: 1 },
    ashen_wood: { iron_vein: 2, mushroom: 3, cinder_vein: 2 },
    elder_downs: { herb: 4, iron_vein: 3 },
    weeping_fen: { mushroom: 4, herb: 2, driftwood: 1 },
    sunken_coast: { driftwood: 5, iron_vein: 2, herb: 1 },
    bone_fields: { dark_vein: 3, herb: 2 },
    frostfang: { frost_crystal: 4, dark_vein: 2 },
    blackspire: { dark_vein: 4, frost_crystal: 1, herb: 1 },
  },
  SPACING: 5, // tiles between two nodes

  tileOf(ch) { return RR.LEGEND[ch]?.tile || null; },
  rng(str) {
    let h = 2166136261;
    for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  },

  // All node spots of the composed world: [{key, kind, region, tx, ty}]. Cached: World restarts after every door.
  layout(rows) {
    const sig = rows.join('\n');
    if (this._cache?.sig === sig) return this._cache.list;
    const H = rows.length, W = rows[0].length, L = RR.LEGEND;
    const at = (x, y) => (rows[y] || '')[x];
    const open = (x, y) => { const ch = at(x, y); return !!ch && !!L[ch] && !L[ch].solid && ch !== 'G' && ch !== 'Q'; };
    // what a player can walk to from the start, without going through hidden walls (nodes must not give those away)
    const seen = new Uint8Array(W * H), queue = [];
    const sy = rows.findIndex((r) => r.includes('P'));
    if (sy >= 0) { const s = sy * W + rows[sy].indexOf('P'); seen[s] = 1; queue.push(s); }
    for (let q = 0; q < queue.length; q++) {
      const x = queue[q] % W, y = (queue[q] - x) / W;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy, n = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[n] || !open(nx, ny)) return;
        seen[n] = 1; queue.push(n);
      });
    }
    // keep clear of roads, doors and anything that spawns
    const blocked = new Uint8Array(W * H);
    const block = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) blocked[y * W + x] = 1; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = L[at(x, y)];
      if (!d) continue;
      if (d.spawn || d.tile === 'door') block(x - 3, y - 3, x + 3, y + 3);
      else if (['path', 'cobble', 'floor'].includes(d.tile)) block(x - 1, y - 1, x + 1, y + 1);
      if (d.solid) block(x, y - 1, x, y - 1); // the tile behind a tree or wall is hidden by its top
    }
    const { regionW: RW, regionH: RH, layout } = RR.WORLD, list = [];
    layout.forEach((line, ry) => line.forEach((region, rx) => {
      const plan = this.PLAN[region], def = RR.regions[region], ox = rx * RW, oy = ry * RH;
      if (!plan || !def) return;
      // edges, gates, and the art of big props and buildings
      block(ox, oy, ox + RW - 1, oy + 1); block(ox, oy + RH - 2, ox + RW - 1, oy + RH - 1);
      block(ox, oy, ox + 1, oy + RH - 1); block(ox + RW - 2, oy, ox + RW - 1, oy + RH - 1);
      block(ox + 20, oy, ox + 27, oy + 4); block(ox + 20, oy + RH - 5, ox + 27, oy + RH - 1);
      block(ox, oy + 12, ox + 4, oy + 19); block(ox + RW - 5, oy + 12, ox + RW - 1, oy + 19);
      (def.facades || []).forEach((f) => block(ox + f.tx - 1, oy + f.ty - 3, ox + f.tx + (f.w || 1), oy + f.ty + (f.h || 1)));
      [...(def.decor || []), ...(def.props || [])].forEach((p) => {
        if (p.flat || !p.key || !RR.game?.textures.exists(p.key)) return;
        const img = RR.game.textures.get(p.key).get(0), hw = Math.ceil(img.width / 32), h = Math.ceil(img.height / 16);
        block(Math.floor(ox + p.tx - hw), Math.floor(oy + p.ty - h), Math.ceil(ox + p.tx + hw), Math.ceil(oy + p.ty + 1));
      });
      const placed = [];
      Object.entries(plan).forEach(([kind, count]) => {
        const K = this.KINDS[kind], rnd = this.rng(`${region}:${kind}`), spots = [];
        for (let y = oy; y < oy + RH; y++) for (let x = ox; x < ox + RW; x++) {
          const n = y * W + x;
          if (!seen[n] || blocked[n] || !K.tiles.includes(this.tileOf(at(x, y)))) continue;
          const beside = K.near && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, -1]].some(([dx, dy]) => K.near.includes(this.tileOf(at(x + dx, y + dy))));
          spots.push({ x, y, w: rnd() + (K.near && !beside ? 1 : 0) });
        }
        spots.sort((a, b) => a.w - b.w);
        let i = 0;
        for (const s of spots) {
          if (i >= count) break;
          if (placed.some((p) => Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) < this.SPACING)) continue;
          placed.push(s);
          list.push({ key: `${region}:${kind}:${i++}`, kind, region, tx: s.x, ty: s.y });
        }
      });
    }));
    this._cache = { sig, list };
    return list;
  },

  spawnAll(scene) {
    scene.craftNodes = [];
    const T = RR.TILE, gone = RR.Craft.s.gathered;
    this.layout(scene.world.rows).forEach((n) => {
      const K = this.KINDS[n.kind], key = `craft/nodes/${n.kind}`;
      if (!scene.textures.exists(key)) return;
      const x = n.tx * T + T / 2, y = n.ty * T + T;
      const spr = scene.add.sprite(x, y, key, gone[n.key] ? 1 : 0).setOrigin(0.5, 1).setDepth(y - 2);
      const node = { ...n, spr, x, y };
      if (K.light) node.light = RR.Lights?.add?.(scene, { x, y: y - 6 }, { radius: 26, color: K.light, intensity: gone[n.key] ? 0 : 0.5, flicker: 'magic' });
      RR.Interact.add(scene, spr, { label: K.label, range: 22, enabled: () => !RR.Craft.s.gathered[n.key], onUse: () => this.gather(scene, node) });
      scene.craftNodes.push(node);
    });
  },

  gather(scene, node) {
    const s = RR.Craft.s, K = this.KINDS[node.kind];
    if (s.gathered[node.key]) return false;
    s.gathered[node.key] = 1;
    const { spr, x, y } = node, [id, lo, hi] = K.give;
    scene.tweens.add({
      targets: spr, x: x + 1, duration: 45, yoyo: true, repeat: 2,
      onComplete: () => {
        if (!spr.active) return;
        spr.setX(x).setFrame(1);
        node.light?.set?.({ intensity: 0 });
        RR.FX?.burst?.(scene, x, y - 5, K.chip, { count: 7, speed: 55, life: 420, tint: K.tint, gravity: 120 });
        RR.Loot?.drop?.(scene, x, y - 3, id, { qty: Phaser.Math.Between(lo, hi) });
        if (K.bonus && Math.random() < K.bonus[1]) RR.Loot?.drop?.(scene, x, y - 3, K.bonus[0], {});
      },
    });
    RR.bus.emit('node:gather', { kind: node.kind, region: node.region, x, y });
    return true;
  },

  // After a rest: everything has grown back.
  refresh(scene) {
    (scene?.craftNodes || []).forEach((n) => {
      if (!n.spr.active) return;
      n.spr.setFrame(RR.Craft.s.gathered[n.key] ? 1 : 0);
      n.light?.set?.({ intensity: RR.Craft.s.gathered[n.key] ? 0 : 0.5 });
    });
  },

  // ---------------------------------------------------------------- stations
  STATIONS: {
    smithy: { station: 'forge', key: 'craft/station_forge', tx: 13, ty: 9.6, label: 'Use the workbench', light: { radius: 34, color: 0xffa858, intensity: 0.7, flicker: 'fire' } },
    apothecary: { station: 'alchemy', key: 'craft/station_alchemy', tx: 5.5, ty: 6, label: 'Use the alembic', light: { radius: 36, color: 0x7ad040, intensity: 0.7, flicker: 'magic' } },
  },
  addStation(scene, id) {
    const st = this.STATIONS[id], T = RR.TILE;
    if (!st || !scene?.player || !scene.textures.exists(st.key)) return;
    const x = Math.round((st.tx + 0.5) * T), y = Math.round((st.ty + 1) * T);
    const spr = scene.add.image(x, y, st.key).setOrigin(0.5, 1).setDepth(y);
    const zone = scene.add.zone(x, y - 5, 30, 10);
    scene.physics.add.existing(zone, true);
    scene.physics.add.collider(scene.player, zone);
    scene.npcBlockers?.push(zone);
    RR.Lights?.add?.(scene, { x, y: y - 14 }, st.light);
    RR.Interact.add(scene, spr, { label: st.label, range: 30, onUse: () => RR.openScreen('Crafting', { station: st.station }) });
    scene.craftStation = spr;
  },
};
RR.bus.on('interior:enter', ({ id } = {}) => RR.Nodes.addStation(RR.game?.scene.getScene('Interior'), id));

RR.addWorldPlugin({
  name: 'craft_nodes',
  create(scene) {
    scene.craftNodes = [];
    if (scene.scene.key === 'World') RR.Nodes.spawnAll(scene);
  },
  // now and then a ready node near the player catches the light
  update(scene, time) {
    if (!scene.craftNodes?.length || time < (scene._nodeGlintAt || 0)) return;
    scene._nodeGlintAt = time + 900;
    if (RR.LOW_FX || RR.Settings?.get?.().lowFx) return;
    const p = scene.player, gone = RR.Craft.s.gathered;
    const near = scene.craftNodes.filter((n) => !gone[n.key] && Math.abs(n.x - p.x) < 230 && Math.abs(n.y - p.y) < 140);
    if (!near.length) return;
    const n = Phaser.Utils.Array.GetRandom(near);
    const g = scene.add.image(n.x + Phaser.Math.Between(-4, 4), n.y - Phaser.Math.Between(4, 11), 'craft/glint').setDepth(n.y + 1).setAlpha(0).setScale(0.5);
    scene.tweens.add({ targets: g, alpha: 1, scale: 1, duration: 180, yoyo: true, onComplete: () => g.destroy() });
  },
  shutdown(scene) { scene.craftNodes = []; scene._nodeGlintAt = 0; },
});
