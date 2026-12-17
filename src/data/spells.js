// Spells (MAGIC team). A relic item with `spell: '<id>'` grants it; Q casts relic1's spell, R casts relic2's.
// RR.SPELLS[id] = {name, icon, mana, cooldown (ms), school, range (px, cursor clamp), desc, cast(scene, player, ctx)}
//   ctx = {id, def, school, angle (aim), power (spell power multiplier), x, y (the casting hand), tx, ty (cursor point)}
// All damage goes through RR.Magic.hit -> RR.Combat.hit({spell, school}). Visuals: RR.SpellFX (src/fx/spellfx.js).
// Balance: 60 base mana (+5 from the starter charm) and 2/s regen, so Ember Bolt casts about 3 times from full.

// School colours: `color` for light and FX, `text` for damage numbers and tooltips.
// `visual` entries are FX palettes only (not schools a spell can belong to).
RR.SPELL_SCHOOLS = {
  fire: { name: 'Fire', color: 0xff8a2a, text: 0xffa860, css: '#ffa860' },
  frost: { name: 'Frost', color: 0x88c8ec, text: 0xa8dcff, css: '#a8dcff' },
  storm: { name: 'Storm', color: 0xa8b8ff, text: 0xc8d4ff, css: '#c8d4ff' },
  shadow: { name: 'Shadow', color: 0xa860e0, text: 0xc890f0, css: '#c890f0' },
  holy: { name: 'Holy', color: 0xffd86a, text: 0xffe8a0, css: '#ffe8a0' },
  nature: { name: 'Nature', color: 0x80c030, text: 0xa8e060, css: '#a8e060' },
  bluefire: { name: 'Dragonfire', color: 0x5aa8ff, text: 0x8ac0ff, css: '#8ac0ff', visual: true },
  soul: { name: 'Soul', color: 0x40e0c8, text: 0x80f0e0, css: '#80f0e0', visual: true },
};

RR.SPELLS = RR.SPELLS || {};
Object.assign(RR.ANIM_FPS, { 'spells/fx/rot_fly': 18, 'spells/fx/radiant_ward': 8, 'spells/fx/consecrate': 6, 'spells/fx/soul_orb': 10 });

(() => {
  const M = () => RR.Magic;
  const V = () => RR.SpellFX;
  const icon = (id) => `spells/icons/${id}`;
  const deg = (r) => Phaser.Math.RadToDeg(r);

  // Deal spell damage once to every foe in a circle, as an expanding wave reaches them (delay by distance).
  function wave(scene, x, y, r, ms, sp, onEach) {
    M().foes(scene, x, y, r).forEach((t) => {
      const d = Phaser.Math.Distance.Between(x, y, t.x, t.y);
      M().after(scene, (d / r) * ms, () => { if (t.active && !t.dead) onEach(t, Phaser.Math.Angle.Between(x, y, t.x, t.y)); });
    });
  }

  // ------------------------------------------------------------------ FIRE
  RR.SPELLS.ember_bolt = {
    name: 'Ember Bolt', icon: icon('ember_bolt'), school: 'fire', mana: 22, cooldown: 900, range: 190,
    desc: 'Hurl a bolt of fire that sets its target burning.',
    cast(scene, p, ctx) {
      const sp = this;
      M().projectile(scene, {
        x: ctx.x, y: ctx.y, angle: ctx.angle, speed: 240, range: 190, key: 'spells/fx/ember_bolt', school: 'fire', radius: 5, fps: 16, bloom: true,
        trailCfg: { speed: { min: 6, max: 20 }, lifespan: 260 },
        onHit: (t) => M().hit(scene, t, 14, sp, { knock: 110, status: { kind: 'burn', dps: 4 * ctx.power, duration: 3000 } }),
        onEnd: (x, y) => { V()?.impact(scene, x, y, 'fire'); RR.FX?.decal?.(scene, x, y + 3, 'fx/scorch', { life: 5000, alpha: 0.5, depth: 2 }); },
      });
    },
  };

  RR.SPELLS.fire_nova = {
    name: 'Fire Nova', icon: icon('fire_nova'), school: 'fire', mana: 32, cooldown: 7000, range: 0, castMs: 220,
    desc: 'A ring of flame bursts outward from you, burning and hurling back all nearby foes.',
    cast(scene, p) {
      const sp = this, R = 42;
      V()?.play(scene, 'spells/fx/fire_nova', p.x, p.y, { fps: 20, scale: 1.4, depth: p.y + 6 });
      V()?.ring(scene, p.x, p.y, 'fire', R + 4, { ms: 300 });
      V()?.glow(scene, p.x, p.y - 4, 'fire', { scale: 2.2, life: 380 });
      V()?.light(scene, { x: p.x, y: p.y }, 'fire', 80, 1.2, 380);
      V()?.motes(scene, p.x, p.y - 2, 'fire', { count: 22, speed: 120, life: 420 });
      RR.FX?.shake?.(scene, 0.004, 160);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; RR.FX?.decal?.(scene, p.x + Math.cos(a) * 26, p.y + Math.sin(a) * 15, 'fx/scorch', { life: 6000, alpha: 0.5, depth: 2 }); }
      wave(scene, p.x, p.y, R, 260, sp, (t, a) => M().hit(scene, t, 16, sp, { knock: 200, status: { kind: 'burn', dps: 5 * M().power(), duration: 3000 } }));
    },
  };

  // ------------------------------------------------------------------ FROST
  RR.SPELLS.frost_lance = {
    name: 'Frost Lance', icon: icon('frost_lance'), school: 'frost', mana: 24, cooldown: 2200, range: 220,
    desc: 'A spear of ice that pierces up to three foes and freezes them in place.',
    cast(scene, p, ctx) {
      const sp = this;
      RR.FX?.burst?.(scene, ctx.x, ctx.y, V()?.tex(scene, 'spells/fx/mote_frost') || 'fx/spark', { count: 6, speed: 60, life: 220, angle: [deg(ctx.angle) + 150, deg(ctx.angle) + 210] });
      M().projectile(scene, {
        x: ctx.x, y: ctx.y, angle: ctx.angle, speed: 340, range: 220, key: 'spells/fx/frost_lance', school: 'frost', radius: 5, pierce: 2, fps: 12, bloom: true,
        trailCfg: { frequency: 20, lifespan: 380, speed: { min: 2, max: 8 } },
        onHit: (t) => { M().hit(scene, t, 18, sp, { knock: 70, status: { kind: 'freeze', duration: 1300 } }); V()?.impact(scene, t.x, t.y - 5, 'frost', { scale: 0.8, count: 6 }); },
        onEnd: (x, y) => { V()?.impact(scene, x, y, 'frost'); RR.playOnce(scene, 'fx/ice_shatter', x, y, { fps: 18, depth: y + 30 }); },
      });
    },
  };

  RR.SPELLS.glacial_ring = {
    name: 'Glacial Ring', icon: icon('glacial_ring'), school: 'frost', mana: 36, cooldown: 9000, range: 0, castMs: 240,
    desc: 'Ice erupts in a widening ring around you, freezing every foe it touches.',
    cast(scene, p) {
      const sp = this, R = 64;
      V()?.play(scene, 'spells/fx/glacial_ring', p.x, p.y, { fps: 16, scale: 1.45, depth: p.y + 6 });
      V()?.ring(scene, p.x, p.y, 'frost', R, { ms: 420 });
      V()?.glow(scene, p.x, p.y - 4, 'frost', { scale: 2.6, life: 500, alpha: 0.7 });
      V()?.light(scene, { x: p.x, y: p.y }, 'frost', 90, 1, 500);
      if (scene.textures.exists('fx/frost_mist')) RR.FX?.burst?.(scene, p.x, p.y, 'fx/frost_mist', { count: 10, speed: 90, life: 700, scale: 1, shrink: 1.6 });
      RR.FX?.shake?.(scene, 0.003, 200);
      wave(scene, p.x, p.y, R, 380, sp, (t) => {
        M().hit(scene, t, 12, sp, { knock: 40, status: { kind: 'freeze', duration: 2200 } });
        RR.playOnce(scene, 'fx/ice_shatter', t.x, t.y - 4, { fps: 16, depth: t.y + 30 });
      });
    },
  };

  // ------------------------------------------------------------------ STORM
  RR.SPELLS.chain_lightning = {
    name: 'Chain Lightning', icon: icon('chain_lightning'), school: 'storm', mana: 28, cooldown: 3000, range: 160,
    desc: 'Lightning leaps from foe to foe, striking up to five. Each jump is a little weaker.',
    cast(scene, p, ctx) {
      const sp = this;
      // first target: nearest to the cursor, else nearest along the aim
      let t = M().nearest(scene, ctx.tx, ctx.ty, 40);
      if (!t) for (let d = 20; d <= 160 && !t; d += 20) t = M().nearest(scene, ctx.x + Math.cos(ctx.angle) * d, ctx.y + Math.sin(ctx.angle) * d, 24);
      if (!t) { V()?.bolt(scene, ctx.x, ctx.y, ctx.tx, ctx.ty, 'storm'); V()?.impact(scene, ctx.tx, ctx.ty, 'storm', { scale: 0.7 }); return; }
      RR.Lights?.flash?.(scene, 70);
      const hitSet = new Set();
      let from = { x: ctx.x, y: ctx.y }, dmg = 16;
      const jump = (k) => {
        if (!t || !t.active || t.dead || k >= 5) return;
        hitSet.add(t);
        V()?.bolt(scene, from.x, from.y, t.x, t.y - 5, 'storm', { width: k ? 3 : 4 });
        V()?.impact(scene, t.x, t.y - 5, 'storm', { scale: 0.8, count: 6 });
        M().hit(scene, t, dmg, sp, { knock: 50 });
        from = { x: t.x, y: t.y - 5 };
        dmg *= 0.8;
        t = M().nearest(scene, t.x, t.y, 72, hitSet);
        if (t) M().after(scene, 80, () => jump(k + 1));
      };
      jump(0);
    },
  };

  RR.SPELLS.storm_step = {
    name: 'Storm Step', icon: icon('storm_step'), school: 'storm', mana: 16, cooldown: 4000, range: 84, castMs: 60,
    desc: 'Become lightning for an instant: blink toward the cursor, shocking every foe in your path.',
    cast(scene, p, ctx) {
      const sp = this;
      const x0 = p.x, y0 = p.y, a = Phaser.Math.Angle.Between(x0, y0, ctx.tx, ctx.ty + 5);
      const want = Math.min(84, Math.hypot(ctx.tx - x0, ctx.ty + 5 - y0)) || 60;
      // walk the path in 4 px steps; stop before walls (checked at the feet)
      let x = x0, y = y0;
      for (let d = 4; d <= want; d += 4) {
        const nx = x0 + Math.cos(a) * d, ny = y0 + Math.sin(a) * d;
        if (M().solidAt(scene, nx, ny + 1) || M().solidAt(scene, nx - 4, ny + 1) || M().solidAt(scene, nx + 4, ny + 1)) break;
        x = nx; y = ny;
      }
      const dist = Math.hypot(x - x0, y - y0);
      // afterimages along the path
      if (!RR.FX?.lowFx?.()) {
        for (let k = 0; k <= 4; k++) {
          const ix = x0 + (x - x0) * k / 4, iy = y0 + (y - y0) * k / 4;
          const img = scene.add.image(ix, iy, p.texture.key, p.frame.name).setOrigin(p.originX, p.originY).setFlipX(p.flipX).setDepth(iy - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.25 + k * 0.1);
          if (scene.game.renderer.type === Phaser.WEBGL) img.setTintFill(0xa8c0ff);
          scene.tweens.add({ targets: img, alpha: 0, duration: 200 + k * 40, onComplete: () => img.destroy() });
        }
      }
      V()?.bolt(scene, x0, y0 - 6, x, y - 6, 'storm', { jag: 6 });
      V()?.impact(scene, x0, y0 - 5, 'storm', { scale: 0.7, count: 5, light: false });
      p.body ? p.body.reset(x, y) : p.setPosition(x, y);
      p.iframesUntil = Math.max(p.iframesUntil || 0, scene.time.now + 260);
      V()?.impact(scene, x, y - 5, 'storm', { scale: 1, count: 8 });
      V()?.ring(scene, x, y, 'storm', 20, { ms: 220 });
      // shock foes along the path
      M().foes(scene, (x0 + x) / 2, (y0 + y) / 2, dist / 2 + 14).forEach((t) => {
        const along = Phaser.Math.Clamp(((t.x - x0) * (x - x0) + (t.y - y0) * (y - y0)) / Math.max(1, dist * dist), 0, 1);
        const cx = x0 + (x - x0) * along, cy = y0 + (y - y0) * along;
        if (Math.hypot(t.x - cx, t.y - cy) <= 14) M().hit(scene, t, 10, sp, { knock: 140 });
      });
    },
  };

  // ------------------------------------------------------------------ SHADOW
  RR.SPELLS.shadow_grasp = {
    name: 'Shadow Grasp', icon: icon('shadow_grasp'), school: 'shadow', mana: 28, cooldown: 6500, range: 130,
    desc: 'Black hands claw up from the ground at the cursor, dragging foes inward and holding them fast.',
    cast(scene, p, ctx) {
      const sp = this, x = ctx.tx, y = ctx.ty + 5, R = 28;
      V()?.sigil(scene, x, y, 'shadow', { life: 900, scale: 1.8 });
      M().after(scene, 160, () => {
        V()?.play(scene, 'spells/fx/shadow_grasp', x, y - 10, { fps: 12, scale: 1.25, depth: y + 8, blend: Phaser.BlendModes.NORMAL });
        for (let k = 0; k < 4; k++) {
          const a = k * 1.57 + Math.random() * 0.6, gx = x + Math.cos(a) * 22, gy = y + Math.sin(a) * 12;
          M().after(scene, 40 + k * 50, () => V()?.play(scene, 'spells/fx/shadow_grasp', gx, gy - 8, { fps: 14, scale: 0.8, depth: gy + 7, blend: Phaser.BlendModes.NORMAL }));
        }
        V()?.glow(scene, x, y - 4, 'shadow', { scale: 1.8, life: 600, alpha: 0.8 });
        V()?.light(scene, { x, y }, 'shadow', 50, 1, 700);
        V()?.motes(scene, x, y - 4, 'shadow', { count: 14, speed: 40, life: 600, angle: [200, 340] });
        M().foes(scene, x, y, R).forEach((t) => {
          M().hit(scene, t, 14, sp, { knock: 0 });
          t.knockback?.(Phaser.Math.Angle.Between(t.x, t.y, x, y), 90);
          M().status(t, 'freeze', { duration: 1700, color: 0xa860e0 });
        });
      });
    },
  };

  RR.SPELLS.soul_siphon = {
    name: 'Soul Siphon', icon: icon('soul_siphon'), school: 'shadow', mana: 26, cooldown: 5000, range: 150, castMs: 200,
    desc: 'Tether a foe and drain its life for a moment. Half the damage heals you.',
    cast(scene, p, ctx) {
      const sp = this;
      let t = M().nearest(scene, ctx.tx, ctx.ty, 48);
      if (!t) for (let d = 20; d <= 150 && !t; d += 20) t = M().nearest(scene, p.x + Math.cos(ctx.angle) * d, p.y + Math.sin(ctx.angle) * d, 26);
      if (!t) { V()?.impact(scene, ctx.tx, ctx.ty, 'shadow', { scale: 0.6 }); return; }
      const teth = V()?.tether(scene, 'soul', 0xe0b8ff);
      const halo = V()?.glow(scene, t.x, t.y - 6, 'shadow', { scale: 1.2, alpha: 0.7, follow: t, oy: -6 });
      let tick = 0, ticks = 0;
      const start = M().clock;
      M().add(scene, {
        update(dt) {
          const alive = t.active && !t.dead && p.active && p.state !== 'dead';
          if (!alive || M().clock - start > 1300 || Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) > 190) return false;
          teth?.update(p.x + Math.cos(p.aimAngle) * 6, p.y - 6, t.x, t.y - 6, scene.time.now);
          tick += dt * 1000;
          if (tick >= 200) {
            tick -= 200; ticks++;
            const dealt = M().hit(scene, t, 4, sp, { knock: 0, silent: true, crit: false });
            if (dealt) {
              // a soul orb drifts back to the caster, healing on arrival
              const orb = scene.add.sprite(t.x, t.y - 6, scene.textures.exists('spells/fx/soul_orb') ? 'spells/fx/soul_orb' : 'fx/spark').setBlendMode(Phaser.BlendModes.ADD).setDepth(t.y + 30);
              if (scene.anims.exists('spells/fx/soul_orb')) orb.play('spells/fx/soul_orb');
              scene.tweens.add({ targets: orb, x: { getEnd: () => p.x }, y: { getEnd: () => p.y - 6 }, duration: 260, ease: 'Quad.in', onComplete: () => { orb.destroy(); if (p.active) p.heal?.(Math.max(1, Math.round(dealt * 0.5))); } });
            }
          }
          return true;
        },
        destroy() { teth?.destroy(); halo?.destroy(); V()?.motes(scene, t.x, t.y - 6, 'soul', { count: 8, speed: 40 }); },
      });
    },
  };

  // ------------------------------------------------------------------ HOLY
  RR.SPELLS.radiant_ward = {
    name: 'Radiant Ward', icon: icon('radiant_ward'), school: 'holy', mana: 30, cooldown: 14000, range: 0,
    desc: 'A shell of light absorbs damage for 6 seconds, then bursts outward, searing nearby foes.',
    cast(scene, p, ctx) {
      const sp = this;
      if (p._ward) p._ward.end(false);
      const ward = { hp: Math.round(26 * ctx.power), until: M().clock + 6000 };
      const s = scene.textures.exists('spells/fx/radiant_ward') ? scene.add.sprite(p.x, p.y - 6, 'spells/fx/radiant_ward').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.85) : null;
      if (s && scene.anims.exists('spells/fx/radiant_ward')) s.play('spells/fx/radiant_ward');
      const light = V()?.light(scene, p, 'holy', 46, 0.8);
      V()?.motes(scene, p.x, p.y - 6, 'holy', { count: 14, speed: 50, life: 500 });
      // absorb through an instance-level wrapper of player.hurt (removed when the ward ends)
      const own = Object.prototype.hasOwnProperty.call(p, 'hurt'), prev = p.hurt;
      const wrapped = function (dmg, src, o = {}) {
        if (ward.hp > 0 && this.state !== 'dead' && (o.dot || !this.isInvulnerable?.())) {
          const take = Math.min(ward.hp, dmg);
          ward.hp -= take; dmg -= take;
          RR.FX?.damageNumber?.(scene, this.x, this.y - 16, 'blocked', { color: 0xffe8a0 });
          if (s) RR.FX?.flash?.(s, 60);
          if (ward.hp <= 0) M().after(scene, 0, () => ward.end(true));
          if (dmg <= 0) return 0;
        }
        return prev.call(this, dmg, src, o);
      };
      p.hurt = wrapped;
      ward.end = (burst) => {
        if (ward.done) return;
        ward.done = true;
        if (p.hurt === wrapped) { if (own) p.hurt = prev; else delete p.hurt; }
        p._ward = null;
        light?.destroy();
        if (s) scene.tweens.add({ targets: s, alpha: 0, scale: 1.6, duration: 220, onComplete: () => s.destroy() });
        if (!burst || !p.active) return;
        V()?.impact(scene, p.x, p.y - 6, 'holy', { scale: 1.6, count: 16 });
        V()?.ring(scene, p.x, p.y, 'holy', 44, { ms: 260 });
        RR.Lights?.flash?.(scene, 60);
        M().foes(scene, p.x, p.y, 44).forEach((t) => M().hit(scene, t, 12, sp, { knock: 220 }));
      };
      p._ward = ward;
      M().add(scene, {
        update() {
          if (ward.done) return false;
          if (!p.active || p.state === 'dead') { ward.end(false); return false; }
          if (s) s.setPosition(Math.round(p.x), Math.round(p.y - 6)).setDepth(p.y + 2);
          if (M().clock >= ward.until) { ward.end(true); return false; }
          return true;
        },
        destroy() { ward.end(false); },
      });
    },
  };

  RR.SPELLS.consecrate = {
    name: 'Consecrate', icon: icon('consecrate'), school: 'holy', mana: 38, cooldown: 13000, range: 0, castMs: 260,
    desc: 'Hallow the ground beneath you for 5 seconds. Foes standing on it burn; you are slowly healed.',
    cast(scene, p) {
      const sp = this, x = p.x, y = p.y, R = 44;
      const g = scene.textures.exists('spells/fx/consecrate') ? scene.add.sprite(x, y, 'spells/fx/consecrate').setScale(1.45).setDepth(3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0) : null;
      if (g && scene.anims.exists('spells/fx/consecrate')) g.play('spells/fx/consecrate');
      if (g) scene.tweens.add({ targets: g, alpha: 0.9, duration: 200 });
      const light = V()?.light(scene, { x, y }, 'holy', 70, 0.9);
      V()?.glow(scene, x, y - 2, 'holy', { scale: 2.4, life: 500, alpha: 0.6 });
      const motes = !V() || V().low() ? null : scene.add.particles(0, 0, V().tex(scene, 'spells/fx/mote_holy'), {
        x: { min: x - R * 0.9, max: x + R * 0.9 }, y: { min: y - R * 0.5, max: y + R * 0.5 }, speedY: { min: -26, max: -10 }, lifespan: 800,
        frequency: 70, maxAliveParticles: 16, alpha: { start: 0.9, end: 0 }, scale: { start: 1, end: 0.3 }, blendMode: Phaser.BlendModes.ADD,
      }).setDepth(y + 20);
      const start = M().clock;
      let tick = 0;
      M().add(scene, {
        update(dt) {
          if (M().clock - start > 5000) return false;
          tick += dt * 1000;
          if (tick >= 500) {
            tick -= 500;
            M().foes(scene, x, y, R).forEach((t) => { if (((t.x - x) / R) ** 2 + ((t.y - y) / (R * 0.7)) ** 2 <= 1) M().hit(scene, t, 5, sp, { knock: 0, silent: true, crit: false }); });
            if (p.active && p.state !== 'dead' && ((p.x - x) / R) ** 2 + ((p.y - y) / (R * 0.7)) ** 2 <= 1 && p.hp < p.maxHp) p.heal?.(Math.round(2 * M().power()));
          }
          return true;
        },
        destroy() {
          light?.destroy();
          if (motes) { motes.stop(); scene.time.delayedCall(800, () => motes.destroy()); }
          if (g) scene.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => g.destroy() });
        },
      });
    },
  };

  // ------------------------------------------------------------------ NATURE
  RR.SPELLS.thorn_snare = {
    name: 'Thorn Snare', icon: icon('thorn_snare'), school: 'nature', mana: 18, cooldown: 2500, range: 110,
    desc: 'Toss a seed that grows into a hidden snare. The first foe to step on it is rooted and bleeds. Up to 3 at once.',
    cast(scene, p, ctx) {
      const sp = this, x = ctx.tx, y = ctx.ty + 5;
      const traps = (scene._snares = (scene._snares || []).filter((t) => !t.done));
      if (traps.length >= 3) traps.shift().finish();
      const seed = scene.add.image(ctx.x, ctx.y, V()?.tex(scene, 'spells/fx/mote_nature') || 'fx/spark').setDepth(ctx.y + 20);
      const arc = { t: 0 };
      scene.tweens.add({
        targets: arc, t: 1, duration: 260,
        onUpdate: () => seed.setPosition(ctx.x + (x - ctx.x) * arc.t, ctx.y + (y - ctx.y) * arc.t - Math.sin(arc.t * Math.PI) * 18),
        onComplete: () => {
          seed.destroy();
          if (!scene.sys.isActive()) return;
          RR.FX?.dust?.(scene, x, y, { count: 3 });
          const s = scene.add.sprite(x, y, scene.textures.exists('spells/fx/thorn_snare') ? 'spells/fx/thorn_snare' : 'fx/spark', 0).setOrigin(0.5, 0.7).setDepth(y - 2);
          s.anims?.stop();
          const trap = { done: false, armedAt: M().clock + 350, until: M().clock + 20000 };
          trap.finish = () => { if (trap.done) return; trap.done = true; scene.tweens.add({ targets: s, alpha: 0, duration: 400, onComplete: () => s.destroy() }); };
          traps.push(trap);
          M().add(scene, {
            update() {
              if (trap.done) return false;
              if (M().clock > trap.until) { trap.finish(); return false; }
              if (M().clock < trap.armedAt) return true;
              if (!trap.armed) { trap.armed = true; if (s.texture.frameTotal > 2) s.setFrame(1); V()?.motes(scene, x, y - 2, 'nature', { count: 4, speed: 20, life: 300 }); }
              const victims = M().foes(scene, x, y, 10);
              if (!victims.length) return true;
              if (s.texture.frameTotal > 3) { s.setFrame(2); scene.time.delayedCall(160, () => s.active && s.setFrame(3)); }
              V()?.impact(scene, x, y - 4, 'nature', { scale: 1.1, count: 10 });
              RR.FX?.shake?.(scene, 0.002, 90);
              M().foes(scene, x, y, 20).forEach((t, i) => {
                M().hit(scene, t, i ? 8 : 16, sp, { knock: 0, status: { kind: 'bleed', dps: 4 * M().power(), duration: 3000 } });
                M().status(t, 'freeze', { duration: 2200, color: 0x80c030 });
              });
              trap.until = M().clock + 1500; trap.armedAt = Infinity;
              M().after(scene, 1500, () => trap.finish());
              return true;
            },
            destroy() { trap.finish(); },
          });
        },
      });
    },
  };

  RR.SPELLS.rot_swarm = {
    name: 'Rot Swarm', icon: icon('rot_swarm'), school: 'nature', mana: 34, cooldown: 11000, range: 0, castMs: 220,
    desc: 'Release a cloud of carrion flies for 7 seconds. They hunt nearby foes and poison what they bite.',
    cast(scene, p) {
      const sp = this, n = RR.FX?.lowFx?.() ? 5 : 9;
      const key = scene.textures.exists('spells/fx/rot_fly') ? 'spells/fx/rot_fly' : 'fx/spark';
      V()?.motes(scene, p.x, p.y - 6, 'nature', { count: 12, speed: 50 });
      if (scene.textures.exists('fx/poison_cloud')) RR.playOnce(scene, 'fx/poison_cloud', p.x, p.y - 4, { fps: 12, depth: p.y + 20 });
      const start = M().clock;
      const flies = [];
      for (let i = 0; i < n; i++) {
        const f = scene.add.sprite(p.x, p.y - 6, key).setDepth(p.y + 30);
        if (scene.anims.exists(key)) f.play({ key, startFrame: i % 2 });
        const halo = i % 2 ? null : V()?.glow(scene, f.x, f.y, 'nature', { scale: 0.35, alpha: 0.55, follow: f });
        if (halo) f.once('destroy', () => halo.destroy());
        flies.push({ s: f, i, ph: Math.random() * 6.28, r: 6 + Math.random() * 8, sp: 4 + Math.random() * 3, bite: Math.random() * 700, target: null });
      }
      M().add(scene, {
        update(dt) {
          const t = M().clock - start;
          if (t > 7000 || !p.active) return false;
          flies.forEach((f) => {
            if (!f.target || !f.target.active || f.target.dead) { const near = M().foes(scene, p.x, p.y, 120); f.target = near.length ? near[f.i % near.length] : null; }
            const host = f.target || p;
            f.ph += f.sp * dt;
            const hx = host.x + Math.cos(f.ph) * f.r, hy = host.y - 8 + Math.sin(f.ph * 1.3) * f.r * 0.6;
            const k = Math.min(1, dt * (f.target ? 6 : 4));
            f.s.x += (hx - f.s.x) * k; f.s.y += (hy - f.s.y) * k;
            f.s.setDepth(f.s.y + 20).setFlipX(Math.cos(f.ph) < 0);
            if (f.target && Phaser.Math.Distance.Between(f.s.x, f.s.y, f.target.x, f.target.y - 6) < 14) {
              f.bite -= dt * 1000;
              if (f.bite <= 0) {
                f.bite = 700;
                M().hit(scene, f.target, 2, sp, { knock: 0, silent: true, crit: false });
                M().status(f.target, 'poison', { dps: 3 * M().power(), duration: 4000 });
              }
            }
          });
          return true;
        },
        destroy() { flies.forEach((f) => scene.tweens.add({ targets: f.s, alpha: 0, y: f.s.y - 10, duration: 300, onComplete: () => f.s.destroy() })); },
      });
    },
  };

  // ------------------------------------------------------------------ LEGENDARY (relics tied to the six blades and Andúril)
  RR.SPELLS.dragonfire = {
    name: 'Dragonfire', icon: icon('dragonfire'), school: 'fire', mana: 40, cooldown: 9000, range: 0, castMs: 120,
    desc: 'Breathe Brisingr\'s blue dragonfire in a roaring cone for a second, following your aim.',
    cast(scene, p) {
      const sp = this, start = M().clock;
      let next = 0;
      const light = V()?.light(scene, p, 'bluefire', 60, 1);
      M().add(scene, {
        update() {
          const t = M().clock - start;
          if (t > 1000 || !p.active || p.state === 'dead') return false;
          if (t >= next) {
            next += 55;
            const a = p.aimAngle + Phaser.Math.FloatBetween(-0.32, 0.32);
            M().projectile(scene, {
              x: p.x + Math.cos(p.aimAngle) * 8, y: p.y - 5 + Math.sin(p.aimAngle) * 8, angle: a, speed: 170, range: 82, key: 'spells/fx/dragonfire', school: 'bluefire',
              radius: 6, pierce: Infinity, fps: 9, rotate: false, glow: 0.5, trail: false, light: false, scale: 1,
              onHit: (e) => {
                if (e._dragonAt && M().clock - e._dragonAt < 300) return;
                e._dragonAt = M().clock;
                M().hit(scene, e, 4, sp, { knock: 30, silent: true, crit: false, status: { kind: 'burn', dps: 5 * M().power(), duration: 3000, color: 0x5aa0e8 } });
              },
              onEnd: (x, y) => { if (Math.random() < 0.3) V()?.motes(scene, x, y, 'bluefire', { count: 3, speed: 20 }); },
            });
          }
          return true;
        },
        destroy() { light?.destroy(); },
      });
    },
  };

  RR.SPELLS.westflame = {
    name: 'Flame of the West', icon: icon('westflame'), school: 'holy', mana: 42, cooldown: 7000, range: 0, castMs: 220,
    desc: 'Andúril\'s light made into a blade of white flame that sweeps through every foe in a line.',
    cast(scene, p, ctx) {
      const sp = this;
      RR.FX?.shake?.(scene, 0.003, 120);
      RR.Lights?.flash?.(scene, 60);
      M().projectile(scene, {
        x: ctx.x, y: ctx.y, angle: ctx.angle, speed: 220, range: 230, key: 'spells/fx/westflame', school: 'holy', radius: 12, pierce: Infinity, fps: 14,
        scale: 1.1, glow: 1.1, lightR: 60, bloom: true, ghost: true, trailCfg: { frequency: 14, lifespan: 420, speed: { min: 10, max: 30 }, maxAliveParticles: 20 },
        onHit: (t) => { M().hit(scene, t, 30, sp, { knock: 200, status: { kind: 'burn', dps: 4 * M().power(), duration: 2500, color: 0xfff0b0 } }); V()?.impact(scene, t.x, t.y - 5, 'holy', { scale: 1.2 }); },
        onEnd: (x, y) => V()?.impact(scene, x, y, 'fire', { scale: 1.3 }),
      });
    },
  };

  RR.SPELLS.raise_oathsworn = {
    name: 'Raise the Oathsworn', icon: icon('raise_oathsworn'), school: 'shadow', mana: 46, cooldown: 30000, range: 70, castMs: 300,
    desc: 'Call two oath-bound dead to fight beside you for 20 seconds, as the Grave Oath once did.',
    cast(scene, p, ctx) {
      for (let i = 0; i < 2; i++) {
        const x = ctx.tx + (i ? 12 : -12), y = ctx.ty + 6;
        V()?.sigil(scene, x, y, 'nature', { life: 900, scale: 1.2 });
        RR.playOnce(scene, 'fx/death_smoke', x, y - 6, { fps: 12, depth: y + 10 });
        M().after(scene, 380 + i * 120, () => {
          if (!RR.spawnEnemy || !p.active) return;
          const e = RR.spawnEnemy(scene, 'skeleton', x, y, { ally: true, noLoot: true, summoned: true });
          if (!e) return;
          e.ally = true;
          if (scene.game.renderer.type === Phaser.WEBGL) e.setTint?.(0xb8ffc0);
          V()?.impact(scene, x, y - 6, 'nature', { scale: 1 });
          const l = V()?.light(scene, e, 'nature', 18, 0.8);
          M().after(scene, 20000, () => {
            l?.destroy();
            if (!e.active || e.dead) return;
            RR.playOnce(scene, 'fx/death_smoke', e.x, e.y - 6, { fps: 12, depth: e.y + 10 });
            if (e.die) e.die(false); else e.destroy();
          });
        });
      }
    },
  };
})();
