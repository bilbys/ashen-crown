// RR.Wardens (v1.4): somebody holds each road onward. When a pass's condition is met (RR.PASS_RULES, src/world/passes.js)
// the barrier does not simply fall: it stirs, parts, and the warden of that road steps out with its mates. The way shuts
// behind the hero until the warden is dead; then the land is open for good. Lose, and it waits there at full health.
//   RR.PASS_WARDENS[region] = { type (any RR.ENEMY_TYPES id), name, title, traits (RR.ELITE_TRAITS), mates: [types],
//                               pace (RR.BOSS_PACE), hp / dmg (before the land's danger and the difficulty), scale, drop (item id),
//                               behind (what E on the barrier says once it is ready to fight) }
//   RR.Wardens.holds(region)            does a living warden still keep this road?
//   RR.Wardens.call(region)             console: the warden here and now, around the player (true when it came)
//   RR.Wardens.slay(region) .restore(region)   console: dead without a fight / alive again (and its pass shut)
//   RR.Wardens.fight                    the fight going on: {id, foe, mates, ...} or null
//   State: RR.ns('wardens', { slain: {region: true} }). Events: 'warden:rise' {region, enemy}, 'warden:slain' {region}.
// A land that is open already never gets one, and the Ashen Wood has none (its stakes are only stakes).
// The champion comes from RR.Heroes and the closed ring from RR.Ambush; without them the small stand-ins below serve.
(() => {
  RR.PASS_WARDENS = {
    weeping_fen: {
      type: 'spider', name: 'Nettlemaw', title: 'Who Wove the Fen-folk\'s Shrouds', traits: ['vortex'], mates: ['spider', 'spider'], pace: 'duelist', scale: 1.7, drop: 'ashsilk_wraps',
      behind: 'Silk shivers behind the thorns. Something there has smelled the blue fire.',
    },
    sunken_coast: {
      type: 'drowned_sailor', name: 'Bosun Harrow', title: 'Last Off the Grey Gull', traits: ['shielded'], mates: ['drowned_sailor', 'ghoul'], pace: 'brute', scale: 1.5, drop: 'tower_shield',
      behind: 'Someone behind the thorns is calling a watch. Nobody answers him.',
    },
    bone_fields: {
      type: 'skeleton', name: 'Sergeant Odo Vane', title: 'Who Was Never Told to Stand Down', traits: ['shielded', 'chained'], mates: ['skeleton', 'cultist'], pace: 'duelist', scale: 1.6, drop: 'bone_aegis',
      behind: 'A drum beats behind the wall of the dead. It is keeping time with your steps.',
    },
    frostfang: {
      type: 'wolf', name: 'Old Greymother', title: 'Who Ate the Queen\'s Guard', traits: ['frenzied', 'vortex'], mates: ['wolf', 'wolf'], pace: 'frenzy', scale: 1.7, drop: 'frost_crown',
      behind: 'Breath smokes through the cracks in the rime. It is not the wind.',
    },
    blackspire: {
      type: 'blight_knight', name: 'Ser Corvane', title: 'Who Would Not Leave His King', traits: ['molten', 'vortex'], mates: ['cultist', 'ash_wraith'], pace: 'brute', scale: 1.55, drop: 'oathbreaker',
      behind: 'Armour shifts in the dark. He has heard you count the blades.',
    },
    pale_wood: {
      type: 'hollow_stag', name: 'The Tenth Stag', title: 'Whom the Hunt Let Go', traits: ['frenzied', 'chained'], mates: ['pale_hound', 'pale_hound'], pace: 'frenzy', scale: 1.35, drop: 'shadowstep_boots',
      behind: 'Something paces behind the old rime. You can hear antlers scrape the ice.',
    },
    hollow_sea: {
      type: 'ash_djinn', name: 'Ishkeret', title: 'Mask of the Last Tithe', traits: ['mortar', 'vortex'], mates: ['sand_husk', 'sand_husk'], pace: 'tide', scale: 1.5, drop: 'dancers_soles',
      behind: 'The dark hums like a jar in the wind. There is a face in it, or a mask.',
    },
    wyrmspine: {
      type: 'forge_thrall', name: 'Foreman Dure', title: 'Who Still Counts the Blades', traits: ['molten', 'mortar'], mates: ['cinder_whelp', 'cinder_whelp'], pace: 'duelist', scale: 1.35, drop: 'wyrmtooth_glaive',
      behind: 'A hammer falls behind the dark, slow and even. He has reached nine hundred and ninety-nine.',
    },
  };

  const T = RR.TILE || 16, R = 88, STIR = 1500, ENTER = 700;
  const HP = 340, DMG = 16; // of a warden in a land of danger 1 (a dungeon boss has 440 to 560)
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const isShut = (scene) => new Set((scene._passes?.gates || []).flatMap((g) => g.parts.map((q) => `${Math.floor(q.wall.x / T)},${Math.floor(q.wall.y / T)}`)));
  const open = (scene, tx, ty) => { const t = scene.solids?.getTileAt(tx, ty); return !!t && !t.collides; };
  // Every tile that can be walked to from (x, y) within `far` px of it, shut gates standing: [{tx, ty, x, y}].
  const flood = (scene, x, y, far) => {
    const shut = isShut(scene), sx = Math.floor(x / T), sy = Math.floor(y / T), seen = new Set([`${sx},${sy}`]), q = [[sx, sy]];
    for (let n = 0; n < q.length; n++) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tx = q[n][0] + i, ty = q[n][1] + j, k = `${tx},${ty}`;
      if (seen.has(k) || shut.has(k) || !open(scene, tx, ty) || dist(tx * T + T / 2, ty * T + T / 2, x, y) > far) continue;
      seen.add(k); q.push([tx, ty]);
    }
    return q.map(([tx, ty]) => ({ tx, ty, x: tx * T + T / 2, y: ty * T + T / 2 }));
  };

  // ---------------------------------------------------------------- stand-ins (only while the real ones are missing)
  const Heroes = {
    make(scene, o, x, y) {
      const e = RR.spawnEnemy(scene, o.type, x, y, { elite: true, traits: o.traits });
      if (!e) return null;
      e.displayName = `${o.name}\n${o.title}`;
      e.hero = o;
      return e;
    },
    slain(e) {
      const o = e.hero, tier = RR.Loot.tierOf(e.scene, e.x, e.y);
      if (o.drop) RR.Loot.drop(e.scene, e.x, e.y, o.drop, { tier });
      if (o.gold) RR.Loot.drop(e.scene, e.x, e.y, 'gold', { qty: o.gold });
      if (o.xp) RR.Progress?.addXp?.(o.xp, 'warden');
      RR.bus.emit('hero:slain', { id: o.id });
    },
  };
  const Ambush = {
    start(scene, o) {
      const A = { scene, o, wave: -1, foes: [], imgs: [], over: false, group: scene.physics.add.staticGroup() };
      const inside = flood(scene, o.x, o.y, o.r), set = new Set(inside.map((c) => `${c.tx},${c.ty}`)), shut = isShut(scene), key = `passes/${o.kind}`;
      inside.forEach((c) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const tx = c.tx + i, ty = c.ty + j, k = `${tx},${ty}`;
        if (set.has(k) || shut.has(k) || !open(scene, tx, ty)) continue;
        set.add(k);
        const w = scene.add.zone(tx * T + T / 2, ty * T + T / 2, T, T);
        scene.physics.add.existing(w, true); A.group.add(w);
        if (!scene.textures.exists(key)) continue;
        const im = scene.add.image(w.x, ty * T + T, key).setOrigin(0.5, 1).setDepth(ty * T + T).setFlipX((tx + ty) % 2 === 0).setScale(1, 0.1);
        scene.tweens.add({ targets: im, scaleY: 1, duration: 260, delay: 20 * ((tx * 7 + ty * 3) % 12), ease: 'Back.out' });
        A.imgs.push(im);
      } });
      A.cols = [scene.physics.add.collider(scene.player, A.group), scene.physics.add.collider(scene.enemies, A.group)];
      A.next = () => {
        A.foes = (o.waves[++A.wave] || []).map((w, i) => {
          const at = inside[Math.floor((i + 0.5) * inside.length / (o.waves[A.wave].length + 1))] || o;
          if (typeof w === 'function') return w(scene, at.x, at.y);
          const elite = w.endsWith('!');
          return RR.spawnEnemy(scene, elite ? w.slice(0, -1) : w, at.x, at.y, { elite, tier: o.tier, summoned: true });
        }).filter(Boolean);
      };
      A.end = (won) => {
        if (A.over) return;
        A.over = true;
        scene.events.off('update', A.tick);
        A.cols.forEach((c) => c.destroy());
        A.group.destroy(true);
        A.imgs.forEach((im) => scene.tweens.add({ targets: im, alpha: 0, scaleY: 0.2, duration: 380, onComplete: () => im.destroy() }));
        o.onDone?.({ won });
      };
      A.stop = () => A.end(false);
      A.tick = () => {
        const p = scene.player;
        if (!p?.active || p.state === 'dead' || dist(p.x, p.y, o.x, o.y) > o.r + 160) { A.end(false); return; }
        if (A.foes.every((e) => !e.active || e.dead)) { if (A.wave + 1 < o.waves.length) A.next(); else A.end(true); }
      };
      A.next();
      scene.events.on('update', A.tick);
      scene.events.once('shutdown', () => { A.over = true; scene.events.off('update', A.tick); });
      return A;
    },
  };

  // ---------------------------------------------------------------- the wardens
  const W = RR.Wardens = {
    fight: null,
    hold: null, // after a lost or broken fight: nobody comes again until the hero has stepped away
    S: () => RR.ns('wardens', { slain: {} }),
    has: (id) => !!RR.PASS_WARDENS[id] && !!RR.ENEMY_TYPES?.[RR.PASS_WARDENS[id].type],
    holds(id) { return this.has(id) && !this.S().slain[id] && !RR.Passes.isOpen(id); },
    look(id) { return this.holds(id) && RR.Passes.ready(id) ? RR.PASS_WARDENS[id].behind : null; },

    // The hero stands before gate `g` with what it asks for (called a few times a second by RR.Passes.update).
    meet(scene, g, id, time) {
      const p = scene.player;
      if (this.fight || this.hold || scene._dying || p.state === 'dead' || RR.Interact?.locked) return;
      const s = this.stir;
      if (!s || s.g !== g || time > s.seen + 1200) { // a warning first
        this.stir = { g, at: time + STIR, seen: time };
        g.parts.forEach(({ img }) => img && scene.tweens.add({ targets: img, x: img.x + 1, duration: 60, yoyo: true, repeat: 11 }));
        RR.worldMessage(scene, p.x, p.y - 30, 'Something moves behind it.', '#e0a060');
        RR.FX?.shake?.(scene, 0.002, 500);
        return;
      }
      s.seen = time;
      if (time >= s.at) { this.stir = null; this.rise(scene, id, g); }
    },

    // Opens the ring and lets the warden step out of gate `g` (or, with no gate, out of the ground beside the hero).
    rise(scene, id, g) {
      const d = RR.PASS_WARDENS[id], p = scene.player, land = RR.regions[id] || {};
      const area = flood(scene, p.x, p.y, R * 1.5);
      const toGate = (c) => (g ? Math.min(...g.parts.map((q) => dist(c.x, c.y, q.wall.x, q.wall.y))) : 60);
      // where it comes to stand: close to the gate, not on the hero's toes
      let spot = null, best = 1e9;
      area.forEach((c) => {
        const dp = dist(c.x, c.y, p.x, p.y), v = Math.abs(toGate(c) - 20) + Math.max(0, 44 - dp) * 2 + dp * 0.4;
        if (dp <= R && v < best) { best = v; spot = c; }
      });
      if (!spot) return false;
      // the ring: as much open ground as there is, with both of them well inside
      let mid = spot, room = -1;
      area.forEach((c) => {
        if (dist(c.x, c.y, p.x, p.y) > R - 26 || dist(c.x, c.y, spot.x, spot.y) > R - 26) return;
        let n = 0;
        for (const o of area) if (Math.abs(o.x - c.x) < R && dist(o.x, o.y, c.x, c.y) < R - 8) n++;
        if (n > room) { room = n; mid = c; }
      });
      const door = g ? g.parts.reduce((a, b) => (dist(b.wall.x, b.wall.y, spot.x, spot.y) < dist(a.wall.x, a.wall.y, spot.x, spot.y) ? b : a)).wall : spot;
      const F = this.fight = { id, scene, foe: null, x: mid.x, y: mid.y, done: false, xp: 0 };
      // the barrier parts for a moment
      g?.parts.forEach(({ img, wall }) => {
        if (!img || dist(wall.x, wall.y, door.x, door.y) > 22) return;
        const x = wall.x;
        scene.tweens.killTweensOf(img); img.setAlpha(1).setX(x);
        scene.tweens.add({ targets: img, x: x + (x < door.x || (x === door.x && wall.y < door.y) ? -10 : 10), duration: 220, hold: ENTER, yoyo: true, onComplete: () => img.active && img.setX(x) });
      });
      const tier = land.tier || 1, danger = land.danger ?? tier;
      const make = () => {
        const e = (RR.Heroes || Heroes).make(scene, { id: `warden_${id}`, type: d.type, name: d.name, title: d.title, traits: d.traits, hpMul: 1, dmgMul: 1, scale: d.scale, drop: d.drop, gold: 60 * tier, xp: 80 * tier }, spot.x, spot.y);
        if (e) this.fit(e, d, tier, danger);
        F.foe = e;
        if (e) this.enter(scene, F, e, door, spot);
        return e;
      };
      F.ring = (RR.Ambush || Ambush).start(scene, {
        x: mid.x, y: mid.y, r: R, waves: [[make, ...d.mates.filter((m) => RR.ENEMY_TYPES[m.replace('!', '')])]], tier, kind: g?.kind || RR.PASS_RULES[id].kind, title: `${d.name}, ${d.title}`,
        onDone: () => { if (this.fight === F && !F.won) this.end(false); },
      });
      return true;
    },

    // A warden is measured by the land it keeps, not by the ground it happens to stand on or the size of its kind.
    fit(e, d, tier, danger) {
      const D = RR.Difficulty?.def || { hp: 1, dmg: 1 }, hp = RR.tierScale('hp', danger + e.ngPlus) * D.hp;
      e.tier = tier; e.danger = danger; e.power = danger + e.ngPlus;
      e.hp = e.maxHp = Math.round((d.hp || HP) * hp);
      e.dmg = (d.dmg || DMG) * 1.35 * RR.tierScale('dmg', e.power) * D.dmg;
      e.poise = e.maxPoise = e.maxHp * 0.2; // it staggers after every fifth of its health or so
      e.pace = RR.BOSS_PACE?.[d.pace] || null;
      e.baseScale = (e.def.scale ?? 1) * (d.scale || 1.4);
      e.setScale(e.baseScale);
      if (e.tr) { // the ward was measured before
        if (e.tr.wardMax) e.tr.ward = e.tr.wardMax = Math.round(e.maxHp * 0.12);
      }
      e.warden = true;
    },

    // It walks out of the barrier; nothing can touch it on the way, and it touches nothing.
    enter(scene, F, e, door, spot) {
      e.invuln = true; e.thinkAt = Infinity; e.idleFor = Infinity;
      e.home = { x: F.x, y: F.y };
      e.setPosition(door.x, door.y).setAlpha(0);
      e.body.enable = false;
      RR.FX?.burst?.(scene, door.x, door.y - 6, 'fx/dust', { count: RR.LOW_FX ? 5 : 12, speed: 40, life: 600 });
      scene.tweens.add({ targets: e, alpha: e.baseAlpha, duration: 260 });
      scene.tweens.add({
        targets: e, x: spot.x, y: spot.y, duration: ENTER, ease: 'Sine.out', onComplete: () => {
          if (!e.active || e.dead) return;
          e.body.enable = true; e.body.reset(spot.x, spot.y);
          e.invuln = false; e.thinkAt = 0; e.idleFor = null; e.setAlpha(e.baseAlpha);
          RR.FX?.shake?.(scene, 0.005, 260);
          RR.FX?.ring?.(scene, e.x, e.y, { r0: 6, r1: 46, color: 0xe0a060, ms: 420 });
        },
      });
      RR.Audio?.play?.('quest_note');
      RR.bus.emit('warden:rise', { region: F.id, enemy: e });
    },

    mates(F) { return F.scene.enemies?.getChildren().filter((e) => e !== F.foe && e.active && !e.dead && !e.ally && dist(e.x, e.y, F.x, F.y) < R + 12) || []; },

    // The warden is down: its mates lose heart, the ring falls, the land is open.
    won(F) {
      F.won = true;
      this.S().slain[F.id] = true;
      if (!RR.Heroes) Heroes.slain(F.foe);
      RR.bus.emit('warden:slain', { region: F.id });
      const { scene, id } = F;
      scene.time.delayedCall(700, () => {
        this.mates(F).forEach((e) => e.die(false));
        // what splits in two on death, or was still rising, goes as well
        scene.time.delayedCall(900, () => {
          this.mates(F).forEach((e) => e.die(false));
          if (this.fight === F) this.fight = null;
          this.stop(F);
          RR.Passes.open(id);
          if (RR.Save?.ready) RR.Save.requestSave?.();
        });
      });
    },
    // Lost, fled or called off: the ring falls and it goes back behind its barrier.
    end() {
      const F = this.fight;
      if (!F) return;
      this.fight = null; this.stir = null;
      this.hold = { x: F.x, y: F.y };
      this.mates(F).forEach((e) => { if (e.opts?.mapSpawn !== true) e.destroy(); });
      if (F.foe?.active && !F.foe.dead) F.foe.destroy();
      this.stop(F);
    },
    stop(F) { if (F.ring?.stop) F.ring.stop(); else RR.Ambush?.stop?.(F.scene); },

    update(scene) {
      const p = scene.player, F = this.fight;
      if (this.hold && dist(p.x, p.y, this.hold.x, this.hold.y) > R + 70) this.hold = null;
      if (!F || F.scene !== scene || F.won) return;
      if (!F.foe) return;
      if ((!F.foe.active && !F.foe.dead) || p.state === 'dead' || dist(p.x, p.y, F.x, F.y) > R + 200) this.end();
    },

    // ---------------------------------------------------------------- for the console
    call(id) {
      const scene = RR.UIKit?.gameScene?.();
      if (!this.has(id) || this.fight || scene?.scene.key !== 'World' || RR.Ambush?.active?.(scene)) return false;
      this.hold = null;
      return this.rise(scene, id, null);
    },
    slay(id) {
      if (!this.has(id)) return;
      if (this.fight?.id === id) this.end();
      this.S().slain[id] = true;
    },
    restore(id) {
      if (!this.has(id)) return;
      delete this.S().slain[id];
      if (RR.Passes.isOpen(id)) RR.Passes.shut(id);
    },
    // Shut passes have living wardens again (the console shut them, RR.Passes.rebuild).
    reset() {
      this.end(); this.hold = null;
      Object.keys(this.S().slain).forEach((id) => { if (!RR.Passes.isOpen(id)) delete this.S().slain[id]; });
    },
  };

  RR.bus.on('enemy:killed', ({ enemy } = {}) => { const F = W.fight; if (F && !F.won && enemy && enemy === F.foe) W.won(F); });
  RR.bus.on('pass:open', ({ region }) => { if (W.fight?.id === region && !W.fight.won) { W.end(); W.hold = null; } }); // the console opened it
  RR.addWorldPlugin({
    name: 'wardens',
    create() { W.fight = W.stir = W.hold = null; },
    update(scene) { if (scene.player?.active) W.update(scene); },
    shutdown(scene) { if (W.fight?.scene === scene) W.fight = null; },
  });
})();
