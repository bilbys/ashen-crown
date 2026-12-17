// Townsfolk: definitions, map characters 1-9, the NPC sprite, and town props.
// Dialogue: src/data/dialogue.js. Quests: src/data/quests.js. Shops: src/data/shops.js.
//
// SPAWNING (for TOWN's interiors and anyone else):
//   RR.spawners['npc_' + id](scene, {x, y})   x, y = tile centre in px. Returns the RR.NPC sprite.
//   RR.spawnNPC(scene, id, x, y)              the same, by id (returns null for an unknown id).
//   An interior def can simply list  npcs: [{id: 'barkeep', tx, ty}]  and spawn each one with
//   RR.spawnNPC(scene, n.id, (n.tx + 0.5) * RR.TILE, (n.ty + 0.5) * RR.TILE).
//   Spawned NPCs join scene.npcs; the 'npcs' world plugin updates them in World, Dungeon and Interior.
//
// Fields: name, title, ch (map char in a region, optional), tile (ground under ch), wander (px; 0 = stays put),
//   shop, home: {region, interior?} (where they live: the atlas points quests at that building's door).
RR.NPCS = {
  blacksmith: { name: 'Brann Ashforge', title: 'Blacksmith', ch: '1', tile: 'cobble', wander: 0, shop: 'blacksmith', home: { region: 'hollowmere', interior: 'smithy' } },
  priest: { name: 'Mother Ysolde', title: 'Keeper of the Flame', ch: '2', tile: 'cobble', wander: 14, home: { region: 'hollowmere', interior: 'chapel' } },
  merchant: { name: 'Pell Marrow', title: 'Merchant', ch: '3', tile: 'cobble', wander: 0, shop: 'merchant', home: { region: 'hollowmere', interior: 'general_store' } },
  witch: { name: 'Old Nettle', title: 'Fen Witch', ch: '4', tile: 'grass', wander: 18, shop: 'witch', home: { region: 'hollowmere', interior: 'apothecary' } },
  gravekeeper: { name: 'Sexton Hale', title: 'Gravekeeper', ch: '5', tile: 'grass', wander: 28, home: { region: 'hollowmere', interior: 'grave_hut' } },
  reeve: { name: 'Reeve Aldric', title: 'Reeve of Hollowmere', ch: '6', tile: 'cobble', wander: 0, home: { region: 'hollowmere', interior: 'town_hall' } },
  huntress: { name: 'Kaela', title: 'Huntress', ch: '7', tile: 'snow', wander: 10, home: { region: 'frostfang', interior: 'hunters_lodge' } },
  keeper: { name: 'Old Wick', title: 'Lighthouse Keeper', ch: '8', tile: 'sand', wander: 8, home: { region: 'sunken_coast', interior: 'lighthouse' } },
  bard: { name: 'Lysa', title: 'Bard', ch: '9', tile: 'cobble', wander: 6, home: { region: 'hollowmere', interior: 'last_lantern' } },
  barkeep: { name: 'Maren', title: 'Keeper of the Last Lantern', wander: 0, home: { region: 'hollowmere', interior: 'last_lantern' } },
  patron_old_tom: { name: 'Old Tom', title: 'Patron', wander: 0, home: { region: 'hollowmere', interior: 'last_lantern' } },
  patron_widow_kess: { name: 'Widow Kess', title: 'Patron', wander: 0, home: { region: 'hollowmere', interior: 'last_lantern' } },
};
Object.entries(RR.NPCS).forEach(([id, n]) => {
  Object.assign(n, { id, sprite: `npcs/${id}_idle`, portrait: `portraits/${id}`, dialogue: id });
  RR.SPAWN_SPRITES[`npc_${id}`] = n.sprite;
  RR.ANIM_FPS[n.sprite] = 2;
  if (!n.ch) return;
  // tiles.js may not know a biome tile (sand/snow) yet: fall back to cobble.
  if (n.tile !== 'cobble' && !Object.values(RR.LEGEND).some((l) => l.tile === n.tile)) n.tile = 'cobble';
  RR.LEGEND[n.ch] = { tile: n.tile, spawn: `npc_${id}` };
});
RR.ANIM_FPS['town/forge'] = 5;

RR.NPC = class extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, id) {
    const def = RR.NPCS[id];
    super(scene, x, y, def.sprite, 0);
    this.npcId = id;
    this.def = def;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 0.75).setDepth(y);
    this.body.setSize(10, 5).setOffset(3, 11).setImmovable(true);
    this.body.pushable = false;
    if (scene.anims.exists(def.sprite)) this.play({ key: def.sprite, startFrame: Phaser.Math.Between(0, 1) });
    this.home = { x, y };
    this.nextMove = scene.time.now + Phaser.Math.Between(800, 3000);
    this.target = null;

    // Pixel font from the UI kit when available; plain text otherwise.
    this.label = (RR.UIKit?.text
      ? RR.UIKit.text(scene, x, y - 15, def.name, { font: 'small', color: 0xd8cdb4, fx: 'outline' })
      : scene.add.text(x, y - 15, def.name, { fontFamily: 'monospace', fontSize: '8px', color: '#d8cdb4', stroke: '#120e16', strokeThickness: 2 })
    ).setOrigin(0.5, 1).setAlpha(0).setDepth(y + 45);
    this.marker = scene.add.image(x, y - 22, 'npcs/marker_quest').setOrigin(0.5, 1).setVisible(false).setDepth(y + 46);
    this.bob = { y: 0 };
    scene.tweens.add({ targets: this.bob, y: -2, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    RR.Interact?.add(scene, this, { label: 'Talk', range: 30 /* reach shopkeepers across counters */, onUse: () => RR.Dialogue.start(id) });
    if (scene.player) scene.physics.add.collider(scene.player, this);
    if (scene.solids) scene.physics.add.collider(this, scene.solids);
    this.refreshMarker();
  }

  // "?" gold: quest ready to hand in. "!": quest on offer. "?" grey: quest in progress.
  refreshMarker() {
    const Q = RR.Quests;
    const key = Q.readyFor(this.npcId).length ? 'npcs/marker_turnin'
      : Q.availableFrom(this.npcId).length ? 'npcs/marker_quest'
        : Q.activeFor(this.npcId).length ? 'npcs/marker_progress' : null;
    this.marker.setVisible(!!key);
    if (key) this.marker.setTexture(key);
  }

  update(time) {
    const p = this.scene.player;
    const d = p ? Phaser.Math.Distance.Between(p.x, p.y, this.x, this.y) : Infinity;
    const near = d < 40;
    const showName = d < 64;
    if (showName !== this.nameShown) {
      this.nameShown = showName;
      this.scene.tweens.add({ targets: this.label, alpha: showName ? 1 : 0, duration: 250 });
    }

    if (near) {
      this.target = null;
      this.setVelocity(0, 0);
      this.setFlipX(p.x < this.x);
    } else if (this.def.wander) this.stroll(time);

    this.setDepth(this.y);
    const top = Math.round(this.y - 14);
    this.label.setPosition(Math.round(this.x), top - 1).setDepth(this.y + 45);
    this.marker.setPosition(Math.round(this.x), top - (this.nameShown ? 9 : 1) + Math.round(this.bob.y)).setDepth(this.y + 46);
  }

  // Slow wandering around home: walk to a nearby point, then idle a few seconds.
  stroll(time) {
    if (this.target) {
      const dx = this.target.x - this.x, dy = this.target.y - this.y;
      const blocked = this.body.blocked.left || this.body.blocked.right || this.body.blocked.up || this.body.blocked.down;
      if (Math.hypot(dx, dy) < 2 || blocked || time > this.target.until) {
        this.target = null;
        this.setVelocity(0, 0);
        this.nextMove = time + Phaser.Math.Between(2000, 5000);
      } else {
        const v = 12 / Math.hypot(dx, dy);
        this.setVelocity(dx * v, dy * v);
        this.setFlipX(dx < 0);
      }
    } else if (time > this.nextMove) {
      const r = this.def.wander, a = Math.random() * Math.PI * 2;
      this.target = { x: this.home.x + Math.cos(a) * r * Math.random(), y: this.home.y + Math.sin(a) * r * Math.random(), until: time + 3000 };
    }
  }

  preDestroy() {
    this.label?.destroy();
    this.marker?.destroy();
    super.preDestroy?.();
  }
};

Object.keys(RR.NPCS).forEach((id) => {
  RR.spawners[`npc_${id}`] = (scene, s) => {
    const npc = new RR.NPC(scene, s.x, s.y, id);
    (scene.npcs = scene.npcs || []).push(npc);
    return npc;
  };
});
RR.spawnNPC = (scene, id, x, y) => (RR.spawners[`npc_${id}`] ? RR.spawners[`npc_${id}`](scene, { type: `npc_${id}`, x, y }) : null);

// Atlas target for an NPC: the door of their building, else their map character, else just their region.
RR.npcTarget = (id) => {
  const n = RR.NPCS[id];
  if (!n?.home) return null;
  const { region, interior } = n.home, reg = RR.regions?.[region];
  const door = interior && reg?.doors?.find((d) => d.interior === interior);
  if (door) return { region, tx: door.tx, ty: door.ty, interior };
  const rows = n.ch && typeof reg?.map === 'string' ? reg.map.replace(/^\n/, '').split('\n') : [];
  const ty = rows.findIndex((r) => r.includes(n.ch));
  if (ty >= 0) return { region, tx: rows[ty].indexOf(n.ch), ty };
  return { region, interior };
};

// Region props (decorations from assets/town/), declared as `props` in a region file.
RR.spawnRegionProps = (scene, regionId) => {
  const region = RR.regions[regionId];
  if (!region?.props) return;
  const { regionW: W, regionH: H, layout } = RR.WORLD;
  const cy = layout.findIndex((row) => row.includes(regionId));
  if (cy < 0) return;
  const cx = layout[cy].indexOf(regionId), T = RR.TILE;
  region.props.forEach((p) => {
    if (!scene.textures.exists(p.key)) return;
    const x = Math.round((cx * W + p.tx + 0.5) * T), y = (cy * H + p.ty + 1) * T - 1;
    const img = scene.add.sprite(x, y, p.key, 0).setOrigin(0.5, 1).setDepth(y);
    if (scene.anims.exists(p.key)) img.play(p.key);
    if (p.solid) {
      const zone = scene.add.zone(x, y - 4, (p.w || 1) * T - 2, 8);
      scene.physics.add.existing(zone, true);
      if (scene.player) scene.physics.add.collider(scene.player, zone);
      if (scene.enemies) scene.physics.add.collider(scene.enemies, zone);
    }
    if (p.light) RR.Lights?.add?.(scene, { x, y: y - 8 }, p.light);
  });
};

RR.addWorldPlugin({
  name: 'npcs',
  create(scene) {
    if (scene.scene.key === 'World') RR.spawnRegionProps(scene, 'hollowmere');
    const refresh = () => (scene.npcs || []).forEach((n) => n.active && n.refreshMarker());
    const evs = ['quest:started', 'quest:progress', 'quest:completed', 'inventory:changed', 'legendary:taken', 'dialogue:close', 'game:loaded'];
    evs.forEach((e) => RR.bus.on(e, refresh));
    scene.events.once('shutdown', () => { evs.forEach((e) => RR.bus.off(e, refresh)); scene.npcs = null; });
  },
  update(scene, time) {
    if (scene.npcs) scene.npcs.forEach((n) => n.active && n.update(time));
  },
});
