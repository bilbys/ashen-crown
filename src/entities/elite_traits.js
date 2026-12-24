// Elite traits: what sets an elite apart. One in tiers 1 and 2, two from tier 3 on; shown in the name over its head
// ("Molten Skeleton"), by a tint and by motes. Everything that hurts is marked first and can be walked out of or rolled through.
//   RR.ELITE_TRAITS[id] = {name, color, mote, text, needsMates, not (types that never get it), init, tick, died, clear}
//   RR.spawnEnemy(scene, type, x, y, {elite: true, traits: ['molten', 'vortex']})   chosen traits (an elite without `traits` rolls its own)
// Never rolled for bosses, alwaysElite types, allies, summons and small copies (naming `traits` works on alwaysElite types).
// State lives in e.tr (one object per elite). The hooks are called from _enemy.js: attach, update, incoming, died, clear.
{
const engaged = (e) => !!e.target && (e.state === 'chase' || e.state === 'recover' || e.state === 'windup' || e.state === 'attack');
// Stands in for a dead elite, so that what it leaves behind still has an owner to hurt with.
const shade = (e) => ({ scene: e.scene, x: e.x, y: e.y, def: e.def, type: e.type, ally: e.ally, dmg: e.dmg, active: true, dead: true, hp: 0 });
const BURN = { kind: 'burn', dps: 3, duration: 1500 };

RR.ELITE_TRAITS = {
  molten: {
    name: 'Molten', color: 0xff8a3a, mote: 'fx/ember', text: 'Leaves fire behind it, and bursts when it dies.',
    init(e, tr) { tr.fireAt = 0; tr.fx = e.x; tr.fy = e.y; },
    tick(e, tr, now) {
      if (now < tr.fireAt || !engaged(e) || Math.abs(e.x - tr.fx) + Math.abs(e.y - tr.fy) < 12) return;
      const x = tr.fx, y = tr.fy; // where it stood a moment ago, not under its feet
      tr.fireAt = now + 650; tr.fx = e.x; tr.fy = e.y;
      const s = RR.Combat.hazard(e.scene, x, y, { r: 8, life: 2300, dmg: e.dmg * 0.2, tick: 500, owner: e, status: BURN, scorch: false });
      s.hz.next = now + 450; // seen before it burns
    },
    died(e) {
      const scene = e.scene, x = e.x, y = e.y, o = shade(e), r = 28;
      RR.Telegraph.circle(scene, x, y, r, 950, { color: 0xa03008, edge: 0xff8a3a });
      scene.time.delayedCall(950, () => {
        if (!RR.FX.alive(scene)) return;
        RR.playOnce(scene, 'fx/fire_burst', x, y - 8, { fps: 14, depth: y + 3, scale: 1.3, blend: Phaser.BlendModes.ADD });
        RR.FX.ring(scene, x, y, { r0: 6, r1: r, color: 0xff8a3a, ms: 260 });
        RR.FX.shake(scene, 0.004, 140);
        RR.Combat.foesOf(o, x, y, r).forEach((f) => RR.Combat.hit(o, f, { dmg: o.dmg * 1.1, knock: 180, status: BURN, kind: 'spell' }));
        for (let i = 0; i < 3; i++) {
          const px = x + Math.cos(i * 2.1) * 13, py = y + Math.sin(i * 2.1) * 9;
          if (RR.openAt(scene, px, py)) RR.Combat.hazard(scene, px, py, { r: 8, life: 2200, dmg: o.dmg * 0.2, tick: 500, owner: o, status: BURN, scorch: i === 0 ? undefined : false });
        }
      });
    },
  },
  frenzied: {
    name: 'Frenzied', color: 0xff4a4a, mote: 'fx/spark', text: 'Below half health it moves and strikes faster.',
    tick(e, tr) {
      const low = e.hp < e.maxHp * 0.5;
      if (low === !!tr.rage) return;
      tr.rage = low;
      const k = low ? 1 : -1; // it calms down again when it heals (after a leash)
      e.speed *= Math.pow(1.45, k); e.windupMul = low ? 0.78 : 1; e.cdMul *= Math.pow(0.65, k);
      if (low) { RR.FX.callout(e.scene, e.x, e.y - 24, 'FRENZY', 0xff4a4a); RR.FX.ring(e.scene, e.x, e.y, { r0: 4, r1: 26, color: 0xff4a4a, ms: 320 }); }
    },
  },
  shielded: {
    name: 'Shielded', color: 0x88b8ff, text: 'A ward takes the blows. A heavy attack breaks it; it comes back.', RETURN: 8000,
    init(e, tr) {
      tr.ward = tr.wardMax = Math.round(e.maxHp * 0.3);
      const w = 11 * e.baseScale + e.hitRadius, h = Math.max(15, e.displayHeight * 0.62);
      tr.bubble = e.scene.add.graphics();
      tr.bubble.fillStyle(0x88b8ff, 0.14).fillEllipse(0, 0, w * 2, h * 2).lineStyle(1, 0xb8d8ff, 0.8).strokeEllipse(0, 0, w * 2, h * 2);
      tr.lift = h * 0.7;
    },
    tick(e, tr, now) {
      if (tr.ward <= 0 && now > tr.wardAt) { tr.ward = tr.wardMax; tr.bubble.setVisible(true); RR.FX.ring(e.scene, e.x, e.y - 6, { r0: 22, r1: 8, color: 0x88b8ff, ms: 300 }); }
      if (tr.ward > 0) tr.bubble.setPosition(Math.round(e.x), Math.round(e.y - tr.lift)).setDepth(e.y + 3).setAlpha(0.45 + 0.55 * (tr.ward / tr.wardMax));
    },
    clear(e, tr) { tr.bubble?.destroy(); tr.bubble = null; },
  },
  vortex: {
    name: 'Vortex', color: 0xa870ff, mote: 'fx/shadow_bolt', text: 'Marks a wide ring, then drags in whoever stands in it.', R: 84,
    init(e, tr) { tr.vPhase = 0; tr.vAt = e.scene.time.now + 2500; },
    tick(e, tr, now, delta) {
      const R = this.R, p = e.target;
      if (tr.vPhase === 0) {
        if (now < tr.vAt || !engaged(e) || !p?.isPlayer || Math.hypot(p.x - e.x, p.y - e.y) > R) return;
        tr.vPhase = 1; tr.vAt = now + 1000; tr.vx = e.x; tr.vy = e.y;
        tr.mark = RR.Telegraph.circle(e.scene, e.x, e.y, R, 1000, { color: 0x4a2090, edge: 0xa870ff });
      } else if (tr.vPhase === 1) {
        if (now < tr.vAt) return;
        tr.vPhase = 2; tr.vAt = now + 700; tr.mark = null;
        RR.FX.ring(e.scene, tr.vx, tr.vy, { r0: R, r1: 10, color: 0xa870ff, ms: 420 });
        if (!RR.FX.lowFx()) RR.FX.ring(e.scene, tr.vx, tr.vy, { r0: R * 0.7, r1: 6, color: 0xd0b0ff, ms: 640, width: 1 });
      } else {
        if (now >= tr.vAt) { tr.vPhase = 0; tr.vAt = now + 5500; return; }
        if (!p?.isPlayer || !p.active || p.isInvulnerable() || RR.Interact?.locked) return; // a roll breaks free
        const dx = tr.vx - p.x, dy = tr.vy - p.y, d = Math.hypot(dx, dy);
        if (Math.hypot(dx, dy / 0.7) > R || d < 16) return;
        const step = Math.min(d, 0.085 * delta), nx = p.x + (dx / d) * step, ny = p.y + (dy / d) * step;
        if (RR.openAt(e.scene, nx, ny)) { p.x = nx; p.y = ny; tr.pulled = (tr.pulled || 0) + step; }
      }
    },
    clear(e, tr) { if (tr.mark?.active) tr.mark.kill(); tr.mark = null; },
  },
  splitting: {
    name: 'Splitting', color: 0xb8e070, mote: 'fx/spore', text: 'Two small copies crawl out of it when it dies.', not: ['bog_slime'],
    died(e) {
      const scene = e.scene, x = e.x, y = e.y, { type, ally, tier, danger, target } = e;
      RR.FX.ring(scene, x, y, { r0: 3, r1: 18, color: 0xb8e070, ms: 350 });
      scene.time.delayedCall(350, () => {
        if (!RR.FX.alive(scene)) return;
        for (let s = -1; s <= 1; s += 2) {
          const px = RR.openAt(scene, x + s * 8, y) ? x + s * 8 : x, c = RR.spawnEnemy(scene, type, px, y, { small: true, noLoot: true, ally, tier, danger, split: true });
          if (!c) continue;
          c.target = target;
          c.setState('chase');
          c.knockback(s < 0 ? Math.PI : 0, 140);
        }
      });
    },
  },
  mortar: {
    name: 'Mortar', color: 0xffc050, mote: 'fx/ember', text: 'Lobs fire at whoever keeps away.',
    init(e) {
      const a = RR.Attacks.lob({ name: 'mortar', range: 170, minRange: 48, r: 17, windup: 600, flight: 650, recover: 600, cooldown: 3600, weight: 3, mult: 0.9, arcH: 46, key: 'fx/ember', scale: 3, spin: true, hazard: 'fx/ground_fire', hazardLife: 1500, status: BURN, burstTint: 0xffc050 });
      e.attacks.push({ ...a, readyAt: e.scene.time.now + 1200 });
    },
  },
  mending: {
    name: 'Mending', color: 0x70e890, mote: 'fx/spore', text: 'Heals the foes around it. Kill it first.', needsMates: true, R: 80,
    init(e, tr) { tr.mendAt = e.scene.time.now + 2500; },
    tick(e, tr, now) {
      if (now < tr.mendAt || !engaged(e)) return;
      tr.mendAt = now + 2600;
      const all = e.scene.enemies.getChildren(), R = this.R;
      let n = 0;
      for (let i = 0; i < all.length; i++) {
        const o = all[i];
        if (o === e || !o.active || o.dead || o.boss || o.ally !== e.ally || o.hp >= o.maxHp || Math.abs(o.x - e.x) > R || Math.abs(o.y - e.y) > R) continue;
        o.hp = Math.min(o.maxHp, o.hp + Math.max(1, Math.round(o.maxHp * 0.06)));
        if (++n <= 4) RR.playOnce(e.scene, 'fx/heal_rise', o.x, o.y - 8, { fps: 12, depth: o.y + 3, tint: 0x70e890 });
      }
      if (n) RR.FX.ring(e.scene, e.x, e.y, { r0: 6, r1: R * 0.7, color: 0x70e890, ms: 500, width: 1 });
    },
  },
  chained: {
    name: 'Chained', color: 0xff6a2a, mote: 'fx/ember', text: 'A burning chain runs to one of its mates. Do not stand in it.', needsMates: true, MAX: 130,
    init(e, tr) { tr.linkAt = 0; tr.link = null; tr.g = e.scene.add.graphics().setVisible(false); },
    find(e) {
      const all = e.pack ? e.pack.members : e.scene.enemies.getChildren();
      let best = null, bd = 110;
      for (let i = 0; i < all.length; i++) {
        const o = all[i];
        if (o === e || !o.active || o.dead || o.boss || o.ally !== e.ally) continue;
        const d = Math.hypot(o.x - e.x, o.y - e.y);
        if (d < bd) { best = o; bd = d; }
      }
      return best;
    },
    tick(e, tr, now) {
      const g = tr.g, o = tr.link;
      if (!engaged(e)) { if (o) { tr.link = null; g.setVisible(false); } return; }
      if (!o) {
        if (now < tr.linkAt) return;
        tr.linkAt = now + 500;
        if ((tr.link = this.find(e))) { tr.litAt = now + 1200; tr.burnAt = 0; g.setVisible(true); } // dim at first: a warning
        return;
      }
      if (!o.active || o.dead || Math.hypot(o.x - e.x, o.y - e.y) > this.MAX) { tr.link = null; tr.linkAt = now + 2500; g.setVisible(false); return; }
      const x1 = Math.round(e.x), y1 = Math.round(e.y - 4), x2 = Math.round(o.x), y2 = Math.round(o.y - 4), lit = now >= tr.litAt;
      g.setDepth(Math.max(y1, y2) + 2).clear();
      if (!lit) { g.lineStyle(1, 0xff6a2a, 0.4).lineBetween(x1, y1, x2, y2); return; }
      g.lineStyle(4, 0xff5a1a, 0.3 + 0.12 * Math.sin(now / 70)).lineBetween(x1, y1, x2, y2).lineStyle(1, 0xffd890, 1).lineBetween(x1, y1, x2, y2);
      const p = e.scene.player;
      if (e.ally || now < tr.burnAt || !p?.active || p.state === 'dead') return;
      const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy || 1, k = Phaser.Math.Clamp(((p.x - x1) * vx + (p.y - 4 - y1) * vy) / l2, 0, 1);
      if (Math.hypot(x1 + vx * k - p.x, y1 + vy * k - (p.y - 4)) > 6) return;
      if (RR.Combat.hit(e, p, { dmg: e.dmg * 0.35, kind: 'hazard', status: BURN })) tr.burnAt = now + 600;
    },
    clear(e, tr) { tr.g?.destroy(); tr.g = null; tr.link = null; },
  },
};

RR.Traits = {
  // The traits an elite rolls: ids, different ones.
  roll(type, tier, packed) {
    const pool = Object.keys(RR.ELITE_TRAITS).filter((id) => { const T = RR.ELITE_TRAITS[id]; return !T.not?.includes(type) && (packed || !T.needsMates); });
    return Phaser.Utils.Array.Shuffle(pool).slice(0, tier >= 3 ? 2 : 1);
  },

  attach(e, opts) {
    if (!e.elite || e.boss || (!opts.traits && (e.def.alwaysElite || e.ally || e.small || opts.summoned))) return;
    const ids = (opts.traits || this.roll(e.type, e.tier, opts.packed)).filter((id) => RR.ELITE_TRAITS[id]);
    if (!ids.length) return;
    e.traits = ids;
    e.displayName = `${ids.map((id) => RR.ELITE_TRAITS[id].name).join(' ')} ${e.def.name}`;
    e.traitTint = this.soft(RR.ELITE_TRAITS[ids[0]].color);
    e.tr = { nearAt: 0, near: false, list: ids.map((id) => RR.ELITE_TRAITS[id]), label: null, motes: null };
    e.tr.list.forEach((T) => T.init?.(e, e.tr));
  },
  // A trait's colour, half way to white: tints multiply, and the art should stay readable.
  soft: (c) => (((c >> 16) + 255) >> 1 << 16) | ((((c >> 8) & 255) + 255) >> 1 << 8) | (((c & 255) + 255) >> 1),

  update(e, now, delta) {
    const tr = e.tr;
    if (now >= tr.nearAt) { // name and motes only while the player is close
      tr.nearAt = now + 400;
      const p = e.scene.player, d = p ? Math.hypot(p.x - e.x, p.y - e.y) : 1e9, near = d < (e.target ? 260 : 150);
      if (near !== tr.near) { tr.near = near; if (near) this.show(e, tr); else this.hide(tr); }
    }
    for (let i = 0; i < tr.list.length; i++) tr.list[i].tick?.(e, tr, now, delta);
    if (tr.label) { // names of elites close together stand one over the other
      const up = this.shown = (this.shown || []).filter((o) => o.active && o.tr?.label && o.scene === e.scene);
      let y = Math.round(e.y - e.displayHeight * e.originY - 7);
      for (let i = 0; i < up.length && up[i] !== e; i++) { const o = up[i].tr.label; if (Math.abs(o.x - e.x) < (o.width + tr.label.width) / 2 + 2 && y > o.y - o.height - 1 && y - tr.label.height < o.y + 1) y = o.y - o.height - 2; }
      tr.label.setPosition(Math.round(e.x), y).setDepth(e.y + 71);
    }
  },
  show(e, tr) {
    this.hide(tr);
    const T = tr.list.find((k) => k.mote) || tr.list[0], color = tr.list[0].color;
    if (RR.UIKit?.text) tr.label = RR.UIKit.text(e.scene, e.x, e.y - 24, e.displayName, { font: 'small', color, fx: 'outline', align: 'center' }).setOrigin(0.5, 1);
    if (tr.label && !(this.shown = this.shown || []).includes(e)) this.shown.push(e);
    if (T.mote && !RR.FX.lowFx()) {
      tr.motes = e.scene.add.particles(0, 0, RR.FX.key(e.scene, T.mote), {
        follow: e, followOffset: { x: 0, y: -6 }, x: { min: -7, max: 7 }, y: { min: -6, max: 6 }, speedY: { min: -18, max: -6 }, lifespan: 700, frequency: 190,
        maxAliveParticles: 5, alpha: { start: 0.9, end: 0 }, scale: { start: T.mote === 'fx/shadow_bolt' ? 0.4 : 1, end: 0.3 }, tint: T.color,
      }).setDepth(e.y + 20);
    }
  },
  hide(tr) { tr.label?.destroy(); tr.motes?.destroy(); tr.label = tr.motes = null; },

  // The ward: takes a blow whole; what is left over goes through. A heavy blow shatters it.
  incoming(e, dmg, ctx) {
    const tr = e.tr;
    if (!(tr.ward > 0) || !tr.bubble) return dmg;
    const left = ctx.heavy ? Math.max(0, dmg - tr.ward * 0.5) : dmg - tr.ward;
    if (ctx.heavy) tr.ward = 0; else tr.ward -= dmg;
    if (tr.ward <= 0) {
      tr.ward = 0;
      tr.wardAt = e.scene.time.now + RR.ELITE_TRAITS.shielded.RETURN;
      tr.bubble.setVisible(false);
      RR.FX.callout(e.scene, e.x, e.y - 24, 'WARD BROKEN', 0x88b8ff);
      RR.FX.ring(e.scene, e.x, e.y - 6, { r0: 8, r1: 30, color: 0xb8d8ff, ms: 300 });
      RR.bus.emit('enemy:ward', { enemy: e, broken: true });
      return left;
    }
    ctx.blocked = true;
    RR.FX.ring(e.scene, e.x, e.y - 6, { r0: 10, r1: 16, color: 0x88b8ff, ms: 160, width: 1 });
    RR.bus.emit('enemy:ward', { enemy: e, broken: false });
    return 0;
  },

  died(e) {
    e.tr.list.forEach((T) => T.died?.(e));
    this.clear(e);
  },
  clear(e) {
    const tr = e.tr;
    if (!tr) return;
    this.hide(tr);
    tr.list.forEach((T) => T.clear?.(e, tr));
  },
};
}
