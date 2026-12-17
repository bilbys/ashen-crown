// RR.Companion: the travelling companion as an `ally` fighter (it lives in scene.enemies, so foes can target it and it never blocks
// the player). RR.Enemy supplies damage, statuses and knockback; movement, abilities and being downed are defined here.
// States: idle | windup | recover | guard, plus `downed` (kneeling: dead to every other system, but never removed).
// Who they are: src/data/companions.js. Recruiting, orders and banter: src/systems/companions.js.
{
const T = RR.TILE, ADD = Phaser.BlendModes.ADD;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const strike = (c, f, mult, o = {}) => RR.Combat.hit(c, f, { dmg: c.power * mult, knock: 70, crit: false, ...o });
const shoot = (c, t, key, mult, o = {}) => RR.Combat.projectile(c.scene, c.x + c.facing * 6, c.y - 6, {
  key, angle: Math.atan2(t.y - 4 - (c.y - 6), t.x - c.x) + (o.spread || 0), speed: 210, dmg: c.power * mult, life: 1000, radius: 5, owner: c, knock: 50,
  burstKey: 'fx/dust', burstTint: 0xd8cdb4, ...o,
});
const sound = (c, name, vol = 0.5) => RR.Audio?.play?.(name, { x: c.x, y: c.y, vol });

// Abilities, in order of priority: {cd (ms), range, minRange, windup, recover, pose, can(c, t, p), fire(c, t, p)}.
// `mult` is a share of the player's weapon damage: each kit adds up to about 0.65-0.75 of it per second.
const KITS = {
  kaela: [
    { // Hunter's Mark: everyone deals 10% more to the target for 6 s
      name: 'mark', cd: 10000, range: 130, windup: 250, recover: 200,
      can: (c, t) => t.hp > t.maxHp * 0.4,
      fire(c, t) {
        t._huntMarkUntil = c.scene.time.now + 6000;
        const key = RR.FX.key(c.scene, 'fx/mark_rune'), m = c.scene.add.sprite(t.x, t.y, key, 0).setBlendMode(ADD).setTint(0xa8dcff);
        if (c.scene.anims.exists(key)) m.play(key);
        c.markSprite?.destroy();
        Object.assign(c, { markSprite: m, marked: t });
      },
    },
    { // Frost arrow: slows
      name: 'frost', cd: 8000, range: 130, windup: 420, recover: 350, pose: 'attack', sight: true,
      fire(c, t) { shoot(c, t, 'companions/arrow_frost', 0.6, { status: { kind: 'chill', dps: 0, duration: 2500 }, burstKey: 'fx/snow', burstTint: 0xc8ecff }); sound(c, 'swing', 0.35); },
    },
    {
      name: 'shot', cd: 1450, range: 135, windup: 380, recover: 300, pose: 'attack', sight: true,
      fire(c, t) {
        c.shots = (c.shots || 0) + 1;
        shoot(c, t, 'companions/arrow', 0.9);
        if (c.upgraded && c.shots % 3 === 0) shoot(c, t, 'companions/arrow', 0.6, { spread: 0.09 });
        sound(c, 'swing', 0.35);
      },
    },
  ],
  barrow_knight: [
    { // Challenge: foes nearby turn on him for 4 s
      name: 'challenge', cd: 9000, range: 75, windup: 300, recover: 250, pose: 'guard',
      can: (c) => c.foesNear(80).some((f) => f.target !== c),
      fire(c) {
        c.taunt = { until: c.scene.time.now + 4000, foes: c.foesNear(80) };
        RR.FX.ring(c.scene, c.x, c.y, { r0: 6, r1: 80, color: 0x40e0c8, ms: 420 });
        RR.FX.callout(c.scene, c.x, c.y - 18, 'FACE ME', 0x40e0c8);
      },
    },
    { // Guard stance: 70% less damage for 2.4 s, then a shield bash
      name: 'guard', cd: 8000, range: 40, windup: 120, recover: 2400, pose: 'guard', guard: true,
      can: (c) => c.hp < c.maxHp * 0.6 || c.foesNear(36).length > 1,
      fire() {},
      end(c) {
        RR.FX.ring(c.scene, c.x, c.y, { r0: 4, r1: 24, color: 0xd8cdb4, ms: 220 });
        c.foesNear(26).forEach((f) => strike(c, f, 0.5, { knock: 190 }));
        sound(c, 'swing_heavy', 0.4);
      },
    },
    {
      name: 'cut', cd: 1500, range: 22, windup: 330, recover: 350, pose: 'attack',
      fire(c, t) {
        const a = angTo(c, t);
        RR.FX.slash(c.scene, c.x, c.y - 4, a, { tint: 0xa8c8c0, scale: 0.75, offset: 6 });
        RR.Combat.inArc(c.foesNear(36), c.x, c.y, a, 1.1, 24).forEach((f) => strike(c, f, 0.9, { knock: 100 }));
        sound(c, 'swing', 0.5);
      },
    },
  ],
  ashborn_mage: [
    { // Kindle: heals the player (or herself) when badly hurt
      name: 'kindle', cd: 20000, range: 1e9, windup: 500, recover: 350, pose: 'attack', calm: true,
      can: (c, t, p) => p.state !== 'dead' && dist(c, p) < 170 && (p.hp < p.maxHp * 0.5 || c.hp < c.maxHp * 0.35),
      fire(c, t, p) {
        const frac = c.upgraded ? 0.18 : 0.12;
        p.heal?.(Math.round(p.maxHp * frac));
        c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * frac * 2));
        if (c.upgraded) ['burn', 'poison', 'bleed'].forEach((k) => RR.Combat.clearStatus(p, k));
        [p, c].forEach((o) => {
          RR.playOnce(c.scene, 'fx/heal_rise', o.x, o.y - 8, { fps: 12, depth: o.y + 12, tint: 0xffb060, blend: ADD });
          RR.FX.burst(c.scene, o.x, o.y - 4, 'fx/ember', { count: 10, speed: 30, life: 700, gravity: -50, blend: ADD });
        });
      },
    },
    { // Cinder ring: bursts under a group
      name: 'cinders', cd: 9000, range: 110, windup: 650, recover: 400, pose: 'attack', sight: true,
      can: (c, t) => t.boss || RR.Combat.foesOf(c, t.x, t.y, 30).length > 1,
      tell(c, t) { c.ringAt = { x: t.x, y: t.y }; RR.FX.ring(c.scene, t.x, t.y, { r0: 28, r1: 5, color: 0xff8a2a, ms: 620 }); },
      fire(c) {
        const { x, y } = c.ringAt;
        RR.playOnce(c.scene, 'fx/fire_burst', x, y - 6, { fps: 14, depth: y + 4, blend: ADD });
        RR.FX.ring(c.scene, x, y, { r0: 4, r1: 30, color: 0xff8a2a, ms: 300 });
        RR.FX.decal(c.scene, x, y, 'fx/scorch', { life: 5000, alpha: 0.6, depth: 2 });
        RR.Combat.foesOf(c, x, y, 28).forEach((f) => strike(c, f, 0.9, { knock: 110, kind: 'spell', school: 'fire', status: { kind: 'burn', dps: c.power * 0.08, duration: 2500 } }));
      },
    },
    {
      name: 'ember', cd: 1650, range: 120, windup: 400, recover: 350, pose: 'attack', sight: true,
      fire(c, t) { shoot(c, t, 'companions/ember_bolt', 0.85, { speed: 150, status: { kind: 'burn', dps: c.power * 0.06, duration: 2000 }, burstKey: 'fx/ember', burstTint: 0xff8a2a, blend: ADD }); },
    },
  ],
};

// Fighter types, hidden from loops over RR.ENEMY_TYPES (bestiary, tests): companions are not enemies.
Object.entries(RR.COMPANIONS).forEach(([id, d]) => {
  Object.defineProperty(RR.ENEMY_TYPES, `companion_${id}`, { enumerable: false, value: {
    name: d.name, tex: `${d.sprite}_idle`, hp: 100, speed: d.speed, dmg: 1, poise: 1e9, attacks: [], hitFx: d.hitFx, immune: d.immune, knockMul: 0.4, companion: true,
  } });
  Object.assign(RR.ANIM_FPS, { [`${d.sprite}_idle`]: 2, [`${d.sprite}_walk`]: 8, [`${d.sprite}_downed`]: 1.5, [`${d.sprite}_guard`]: 5 });
});

RR.Companion = class extends RR.Enemy {
  constructor(scene, x, y, id) {
    super(scene, x, y, `companion_${id}`, { ally: true, noLoot: true, summoned: true, tier: 1 });
    this.companionId = id;
    this.isCompanion = true;
    this.info = RR.COMPANIONS[id];
    this.kit = KITS[id].map((a) => ({ ...a, readyAt: scene.time.now + 600 }));
    this.downed = this.guarding = false;
    this.post = this.path = null;
    this.shadow?.destroy();
    this.shadow = scene.add.image(x, y, RR.FX.key(scene, 'fx/shadow_blob', 'fx/ash')).setDepth(4).setAlpha(0.8);
    this.marker = scene.add.image(x, y, 'npcs/marker_quest').setOrigin(0.5, 1).setVisible(false);
    this.onRemoved = () => { this.marker?.destroy(); this.markSprite?.destroy(); };
    this.readObstacles();
    this.refreshStats();
    this.hp = this.maxHp;
  }

  // Power, HP and armor follow the player's own numbers.
  refreshStats() {
    const s = RR.Combat.playerStats(), frac = this.maxHp ? this.hp / this.maxHp : 1;
    this.power = s.damage * Phaser.Math.Clamp(s.speed, 0.7, 1.5);
    this.maxHp = Math.round(s.maxHp * this.info.hpMul);
    this.hp = this.downed ? 0 : Math.max(1, Math.round(this.maxHp * frac));
    this.armor = s.armor * this.info.armorMul;
    this.speed = Math.max(this.info.speed, s.moveSpeed * 1.05);
    this.upgraded = RR.Companions.upgraded(this.companionId);
  }

  // ---------------------------------------------------------------- damage
  refreshTint() { // no green ally tint: only statuses colour them
    if (!this.active) return;
    const k = ['freeze', 'chill', 'poison', 'burn', 'bleed', 'slow'].find((s) => this.statuses?.[s]);
    if (k) this.setTint(RR.STATUS[k].tint); else this.clearTint();
  }
  canStagger() { return false; }
  modifyIncoming(dmg, ctx, ang) {
    if (!this.guarding) return dmg;
    ctx.blocked = true;
    RR.FX.sparks(this.scene, this.x, this.y - 6, ang + Math.PI, { count: 4, tint: 0x40e0c8 });
    return dmg * 0.3;
  }
  onDamaged() {
    this.lastHitAt = this.scene.time.now;
    if (this.hp > 0 && this.hp < this.maxHp * 0.35) RR.Companions.say('hurt', { cooldown: 60000 });
  }

  // At 0 HP they kneel. `dead` makes every other system ignore them until they get up.
  die() {
    if (this.downed) return;
    this.cancel();
    Object.assign(this, { hp: 0, downed: true, dead: true, target: null, taunt: null, downedAt: this.scene.time.now });
    this.setVelocity(0, 0);
    this.body.enable = false;
    RR.Combat.clearAllStatuses(this);
    this.clearTint();
    this.show('downed');
    RR.Companions.say('down', { force: true });
    RR.bus.emit('companion:downed', { id: this.companionId });
  }
  getUp(frac) {
    if (!this.downed) return;
    Object.assign(this, { downed: false, dead: false, state: 'idle', stateT: 0, hp: Math.max(1, Math.round(this.maxHp * frac)) });
    this.body.enable = true;
    this.show('idle');
    RR.FX.burst(this.scene, this.x, this.y - 4, 'fx/spark', { count: 10, speed: 30, life: 500, tint: 0xffd080, blend: ADD });
    RR.bus.emit('companion:up', { id: this.companionId });
  }
  depart() { // leaves for home: stops taking part and fades
    this.cancel();
    this.dead = true;
    this.body.enable = false;
    RR.Interact?.remove(this);
    this.marker.setVisible(false);
    this.shadow?.setVisible(false);
    this.bars?.setVisible(false);
    this.scene.tweens.add({ targets: this, alpha: 0, duration: 900, onComplete: () => this.destroy() });
  }

  // ---------------------------------------------------------------- foes
  foesNear(r) { return RR.Combat.foesOf(this, this.x, this.y, r).filter((f) => !f.isInvulnerable?.()); }

  // They never start a fight: only foes that are already awake count.
  awake(e) { return e.boss ? e.engaged : !!e.target || this.scene.time.now - e.lastHitAt < 4000 || !['idle', 'wander', 'return'].includes(e.state); }
  wakeFoes(from, r) { return RR.Combat.enemiesNear(this.scene, from.x, from.y, r).filter((e) => this.awake(e)); }
  danger() { const p = this.scene.player; return this.wakeFoes(this, 170).length > 0 || (!!p && this.wakeFoes(p, 170).length > 0); }

  pickTarget() {
    const last = RR.Companions.lastFoe;
    let best = null, bestScore = Infinity;
    this.wakeFoes(this.post || this.scene.player, this.post ? 110 : 150).forEach((e) => {
      if (e.isInvulnerable?.()) return;
      const score = dist(this, e) - (e === last ? 50 : 0) - (e === this.target ? 20 : 0);
      if (score < bestScore) { best = e; bestScore = score; }
    });
    return best;
  }

  // ---------------------------------------------------------------- AI (RR.Enemy.update calls think, then animate)
  update(time, delta) {
    if (this.downed) { this.syncAttachments(); return; }
    super.update(time, delta);
  }

  think(now, delta, slow) {
    const p = this.scene.player;
    if (!p) return;
    if (now >= this.thinkAt) {
      this.thinkAt = now + 200;
      if (now > (this.statsAt || 0)) { this.statsAt = now + 1500; this.refreshStats(); }
      this.target = this.pickTarget();
      if (!this.target && now - this.lastHitAt > 5000) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.01); // 5% a second
      if (this.taunt) {
        if (now > this.taunt.until) this.taunt = null;
        else this.taunt.foes.forEach((f) => { if (f.active && !f.dead && (f.validTarget?.(this) ?? true)) f.target = this; });
      }
    }
    const t = this.target, a = this.act;
    if (this.state === 'windup') {
      this.setVelocity(0, 0);
      const aim = a.calm ? p : t;
      if (!aim?.active || aim.dead) { this.cancel(); return; }
      this.face(aim.x - this.x);
      if (this.stateT < a.windup) return;
      a.readyAt = now + a.cd;
      this.guarding = !!a.guard;
      this.setState('recover');
      a.fire(this, t, p);
      return;
    }
    if (this.state === 'recover') {
      this.setVelocity(0, 0);
      if (this.stateT < a.recover) return;
      this.cancel();
      a.end?.(this);
      return;
    }
    const next = this.kit.find((k) => now >= k.readyAt && (k.calm || (t && dist(this, t) <= k.range && (!k.sight || this.clearLine(t.x, t.y, 1)))) && (!k.can || k.can(this, t, p)));
    if (next) this.begin(next, t);
    else if (t) this.fight(t, this.speed * slow);
    else this.trail(p, this.speed * slow);
  }

  begin(a, t) {
    this.act = a;
    this.setState('windup');
    this.setVelocity(0, 0);
    if (a.pose === 'guard') this.show('guard');
    else if (a.pose) this.play({ key: `${this.info.sprite}_attack`, repeat: 0, duration: a.windup * 1.5 }, false);
    a.tell?.(this, t);
  }
  cancel() { this.guarding = false; this.act = null; this.setState('idle'); }

  // Keep to the preferred distance: close in (around walls), or back away.
  fight(t, spd) {
    const [near, far] = this.info.range, d = dist(this, t);
    this.face(t.x - this.x);
    if (d > far || (near > 0 && !this.clearLine(t.x, t.y, 1))) { this.goTo(t.x, t.y, spd); return; }
    if (d >= near) { this.setVelocity(0, 0); return; }
    const away = angTo(t, this);
    const a = [0, 0.8, -0.8, 1.5, -1.5].map((o) => away + o).find((o) => !this.blocked(this.x + Math.cos(o) * 14, this.y + Math.sin(o) * 14));
    if (a == null) this.setVelocity(0, 0); else this.setVelocity(Math.cos(a) * spd * 0.7, Math.sin(a) * spd * 0.7);
  }

  trail(p, spd) {
    const to = this.post || p, d = dist(this, to);
    this.walking = d > (this.walking ? (this.post ? 4 : 24) : (this.post ? 10 : 38));
    if (!this.walking) { this.setVelocity(0, 0); this.path = null; return; }
    this.goTo(to.x, to.y, d > 70 ? spd : Math.min(spd, 88));
  }

  // ---------------------------------------------------------------- finding the way
  // Solid furniture and props are static bodies, not tiles: note which tiles they cover.
  readObstacles() {
    const set = this.scene._compSolid = new Set(), list = this.scene.physics.world.staticBodies;
    (Array.isArray(list.entries) ? list.entries : [...list]).forEach((b) => {
      if (!b.enable) return;
      for (let ty = Math.floor((b.y - 3) / T); ty <= Math.floor((b.bottom + 3) / T); ty++) for (let tx = Math.floor((b.x - 3) / T); tx <= Math.floor((b.right + 3) / T); tx++) {
        const cx = tx * T + T / 2, cy = ty * T + T / 2;
        if (cx > b.x - 4 && cx < b.right + 4 && cy > b.y - 4 && cy < b.bottom + 4) set.add(`${tx},${ty}`);
      }
    });
  }
  static isBlocked(scene, x, y) { return !RR.openAt(scene, x, y) || !!scene._compSolid?.has(`${Math.floor(x / T)},${Math.floor(y / T)}`); }
  blocked(x, y) { return RR.Companion.isBlocked(this.scene, x, y); }

  static lineClear(scene, x0, y0, x1, y1, half = 4) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 5), nx = d ? (-(y1 - y0) / d) * half : 0, ny = d ? ((x1 - x0) / d) * half : 0;
    for (let i = 1; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (RR.Companion.isBlocked(scene, x + nx, y + ny) || RR.Companion.isBlocked(scene, x - nx, y - ny)) return false;
    }
    return true;
  }
  clearLine(x, y, half) { return RR.Companion.lineClear(this.scene, this.x, this.y, x, y, half); }

  // Straight when nothing is in the way, else along a tile path. Being stuck for 1.5 s ends in a quiet catch-up.
  goTo(x, y, spd) {
    const now = this.scene.time.now;
    let to = { x, y };
    if (this.clearLine(x, y)) this.path = null;
    else {
      if (!this.path || now > this.pathAt) { this.path = this.findPath(x, y); this.pathAt = now + 600; }
      while (this.path?.length && dist(this, this.path[0]) < 5) this.path.shift();
      if (this.path?.length) to = this.path[0];
    }
    const a = angTo(this, to);
    this.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
    if (!this.mark || now - this.mark.t > 2000) this.mark = { x: this.x, y: this.y, t: now }; // first step after standing still
    else if (now - this.mark.t > 1500) {
      const stuck = dist(this, this.mark) < 8;
      this.mark = null;
      if (stuck && !this.post) this.catchUp();
    }
  }

  // Breadth-first search on tiles, 8 directions without cutting corners, at most 18 tiles out.
  findPath(x, y) {
    const R = 18, sx = Math.floor(this.x / T), sy = Math.floor(this.y / T), gx = Math.floor(x / T), gy = Math.floor(y / T);
    const open = (tx, ty) => (tx === gx && ty === gy) || !this.blocked(tx * T + 8, ty * T + 8);
    const id = (tx, ty) => `${tx},${ty}`;
    const from = new Map([[id(sx, sy), null]]), queue = [[sx, sy]];
    for (let i = 0; i < queue.length; i++) {
      const [cx, cy] = queue[i];
      if (cx === gx && cy === gy) {
        const out = [];
        for (let n = queue[i]; n; n = from.get(id(n[0], n[1]))) out.unshift({ x: n[0] * T + 8, y: n[1] * T + 8 });
        out.shift(); // the tile underfoot
        return out;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (Math.abs(nx - sx) > R || Math.abs(ny - sy) > R || from.has(id(nx, ny)) || !open(nx, ny)) continue;
        if (dx && dy && (!open(cx + dx, cy) || !open(cx, cy + dy))) continue;
        from.set(id(nx, ny), [cx, cy]);
        queue.push([nx, ny]);
      }
    }
    return null;
  }

  // A free spot beside the player with nothing between the two (behind them first).
  static spotNear(scene, p) {
    const back = p.facing < 0 ? 0 : Math.PI;
    for (const r of [22, 16, 30]) for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.5, -2.5, Math.PI]) {
      const x = p.x + Math.cos(back + o) * r, y = p.y + Math.sin(back + o) * r;
      if (!RR.Companion.isBlocked(scene, x, y) && RR.Companion.lineClear(scene, p.x, p.y, x, y, 2)) return { x, y };
    }
    return null;
  }
  catchUp(silent) {
    const p = this.scene.player, s = RR.Companion.spotNear(this.scene, p) || { x: p.x, y: p.y };
    if (!silent && !this.downed) RR.FX.dust(this.scene, s.x, s.y + 1, { count: 5, speed: 22 });
    this.cancel();
    this.path = this.mark = null;
    this.target = null;
    this.setPosition(s.x, s.y);
    if (this.body.enable) this.body.reset(s.x, s.y);
    this.syncAttachments();
    this.setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 300 });
  }

  // ---------------------------------------------------------------- look
  face(dx) { if (Math.abs(dx) > 1) this.facing = dx < 0 ? -1 : 1; }
  show(pose) { const k = `${this.info.sprite}_${pose}`; if (this.scene.anims.exists(k)) this.play(k, true); }
  animate() {
    const v = this.body.velocity, moving = v.lengthSq() > 64;
    if (!this.act) {
      this.show(moving ? 'walk' : 'idle');
      if (moving && !this.target) this.face(v.x);
    } else if (!this.act.pose) this.show('idle');
    this.setFlipX(this.facing < 0);
  }

  syncAttachments() {
    this.setDepth(this.y);
    this.shadow?.setPosition(Math.round(this.x), Math.round(this.y + 2));
    const m = this.markSprite;
    if (m) {
      if (!this.marked?.active || this.marked.dead || this.scene.time.now > this.marked._huntMarkUntil) { m.destroy(); this.markSprite = this.marked = null; }
      else m.setPosition(Math.round(this.marked.x), Math.round(this.marked.y - this.marked.displayHeight - 2)).setDepth(this.marked.y + 60);
    }
    this.drawBars();
  }

  // Health while hurt, a gold pip while holding, and the quest marker when they have something to say.
  drawBars() {
    const top = Math.round(this.y - 15), x = Math.round(this.x) - 7, frac = this.hp / this.maxHp, hold = !!this.post;
    if (this.marker?.active) {
      if (this.scene.time.now > (this.markerAt || 0)) {
        this.markerAt = this.scene.time.now + 1000;
        const Q = RR.Quests, npc = this.info.npc;
        const key = Q.readyFor(npc).length ? 'npcs/marker_turnin' : Q.availableFrom(npc).length ? 'npcs/marker_quest' : null;
        this.marker.setVisible(!!key && !this.target && !this.downed);
        if (key) this.marker.setTexture(key);
      }
      this.marker.setPosition(Math.round(this.x), top - 5).setDepth(this.y + 46);
    }
    const show = (frac < 0.995 && !this.downed) || hold;
    if (!show) { this.bars?.setVisible(false); return; }
    if (!this.bars) this.bars = this.scene.add.graphics();
    this.bars.setVisible(true).setPosition(x, top - 3).setDepth(this.y + 70);
    const key = `${Math.round(frac * 14)}${hold}`;
    if (key === this._barKey) return;
    this._barKey = key;
    const g = this.bars.clear();
    if (frac < 0.995) { g.fillStyle(0x0d0a10, 0.85).fillRect(-1, -1, 16, 4); g.fillStyle(0x5a9a78, 1).fillRect(0, 0, Math.max(1, Math.round(frac * 14)), 2); }
    if (hold) { g.fillStyle(0x0d0a10, 0.85).fillRect(16, -1, 4, 4); g.fillStyle(0xd8a030, 1).fillRect(17, 0, 2, 2); }
  }

  // "Talk" only when it cannot steal the prompt from a door, chest or anyone else in reach.
  canTalk() {
    const p = this.scene.player;
    if (this.downed || this.target || !p || dist(this, p) > 18) return false;
    return !RR.Interact.list.some((e) => e.target !== this && e.scene === this.scene && e.target.active && dist(p, e.target) < e.range && e.enabled());
  }
};
}
