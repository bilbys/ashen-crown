// Dungeon scene: same systems as the overworld (plugins, spawners, combat) on a hand-made map
// from src/world/dungeons/<id>.js. Entered with scene.start('Dungeon', {id, returnTo: {x, y}}).
RR.Dungeon = RR.registerScene(class extends RR.World {
  constructor() { super('Dungeon'); }

  getRows() {
    const def = RR.dungeons[this.dungeonId];
    const lines = def.map.replace(/\r/g, '').split('\n').filter((l) => l.length);
    const w = Math.max(...lines.map((l) => l.length));
    return lines.map((l) => l.padEnd(w, '&'));
  }

  create(data = {}) {
    const al = RR.dungeons[data.id]?.alias; // a part of a bigger land (the old underworld lands): go there, at its start
    if (al) data = { ...data, id: al, spawnAt: RR.dungeons[data.id].spawnAt?.() || data.spawnAt };
    this.dungeonId = RR.dungeons[data.id] ? data.id : Object.keys(RR.dungeons)[0];
    this.isDungeon = true;
    const def = RR.dungeons[this.dungeonId];
    this.returnTo = data.returnTo || this.exitPoint(def);
    if (!data.spawnAt) {
      // start on the walkable tile next to the exit stairs
      const lines = this.getRows();
      const ty = lines.findIndex((l) => l.includes('<')), tx = ty >= 0 ? lines[ty].indexOf('<') : -1;
      const open = (x, y) => lines[y] && lines[y][x] && !RR.LEGEND[lines[y][x]]?.solid && lines[y][x] !== '<';
      const n = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dy]) => open(tx + dx, ty + dy));
      if (n) data = { ...data, spawnAt: { x: (tx + n[0]) * RR.TILE + 8, y: (ty + n[1]) * RR.TILE + 8 } };
    }
    super.create(data);
    this.decorate(def);
    RR.bus.emit('dungeon:enter', { id: this.dungeonId });
  }

  // Overworld pixel position of def.exit {region, x, y} (fallback when entered without returnTo).
  // Without x/y it is the walkable tile next to that region's 'D' door, read from the region map.
  exitPoint(def) {
    const e = { ...(def.exit || {}) };
    if (e.x == null && RR.regions[e.region]?.map) {
      const rows = RR.regions[e.region].map.replace(/\r/g, '').split('\n').filter((l) => l.length);
      const dy = rows.findIndex((l) => l.includes('D')), dx = dy >= 0 ? rows[dy].indexOf('D') : -1;
      const open = ([ox, oy]) => { const ch = (rows[dy + oy] || '')[dx + ox]; return ch && !RR.LEGEND[ch]?.solid; };
      const n = dy >= 0 && [[0, 1], [0, -1], [-1, 0], [1, 0]].find(open);
      if (n) { e.x = dx + n[0]; e.y = dy + n[1]; }
    }
    const o = RR.regionOrigin(e.region);
    return o && { x: (o.tx + (e.x ?? RR.WORLD.regionW / 2)) * RR.TILE + 8, y: (o.ty + (e.y ?? RR.WORLD.regionH / 2)) * RR.TILE + 8 };
  }

  // Spawns (torches, enemies, chests...) get dungeon stone under them instead of their overworld tile.
  decorate(def) {
    const L = this.world.layer, rows = this.world.rows;
    const wall = RR.charInfo('&').index, ground = '@;:';
    this.world.spawns.forEach((s) => {
      if (s.ch === '<' || RR.LEGEND[s.ch]?.ownTile) return; // secrets paint their own tile
      const left = rows[s.ty][s.tx - 1], right = rows[s.ty][s.tx + 1];
      const under = s.ch === 't' ? wall : RR.charInfo(ground.includes(left) ? left : ground.includes(right) ? right : '@').index;
      L.putTileAt(under, s.tx, s.ty);
      if (RR.LEGEND[s.ch]?.solid) L.getTileAt(s.tx, s.ty).setCollision(true, true, true, true, false);
    });
    L.calculateFacesWithin(0, 0, this.world.width, this.world.height);
    this.safe('dungeon dressing', () => RR.Depths.dressDungeon(this, this.dungeonId, def)); // walls, floors, windows
  }

  // a land of biomes (def.biomeAt) reports the biome under you: its name, darkness, grade, ambient and danger
  regionIdAt(x) { const d = RR.dungeons[this.dungeonId]; return d?.biomeAt ? d.biomeAt(Math.floor(x / RR.TILE)) : this.dungeonId; }

  leaveDungeon() {
    RR.Interact.locked = true;
    this.cameras.main.fadeOut(500, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      RR.Interact.locked = false;
      RR.bus.emit('dungeon:exit', { id: this.dungeonId });
      this.scene.start('World', this.returnTo ? { spawnAt: this.returnTo } : {});
    });
  }
});
