// The Underworld at work (one land since v0.38, 'uw_deep', three biomes): the portal in Hollowmere, the two gates between
// the biomes, Emberwick (the town of the dead), Pim's secret embers, and what is new down there.
//   torment   rises by itself, faster when you are hit; kills and ward fires bring it down. At 100 the Pit sends two reavers.
//   vents     cracks in the ground: they glow (1 s), then a pillar of fire stands in them. It burns foes as well.
//   chains    three soul chains hold the gate of the Cinder Shelf. Touch one and its keepers come; beat them and it breaks.
//   gates     g1 (the Chained Gate, Shelf -> Orchard) opens when the three chains are broken; g2 (the Gaoler's Gate) when Maur is dead
// Saved in RR.ns('under') = {chains: {west, east, north}, torment}. Maps: src/world/_under_maps.js. Foes: src/entities/*_under.js.
// The old lands (uw_shelf, uw_orchard, uw_sun) are now the biomes: RR.dungeons entries with `alias` (entering one lands you in
// its part of uw_deep) and the name, darkness, grade, danger and ambient of that part.
// Events: under:chain {id, left}, under:torment {} (it reached 100), under:portal {} (first seen open)
(() => {
const T = RR.TILE, MAPS = RR.UnderMaps, flags = () => RR.Cond.flags();
const FIRE = 0xff5a1f, PALE = '#e8c8a8', RED = '#d04030';
const dead = (type) => !!RR.state.world?.bossesKilled?.[type];

const ID = 'uw_deep', BIOME_START = { uw_shelf: 'start', uw_orchard: 'o_start', uw_sun: 's_start' };
const U = RR.Under = {
  ID,
  PORTAL: { region: 'hollowmere', tx: 24, ty: 20 },
  TORMENT: { perSec: 0.9, hit: 6, kill: -8, ward: -22, wardRange: 62, after: 35 },
  VENT: { rest: 4600, warn: 1000, burn: 900, r: 17, dmg: 17 },
  KEEPERS: { west: ['uw_hound', 'uw_hound', 'uw_imp'], east: ['uw_brute', 'uw_imp', 'uw_imp'], north: ['uw_weeper', 'uw_brute', 'uw_hound'] },
  // the gates between the biomes: their name, and what still holds them shut (null = open)
  GATES: {
    g1: { name: 'The Chained Gate', shut: () => { const n = U.chainsLeft(); return n ? `Held by ${n} soul chain${n > 1 ? 's' : ''}` : null; } },
    g2: { name: 'The Gaoler\'s Gate', shut: () => (dead('uw_gaoler') ? null : 'The Gaoler has the key') },
  },
  // Emberwick, round the 'town' node: [key, dx, dy, solid w, solid h] and its people
  TOWN: {
    props: [['under/town/well', 0, 0, 22, 8], ['under/town/hut', -10, -7, 36, 12], ['under/town/hut_b', 7, -8, 32, 10], ['under/town/hut', -12, 6, 36, 12],
      ['under/town/hut_b', 11, 5, 32, 10], ['under/town/hut', -1, -12, 36, 12], ['under/town/stall', 5, 3, 38, 8], ['interior/anvil', -6, 9, 12, 6]],
    lamps: [[-15, 0], [15, -1], [0, -15], [1, 13], [-8, -1], [8, 8], [-4, 12], [12, -10], [-14, -9]],
    folk: [['uw_warden', 2, 2], ['uw_trader', 5, 5], ['uw_smith', -4, 10], ['uw_mourner', -2, 3]],
  },

  S() { const s = RR.ns('under', { chains: {}, torment: 0 }); s.chains = s.chains || {}; return s; },
  open: () => !!flags().act4_done,
  chainsLeft() { const c = this.S().chains; return ['west', 'east', 'north'].filter((k) => !c[k]).length; },
  isLand: (id) => id === ID,
  biome: (tx) => MAPS.biomeAt(ID, tx),
  // pixel point of a node of the land
  at(name, dx = 0, dy = 0) { const n = MAPS.get(ID).nodes[name]; return n && { x: (n[0] + dx) * T + 8, y: (n[1] + dy) * T + 8 }; },

  addTorment(v) {
    const s = this.S();
    s.torment = Phaser.Math.Clamp((s.torment || 0) + v, 0, 100);
  },

  // ---------------------------------------------------------------- the portal, above ground
  portal(scene) {
    const o = RR.regionOrigin(this.PORTAL.region);
    if (!o || scene._underPortal || !this.open()) return;
    const x = (o.tx + this.PORTAL.tx) * T + 8, y = (o.ty + this.PORTAL.ty) * T + 14;
    this.gateSprite(scene, x, y, 1);
    scene._underPortal = true;
    const at = scene.add.zone(x, y - 4, 16, 16);
    at.active = true;
    RR.Interact.add(scene, at, { label: 'Go down', range: 30, onUse: () => { flags().under_entered = true; RR.enterDungeon(scene, U.ID, { x, y: y + 14 }); } });
    if (!flags().under_portal) { flags().under_portal = true; RR.bus.emit('under:portal', {}); RR.Quests?.autoStart(); RR.Quests?.evaluateAll(); }
  },
  gateSprite(scene, x, y, alpha) {
    const key = 'under/portal', s = scene.add.sprite(x, y, key).setOrigin(0.5, 1).setDepth(y).setAlpha(alpha);
    s.noShadow = true;
    if (scene.anims.exists(key)) s.play(key);
    const l = RR.Lights.add(scene, { x, y: y - 20 }, { radius: 84, color: FIRE, intensity: alpha, flicker: 'fire' });
    return { s, l };
  },

  // ---------------------------------------------------------------- below
  create(scene) {
    scene._under = null; scene._underPortal = false;
    if (scene.scene.key === 'World') { this.portal(scene); return; }
    if (!scene.isDungeon || !this.isLand(scene.dungeonId)) return;
    const m = MAPS.get(ID), at = ([tx, ty]) => ({ x: tx * T + 8, y: ty * T + 8 });
    const L = scene._under = { id: ID, wards: [], vents: [], keepers: null, mourners: null, gates: [], nextReap: 0, bar: null };
    scene._foePlaces = m.foes.map((f) => ({ ...f, ...at([f.tx, f.ty]) })); // all of them first: groups form where a foe stands alone (RR.Packs)
    scene._foePlaces.forEach((f) => RR.mapSpawner(f.type)(scene, f)); // dead bosses stay dead, the rest come back at a bonfire
    m.vents.forEach((v, i) => {
      const p = at(v), s = scene.add.sprite(p.x, p.y, 'under/vent', 0).setDepth(1);
      s.noShadow = true;
      L.vents.push({ ...p, s, t: (i * 1370) % (this.VENT.rest + this.VENT.warn + this.VENT.burn), state: 0, hit: new Set() });
    });
    // ward fires: the bonfires, blue braziers on the long ways, and the whole of Emberwick
    scene.world.spawns.filter((s) => s.type === 'bonfire').forEach((s) => L.wards.push(s));
    ['wmid', 'nmid', 'emid', 'ledge', 'lane', 'mill', 'grove', 'stair', 'left', 'right'].forEach((name) => {
      const n = m.nodes[name];
      if (!n) return;
      const p = at([n[0] - 2, n[1] - 2]), b = scene.add.sprite(p.x, p.y + 8, 'props/brazier_blue').setOrigin(0.5, 1).setDepth(p.y + 8);
      if (scene.anims.exists('props/brazier_blue')) b.play('props/brazier_blue');
      RR.Lights.add(scene, { x: p.x, y: p.y - 4 }, { radius: 70, color: 0x5aa0e8, intensity: 1, flicker: 'magic' });
      L.wards.push(p);
    });
    const town = this.at('town');
    L.wards.push({ ...town, r: (m.nodes.town[2] + 2) * T });
    this.town(scene, L, town);
    ['west', 'east', 'north'].forEach((k) => this.chain(scene, L, k, at(m.nodes[k])));
    m.gates.forEach((g) => this.gate(scene, L, g.id, at([g.x, g.y])));
    this.secrets(scene, L, m);

    const on = (ev, f) => { RR.bus.on(ev, f); scene.events.once('shutdown', () => RR.bus.off(ev, f)); };
    on('player:hurt', () => this.addTorment(this.TORMENT.hit));
    on('enemy:killed', ({ enemy } = {}) => { if (enemy?.scene !== scene) return; enemy.slain = true; this.addTorment(this.TORMENT.kill); });
    on('boss:end', ({ killed, enemy } = {}) => {
      if (!killed || enemy?.scene !== scene) return;
      this.S().torment = 0;
      L.gates.forEach((g) => g.refresh());
      if (enemy.type === 'uw_gaoler') this.emberFromRing(scene, enemy.x, enemy.y);
    });
    // each biome counts as seen the first time you walk into it
    on('region:enter', ({ id, scene: s } = {}) => {
      if (s !== scene || !BIOME_START[id] || flags()[`under_seen_${id}`]) return;
      flags()[`under_seen_${id}`] = true;
      RR.Quests?.evaluateAll?.();
    });
    const K = RR.UIKit;
    L.bar = K.bar(scene, RR.VIEW_W / 2 - 40, 5, 80, 6, { color: 0xc03028, bg: 0x3a1c1c, ghost: false });
    L.bar.container.setScrollFactor(0, 0, true).setDepth(1e6 + 6);
    L.text = K.text(scene, RR.VIEW_W / 2, 12, 'TORMENT', { font: 'small', color: 0xc8a090, align: 'center', fx: 'outline' }).setScrollFactor(0).setDepth(1e6 + 6);
  },

  // Emberwick: huts, a stall, the soul well, blue lamps, and its people
  town(scene, L, c) {
    const Tn = this.TOWN, walls = scene.physics.add.staticGroup();
    Tn.props.forEach(([key, dx, dy, sw, sh]) => {
      const x = c.x + dx * T, y = c.y + dy * T + 8;
      if (!scene.textures.exists(key)) return;
      scene.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y - 2);
      walls.add(scene.add.zone(x, y - sh / 2, sw, sh));
    });
    Tn.lamps.forEach(([dx, dy]) => {
      const x = c.x + dx * T, y = c.y + dy * T + 8, key = 'under/town/lamp';
      if (!scene.textures.exists(key)) return;
      const s = scene.add.sprite(x, y, key, 0).setOrigin(0.5, 1).setDepth(y - 2);
      if (scene.anims.exists(key)) s.play(key);
      walls.add(scene.add.zone(x, y - 2, 6, 4));
      RR.Lights.add(scene, { x, y: y - 22 }, { radius: 46, color: 0x6ab8ff, intensity: 0.85, flicker: 'magic' });
    });
    RR.Lights.add(scene, { x: c.x, y: c.y }, { radius: 60, color: 0x6ab8ff, intensity: 0.7, flicker: 'magic' }); // the well
    scene.physics.add.collider(scene.player, walls);
    Tn.folk.forEach(([id, dx, dy]) => RR.spawners[`npc_${id}`]?.(scene, { x: c.x + dx * T, y: c.y + dy * T }));
  },

  // Pim behind the false wall, the cold vent behind the cracked wall, the humming grave in the Orchard, the Gaoler's ring
  secrets(scene, L) {
    const pim = this.at('pim'), vent = this.at('vent'), grove = this.at('grove', 3, -3);
    if (!flags().uw_wren_free) RR.spawners.npc_uw_pim?.(scene, pim);
    const asking = () => RR.Quests?.state?.('uw_name') === 'active';
    const ember = (flag, x, y, text) => {
      flags()[flag] = true;
      RR.Inventory?.add?.('ember_name', 1);
      RR.FX.ring(scene, x, y - 6, { r0: 4, r1: 40, color: 0x6ab8ff, ms: 700 });
      RR.worldMessage(scene, x, y - 36, text, '#a8d0ff');
      RR.Quests?.evaluateAll?.();
      RR.Save?.requestSave?.();
    };
    // the cold vent
    const cv = scene.add.image(vent.x, vent.y + 2, 'under/town/cold_vent').setDepth(1);
    cv.noShadow = true;
    RR.Lights.add(scene, { x: vent.x, y: vent.y }, { radius: 34, color: 0x6ab8ff, intensity: 0.8, flicker: 'magic' });
    RR.Interact.add(scene, cv, {
      label: () => (flags().uw_ember_vent ? 'A vent, cold and empty' : asking() ? 'Reach into the cold vent' : 'A vent gone cold. It breathes one letter'), range: 26,
      onUse: () => { if (!flags().uw_ember_vent && asking()) ember('uw_ember_vent', vent.x, vent.y, 'An ember of a name. It is cold.'); },
    });
    // the humming grave: its mourners rise once; lay them to rest and the ember is yours
    const gr = scene.add.image(grove.x, grove.y + 8, 'under/town/grave_hum').setOrigin(0.5, 1).setDepth(grove.y + 8);
    RR.Lights.add(scene, { x: grove.x, y: grove.y - 4 }, { radius: 30, color: 0x6ab8ff, intensity: 0.6, flicker: 'magic' });
    RR.Interact.add(scene, gr, {
      label: () => (flags().uw_ember_grave ? 'A quiet grave' : L.mourners ? 'Its mourners will not let you' : asking() ? 'Listen to the humming grave' : 'A grave, humming one note'), range: 26,
      onUse: () => {
        if (flags().uw_ember_grave || L.mourners || !asking()) return;
        RR.worldMessage(scene, grove.x, grove.y - 40, 'Its mourners rise', RED);
        L.mourners = ['uw_weeper', 'uw_weeper', 'uw_weeper'].map((type, i) => {
          const a = (i / 3) * Math.PI * 2, q = { x: grove.x + Math.cos(a) * 44, y: grove.y + Math.sin(a) * 34 };
          const spot = RR.openAt(scene, q.x, q.y) ? q : RR.Respawn.openTileNear(scene, grove.x, grove.y) || grove;
          const e = RR.spawnEnemy(scene, type, spot.x, spot.y, { elite: i === 0, noLoot: true });
          if (e) { e.target = scene.player; e.setState('chase'); }
          return e;
        }).filter(Boolean);
      },
    });
    L.grave = { done: () => ember('uw_ember_grave', grove.x, grove.y, 'The grave goes quiet. An ember lies on it.') };
    // the Gaoler's ember: dropped when he falls (or, if he fell before you knew to look, it lies in his yard)
    if (dead('uw_gaoler') && !flags().uw_ember_key) {
      const y = this.at('yard', 2, 2), s = scene.add.image(y.x, y.y, 'under/ember_name').setDepth(y.y);
      RR.Lights.add(scene, { x: y.x, y: y.y }, { radius: 24, color: 0x6ab8ff, intensity: 0.7, flicker: 'magic' });
      RR.Interact.add(scene, s, { label: () => (asking() ? 'Take the ember from his ring' : 'A ring of keys, and something cold on it'), range: 24, onUse: () => { if (!asking()) return; s.destroy(); ember('uw_ember_key', y.x, y.y, 'The ember he was missing was never his own.'); } });
    }
  },
  emberFromRing(scene, x, y) {
    if (flags().uw_ember_key || RR.Quests?.state?.('uw_name') !== 'active') return;
    scene.time.delayedCall(1600, () => {
      if (!RR.FX.alive(scene)) return;
      flags().uw_ember_key = true;
      RR.Inventory?.add?.('ember_name', 1);
      RR.worldMessage(scene, x, y - 40, 'On his ring, an ember of a name', '#a8d0ff');
      RR.Quests?.evaluateAll?.();
    });
  },

  // A gate across the passage between two biomes: a wall of fire you cannot cross until it opens.
  gate(scene, L, id, p) {
    const G = this.GATES[id], g = this.gateSprite(scene, p.x, p.y + 20, 0.25), wall = scene.add.zone(p.x, p.y, 24, 5 * T + 8);
    scene.physics.add.existing(wall, true);
    const cols = [scene.physics.add.collider(scene.player, wall), scene.enemies && scene.physics.add.collider(scene.enemies, wall)].filter(Boolean);
    const zone = scene.add.zone(p.x, p.y, 16, 16);
    zone.active = true;
    const gate = { id, wall, refresh: () => {
      const shut = !!G.shut(), a = shut ? 1 : 0.25;
      scene.tweens.add({ targets: [g.s], alpha: a, duration: 900 });
      g.l.intensity = a;
      wall.body.enable = shut;
      cols.forEach((c) => { c.active = shut; });
    } };
    L.gates.push(gate);
    gate.refresh();
    RR.Interact.add(scene, zone, {
      label: () => G.shut() || G.name, range: 34, enabled: () => !!G.shut(),
      onUse: () => RR.worldMessage(scene, p.x, p.y - 46, G.shut(), RED),
    });
  },

  chain(scene, L, k, p) {
    const s = scene.add.sprite(p.x, p.y + 8, 'under/chain', 0).setOrigin(0.5, 1).setDepth(p.y + 8);
    const light = RR.Lights.add(scene, { x: p.x, y: p.y - 14 }, { radius: 60, color: 0xc03028, intensity: 0.9, flicker: 'magic' });
    const broken = () => { s.setFrame(1); light.destroy(); };
    if (this.S().chains[k]) { broken(); return; }
    RR.Interact.add(scene, s, {
      label: () => (['active', 'done'].includes(RR.Quests?.state?.('mq5_chains')) ? 'Break the soul chain' : 'A soul chain. Someone in Emberwick will know of it'), range: 30,
      enabled: () => !this.S().chains[k] && !L.keepers,
      onUse: () => {
        if (RR.Quests?.state?.('mq5_chains') !== 'active') return;
        RR.FX.shake(scene, 0.005, 400);
        RR.worldMessage(scene, p.x, p.y - 40, 'Its keepers wake', RED);
        const types = this.KEEPERS[k], list = types.map((type, i) => {
          const a = (i / types.length) * Math.PI * 2 + 0.5, q = { x: p.x + Math.cos(a) * 52, y: p.y + Math.sin(a) * 40 };
          const spot = RR.openAt(scene, q.x, q.y) ? q : RR.Respawn.openTileNear(scene, p.x, p.y) || p;
          RR.playOnce(scene, 'fx/shadow_portal', spot.x, spot.y - 4, { fps: 10, tint: FIRE });
          const e = RR.spawnEnemy(scene, type, spot.x, spot.y, { elite: i === 0 });
          if (e) { e.target = scene.player; e.setState('chase'); }
          return e;
        }).filter(Boolean);
        L.keepers = { list, done: () => {
          this.S().chains[k] = true;
          broken();
          const left = this.chainsLeft();
          RR.FX.ring(scene, p.x, p.y - 10, { r0: 6, r1: 80, color: FIRE, ms: 700 });
          RR.FX.shake(scene, 0.008, 500);
          RR.worldMessage(scene, p.x, p.y - 40, left ? `The chain breaks. ${left} left` : 'The last chain breaks. The gate is open', PALE);
          flags()[`under_chain_${k}`] = true;
          if (!left) { flags().under_chains = true; L.gates.forEach((g) => g.refresh()); }
          RR.Quests?.evaluateAll?.();
          RR.bus.emit('under:chain', { id: k, left });
          RR.Save?.requestSave?.();
        } };
      },
    });
  },

  // The Pit has seen you.
  reap(scene) {
    const p = scene.player;
    this.S().torment = this.TORMENT.after;
    RR.bus.emit('under:torment', {});
    RR.FX.shake(scene, 0.006, 500);
    RR.FX.callout(scene, p.x, p.y - 34, 'THE PIT SEES YOU', 0xd04030);
    [0, 1].forEach((i) => {
      const a = Math.random() * Math.PI + i * Math.PI, q = { x: p.x + Math.cos(a) * 70, y: p.y + Math.sin(a) * 50 };
      const s = RR.openAt(scene, q.x, q.y) ? q : RR.Respawn.openTileNear(scene, p.x, p.y);
      if (!s) return;
      RR.Telegraph.circle(scene, s.x, s.y, 16, 900);
      scene.time.delayedCall(900, () => {
        if (!RR.FX.alive(scene) || p.state === 'dead') return;
        const e = RR.spawnEnemy(scene, 'uw_reaver', s.x, s.y, { noLoot: true });
        if (e) { e.target = p; e.setState('chase'); }
      });
    });
  },

  update(scene, time, delta) {
    const L = scene._under, p = scene.player, dt = delta / 1000;
    if (!L) { if (scene.scene.key === 'World' && !scene._underPortal && this.open()) this.portal(scene); return; }
    if (!p?.active) return;
    const st = this.S(), R = this.TORMENT, alive = p.state !== 'dead', bossUp = !!RR.Travel?.inBossFight?.(scene);
    if (!alive) st.torment = 0;
    else {
      const warded = L.wards.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < (w.r || R.wardRange));
      this.addTorment((warded ? R.ward : bossUp ? 0 : R.perSec) * dt); // a boss is torment enough
      if (st.torment >= 100) { if (bossUp) st.torment = 99; else this.reap(scene); }
    }
    L.bar.set(st.torment, 100, true);
    L.bar.setVisible(!bossUp); L.text.setVisible(!bossUp); // the boss bar goes there
    if (L.keepers && L.keepers.list.every((e) => !e.active || e.dead)) { const k = L.keepers; L.keepers = null; if (alive && k.list.every((e) => e.slain)) k.done(); } // resting sends them away unbeaten
    if (L.mourners && L.mourners.every((e) => !e.active || e.dead)) { const ms = L.mourners; L.mourners = null; if (alive && ms.every((e) => e.slain)) L.grave.done(); }

    const V = this.VENT, all = V.rest + V.warn + V.burn, view = scene.cameras.main.worldView;
    L.vents.forEach((v) => {
      v.t = (v.t + delta) % all;
      const now = v.t < V.rest ? 0 : v.t < V.rest + V.warn ? 1 : 2, near = v.x > view.x - 40 && v.x < view.right + 40 && v.y > view.y - 40 && v.y < view.bottom + 60;
      if (now !== v.state) {
        v.state = now;
        v.s.setFrame(now ? 1 : 0);
        if (near && now === 1) RR.Telegraph.circle(scene, v.x, v.y, V.r, V.warn);
        if (now === 2) {
          v.hit.clear();
          if (near) { const f = scene.add.sprite(v.x, v.y + 6, 'under/vent_fire').setOrigin(0.5, 1).setDepth(v.y + 8).setBlendMode(Phaser.BlendModes.ADD); if (scene.anims.exists('under/vent_fire')) f.play('under/vent_fire'); scene.time.delayedCall(V.burn, () => f.destroy()); }
        }
      }
      if (now !== 2 || !near) return;
      const inside = (o) => !v.hit.has(o) && Math.hypot(o.x - v.x, (o.y - v.y) / 0.7) < V.r;
      if (alive && inside(p) && !p.isInvulnerable()) { v.hit.add(p); p.hurt(V.dmg, null, { knock: 120, angle: Math.atan2(p.y - v.y, p.x - v.x) }); if (p.state !== 'dead') RR.Combat.applyStatus(p, 'burn', { dps: 4, duration: 1500 }); }
      RR.Combat.enemiesNear(scene, v.x, v.y, V.r).forEach((e) => {
        if (e.boss || !inside(e)) return;
        v.hit.add(e);
        e.hp = Math.max(0, e.hp - V.dmg * 2);
        RR.FX.damageNumber(scene, e.x, e.y - 14, V.dmg * 2, { color: FIRE });
        if (e.hp <= 0) e.die(true);
      });
    });
  },
};

// One land, and its three biomes. The lava between the ledges is drawn and lit by src/world/wyrm_lava.js (lava: true).
// The land is painted in chunks round the player (chunked: true, src/world/dungeon_dressing.js), each biome with its own sheets.
const EXIT = { region: U.PORTAL.region, x: U.PORTAL.tx, y: U.PORTAL.ty + 1 };
RR.dungeons[ID] = {
  name: 'The Underworld', tier: 4, danger: 4.25, exit: EXIT, lava: true, chunked: true, packs: { chance: 0.5, max: 4, lone: 5 }, theme: 'uw_shelf', ambient: 'ember', darkness: 0.62,
  get map() { return MAPS.get(ID).map; },
  sheetAt: (x, y) => MAPS.biomeAt(ID, x, y, 5), // a ragged seam where two biomes meet
  biomeAt: (tx) => MAPS.biomeAt(ID, tx),
};
const biome = (id, o) => { RR.dungeons[id] = { tier: 4, exit: EXIT, lava: true, alias: ID, spawnAt: () => U.at(BIOME_START[id], 0, 2), ...o }; };
biome('uw_shelf', { name: 'The Cinder Shelf', danger: 4.25, ambient: 'ember', darkness: 0.62, grade: { gain: [1.16, 0.9, 0.84], sat: 1 } });
biome('uw_orchard', { name: 'The Bone Orchard', danger: 4.5, ambient: 'ash', darkness: 0.66, grade: { gain: [1.08, 0.92, 0.96], sat: 0.8 } });
biome('uw_sun', { name: 'The Black Sun', danger: 4.75, ambient: 'ember', darkness: 0.6, grade: { gain: [1.2, 0.84, 0.86], sat: 1.05 } });
// saves from before v0.38: a fire rested at in one of the old lands is the first fire of its biome now
RR.bus.on('game:loaded', () => {
  const b = RR.state.player?.bonfire;
  if (!b || !BIOME_START[b.place]) return;
  const n = MAPS.get(ID).nodes[BIOME_START[b.place]];
  Object.assign(b, { place: ID, x: (n[0] - 3) * T + 8, y: n[1] * T + 8, id: `Dungeon:${n[0] - 3},${n[1]}` });
});
Object.assign(RR.ANIM_FPS, { 'under/portal': 8, 'under/vent_fire': 6, 'under/town/lamp': 3 });
Object.assign(RR.STRIPS, { 'under/portal': 6, 'under/chain': 2, 'under/vent': 2, 'under/vent_fire': 5, 'under/town/lamp': 2 });

RR.addWorldPlugin({ name: 'under', create: (s) => U.create(s), update: (s, t, d) => U.update(s, t, d) });
})();
