// The overworld scene. Systems hook in WITHOUT editing this file:
//   - RR.spawners[type](scene, spawn)  for map spawn characters
//   - RR.addWorldPlugin({create, update, shutdown})  for per-frame systems
// Shared handles other systems may use: scene.player, scene.enemies (physics group),
// scene.solids (tile layer for colliders), scene.world (rows, spawns, pixelW/H), scene.webgl.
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

  update(time, delta) {
    if (this.player.update) this.player.update(time, delta);
    const id = this.regionIdAt(this.player.x, this.player.y);
    if (id && id !== this.currentRegion) this.enterRegion(id);

    // Only enemies near the player think; far ones stand still (cheap on school laptops).
    const px = this.player.x, py = this.player.y;
    this.enemies.getChildren().forEach((e) => {
      if (!e.active) return;
      const near = e.boss || (Math.abs(e.x - px) < 420 && Math.abs(e.y - py) < 300); // bosses always think (leash/reset)
      if (near) this.safe('enemy ' + e.type, () => e.update(time, delta));
      else if (e.body && (e.body.velocity.x || e.body.velocity.y)) e.setVelocity(0, 0);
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
