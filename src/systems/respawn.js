// Bonfires (Rest: heal, set respawn point, respawn enemies) and the death -> respawn flow.
// State: RR.ns('player') = {hp, bonfire: {x, y, id, scene}}.  Dead bosses: RR.ns('world').bossesKilled[type].
RR.Respawn = {
  // Wraps the base bonfire spawner (keeps its look) and adds the Rest interaction. Called from entities/enemies.js.
  installBonfire() {
    if (RR.spawners.bonfire?._rest) return;
    const base = RR.spawners.bonfire;
    const spawner = (scene, s) => {
      const fire = base ? base(scene, s) : scene.add.sprite(s.x, s.y, 'props/bonfire').setOrigin(0.5, 0.75).setDepth(s.y);
      const target = fire || scene.add.zone(s.x, s.y, 16, 16);
      target.bonfireId = `${scene.scene.key}:${s.tx},${s.ty}`;
      RR.Interact?.add(scene, target, {
        label: 'Rest', range: 24,
        enabled: () => scene.player && scene.player.state !== 'dead',
        onUse: () => this.rest(scene, s, target),
      });
      return fire;
    };
    spawner._rest = true;
    RR.spawners.bonfire = spawner;
  },

  rest(scene, s, target) {
    const p = scene.player;
    if (!p || p.state === 'dead') return;
    const id = target.bonfireId;
    RR.ns('player', { hp: null, bonfire: null }).bonfire = { x: s.x, y: s.y, id, scene: scene.scene.key, place: this.placeOf(scene) };
    p.hp = p.maxHp;
    p.emitHp(0);
    p.restoreStamina(p.maxStamina);
    RR.Combat.clearAllStatuses(p);
    this.respawnEnemies(scene);
    this.kindle(scene, s.x, s.y);
    RR.bus.emit('bonfire:rest', { x: s.x, y: s.y, id, scene });
  },

  // Ember ring, swelling light, a brief warm wash.
  kindle(scene, x, y) {
    RR.FX.burst(scene, x, y - 4, 'fx/ember', { count: 28, speed: 70, life: 900, gravity: -40, blend: Phaser.BlendModes.ADD });
    RR.FX.burst(scene, x, y - 4, 'fx/spark', { count: 10, speed: 30, life: 700, tint: 0xffb060, angle: [200, 340], blend: Phaser.BlendModes.ADD });
    RR.playOnce(scene, 'fx/fire_burst', x, y - 8, { fps: 16, depth: y + 3, blend: Phaser.BlendModes.ADD });
    RR.FX.screenFlash(scene, 0xff8a2a, 0.08, 1200);
    if (RR.Lights?.add) {
      const l = RR.Lights.add(scene, { x, y: y - 4 }, { radius: 10, color: 0xff8a2a, intensity: 1, flicker: 'fire' });
      const o = { r: 10 };
      scene.tweens.add({ targets: o, r: 90, duration: 1200, ease: 'Sine.out', onUpdate: () => l?.set?.({ radius: o.r }), onComplete: () => scene.tweens.add({ targets: o, r: 0, duration: 600, onUpdate: () => l?.set?.({ radius: o.r }), onComplete: () => l?.destroy?.() }) });
    } else if (scene.webgl) {
      const g = scene.add.pointlight(x, y - 4, 0xff8a2a, 0, 0.25, 0.08).setDepth(y + 2);
      scene.tweens.add({ targets: g, radius: 90, duration: 1200, ease: 'Sine.out', yoyo: true, onComplete: () => g.destroy() });
    }
  },

  // Destroys every hostile enemy and re-creates the map spawns (bosses already killed stay dead). Allies are untouched.
  respawnEnemies(scene) {
    scene.enemies?.getChildren().slice().forEach((e) => { if (!e.ally) e.destroy(); });
    (scene._enemySpawns || []).forEach((rec) => RR.spawnFromRecord(scene, rec));
  },

  // Nearest walkable tile centre around (x, y), searching outward ring by ring (skips the tile itself).
  openTileNear(scene, x, y) {
    const T = RR.TILE, tx = Math.floor(x / T), ty = Math.floor(y / T);
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const t = scene.solids?.getTileAt(tx + dx, ty + dy);
        if (t && !t.collides) return { x: (tx + dx) * T + T / 2, y: (ty + dy) * T + T / 2 };
      }
    }
    return null;
  },

  // Which dungeon or interior a scene shows (they all share one scene key); null in the overworld.
  placeOf: (scene) => scene.dungeonId && scene.isDungeon ? scene.dungeonId : scene.isInterior ? scene.interiorId : null,
  // Is this saved fire in the map the scene shows? Saves from before `place` existed only know the scene.
  isHere(b, scene) { return !!b && b.scene === scene.scene.key && (b.place == null || b.place === this.placeOf(scene)); },

  bonfire() { return RR.ns('player', { hp: null, bonfire: null }).bonfire; },

  onPlayerDied(scene, player) {
    if (scene._dying) return;
    scene._dying = true;
    // Slow motion for 600 ms (real time), desaturate.
    const restoreTime = () => RR.FX.endSlowmo(scene);
    RR.FX.slowmo(scene, 0.3, 600);
    let grey = null;
    if (scene.webgl && scene.cameras.main.postFX) {
      grey = scene.cameras.main.postFX.addColorMatrix();
      grey.grayscale(0.85);
    } else {
      grey = scene.add.rectangle(0, 0, RR.VIEW_W, RR.VIEW_H, 0x18161c, 0.45).setOrigin(0).setScrollFactor(0).setDepth(899500);
    }
    RR.bus.emit('player:died', {});
    const finish = () => {
      if (!scene.sys || !scene.sys.settings.active || scene.player !== player) return; // scene was replaced; its start handles the player
      if (scene.sys.isPaused()) { setTimeout(finish, 300); return; } // a menu is open: wait, never give up
      restoreTime();
      const cam = scene.cameras.main;
      cam.fadeOut(600, 0, 0, 0);
      cam.once('camerafadeoutcomplete', () => {
        if (grey) { if (grey.destroy && grey.type === 'Rectangle') grey.destroy(); else scene.cameras.main.postFX.remove(grey); }
        if (scene.player === player) this.respawn(scene, player);
      });
    };
    setTimeout(finish, RR.DEATH_SCREEN_MS ?? 3500);
  },

  respawn(scene, player) {
    scene._dying = false;
    const b = this.bonfire();
    // Bonfire in another scene, dungeon or building: go back there.
    if (b && !this.isHere(b, scene)) {
      RR.ns('player').hp = null;
      const once = (s) => {
        if (s.scene.key !== b.scene) return;
        RR.bus.off('world:ready', once);
        RR.bus.emit('player:respawned', { x: s.player.x, y: s.player.y });
      };
      RR.bus.on('world:ready', once);
      scene.scene.start(b.scene, { ...(b.place ? { id: b.place } : {}), spawnAt: { x: b.x, y: b.y + 16 } });
      return;
    }
    const stairs = scene.world.spawns.find((s) => s.type === 'dungeon_exit'); // dungeon without a rested bonfire: back at the entrance
    const start = (b && { x: b.x, y: b.y + 16 }) || scene.world.spawns.find((s) => s.type === 'player')
      || (stairs && this.openTileNear(scene, stairs.x, stairs.y)) || { x: scene.world.pixelW / 2, y: scene.world.pixelH / 2 };
    this.respawnEnemies(scene);
    scene._projectiles?.forEach((p) => p.destroy());
    scene._hazards?.forEach((h) => h.destroy());
    player.revive(start.x, start.y);
    scene.cameras.main.centerOn(start.x, start.y);
    scene.cameras.main.fadeIn(700, 0, 0, 0);
    RR.bus.emit('player:respawned', { x: start.x, y: start.y });
  },
};

// Where World puts the player when it starts (last bonfire rested at in this scene).
RR.respawnPoint = (scene) => {
  const b = RR.Respawn.bonfire();
  return RR.Respawn.isHere(b, scene) ? { x: b.x, y: b.y + 16 } : null;
};
