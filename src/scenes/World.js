// The overworld scene. Systems hook in WITHOUT editing this file:
//   - RR.spawners[type](scene, spawn)  for map spawn characters
//   - RR.addWorldPlugin({create, update, shutdown})  for per-frame systems
// Shared handles other systems may use: scene.player, scene.enemies (physics group),
// scene.solids (tile layer for colliders), scene.world (rows, spawns, pixelW/H), scene.webgl.

// Phaser draws every sprite in the scene, even far off screen. This skips the ones the camera cannot see.
// It only looks at plain images and sprites that scroll with the world, and never changes their `visible` flag.
RR.onScreen = (children, cam) => {
  const v = cam.worldView, hw = v.width / 2, hh = v.height / 2, cx = v.x + hw, cy = v.y + hh, out = [];
  const { Image, Sprite } = Phaser.GameObjects, W = hw + 32, H = hh + 32;
  for (let i = 0; i < children.length; i++) { // runs for every object on every frame: plain fields only, no getters
    const o = children[i];
    if (o._cull === undefined) o._cull = o.type !== 'RenderTexture' && (o instanceof Sprite || o instanceof Image);
    if (o._cull && o.scrollFactorX === 1 && o.scrollFactorY === 1) {
      const dx = Math.abs(o.x - cx), dy = Math.abs(o.y - cy);
      if (dx > W || dy > H) {
        // the farthest any corner can be from (x, y), whatever the rotation
        const ox = o.originX, oy = o.originY, f = o.frame;
        const d = Math.abs(f.realWidth * o._scaleX) * (ox > 0.5 ? ox : 1 - ox) + Math.abs(f.realHeight * o._scaleY) * (oy > 0.5 ? oy : 1 - oy);
        if (dx - d > W || dy - d > H) continue;
      }
    }
    if (o.willRender(cam)) out.push(o);
  }
  return out;
};

RR.World = RR.registerScene(class extends Phaser.Scene {
  constructor(key = 'World') { super(key); }

  // Which map to build. The Dungeon scene overrides this.
  getRows() { return RR.composeWorld(RR.USE_DRAFTS); }

  create(data = {}) {
    this.sceneData = data;
    this.world = RR.buildWorld(this, this.getRows());
    const { pixelW, pixelH, layer } = this.world;
    this.solids = layer;
    this.physics.world.setBounds(0, 0, pixelW, pixelH);
    this.webgl = this.game.renderer.type === Phaser.WEBGL;
    if (this.scene.key === 'World') RR.drawMinimap(this, this.world.rows);

    this.enemies = this.physics.add.group();
    const playerSpawn = this.world.spawns.find((s) => s.type === 'player');
    const start = data.spawnAt || RR.respawnPoint?.(this) || playerSpawn || { x: pixelW / 2, y: pixelH / 2 };
    this.player = new RR.Player(this, start.x, start.y);

    this.world.spawns.forEach((s) => {
      if (s.type === 'player') return;
      const fn = RR.spawners[s.type];
      if (fn) fn(this, s); else console.warn('no spawner for', s.type);
    });

    this.physics.add.collider(this.player, layer);
    this.physics.add.collider(this.enemies, layer);
    this.physics.add.collider(this.enemies, this.enemies);

    this.cameras.getVisibleChildren = RR.onScreen;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, pixelW, pixelH);
    cam.startFollow(this.player, true, 0.12, 0.12);
    cam.setBackgroundColor('#07060a');
    cam.fadeIn(800, 0, 0, 0);

    this.currentRegion = null;
    RR.worldPlugins.forEach((p) => p.create && p.create(this));
    this.events.once('shutdown', () => RR.worldPlugins.forEach((p) => p.shutdown && p.shutdown(this)));

    if (this.scene.get('UI') && !this.scene.isActive('UI')) this.scene.launch('UI');
    if (RR.DEBUG) this.physics.world.createDebugGraphic();
    RR.bus.emit('world:ready', this);
  }

  enterRegion(id) {
    this.currentRegion = id;
    const region = RR.regions[id] || RR.dungeons[id] || {};
    RR.bus.emit('region:enter', { id, name: region.name || id, region, scene: this });
    this.events.emit('region', id, region.name || id); // legacy local event
  }

  wakeEnemy(e) {
    e._asleep = false;
    this.sys.updateList.add(e);
    if (!e.dead && e.body) { e.body.enable = true; e.body.reset(e.x, e.y); }
  }

  update(time, delta) {
    if (this.player.update) this.player.update(time, delta);
    const id = this.regionIdAt(this.player.x, this.player.y);
    if (id && id !== this.currentRegion) this.enterRegion(id);

    // Only enemies near the player think; far ones stand still (cheap on school laptops).
    const px = this.player.x, py = this.player.y;
    this.enemies.getChildren().forEach((e) => {
      if (!e.active) return;
      const near = e.boss || (Math.abs(e.x - px) < 420 && Math.abs(e.y - py) < 300); // bosses always think (leash/reset)
      if (near) {
        if (e._asleep) this.wakeEnemy(e);
        this.safe('enemy ' + e.type, () => e.update(time, delta));
      } else if (!e._asleep && !e.dead && e.body?.enable) { // no physics and no animation until the player comes back
        e.setVelocity(0, 0);
        e._asleep = true;
        e.body.enable = false;
        this.sys.updateList.remove(e);
      }
    });
    RR.worldPlugins.forEach((p) => p.update && this.safe('plugin ' + p.name, () => p.update(this, time, delta)));
  }

  // One faulty system must not freeze the game: Phaser stops its loop on an uncaught error in update.
  // Errors are logged once per source; the rest of the frame keeps running.
  safe(label, fn) {
    try { fn(); } catch (err) {
      RR._errSeen = RR._errSeen || new Set();
      if (!RR._errSeen.has(label)) { RR._errSeen.add(label); console.error(`[${label}]`, err); }
    }
  }

  regionIdAt(x, y) { return RR.regionAt(x, y); }
});
