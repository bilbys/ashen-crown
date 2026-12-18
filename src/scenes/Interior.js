// Interior scene (TOWN team): the inside of an enterable building, from src/world/interiors/<id>.js.
// Same systems as the overworld (plugins, spawners, interaction), but no enemies, no weather and warm indoor light.
// Entered with scene.start('Interior', {id, returnTo: {x, y}}); the exit door (p) puts the player back at returnTo.
// Interior def format and the tile legend: see the header of src/world/doors.js.
RR.Interior = RR.registerScene(class extends RR.World {
  constructor() { super('Interior'); }

  getRows() {
    const def = RR.interiors[this.interiorId];
    const lines = def.map.replace(/\r/g, '').split('\n').filter((l) => l.length);
    const w = Math.max(...lines.map((l) => l.length));
    return lines.map((l) => l.padEnd(w, '('));
  }

  create(data = {}) {
    const town = RR.ns('town', { restInterior: null, secrets: {} });
    const flags = RR.ns('flags', {});
    const id = RR.interiors[data.id] ? data.id : RR.interiors[town.restInterior] ? town.restInterior : 'last_lantern';
    this.interiorId = id;
    this.isInterior = true;
    this._leaving = false;
    const def = RR.interiors[id];
    this.returnTo = data.returnTo || RR.interiorExit(id);
    const rows = this.getRows(), T = RR.TILE;
    let spawnAt = data.spawnAt;
    if (!spawnAt && !flags.startedInTavern && def.wake) spawnAt = { x: def.wake.tx * T + 8, y: def.wake.ty * T + 8 };
    if (!spawnAt) spawnAt = this.insideDoor(rows);
    if (id === RR.NEW_GAME_START?.data?.id) flags.startedInTavern = true;
    RR._townFreshStart = false;
    this._exitArmedAt = Infinity;
    super.create({ ...data, spawnAt });
    this._exitArmedAt = this.time.now + 600;
    this.autotile();
    this.dress(def);
    this.safe('interior dressing', () => RR.Depths.dressInterior(this)); // wall trim, floor wear, window light, motes
    this.frameCamera();
    this.stopWithMenu();
    RR.bus.emit('interior:enter', { id });
  }

  regionIdAt() { return this.interiorId; }

  enterRegion(id) {
    this.currentRegion = id;
    const def = RR.interiors[id] || {};
    RR.bus.emit('region:enter', { id, name: def.name || id, region: def, scene: this });
  }

  // The walkable tile just inside the exit door.
  insideDoor(rows) {
    const T = RR.TILE;
    for (let y = 0; y < rows.length; y++) {
      const x = rows[y].indexOf('p');
      if (x >= 0) return { x: x * T + 8, y: (y - 1) * T + 8 };
    }
    return { x: rows[0].length * T / 2, y: rows.length * T / 2 };
  }

  // Walls: the course facing the room gets the wall face, the one above it the upper course, the rest the dark top.
  // Spawn tiles (exit door, hearth, chests, braziers...) get the floor around them instead of their overworld tile.
  autotile() {
    const L = this.world.layer, rows = this.world.rows;
    const idx = {};
    const tile = (n) => idx[n] ?? (idx[n] = Math.max(0, RR.tileNames().indexOf(n)));
    const wallish = (ch) => ch === undefined || 'hn}([])'.includes(ch);
    const at = (x, y) => (rows[y] || [])[x];
    const floorOf = (ch) => ({ f: 'in_plank', l: 'in_flagstone', o: 'in_rug', '{': 'in_flagstone' })[ch];
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if ('hn}'.includes(ch)) {
        const stone = ch !== 'h';
        let name = 'in_wall_cap';
        if (!wallish(at(x, y + 1))) name = stone ? 'in_wall_stone' : 'in_wall_timber';
        else if (y > 0 && wallish(at(x, y - 1)) && at(x, y + 2) !== undefined && !wallish(at(x, y + 2))) name = stone ? 'in_wall_stone_hi' : 'in_wall_timber_hi';
        L.putTileAt(tile(name), x, y);
        if (ch !== '}') L.getTileAt(x, y).setCollision(true, true, true, true, false);
      } else if (ch === 'p' || !RR.LEGEND[ch]?.tile?.startsWith('in_')) {
        const near = [at(x, y - 1), at(x - 1, y), at(x + 1, y), at(x, y + 1)].map(floorOf).find(Boolean);
        if (!near) return;
        L.putTileAt(tile(near), x, y);
        if (RR.LEGEND[ch]?.solid) L.getTileAt(x, y).setCollision(true, true, true, true, false);
      }
    }));
    L.calculateFacesWithin(0, 0, this.world.width, this.world.height);
  }

  // Furniture, lights and the people who live here.
  dress(def) {
    const T = RR.TILE;
    this.props = [];
    this.npcBlockers = [];
    (def.props || []).forEach((p) => this.safe(`prop ${p.key}`, () => {
      const x = Math.round((p.tx + 0.5) * T), y = Math.round((p.ty + 1) * T), sy = y - (p.lift || 0);
      let img = null;
      if (p.key && this.textures.exists(p.key)) {
        img = this.add.sprite(x, sy, p.key, 0).setOrigin(0.5, 1).setDepth(p.flat ? 2 : y + (p.z || 0));
        if (this.anims.exists(p.key)) img.play({ key: p.key, startFrame: Phaser.Math.Between(0, RR.frameCount(this.textures.get(p.key)) - 1) });
        if (p.flip) img.setFlipX(true);
        if (p.alpha != null) img.setAlpha(p.alpha);
        this.props.push(img);
      }
      if (p.solid) {
        const sh = p.sh || 8, zone = this.add.zone(x, y - sh / 2, (p.w || 1) * T - 2, sh);
        this.physics.add.existing(zone, true);
        this.physics.add.collider(this.player, zone);
        this.npcBlockers.push(zone);
      }
      if (p.light) RR.Lights?.add?.(this, { x: x + (p.light.ox || 0), y: sy - (p.light.oy ?? 10) }, p.light);
      if (p.onUse) { // a prop that does something (the bounty board)
        const target = this.add.zone(x, y + 6, T, T);
        target.active = true;
        RR.Interact.add(this, target, { label: p.label || 'Use', range: 26, onUse: () => p.onUse(this) });
      }
      if (p.notes && p.notes.length) {
        const target = this.add.zone(x, y + 6, T, T);
        target.active = true;
        let i = 0;
        RR.Interact.add(this, target, {
          label: p.label || 'Read', range: 26,
          onUse: () => { RR.bus.emit('toast', { text: p.notes[i % p.notes.length], icon: 'ui/icon_quest' }); i++; },
        });
      }
    }));
    (def.npcs || []).forEach((n) => this.safe(`npc ${n.id}`, () => {
      const fn = RR.spawners[`npc_${n.id}`];
      if (!fn || !RR.NPCS?.[n.id]) return; // not written yet (STORY): skip quietly
      const npc = fn(this, { type: `npc_${n.id}`, ch: '', x: Math.round(n.tx * T + 8), y: Math.round(n.ty * T + 8), tx: Math.floor(n.tx), ty: Math.floor(n.ty) });
      if (npc && npc.body) this.npcBlockers.forEach((z) => this.physics.add.collider(npc, z));
    }));
    this.discoverSecrets();
  }

  // Small rooms sit in the middle of the screen; big ones scroll with the player.
  frameCamera() {
    const cam = this.cameras.main, { pixelW, pixelH } = this.world;
    const bw = Math.max(pixelW, RR.VIEW_W), bh = Math.max(pixelH, RR.VIEW_H);
    cam.setBounds(Math.floor((pixelW - bw) / 2), Math.floor((pixelH - bh) / 2), bw, bh);
    cam.centerOn(this.player.x, this.player.y);
    cam.setBackgroundColor('#030204');
  }

  // Hidden passages (}): the first step into one counts as a found secret.
  discoverSecrets() {
    const town = RR.ns('town', { restInterior: null, secrets: {} });
    this.secretId = `${this.interiorId}_hidden`;
    this.secretFound = !!town.secrets[this.secretId];
  }

  update(time, delta) {
    super.update(time, delta);
    const p = this.player;
    if (!p || !p.active || p.state === 'dead') return;
    const T = RR.TILE, tx = Math.floor(p.x / T), ty = Math.floor((p.y + 4) / T);
    const ch = (this.world.rows[ty] || '')[tx];
    if (ch === 'p' && time > this._exitArmedAt && !RR.Interact.locked) this.leave();
    if (ch === '}' && !this.secretFound) {
      this.secretFound = true;
      RR.ns('town', { restInterior: null, secrets: {} }).secrets[this.secretId] = true;
      RR.bus.emit('secret:found', { id: this.secretId, region: this.interiorId });
      RR.bus.emit('toast', { text: 'A hidden passage!', color: RR.UIKit?.colors?.goldHi });
    }
  }

  leave() {
    if (this._leaving) return;
    this._leaving = true;
    RR.Interact.locked = true;
    this.player.setVelocity?.(0, 0);
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      RR.Interact.locked = false;
      RR.bus.emit('interior:exit', { id: this.interiorId });
      this.scene.start('World', this.returnTo ? { spawnAt: this.returnTo } : {});
    });
  }

  // Pause > Quit to menu stops only World/Dungeon: make sure the interior goes too.
  stopWithMenu() {
    const menu = this.scene.get('Menu');
    if (!menu) return;
    const stop = () => { if (this.sys.isActive() || this.sys.isPaused()) this.scene.stop(); };
    menu.sys.events.on('start', stop);
    this.events.once('shutdown', () => menu.sys.events.off('start', stop));
  }
});

// 'p': the way back out (walk into it, or E).
RR.spawners.interior_exit = (scene, s) => {
  if (!scene.isInterior) return null;
  const img = scene.textures.exists('interior/door_exit') ? scene.add.image(s.x, s.y, 'interior/door_exit').setDepth(3) : null;
  RR.Lights?.add?.(scene, { x: s.x, y: s.y + 4 }, { radius: 30, color: 0x6a7ab0, intensity: 0.55, noGlow: true });
  const zone = scene.add.zone(s.x, s.y, 16, 16);
  zone.active = true;
  RR.Interact.add(scene, zone, { label: 'Leave', range: 20, onUse: () => scene.leave() });
  return img;
};

// Indoor light: a fixed warm darkness (no day/night) with every candle, hearth and lantern cut out of it.
// Takes over the lighting plugin's darkness layer for Interior scenes only.
{
  const FLICKER = {
    fire: (l, t) => 1 + Math.sin(t * 0.021 + l.seed) * 0.035 + Math.sin(t * 0.057 + l.seed * 3) * 0.025 + (Math.random() - 0.5) * 0.02,
    magic: (l, t) => 1 + Math.sin(t * 0.0028 + l.seed) * 0.07,
  };
  RR.addWorldPlugin({
    name: 'interior_light',
    create(scene) {
      if (!scene.isInterior || !scene.darkness) return;
      scene._inDark = scene.darkness;
      scene.darkness = null; // the overworld lighting update now skips this scene
      scene.playerLight?.set?.({ radius: 46, intensity: 0.5 });
    },
    update(scene, time) {
      const rt = scene._inDark;
      if (!rt) return;
      const conf = RR.interiors[scene.interiorId]?.light || {};
      let alpha = conf.darkness ?? 0.78;
      if (time < (scene._flashUntil || 0)) alpha *= 0.15;
      rt.clear();
      rt.fill(conf.color ?? 0x0a0507, alpha);
      const cam = scene.cameras.main, vx = cam.scrollX, vy = cam.scrollY, cx = vx + RR.VIEW_W / 2, cy = vy + RR.VIEW_H / 2;
      const lights = RR.Lights.list(scene);
      for (let i = lights.length - 1; i >= 0; i--) if (lights[i].dead) lights.splice(i, 1);
      const vis = [];
      for (const l of lights) {
        const t = l.target;
        if (!t || t.active === false) { if (l.glow) l.glow.setVisible(false); continue; }
        const r = l.radius * (l.flicker && FLICKER[l.flicker] ? FLICKER[l.flicker](l, time) : 1);
        const x = t.x + (l.ox || 0), y = t.y + (l.oy || 0);
        if (l.glow) { l.glow.setPosition(x, y).setVisible(true); l.glow.radius = r * 0.8; }
        if (x + r < vx || x - r > vx + RR.VIEW_W || y + r < vy || y - r > vy + RR.VIEW_H) continue;
        l._r = r; l._x = x; l._y = y; l._d = Math.abs(x - cx) + Math.abs(y - cy);
        vis.push(l);
      }
      if (vis.length > RR.Lights.MAX) vis.sort((a, b) => a._d - b._d).length = RR.Lights.MAX;
      for (const l of vis) rt.stamp('fx/light_mask', undefined, (l._x - vx) / 2, (l._y - vy) / 2, { scale: l._r / 64, alpha: Math.min(1, l.intensity), erase: true });
    },
    shutdown(scene) { scene._inDark = null; },
  });
}

// The UI kit pauses only World/Dungeon under open screens (inventory, dialogue, shop, pause).
// Until kit.js lists Interior itself, include it here (guarded; a no-op once it does).
if (RR.UIKit?.gameScene && !String(RR.UIKit.gameScene).includes('Interior')) {
  const base = RR.UIKit.gameScene;
  RR.UIKit.gameScene = function () {
    const g = base.call(this);
    if (g) return g;
    const s = RR.game?.scene?.getScene('Interior');
    return s && (s.sys.isActive() || s.sys.isPaused()) ? s : null;
  };
}
