// What the Raiment of the Undertow does (DROWNED; the set is in src/data/sets_drowned.js).
//   undertow_wake (2)   a dodge roll leaves a whirlpool that drags foes together and chills them
//   undertow_tide (4)   hits fill the tide (10 of them); at full, High Tide: for 8 s every swing sends out a piercing wave
//                       and gives a little health back
{
const has = (k) => { try { return !!RR.Sets?.has?.(k); } catch (e) { return false; } };
const SEA = 0x40e0c8, WAKE = { every: 1800, ms: 1500, r: 52 }, NEED = 10, HIGH = 8000;
let rolling = false, nextWake = 0, wakes = [], tide = 0, until = 0, orb = null, from = null;

const drop = (w) => { w.img.destroy(); wakes = wakes.filter((q) => q !== w); };
const wake = (scene, x, y) => {
  nextWake = scene.time.now + WAKE.every;
  if (wakes.length > 1) drop(wakes[0]);
  const img = scene.add.sprite(x, y, 'drowned/whirl', 0).setDepth(3).setScale(1.5).setAlpha(0);
  if (scene.anims.exists('drowned/whirl')) img.play('drowned/whirl');
  scene.tweens.add({ targets: img, alpha: 0.9, duration: 150 });
  wakes.push({ x, y, img, until: scene.time.now + WAKE.ms, hit: new Set() });
};

RR.addWorldPlugin({
  name: 'drowned_set',
  create(scene) {
    rolling = false; nextWake = 0; wakes = []; tide = 0; until = 0; orb = null; from = null;
    const swing = ({ player, heavy } = {}) => {
      const p = player || scene.player;
      if (!p?.active || scene.time.now > until || !scene.sys.isActive() || !has('undertow_tide')) return;
      const a = p.aimAngle ?? 0, dmg = (RR.Stats?.get?.().damage || 20) * (heavy ? 0.9 : 0.5);
      RR.Combat.projectile(scene, p.x + Math.cos(a) * 12, p.y - 4 + Math.sin(a) * 12, { key: 'drowned/wave', angle: a, speed: 190, dmg, life: 700, radius: 10, pierce: true, owner: p, knock: 90, weapon: 'undertow_wave', kind: 'spell', burstTint: 0xc8f4f0 });
      p.heal?.(heavy ? 2 : 1);
    };
    const hit = (c = {}) => {
      if (!c.attacker?.isPlayer || c.target?.isPlayer || c.target?.ally || c.weapon === 'undertow_wave' || (c.kind && c.kind !== 'melee') || scene.time.now < until || !has('undertow_tide')) return;
      tide++;
      if (tide < NEED) return;
      tide = 0; until = scene.time.now + HIGH;
      const p = scene.player;
      RR.FX.ring(scene, p.x, p.y, { r0: 6, r1: 60, color: SEA, ms: 400, width: 3 });
      RR.FX.callout?.(scene, p.x, p.y - 26, 'HIGH TIDE', SEA);
      RR.Audio?.play?.('wave_crash', { vol: 0.5, pitch: 1.2 });
    };
    RR.bus.on('player:swing', swing); RR.bus.on('combat:hit', hit);
    scene.events.once('shutdown', () => { RR.bus.off('player:swing', swing); RR.bus.off('combat:hit', hit); wakes = []; orb = null; });
  },
  update(scene, time, delta) {
    const p = scene.player;
    if (!p?.active) return;
    const now = p.state === 'roll';
    if (!rolling && now) from = { x: p.x, y: p.y };
    if (rolling && !now && from && time >= nextWake && p.state !== 'dead' && has('undertow_wake')) wake(scene, from.x, from.y);
    rolling = now;
    const step = Math.min(delta || 16, 50) / 1000;
    wakes.slice().forEach((w) => {
      if (time > w.until) { scene.tweens.add({ targets: w.img, alpha: 0, duration: 200, onComplete: () => w.img.destroy() }); wakes = wakes.filter((q) => q !== w); return; }
      RR.Combat.enemiesNear(scene, w.x, w.y, WAKE.r).forEach((e) => {
        if (e.ally || e.dead) return;
        if (!w.hit.has(e)) { w.hit.add(e); RR.Combat.applyStatus(e, 'chill', { duration: 2200 }); }
        if (e.boss || (e.def?.knockMul ?? 1) === 0) return;
        const a = Math.atan2(w.y - e.y, w.x - e.x), v = 70 * step, nx = e.x + Math.cos(a) * v, ny = e.y + Math.sin(a) * v;
        if (Math.hypot(e.x - w.x, e.y - w.y) > 5 && RR.openAt(scene, nx, ny)) { e.x = nx; e.y = ny; }
      });
    });
    // how full the tide is: a small arc of water at the feet
    const show = has('undertow_tide') && (tide > 0 || time < until);
    if (!show) { orb?.setVisible(false); return; }
    if (!orb?.active) orb = scene.add.graphics();
    const k = time < until ? (until - time) / HIGH : tide / NEED;
    orb.setVisible(true).setDepth(p.y - 1).clear();
    orb.lineStyle(2, time < until ? 0xc8f4f0 : SEA, 0.85).beginPath();
    for (let i = 0; i <= 20; i++) { const a = Math.PI / 2 + (i / 20) * Math.PI * 2 * k, x = p.x + Math.cos(a) * 11, y = p.y + 2 + Math.sin(a) * 6; if (i) orb.lineTo(x, y); else orb.moveTo(x, y); }
    orb.strokePath();
  },
  shutdown() { wakes = []; orb = null; },
});
}
