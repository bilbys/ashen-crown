// The Dunestalker's Wrappings, worn (SANDS). Definitions: src/data/sets_sands.js.
//   2 pieces: every roll throws up ash. Foes caught in it are slowed and lose their step.
//   4 pieces: stand still after a roll and you sink into the ash. Nothing can touch you down there (up to 2.5 s).
//             Attack to burst out: heavy damage all around. Moving or waiting too long brings you up with nothing.
{
const R_CLOUD = 34, SINK_AFTER = 350, MAX_UNDER = 2500, REST = 5000, R_BURST = 44;
const has = (fx) => !!RR.Sets?.has?.(fx);
let scene = null, rolledAt = -1e9, readyAt = 0, under = 0, mound = null;

const surface = (p) => {
  if (!under) return;
  under = 0;
  readyAt = scene.time.now + REST;
  mound?.destroy(); mound = null;
  if (!p?.active) return;
  p.setAlpha(1);
  p.iframesUntil = Math.min(p.iframesUntil, scene.time.now + 250);
  if (RR.FX.alive(scene)) RR.FX.burst(scene, p.x, p.y, 'fx/dust', { count: 8, speed: 40, life: 450 });
};
const cloud = () => {
  const s = scene, p = s?.player;
  if (!p?.active || !RR.FX.alive(s) || !has('dunestalker_ash')) return;
  rolledAt = s.time.now;
  RR.FX.burst(s, p.x, p.y - 2, 'fx/ash', { count: RR.lowFx() ? 8 : 18, speed: 46, life: 900, tint: 0xb8aa92 });
  RR.FX.ring(s, p.x, p.y, { r0: 4, r1: R_CLOUD, color: 0xb8aa92, ms: 350 });
  RR.Combat.enemiesNear(s, p.x, p.y, R_CLOUD).forEach((e) => {
    if (e.ally || e.dead) return;
    RR.Combat.applyStatus(e, 'slow', { duration: 2500 });
    if (!e.boss && e.state === 'chase') { e.curAttack = { recover: 500 }; e.setState('recover'); }
  });
};
const burst = () => {
  const s = scene, p = s?.player;
  if (!under || !p) return;
  surface(p);
  const dmg = Math.round((p.stats?.damage || 10) * 3);
  RR.FX.ring(s, p.x, p.y, { r0: 6, r1: R_BURST, color: 0xffd08a, ms: 320, width: 2 });
  RR.playOnce(s, 'fx/shockwave', p.x, p.y, { fps: 16, scale: R_BURST / 24, depth: 5 });
  RR.FX.shake(s, 0.006, 200);
  RR.Combat.enemiesNear(s, p.x, p.y, R_BURST).forEach((e) => { if (!e.ally && !e.dead) RR.Combat.hit(p, e, { dmg, knock: 240, heavy: true, kind: 'set' }); });
};
RR.bus.on('player:roll', cloud);
RR.bus.on('player:swing', burst);

RR.addWorldPlugin({
  name: 'dunestalker',
  create(s) { scene = s; under = 0; mound = null; rolledAt = -1e9; readyAt = 0; },
  update(s) {
    const p = s.player, now = s.time.now;
    if (s !== scene || !p?.active || !p.body) return;
    const still = p.body.velocity.lengthSq() < 9;
    if (under) {
      if (p.state === 'dead' || !still || now - under > MAX_UNDER) surface(p); else { p.iframesUntil = Math.max(p.iframesUntil, now + 120); p.setAlpha(0.2); }
      return;
    }
    const since = now - rolledAt;
    if (since < SINK_AFTER || since > 1800 || now < readyAt || !still || p.state === 'roll' || p.state === 'hurt' || p.state === 'dead' || !has('dunestalker_bury')) return;
    under = now;
    rolledAt = -1e9;
    p.setAlpha(0.2);
    mound = s.add.ellipse(p.x, p.y + 4, 22, 9, 0x6f675c, 0.9).setDepth(p.y - 1);
    RR.FX.dust(s, p.x, p.y + 2, { count: 6, speed: 20 });
  },
  shutdown(s) { if (s === scene) { mound = null; under = 0; scene = null; } },
});
}
