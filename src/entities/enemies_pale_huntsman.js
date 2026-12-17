// The Pale Huntsman (PALE), boss of the Ice Palace. Loads after bosses.js and enemies_pale.js.
//   phase 1: moon arrow, falling arrows, ride down, glaive sweep, the hounds, moonstep (vanish, then a fan of arrows)
//   phase 2: three moon arrows, more hounds, the floor turns to slick ice ring by ring, and Winter's Breath: he draws in the
//            whole room's cold, four ice spires rise, and only someone standing behind a spire is spared.
// The floor and the spires are put back when the fight ends, won or lost.
{
const A = RR.Attacks, MOON = 0xd8ecff, ICE = 0x8ac0ff, T = RR.TILE;
const chill = { kind: 'chill', duration: 2200 };
const angTo = (e, t) => Phaser.Math.Angle.Between(e.x, e.y, t.x, t.y);

RR.PaleHuntsman = class extends RR.PaleAnim(RR.Boss) {
  update(time, delta) {
    super.update(time, delta);
    if (!this.dead && this.phase === 2 && this.engaged) this.freezeFloor(time);
  }
  // One ring of the arena floor at a time, from the walls inwards. The middle (r < 3.5 tiles) stays sound.
  freezeFloor(time) {
    const s = this.scene;
    if (time < (this.nextRing || 0) || this.ring === 0 || !s.isDungeon) return;
    this.ring ??= 4;
    this.nextRing = time + 4500;
    const cx = this.home.x / T, cy = this.home.y / T + 2, r = this.ring--, ice = (s._paleIce ||= new Set()), fresh = new Set(), rows = s.world.rows;
    for (let y = Math.floor(cy - 10); y < cy + 10; y++) for (let x = Math.floor(cx - 13); x < cx + 13; x++) {
      const d = Math.max(Math.abs(x + 0.5 - cx) * 0.7, Math.abs(y + 0.5 - cy));
      if ((rows[y] || '')[x] === '@' && y < 18 && d >= 2.4 + r * 1.1 && !ice.has(`${x},${y}`)) { ice.add(`${x},${y}`); fresh.add(`${x},${y}`); }
    }
    const list = RR.Pale.layIce(s, (x, y) => fresh.has(`${x},${y}`), 0);
    s.tweens.add({ targets: list, alpha: 0.85, duration: 900 });
    (this.iceArt ||= []).push(...list);
    RR.FX.shake(s, 0.003, 300);
  }
  clearArena() {
    const s = this.scene;
    this.iceArt?.forEach((i) => i.destroy());
    this.iceArt = null;
    this.ring = undefined; this.nextRing = 0;
    if (s) s._paleIce = null;
    this.dropSpires();
  }
  dropSpires() { this.spires?.forEach((o) => { o.scene && RR.FX.burst(o.scene, o.x, o.y - 8, 'fx/snow', { count: 6, speed: 40, life: 400, tint: MOON }); o.destroy(); }); this.spires = null; }
  reset() { this.setAlpha(1); this.clearArena(); super.reset(); }
  die(byPlayer) { if (this.dead) return; this.setAlpha(1); this.clearArena(); super.die(byPlayer); }
};

const moonArrow = { // a long lane, then an arrow that crosses the room. Phase 2: three lanes, each aimed anew.
  name: 'moon_arrow', range: 240, minRange: 40, windup: 780, recover: 700, cooldown: 2400, weight: 3,
  tell(e) { e.tele('line', e.x, e.y - 6, e.atkAngle, 170, 10); RR.FX.burst(e.scene, e.x, e.y - 24, 'fx/spark', { count: 8, speed: 14, life: 600, tint: MOON, blend: Phaser.BlendModes.ADD }); },
  loose(e) { e.shoot(e.atkAngle, { key: 'pale/moon_arrow', speed: 290, mult: 1.15, life: 1300, radius: 6, knock: 180, burstTint: MOON }, e.x + Math.cos(e.atkAngle) * 14, e.y - 8 + Math.sin(e.atkAngle) * 10); },
  start(e) { this.loose(e); e.arrows = e.phase === 2 ? 2 : 0; e.nextArrow = 430; e.aimed = false; },
  update(e, t) {
    if (!e.arrows) return t > 220;
    if (!e.aimed) { e.aimed = true; if (e.target) e.atkAngle = angTo(e, e.target); RR.Telegraph.line(e.scene, e.x, e.y - 6, e.atkAngle, 170, 10, 400, {}); }
    if (t >= e.nextArrow) { this.loose(e); e.arrows--; e.nextArrow = t + 430; e.aimed = false; }
    return false;
  },
};
const arrowRain = {
  name: 'arrow_rain', range: 240, windup: 900, recover: 800, cooldown: 7000, weight: 2, lock: true,
  tell(e) {
    const t = e.target || e, n = (e.phase === 2 ? 9 : 6) - (RR.lowFx() ? 1 : 0);
    e.rain = [];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + e.x, d = i ? 14 + i * 9 : 0, p = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d * 0.8, at: i * 110 };
      if (!RR.openAt(e.scene, p.x, p.y)) continue;
      e.rain.push(p);
      RR.Telegraph.circle(e.scene, p.x, p.y, 14, e.curAttack.windupMs + p.at, { edge: ICE });
    }
  },
  start(e) { e.rainN = 0; },
  update(e, t) {
    while (e.rainN < e.rain.length && t >= e.rain[e.rainN].at) {
      const { x, y } = e.rain[e.rainN++], s = e.scene, img = s.add.image(x, y - 8, 'pale/arrow_fall').setDepth(y + 10);
      s.tweens.add({ targets: img, alpha: 0, delay: 250, duration: 250, onComplete: () => img.destroy() });
      RR.FX.burst(s, x, y - 2, 'fx/spark', { count: 5, speed: 50, life: 260, tint: MOON });
      e.areaHit(x, y, 14, e.dmg * 0.8, { knock: 90, status: chill });
      if (e.phase === 2) RR.Combat.hazard(s, x, y, { r: 10, life: 3000, dmg: e.dmg * 0.15, tick: 500, owner: e, status: chill, key: 'fx/frost_ground', scorch: false });
    }
    return e.rainN >= e.rain.length && t > 200;
  },
};
const moonstep = { // gone; a circle marks where he returns; then a fan of arrows from there
  name: 'moonstep', range: 240, windup: 550, recover: 900, cooldown: 8000, weight: 1.8, lock: true,
  tell(e) { e.scene.tweens.add({ targets: e, alpha: 0, duration: e.curAttack.windupMs }); RR.FX.burst(e.scene, e.x, e.y - 14, 'fx/snow', { count: 16, speed: 40, life: 600, tint: MOON }); },
  start(e) {
    const t = e.target || e, base = Math.random() * Math.PI * 2;
    e.stepTo = [0, 1.6, 3.1, 4.7].map((o) => ({ x: t.x + Math.cos(base + o) * 78, y: t.y + Math.sin(base + o) * 62 })).find((p) => RR.openAt(e.scene, p.x, p.y)) || { x: e.home.x, y: e.home.y };
    e.invuln = true; e.stepped = e.loosed = false;
    RR.Telegraph.circle(e.scene, e.stepTo.x, e.stepTo.y, 20, 450, { edge: ICE });
  },
  update(e, t) {
    e.setVelocity(0, 0);
    if (t > 450 && !e.stepped) {
      e.stepped = true; e.invuln = false;
      e.body.reset(e.stepTo.x, e.stepTo.y);
      e.setAlpha(1);
      RR.FX.ring(e.scene, e.x, e.y, { r0: 4, r1: 24, color: ICE, ms: 260, width: 2 });
      e.areaHit(e.x, e.y, 20, e.dmg, { knock: 160 });
      if (e.target) e.atkAngle = angTo(e, e.target);
      for (let i = -2; i <= 2; i++) RR.Telegraph.line(e.scene, e.x, e.y - 6, e.atkAngle + i * 0.26, 120, 6, 520, {});
    }
    if (t > 970 && !e.loosed) { e.loosed = true; for (let i = -2; i <= 2; i++) e.shoot(e.atkAngle + i * 0.26, { key: 'pale/moon_arrow', speed: 210, mult: 0.7, life: 1400, burstTint: MOON }); }
    return t > 1120;
  },
};
const shielded = (e, f) => (e.spires || []).some((s) => { // a spire between him and you, and near you
  const d = Phaser.Math.Distance.Between(s.x, s.y, f.x, f.y);
  if (d > 46) return false;
  const a = Phaser.Math.Angle.Between(e.x, e.y, s.x, s.y), b = Phaser.Math.Angle.Between(e.x, e.y, f.x, f.y);
  return Math.abs(Phaser.Math.Angle.Wrap(a - b)) < 0.36 && Phaser.Math.Distance.Between(e.x, e.y, f.x, f.y) > Phaser.Math.Distance.Between(e.x, e.y, s.x, s.y);
});
const wintersBreath = {
  name: 'winters_breath', range: 400, windup: 3200, recover: 1600, cooldown: 19000, weight: 6, lock: true, can: (e) => e.phase === 2 && e.scene.isDungeon,
  tell(e) {
    const s = e.scene, ms = e.curAttack.windupMs;
    e.dropSpires();
    e.spires = [[-58, -34], [58, -34], [-58, 40], [58, 40]].map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy })).filter((p) => RR.openAt(s, p.x, p.y)).map((p) => {
      const img = s.add.image(p.x, p.y + 4, 'pale/ice_spire').setOrigin(0.5, 1).setDepth(p.y + 2).setScale(1, 0.05);
      s.tweens.add({ targets: img, scaleY: 1, duration: 450, ease: 'Back.out' });
      return img;
    });
    RR.bus.emit('toast', { text: 'The air leaves the room. Get behind the ice!', color: '#c8e4ff' });
    e.tele('circle', e.x, e.y, 190, ms, { color: 0x1c3a7a, edge: ICE });
    RR.FX.shake(s, 0.002, ms);
  },
  start(e) {
    const s = e.scene;
    RR.FX.ring(s, e.x, e.y, { r0: 10, r1: 240, color: MOON, ms: 600, width: 4 });
    RR.FX.screenFlash(s, 0xb8dcff, 0.25, 500);
    RR.FX.shake(s, 0.009, 500);
    e.foes(e.x, e.y, 400).forEach((f) => { if (!shielded(e, f)) RR.Combat.hit(e, f, { dmg: e.dmg * 2.2, knock: 260, status: { kind: 'freeze', duration: 900 } }); });
    s.time.delayedCall(700, () => e.active && e.dropSpires());
  },
  update: (e, t) => t > 500,
};
const hounds = { ...A.summon({ name: 'call_hounds', type: 'pale_hound', count: 2, max: 3, windup: 900, cooldown: 13000, weight: 1.6, portalTint: ICE }) };

RR.ENEMY_TYPES.pale_huntsman = {
  name: 'The Pale Huntsman', tex: 'pale/huntsman_idle', art: 'pale/huntsman', cls: () => RR.PaleHuntsman, boss: true, drops: ['palehunt_helm', 'huntsman_horn'],
  hp: 520, speed: 54, dmg: 17, armor: 5, poise: 110, staggerMs: 1400, aggro: 320, leash: 360, engage: 130, knockMul: 0.06, undead: true, hitFx: 'spark', deathFx: 'frost', shadow: true,
  body: [20, 9, 14, 35], originY: 0.92, hitRadius: 14, eye: [1, -36], phaseColor: 0x8ac0ff, phase2Tint: 0xc8e0ff, immune: ['chill', 'freeze'],
  attacks: [
    moonArrow, arrowRain, moonstep, hounds, wintersBreath,
    A.charge({ name: 'ride_down', range: 190, minRange: 50, windup: 820, recover: 950, cooldown: 4800, weight: 2.4, speed: 300, time: 620, width: 24, hitR: 18, mult: 1.3, tint: ICE }),
    A.sweep({ name: 'glaive_sweep', range: 38, reach: 44, arc: 190, windup: 640, recover: 850, cooldown: 1900, weight: 3.4, tint: MOON, fxScale: 1.7 }),
  ],
  chase(e, t, d, spd) { // an archer: keeps some distance, circling
    const a = angTo(e, t) + (d < 60 ? Math.PI * 0.75 : d < 110 ? 1.4 : 0);
    e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
  },
  onPhase2(e) {
    e.setAlpha(1);
    const b = e.attacks.find((a) => a.name === 'winters_breath');
    if (b) b.readyAt = e.scene.time.now + 2500;
    RR.bus.emit('toast', { text: 'The floor begins to freeze', color: '#c8e4ff' });
  },
  bestiary: {
    lore: 'The last elf-king of the Pale Wood rode out to find his people a warmer country. He came back too late to find the people, and has been looking ever since. He no longer remembers for what.', weak: ['fire'],
    counters: { moon_arrow: 'Walk across the lane, not along it.', arrow_rain: 'Keep moving outwards.', ride_down: 'Roll through him as he passes.', glaive_sweep: 'Step back, or get behind him.', moonstep: 'Leave the circle, then find the gap in the fan.', call_hounds: 'Hounds first.', winters_breath: 'Stand behind an ice spire, with it between you and him.' },
  },
};
RR.spawners.pale_huntsman = RR.mapSpawner('pale_huntsman');
}
