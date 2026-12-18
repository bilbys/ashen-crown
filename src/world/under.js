// The Underworld at work: the portal in Hollowmere, the gates between the three lands, and what is new down there.
//   torment   rises by itself, faster when you are hit; kills and ward fires bring it down. At 100 the Pit sends two reavers.
//   vents     cracks in the ground: they glow (1 s), then a pillar of fire stands in them. It burns foes as well.
//   chains    three soul chains hold the gate of the Cinder Shelf. Touch one and its keepers come; beat them and it breaks.
// Saved in RR.ns('under') = {chains: {west, east, north}, torment}. Maps: src/world/_under_maps.js. Foes: src/entities/*_under.js.
// Events: under:chain {id, left}, under:torment {} (it reached 100), under:portal {} (first seen open)
(() => {
const T = RR.TILE, MAPS = RR.UnderMaps, flags = () => RR.Cond.flags();
const FIRE = 0xff5a1f, PALE = '#e8c8a8', RED = '#d04030';
const dead = (type) => !!RR.state.world?.bossesKilled?.[type];

const U = RR.Under = {
  PORTAL: { region: 'hollowmere', tx: 24, ty: 20 },
  TORMENT: { perSec: 0.9, hit: 6, kill: -8, ward: -22, wardRange: 62, after: 35 },
  VENT: { rest: 4600, warn: 1000, burn: 900, r: 17, dmg: 17 },
  KEEPERS: { west: ['uw_hound', 'uw_hound', 'uw_imp'], east: ['uw_brute', 'uw_imp', 'uw_imp'], north: ['uw_weeper', 'uw_brute', 'uw_hound'] },
  // land -> its way on: the node the gate stands at, where it leads, and what still holds it shut (null = open)
  GATES: {
    uw_shelf: { node: 'gate', to: 'uw_orchard', shut: () => { const n = U.chainsLeft(); return n ? `Held by ${n} soul chain${n > 1 ? 's' : ''}` : null; } },
    uw_orchard: { node: 'gate', to: 'uw_sun', shut: () => (dead('uw_gaoler') ? null : 'The Gaoler has the key') },
  },

  S() { const s = RR.ns('under', { chains: {}, torment: 0 }); s.chains = s.chains || {}; return s; },
  open: () => !!flags().act4_done,
  chainsLeft() { const c = this.S().chains; return ['west', 'east', 'north'].filter((k) => !c[k]).length; },
  isLand: (id) => !!MAPS.PLANS[id],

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
    RR.Interact.add(scene, at, { label: 'Go down', range: 30, onUse: () => { flags().under_entered = true; RR.enterDungeon(scene, 'uw_shelf', { x, y: y + 14 }); } });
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
    const id = scene.dungeonId;
    if (!scene.isDungeon || !this.isLand(id)) return;
    const m = MAPS.get(id), at = ([tx, ty]) => ({ x: tx * T + 8, y: ty * T + 8 });
    const L = scene._under = { id, wards: [], vents: [], keepers: null, gate: null, nextReap: 0, bar: null };
    m.foes.forEach((f) => RR.mapSpawner(f.type)(scene, { ...f, ...at([f.tx, f.ty]) })); // dead bosses stay dead, the rest come back at a bonfire
    m.vents.forEach((v, i) => {
      const p = at(v), s = scene.add.sprite(p.x, p.y, 'under/vent', 0).setDepth(1);
      s.noShadow = true;
      L.vents.push({ ...p, s, t: (i * 1370) % (this.VENT.rest + this.VENT.warn + this.VENT.burn), state: 0, hit: new Set() });
    });
    // ward fires: the bonfire itself, and blue braziers on the long ways
    scene.world.spawns.filter((s) => s.type === 'bonfire').forEach((s) => L.wards.push(s));
    Object.entries(m.nodes).forEach(([name, [tx, ty]]) => {
      if (!['cross', 'heart', 'grove', 'mill', 'brink', 'stair'].includes(name)) return;
      const p = at([tx - 2, ty - 2]), b = scene.add.sprite(p.x, p.y + 8, 'props/brazier_blue').setOrigin(0.5, 1).setDepth(p.y + 8);
      if (scene.anims.exists('props/brazier_blue')) b.play('props/brazier_blue');
      RR.Lights.add(scene, { x: p.x, y: p.y - 4 }, { radius: 70, color: 0x5aa0e8, intensity: 1, flicker: 'magic' });
      L.wards.push(p);
    });
    if (id === 'uw_shelf') ['west', 'east', 'north'].forEach((k) => this.chain(scene, L, k, at(m.nodes[k])));
    const G = this.GATES[id];
    if (G) this.gate(scene, L, G, at(m.nodes[G.node]));

    const on = (ev, f) => { RR.bus.on(ev, f); scene.events.once('shutdown', () => RR.bus.off(ev, f)); };
    on('player:hurt', () => this.addTorment(this.TORMENT.hit));
    on('enemy:killed', ({ enemy } = {}) => { if (enemy?.scene !== scene) return; enemy.slain = true; this.addTorment(this.TORMENT.kill); });
    on('boss:end', ({ killed, enemy } = {}) => { if (killed && enemy?.scene === scene) { this.S().torment = 0; L.gate?.refresh(); } });
    const K = RR.UIKit;
    L.bar = K.bar(scene, RR.VIEW_W / 2 - 40, 5, 80, 6, { color: 0xc03028, bg: 0x3a1c1c, ghost: false });
    L.bar.container.setScrollFactor(0, 0, true).setDepth(1e6 + 6);
    L.text = K.text(scene, RR.VIEW_W / 2, 12, 'TORMENT', { font: 'small', color: 0xc8a090, align: 'center', fx: 'outline' }).setScrollFactor(0).setDepth(1e6 + 6);
    if (!flags()[`under_seen_${id}`]) {
      flags()[`under_seen_${id}`] = true;
      RR.Quests?.evaluateAll?.();
    }
  },

  gate(scene, L, G, p) {
    const g = this.gateSprite(scene, p.x, p.y, 0.25), zone = scene.add.zone(p.x, p.y, 16, 16);
    zone.active = true;
    L.gate = { refresh: () => { const a = G.shut() ? 0.25 : 1; scene.tweens.add({ targets: [g.s], alpha: a, duration: 900 }); g.l.intensity = a; } };
    L.gate.refresh();
    RR.Interact.add(scene, zone, {
      label: () => G.shut() || 'Go deeper', range: 30,
      onUse: () => {
        const why = G.shut();
        if (why) { RR.worldMessage(scene, p.x, p.y - 46, why, RED); return; }
        RR.enterDungeon(scene, G.to, scene.returnTo);
      },
    });
  },

  chain(scene, L, k, p) {
    const s = scene.add.sprite(p.x, p.y + 8, 'under/chain', 0).setOrigin(0.5, 1).setDepth(p.y + 8);
    const light = RR.Lights.add(scene, { x: p.x, y: p.y - 14 }, { radius: 60, color: 0xc03028, intensity: 0.9, flicker: 'magic' });
    const broken = () => { s.setFrame(1); light.destroy(); };
    if (this.S().chains[k]) { broken(); return; }
    RR.Interact.add(scene, s, {
      label: 'Break the soul chain', range: 30, enabled: () => !this.S().chains[k] && !L.keepers,
      onUse: () => {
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
          if (!left) { flags().under_chains = true; L.gate?.refresh(); }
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
      const warded = L.wards.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < R.wardRange);
      this.addTorment((warded ? R.ward : bossUp ? 0 : R.perSec) * dt); // a boss is torment enough
      if (st.torment >= 100) { if (bossUp) st.torment = 99; else this.reap(scene); }
    }
    L.bar.set(st.torment, 100, true);
    L.bar.setVisible(!bossUp); L.text.setVisible(!bossUp); // the boss bar goes there
    if (L.keepers && L.keepers.list.every((e) => !e.active || e.dead)) { const k = L.keepers; L.keepers = null; if (alive && k.list.every((e) => e.slain)) k.done(); } // resting sends them away unbeaten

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

// The three maps as dungeons. The lava between the ledges is drawn and lit by src/world/wyrm_lava.js (lava: true).
const land = (id, o) => {
  RR.dungeons[id] = { tier: 4, exit: { region: U.PORTAL.region, x: U.PORTAL.tx, y: U.PORTAL.ty + 1 }, lava: true, get map() { return MAPS.get(id).map; }, ...o };
};
land('uw_shelf', { name: 'The Cinder Shelf', danger: 4.25, ambient: 'ember', darkness: 0.62, grade: { gain: [1.16, 0.9, 0.84], sat: 1 } });
land('uw_orchard', { name: 'The Bone Orchard', danger: 4.5, ambient: 'ash', darkness: 0.66, grade: { gain: [1.08, 0.92, 0.96], sat: 0.8 } });
land('uw_sun', { name: 'The Black Sun', danger: 4.75, ambient: 'ember', darkness: 0.6, grade: { gain: [1.2, 0.84, 0.86], sat: 1.05 } });
Object.assign(RR.ANIM_FPS, { 'under/portal': 8, 'under/vent_fire': 6 });
Object.assign(RR.STRIPS, { 'under/portal': 6, 'under/chain': 2, 'under/vent': 2, 'under/vent_fire': 5 });

RR.addWorldPlugin({ name: 'under', create: (s) => U.create(s), update: (s, t, d) => U.update(s, t, d) });
})();
