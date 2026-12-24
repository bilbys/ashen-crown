// v1.4: Earthshaker, the sea god's trident. It hits harder than any other weapon (Andúril has 38 damage) and fights as a spear.
//   Heavy (hold the right mouse button, let go): it is thrown. It goes through every foe in its lane, shakes the ground where it
//     stops, and comes back to the hand, hitting again on the way (RR.Trident.T.back). Until then the hand is empty.
//   Weapon art (key action 'art', F): the riptide. A wave carries the hero toward the cursor behind two horses of foam; nothing
//     can hurt them on it, and every foe in the way is struck and swept along. It stops before walls, water and shut gates.
// Found in the sea chest in the cellar of the lighthouse (src/world/interiors/lighthouse.js, `RR.Trident.chest`), once.
// Art: assets/items/weapons/earthshaker.png, assets/trident/*.png (tools/make-trident-art.js). Check: tools/check/trident.js
//   RR.Trident.throwIt(p) .ride(p) .wields(p) .away(p) .readyIn(scene) (ms)   events 'trident:throw', 'trident:ride'
(() => {
  const ID = 'earthshaker', SEA = 0x60e8d0, FOAM = 0xe8fff8;
  RR.ITEMS[ID] = {
    id: ID, name: 'Earthshaker', type: 'weapon', class: 'spear', rarity: 'legendary', icon: `items/weapons/${ID}`, held: 'trident/held', stack: 1,
    stats: { damage: 46, speed: 1, reach: 33, crit: 0.08, critMult: 0.3 }, price: 5000, legendary: true, effect: ID, noSell: true,
    lore: 'A god of the sea struck a rock with it, and the rock gave water. He struck the ground, and cities fell. The keeper\'s father hauled it up in a net, and never put to sea again.',
  };
  Object.assign(RR.SWORD_NAMES || {}, { [ID]: 'Earthshaker' });
  Object.assign(RR.STRIPS, { 'trident/riptide': 3, 'trident/horse': 3, 'trident/splash': 5 });
  Object.assign(RR.ANIM_FPS, { 'trident/riptide': 14, 'trident/horse': 10, 'trident/splash': 14 });

  const T = { speed: 430, range: 175, stuck: 240, home: 520, back: 0.5, mult: 2.4, ride: 430, far: 135, wave: 1.7, cooldown: 4500 };
  const U = RR.LegendaryCore.util, dmgOf = (p) => p.stats?.damage || 46;
  const splash = (scene, x, y, scale = 1) => {
    RR.playOnce(scene, 'trident/splash', x, y - 6, { scale, depth: y + 6 });
    U.burst(scene, x, y - 4, 'fx/spark', { count: 12, speed: 70, life: 420, tint: SEA });
  };
  const wet = (e) => U.status(e, 'chill', { dps: 0, duration: 1600 });
  // how far the way is open from (x, y) toward a, up to `max` px (walls, water, open sky and shut gates end it)
  const clear = (scene, x, y, a, max) => {
    const gates = (scene._passes?.gates || []).flatMap((g) => g.parts.map((q) => q.wall)).filter((w) => Math.hypot(w.x - x, w.y - y) < max + 24);
    for (let d = 6; d <= max; d += 6) for (const s of [-4, 0, 4]) {
      if (!s && !RR.openAt(scene, x + Math.cos(a) * d, y + Math.sin(a) * d)) return d - 6;
      const px = x + Math.cos(a) * (d + 5) - Math.sin(a) * s, py = y + Math.sin(a) * (d + 5) + Math.cos(a) * s;
      if (!RR.openAt(scene, px, py) || gates.some((w) => Math.abs(w.x - px) < 9 && Math.abs(w.y - py) < 9)) return d - 6;
    }
    return max;
  };

  const M = RR.Trident = {
    ID, T,
    wields: (p) => p?.stats?.weapon?.id === ID,
    away: (p) => !!p?.scene?._trident?.fly,
    readyIn: (scene) => Math.max(0, (scene?._trident?.next || 0) - (scene?.time.now || 0)),

    // Asked by the player before every swing: true when the trident answers it (thrown, or not in the hand).
    takes(p, heavy) {
      if (!this.wields(p) || !p.scene._trident) return false;
      if (this.away(p)) { if (p.state === 'heavyCharge') p.setState('idle'); return true; }
      if (!heavy) return false;
      this.throwIt(p);
      return true;
    },

    throwIt(p) {
      const scene = p.scene, st = scene._trident, a = p.aimAngle;
      if (!st || st.fly) return false;
      p.useStamina(p.heavyCfg().stamina);
      p.setState('idle');
      const x = p.x + Math.cos(a) * 10, y = p.y - 5 + Math.sin(a) * 10;
      const s = scene.add.image(x, y, 'trident/thrown').setOrigin(0.7, 0.5).setRotation(a);
      st.fly = { s, a, mode: 'out', gone: 0, hits: new Set(), at: 0 };
      p.weapon.setScale(0);
      RR.FX.shake(scene, 0.003, 90);
      RR.FX.dust(scene, p.x, p.y + 1, { count: 5 });
      RR.Audio?.play?.('swing', { vol: 0.6, pitch: 0.7 });
      RR.bus.emit('trident:throw', { x, y, angle: a });
      return true;
    },

    strike(scene, p, f, mult) {
      for (const e of RR.Combat.foesOf(p, f.s.x, f.s.y + 4, 11)) {
        if (f.hits.has(e)) continue;
        f.hits.add(e);
        RR.Combat.hit(p, e, { dmg: dmgOf(p) * mult, heavy: true, knock: 150, weapon: p.stats.weapon });
        wet(e);
      }
    },

    fly(scene, p, time, dt) {
      const st = scene._trident, f = st.fly;
      if (!f || RR.FX.frozen?.(scene)) return;
      const s = f.s;
      if (f.mode === 'out') {
        for (let n = 0; n < 3; n++) { // in small steps, so nothing thin is jumped over
          const d = T.speed * dt / 3, nx = s.x + Math.cos(f.a) * d, ny = s.y + Math.sin(f.a) * d;
          f.gone += d;
          if (f.gone >= T.range || !RR.openAt(scene, nx, ny + 4)) { f.mode = 'stuck'; f.at = time + T.stuck; this.land(scene, p, s.x, s.y + 4); break; }
          s.setPosition(nx, ny);
          this.strike(scene, p, f, T.mult);
        }
      } else if (f.mode === 'stuck') {
        s.setRotation(f.a + Math.sin(time / 18) * 0.05);
        if (time >= f.at) { f.mode = 'home'; f.hits.clear(); }
      } else {
        const dx = p.x - s.x, dy = p.y - 5 - s.y, d = Math.hypot(dx, dy) || 1, go = T.home * dt;
        if (d <= go + 8) { this.caught(scene, p); return; }
        s.setPosition(s.x + dx / d * go, s.y + dy / d * go).setRotation(Math.atan2(dy, dx) + Math.PI);
        this.strike(scene, p, f, T.mult * T.back);
      }
      s.setDepth(s.y + 14);
      if (f.mode !== 'stuck' && time > (f.img || 0)) { f.img = time + 32; RR.FX.afterimage(s, { tint: SEA, alpha: 0.4, life: 170, blend: Phaser.BlendModes.ADD }); }
    },
    // It bites into the ground: a small quake.
    land(scene, p, x, y) {
      splash(scene, x, y, 0.8);
      RR.FX.ring(scene, x, y, { r0: 5, r1: 30, color: SEA, ms: 300, width: 3 });
      RR.FX.shake(scene, 0.005, 160);
      RR.Combat.foesOf(p, x, y, 30).forEach((e) => { RR.Combat.hit(p, e, { dmg: dmgOf(p) * 0.6, knock: 110, kind: 'spell', weapon: p.stats.weapon }); wet(e); });
    },
    caught(scene, p) {
      const st = scene._trident;
      st?.fly?.s.destroy();
      if (st) st.fly = null;
      p.weapon?.setScale(1);
      if (p.active) RR.FX.flash(p.weapon, 80);
    },

    // The riptide. False when it cannot be ridden now.
    ride(p) {
      const scene = p.scene, st = scene._trident, now = scene.time.now;
      if (!st || !this.wields(p) || p.held || p.falling || RR.Interact?.locked || ['dead', 'hurt', 'roll', 'surge'].includes(p.state)) return false;
      if (this.away(p)) return false;
      if (now < st.next) {
        if (now > (st.said || 0)) { st.said = now + 1200; RR.worldMessage?.(scene, p.x, p.y - 26, 'The tide is still drawing back', '#8adfd0'); }
        return false;
      }
      p.cancelAction?.();
      const a = p.aimAngle, far = clear(scene, p.x, p.y, a, T.far);
      st.next = now + T.cooldown; st.told = false;
      p.setState('surge');
      p.combo = 0;
      const mk = (key, o = {}) => { const s = scene.add.sprite(p.x, p.y, key, 0); if (scene.anims.exists(key)) s.play({ key, startFrame: o.f || 0 }); return s.setScale(o.s || 1); };
      const wave = mk('trident/riptide', { s: 1.25 }).setRotation(a);
      const horses = [mk('trident/horse'), mk('trident/horse', { f: 1 })];
      horses.forEach((h) => h.setFlipX(Math.cos(a) < 0));
      st.ride = { p, a, far, from: { x: p.x, y: p.y }, until: now + Math.max(180, far / T.ride * 1000 + 60), hits: new Set(), wave, horses, drop: 0 };
      p.iframesUntil = Math.max(p.iframesUntil, st.ride.until + 180);
      const light = RR.Lights?.add?.(scene, p, { radius: 90, color: SEA, intensity: 1, flicker: 'magic', oy: -4 });
      st.ride.light = light;
      splash(scene, p.x, p.y, 0.9);
      RR.FX.shake(scene, 0.005, 260);
      RR.Audio?.play?.('swing', { vol: 0.7, pitch: 0.5 });
      U.proc(ID, 'riptide', p.x, p.y);
      RR.bus.emit('trident:ride', { x: p.x, y: p.y, angle: a, far });
      return true;
    },

    surge(scene, p, time) {
      const r = scene._trident?.ride;
      if (!r) return;
      const gone = Math.hypot(p.x - r.from.x, p.y - r.from.y), ca = Math.cos(r.a), sa = Math.sin(r.a);
      if (p.state !== 'surge' || gone >= r.far || time >= r.until) { this.endRide(scene, p); return; }
      p.setVelocity(ca * T.ride, sa * T.ride);
      r.wave.setPosition(p.x + ca * 12, p.y - 2 + sa * 12).setDepth(p.y - 2);
      r.horses.forEach((h, i) => { const k = i ? 1 : -1; h.setPosition(p.x + ca * 25 - sa * 13 * k, p.y - 8 + sa * 21 + ca * 11 * k + Math.sin(time / 45 + i * 2) * 1.5).setDepth(h.y + 12); });
      for (const e of RR.Combat.foesOf(p, p.x + ca * 16, p.y + sa * 16, 27)) {
        if (!r.hits.has(e)) {
          r.hits.add(e);
          RR.Combat.hit(p, e, { dmg: dmgOf(p) * T.wave, heavy: true, knock: 0, kind: 'spell', weapon: p.stats.weapon, color: SEA });
          wet(e);
        }
        if (!e.boss && !e.dead && e.body?.enable) e.body.velocity.set(ca * T.ride, sa * T.ride); // carried along
      }
      if (time > r.drop) {
        r.drop = time + 36;
        RR.FX.afterimage(p, { tint: SEA, alpha: 0.5, life: 240, blend: Phaser.BlendModes.ADD });
        U.burst(scene, p.x - ca * 6, p.y, 'fx/spark', { count: 4, speed: 45, life: 380, tint: FOAM });
      }
    },
    endRide(scene, p) {
      const st = scene._trident, r = st?.ride;
      if (!r) return;
      st.ride = null;
      r.light?.destroy();
      [r.wave, ...r.horses].forEach((s) => scene.tweens.add({ targets: s, alpha: 0, x: s.x + Math.cos(r.a) * 14, y: s.y + Math.sin(r.a) * 14, duration: 260, onComplete: () => s.destroy() }));
      if (!p.active || p.state === 'dead') return;
      p.setVelocity(0, 0);
      if (p.state === 'surge') p.setState('idle');
      splash(scene, p.x + Math.cos(r.a) * 8, p.y + Math.sin(r.a) * 8, 1.2);
      RR.FX.ring(scene, p.x, p.y, { r0: 8, r1: 40, color: SEA, ms: 320, width: 3 });
      RR.FX.shake(scene, 0.004, 140);
    },

    // The sea chest in the cellar of the lighthouse.
    chest(scene) {
      const ws = RR.worldState();
      if (ws.legendariesTaken[ID]) { RR.bus.emit('toast', { text: 'Wet sand, and the long print of something that lay here' }); return; }
      if (!RR.Inventory.add(ID)) { RR.bus.emit('toast', { text: 'Your satchel is full' }); return; }
      ws.legendariesTaken[ID] = true;
      const p = scene.player;
      RR.bus.emit('legendary:taken', { id: ID });
      splash(scene, p.x, p.y, 1);
      RR.FX.shake(scene, 0.006, 500);
      RR.legendaryBanner(scene, ID, SEA, 'The sea gives back what it took');
      scene.time.delayedCall(3600, () => RR.bus.emit('toast', { text: `Earthshaker: hold the right mouse button to throw it, ${RR.Keys.label('art')} to ride the wave`, icon: `items/weapons/${ID}` }));
      RR.Save?.requestSave?.();
    },
  };

  RR.Legendaries[ID] = {
    name: 'Earthshaker', color: SEA, desc: 'Hold the right mouse button and let go to throw it. The weapon art rides a wave toward the cursor.',
    onEquip(scene, p) { scene._trident = { fly: null, ride: null, next: 0, told: true, light: RR.Lights.add(scene, p, { radius: 42, color: SEA, intensity: 0.5, flicker: 'magic', oy: -4 }) }; },
    onUnequip(scene, p) {
      const st = scene._trident;
      if (!st) return;
      M.endRide(scene, p); M.caught(scene, p);
      st.light?.destroy();
      scene._trident = null;
    },
    onSwing({ scene, player }) { U.arc(scene, player, SEA, { scale: 0.8, alpha: 0.45, d: 20 }); },
    update(scene, p, time, delta) {
      const st = scene._trident;
      if (!st) return;
      M.surge(scene, p, time);
      M.fly(scene, p, time, Math.min(delta, 50) / 1000);
      if (!st.told && time >= st.next) { st.told = true; RR.FX.flash(p.weapon, 120); RR.FX.ring(scene, p.x, p.y, { r0: 4, r1: 16, color: SEA, ms: 260 }); } // the tide is back
    },
  };
  if (RR.WEAPON_TINT) RR.WEAPON_TINT[ID] = SEA;

  RR.addWorldPlugin({
    name: 'trident',
    create(scene) { scene._trident = null; RR.Keys.on(scene, 'art', () => { if (scene.player?.active) M.ride(scene.player); }); },
  });
})();
