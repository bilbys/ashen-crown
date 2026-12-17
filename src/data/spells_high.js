// More spells (see spells.js for the shape and helpers) and the relics that grant them.
// Stormcall is the click-aimed one: while it lasts, RR.Magic.click gets each left click before the sword does (player.js).
(() => {
  const M = () => RR.Magic, V = () => RR.SpellFX;
  const icon = (id) => `spells/icons/${id}`;
  const low = () => !!V()?.low();

  // Lightning from above onto one spot.
  function strike(scene, x, y, dmg, r, sp) {
    const lean = Phaser.Math.Between(-26, 26), top = scene.cameras.main.worldView.y - 10;
    V()?.bolt(scene, x + lean, Math.min(top, y - 90), x, y, 'storm', { width: 5, jag: 14, ms: 220 });
    RR.playOnce(scene, 'fx/lightning_strike', x, y - 14, { fps: 20, depth: y + 30 });
    V()?.impact(scene, x, y - 2, 'storm', { scale: 1.1, count: 8 });
    V()?.ring(scene, x, y, 'storm', r, { ms: 240 });
    RR.FX?.decal?.(scene, x, y + 2, 'fx/scorch', { life: 4000, alpha: 0.5, depth: 2 });
    RR.FX?.shake?.(scene, 0.003, 90);
    M().foes(scene, x, y, r).forEach((t) => M().hit(scene, t, dmg, sp, { knock: 80 }));
  }

  RR.SPELLS.stormcall = {
    name: 'Stormcall', icon: icon('stormcall'), school: 'storm', mana: 30, cooldown: 12000, range: 0, castMs: 160, STRIKES: 8, MS: 9000,
    desc: 'Call the storm for 9 seconds. Every left click brings lightning down where you click, up to eight times.',
    cast(scene, p) {
      const sp = this, until = M().clock + sp.MS;
      let left = sp.STRIKES, next = 0;
      RR.Lights?.flash?.(scene, 90);
      V()?.ring(scene, p.x, p.y, 'storm', 34, { ms: 360 });
      const halo = V()?.glow(scene, p.x, p.y - 6, 'storm', { scale: 1.5, alpha: 0.6, follow: p, oy: -6 });
      const light = V()?.light(scene, p, 'storm', 56, 0.9);
      const handler = M().click = (ptr) => {
        if (M().clock < next) return true;
        next = M().clock + 170;
        const w = scene.cameras.main.getWorldPoint(ptr.x, ptr.y);
        strike(scene, w.x, w.y, 19, 26, sp);
        RR.bus.emit('spell:strike', { id: 'stormcall', x: w.x, y: w.y, left: left - 1 });
        left--;
        if (halo?.active) halo.setAlpha(0.2 + 0.4 * left / sp.STRIKES);
        return true;
      };
      M().add(scene, {
        update: () => left > 0 && M().clock < until && p.active && p.state !== 'dead' && M().click === handler,
        destroy() { if (M().click === handler) M().click = null; halo?.destroy(); light?.destroy(); },
      });
    },
  };

  RR.SPELLS.meteor = {
    name: 'Falling Star', icon: icon('meteor'), school: 'fire', mana: 40, cooldown: 9000, range: 170, castMs: 240,
    desc: 'Drag a burning star down onto the cursor. It lands after a moment and hits everything nearby very hard.',
    cast(scene, p, ctx) {
      const sp = this, x = ctx.tx, y = ctx.ty + 5, R = 38, MS = 750;
      V()?.sigil(scene, x, y, 'fire', { life: MS + 100, scale: 2.2 });
      const start = M().clock, sx = x + 70, sy = y - 170;
      const rock = scene.add.image(sx, sy, V()?.tex(scene, 'spells/fx/meteor') || 'fx/spark').setDepth(y + 60);
      const halo = V()?.glow(scene, sx, sy, 'fire', { scale: 1.6, alpha: 0.8, follow: rock });
      const tail = V()?.trail(scene, rock, 'fire', { frequency: 12, lifespan: 420, maxAliveParticles: 24 });
      M().add(scene, {
        update() {
          const t = Math.min(1, (M().clock - start) / MS), k = t * t;
          rock.setPosition(sx + (x - sx) * k, sy + (y - 6 - sy) * k).setAngle(t * 200);
          if (t < 1) return true;
          RR.playOnce(scene, 'fx/fire_burst', x, y - 8, { fps: 16, scale: 2, depth: y + 40 });
          V()?.impact(scene, x, y - 4, 'fire', { scale: 2, count: 22, speed: 130 });
          V()?.ring(scene, x, y, 'fire', R + 8, { ms: 380 });
          RR.FX?.shake?.(scene, 0.008, 260);
          for (let i = 0; i < 4; i++) RR.FX?.decal?.(scene, x + Phaser.Math.Between(-16, 16), y + Phaser.Math.Between(-9, 9), 'fx/scorch', { life: 7000, alpha: 0.6, depth: 2 });
          M().foes(scene, x, y, R).forEach((e) => M().hit(scene, e, 42, sp, { knock: 240, status: { kind: 'burn', dps: 6 * ctx.power, duration: 3000 } }));
          return false;
        },
        destroy() { halo?.destroy(); if (tail) { tail.stop(); scene.time.delayedCall(500, () => tail.destroy()); } rock.destroy(); },
      });
    },
  };

  RR.SPELLS.winter_orb = {
    name: 'Winter Orb', icon: icon('winter_orb'), school: 'frost', mana: 34, cooldown: 8000, range: 200,
    desc: 'A slow orb of winter rolls forward, hurling shards of ice in every direction as it goes.',
    cast(scene, p, ctx) {
      const sp = this;
      let turn = ctx.angle, next = M().clock + 120;
      const orb = M().projectile(scene, {
        x: ctx.x, y: ctx.y, angle: ctx.angle, speed: 72, range: 200, key: 'spells/fx/winter_orb', school: 'frost', radius: 8, pierce: Infinity, hitEvery: 600, rotate: false, spin: 2.5, glow: 1.1, lightR: 50, bloom: true,
        onHit: (t) => M().hit(scene, t, 8, sp, { knock: 30, status: { kind: 'freeze', duration: 700 } }),
        onEnd: (x, y) => { V()?.impact(scene, x, y, 'frost', { scale: 1.5, count: 14 }); for (let i = 0; i < 8; i++) shard(x, y, i * Math.PI / 4); },
      });
      const shard = (x, y, a) => M().projectile(scene, {
        x, y, angle: a, speed: 210, range: 74, key: 'spells/fx/frost_lance', school: 'frost', radius: 4, scale: 0.6, trail: false, light: false, glow: 0.3,
        onHit: (t) => M().hit(scene, t, 7, sp, { knock: 20, silent: true }),
      });
      M().add(scene, {
        update() {
          if (orb.done) return false;
          if (M().clock >= next) { next += low() ? 260 : 160; turn += 2.4; shard(orb.s.x, orb.s.y, turn); }
          return true;
        },
        destroy() {},
      });
    },
  };

  RR.SPELLS.void_well = {
    name: 'Void Well', icon: icon('void_well'), school: 'shadow', mana: 36, cooldown: 11000, range: 150, castMs: 220,
    desc: 'Tear a hole at the cursor for 3 seconds. It drags foes in and crushes them, then bursts.',
    cast(scene, p, ctx) {
      const sp = this, x = ctx.tx, y = ctx.ty + 5, R = 70, start = M().clock;
      const g = scene.add.graphics().setDepth(4);
      const halo = V()?.glow(scene, x, y, 'shadow', { scale: 2.4, alpha: 0.7 }), light = V()?.light(scene, { x, y }, 'shadow', 70, 1);
      let tick = 0;
      M().add(scene, {
        update(dt) {
          const t = M().clock - start;
          if (t > 3000) {
            V()?.impact(scene, x, y - 4, 'shadow', { scale: 1.8, count: 16 });
            V()?.ring(scene, x, y, 'shadow', 48, { ms: 280 });
            M().foes(scene, x, y, 48).forEach((e) => M().hit(scene, e, 18, sp, { knock: 180 }));
            return false;
          }
          const r = 15 * Math.min(1, t / 250) + Math.sin(t / 90);
          g.clear().fillStyle(0x08040e, 0.95).fillEllipse(x, y, r * 2, r * 1.2);
          for (let i = 0; i < 3; i++) { const a = t / 260 + i * 2.1; g.lineStyle(1, 0xc890f0, 0.8).beginPath().arc(x, y, r + 3 + i * 3, a, a + 1.3).strokePath(); }
          tick += dt * 1000;
          const bite = tick >= 400; if (bite) tick -= 400;
          M().foes(scene, x, y, R).forEach((e) => {
            const d = Math.hypot(x - e.x, y - e.y);
            if (!e.boss && d > 6 && e.body) { const k = Math.min(d, 62 * dt) / d, nx = e.x + (x - e.x) * k, ny = e.y + (y - e.y) * k; if (!M().solidAt(scene, nx, ny)) e.setPosition(nx, ny); }
            if (bite && d < 34) M().hit(scene, e, 5, sp, { knock: 0, silent: true, crit: false });
          });
          return true;
        },
        destroy() { g.destroy(); halo?.destroy(); light?.destroy(); },
      });
    },
  };

  RR.SPELLS.spirit_blades = {
    name: 'Spirit Blades', icon: icon('spirit_blades'), school: 'holy', mana: 32, cooldown: 14000, range: 0,
    desc: 'Three blades of light circle you for 8 seconds and cut whatever comes close.',
    cast(scene, p) {
      const sp = this, start = M().clock, hits = new Map();
      const tex = V()?.tex(scene, 'spells/fx/spirit_blade') || 'fx/spark';
      const blades = [0, 1, 2].map((i) => ({ s: scene.add.image(p.x, p.y, tex).setBlendMode(Phaser.BlendModes.ADD), a: i * Math.PI * 2 / 3 }));
      const light = V()?.light(scene, p, 'holy', 44, 0.8);
      M().add(scene, {
        update(dt) {
          const t = M().clock - start;
          if (t > 8000 || !p.active || p.state === 'dead') return false;
          blades.forEach((b) => {
            b.a += 4.2 * dt;
            const x = p.x + Math.cos(b.a) * 26, y = p.y - 4 + Math.sin(b.a) * 19;
            b.s.setPosition(x, y).setRotation(b.a + Math.PI / 2).setDepth(y + 6).setAlpha(Math.min(1, t / 200, (8000 - t) / 400));
            M().foes(scene, x, y + 3, 12).forEach((e) => {
              if (M().clock - (hits.get(e) ?? -1e9) < 450) return;
              hits.set(e, M().clock);
              M().hit(scene, e, 9, sp, { knock: 70 });
              V()?.motes(scene, e.x, e.y - 5, 'holy', { count: 4, speed: 40 });
            });
          });
          return true;
        },
        destroy() { blades.forEach((b) => b.s.destroy()); light?.destroy(); },
      });
    },
  };

  RR.SPELLS.bramble_line = {
    name: 'Bramble Surge', icon: icon('bramble_line'), school: 'nature', mana: 26, cooldown: 5000, range: 0, castMs: 200,
    desc: 'Thorns tear out of the ground in a line ahead of you, wounding foes and holding them still.',
    cast(scene, p, ctx) {
      const sp = this, hit = new Set(), dx = Math.cos(ctx.angle), dy = Math.sin(ctx.angle);
      let open = true;
      for (let i = 1; i <= 9; i++) {
        M().after(scene, i * 45, () => {
          const x = ctx.x + dx * i * 14, y = ctx.y + 5 + dy * i * 14;
          if (M().solidAt(scene, x, y)) open = false;
          if (!open) return;
          const key = 'spells/fx/thorn_snare';
          if (scene.textures.exists(key)) {
            const s = scene.add.sprite(x, y, key, Math.min(3, scene.textures.get(key).frameTotal - 2)).setOrigin(0.5, 0.75).setDepth(y).setScale(1, 0.2);
            s.anims?.stop();
            scene.tweens.chain({ targets: s, tweens: [{ scaleY: 1.3, duration: 90, ease: 'Back.out' }, { alpha: 0, delay: 700, duration: 250 }], onComplete: () => s.destroy() });
          }
          if (!low()) RR.FX?.dust?.(scene, x, y, { count: 2 });
          M().foes(scene, x, y, 13).forEach((e) => {
            if (hit.has(e)) return;
            hit.add(e);
            M().hit(scene, e, 20, sp, { knock: 0, status: { kind: 'bleed', dps: 4 * M().power(), duration: 3000 } });
            M().status(e, 'freeze', { duration: 1000, color: 0x80c030 });
          });
        });
      }
    },
  };

  // ---- the relics. Uncommon to epic ones are in every gear pool; Old Nettle and Pell also sell a few (shops.js).
  const PRICE = { uncommon: 120, rare: 260, epic: 520 };
  const R = (id, name, rarity, spell, stats, lore) => { RR.ITEMS[id] = { id, name, type: 'relic', rarity, spell, icon: `spells/relics/${id}`, stack: 1, stats, price: PRICE[rarity], lore }; };
  R('storm_rod', 'Stormcaller\'s Rod', 'rare', 'stormcall', { spellPower: 8, maxMana: 10 }, 'A lightning rod from a tower that is no longer there. Point, and the sky looks where you point.');
  R('fallen_star', 'Fallen Star', 'epic', 'meteor', { spellPower: 14, maxMana: 12 }, 'Still warm. The rest of it is still up there, waiting to be asked.');
  R('snow_globe', 'Winter Orb', 'rare', 'winter_orb', { spellPower: 8, maxMana: 8 }, 'There is a village inside. It has been snowing there for three hundred years.');
  R('void_lens', 'Lens of the Void', 'epic', 'void_well', { spellPower: 13, manaRegen: 0.5 }, 'Ground by a blind astronomer, who said the view was better that way.');
  R('oath_candle', 'Vigil Candle', 'rare', 'spirit_blades', { spellPower: 6, maxMana: 10, armor: 1 }, 'Three knights swore to stand watch until it burned down. It has not burned down.');
  R('bramble_root', 'Bramble Root', 'uncommon', 'bramble_line', { spellPower: 5, maxMana: 6 }, 'It grows a little toward whoever is bleeding.');
})();
