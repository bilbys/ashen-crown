// The Regalia of the Pale Hunt, worn (PALE). Definitions: src/data/sets_pale.js.
//   2 pieces: a roll leaves a pale double behind for 2.5 s. Foes turn on it; when it breaks, everything near it is chilled.
//   4 pieces: a pale hound hunts beside you, heavy attacks loose a piercing moon-arrow, and ice no longer slips under you.
{
const REST = 4000, LIVES = 2500, R_BREAK = 40, HOUND_REST = 12000;
const has = (fx) => !!RR.Sets?.has?.(fx);
let scene = null, nextDouble = 0, nextHound = 0, hound = null;

const shatter = (s, d) => {
  if (!d || d._broken || !RR.FX.alive(s)) return;
  d._broken = true;
  const { x, y } = d, p = s.player;
  RR.FX.ring(s, x, y, { r0: 4, r1: R_BREAK, color: 0xb8dcff, ms: 320, width: 2 });
  if (s.textures.exists('fx/ice_shatter')) RR.playOnce(s, 'fx/ice_shatter', x, y - 6, { fps: 14, depth: y + 2 });
  RR.Combat.enemiesNear(s, x, y, R_BREAK).forEach((e) => {
    if (e.ally || e.dead) return;
    RR.Combat.hit(p, e, { dmg: Math.round((p?.stats?.damage || 10) * 1.1), knock: 120, kind: 'set', status: { kind: 'chill', duration: 3000 } });
  });
};
RR.bus.on('player:roll', () => {
  const s = scene, p = s?.player;
  if (!p?.active || !RR.FX.alive(s) || s.time.now < nextDouble || !has('palehunt_double')) return;
  nextDouble = s.time.now + REST;
  const d = RR.spawnEnemy(s, 'pale_decoy', p.x, p.y, { ally: true, noLoot: true, summoned: true });
  if (!d) return;
  d.setTexture(p.texture.key, p.frame.name);
  d.setFlipX(p.flipX);
  RR.Combat.enemiesNear(s, p.x, p.y, 130).forEach((e) => { if (!e.ally && !e.dead && e.target) e.target = d; });
  s.time.delayedCall(LIVES, () => { if (d.active && !d.dead) d.die(false); });
});
RR.bus.on('enemy:killed', ({ enemy, scene: s } = {}) => {
  if (enemy?.type === 'pale_decoy') shatter(s, enemy);
  if (enemy === hound) { hound = null; nextHound = (s?.time.now || 0) + HOUND_REST; }
});
RR.bus.on('player:swing', ({ heavy } = {}) => {
  const s = scene, p = s?.player;
  if (!heavy || !p?.active || !RR.FX.alive(s) || !has('palehunt_hunt')) return;
  s.time.delayedCall(140, () => {
    if (!p.active || p.state === 'dead' || !RR.FX.alive(s)) return;
    RR.Combat.projectile(s, p.x + Math.cos(p.aimAngle) * 10, p.y - 5 + Math.sin(p.aimAngle) * 10, {
      key: 'pale/moon_arrow', angle: p.aimAngle, speed: 270, dmg: Math.round((p.stats?.damage || 10) * 1.3), life: 900, radius: 6, owner: p, pierce: true, knock: 60, burstTint: 0xb8dcff,
    });
    RR.bus.emit('legendary:proc', { id: 'palehunt' });
  });
});
RR.addWorldPlugin({
  name: 'palehunt',
  create(s) { scene = s; nextDouble = 0; nextHound = 0; hound = null; },
  update(s) {
    if (s !== scene || !s.player?.active) return;
    const on = has('palehunt_hunt') && s.scene.key !== 'Interior';
    if (hound && !hound.active) hound = null;
    if (hound && !on) { hound.destroy(); hound = null; }
    const now = s.time.now, p = s.player;
    if (!on || hound || now < nextHound || p.state === 'dead') return;
    nextHound = now + 1500;
    const spot = [[-18, 6], [18, 6], [0, 18], [0, -14]].map(([x, y]) => ({ x: p.x + x, y: p.y + y })).find((q) => RR.openAt(s, q.x, q.y));
    if (!spot) return;
    hound = RR.spawnEnemy(s, 'pale_hound', spot.x, spot.y, { ally: true, noLoot: true, summoned: true });
    RR.Pale.sparkle(s, spot.x, spot.y - 4);
  },
  shutdown(s) { if (s === scene) { scene = null; hound = null; } },
});
}
