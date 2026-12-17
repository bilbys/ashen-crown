// What the Wyrmscale set does (WYRM team; the set is in src/data/sets_wyrm.js).
//   wyrm_hide (2)     fire, burning ground and lava hurt 70% less; each burn gives stamina back
//   wyrm_landing (4)  the end of a dodge roll bursts into blue fire
{
const has = (k) => { try { return !!RR.Sets?.has?.(k); } catch (e) { return false; } };
const CUT = 0.3, STAMINA = 9, LANDING = { every: 2500, r: 42, mult: 1.1 }, BLUE = 0x5aa8ff;
let nextLanding = 0, rolling = false, fedAt = 0;
const feed = (p) => { const now = p.scene.time.now; if (now - fedAt < 350 && now >= fedAt) return; fedAt = now; p.restoreStamina?.(STAMINA); };

RR.Combat.modifiers.push((ctx) => {
  const t = ctx.target;
  if (!t?.isPlayer || !ctx.status) return;
  const st = typeof ctx.status === 'string' ? { kind: ctx.status } : ctx.status;
  if (st.kind !== 'burn' || !has('wyrm_hide')) return;
  ctx.dmg *= CUT;
  ctx.status = { ...st, dps: (st.dps ?? 4) * CUT };
  feed(t);
});
// lava is not a hit: wyrm_lava.js asks here first. c = {dmg, player}
RR.bus.on('wyrm:lava_burn', (c) => { if (!has('wyrm_hide')) return; c.dmg *= CUT; if (c.player) feed(c.player); });

const land = (scene, p) => {
  nextLanding = scene.time.now + LANDING.every;
  RR.FX.ring(scene, p.x, p.y, { r0: 6, r1: LANDING.r, color: BLUE, ms: 300, width: 3 });
  RR.FX.burst(scene, p.x, p.y - 2, 'fx/blue_ember', { count: 14, speed: 80, life: 450, blend: Phaser.BlendModes.ADD });
  RR.FX.shake(scene, 0.003, 120);
  const dmg = (RR.Stats?.get?.().damage || 20) * LANDING.mult;
  RR.Combat.enemiesNear(scene, p.x, p.y, LANDING.r).forEach((e) => { if (!e.ally) RR.Combat.hit(p, e, { dmg, knock: 170, kind: 'spell', status: { kind: 'burn', dps: 6, duration: 2000, color: BLUE } }); });
};
RR.addWorldPlugin({
  name: 'wyrm_gear',
  create() { rolling = false; nextLanding = 0; fedAt = 0; },
  update(scene, time) {
    const p = scene.player;
    if (!p?.active) return;
    const now = p.state === 'roll';
    if (rolling && !now && p.state !== 'dead' && p.state !== 'hurt' && time >= nextLanding && has('wyrm_landing')) land(scene, p);
    rolling = now;
  },
});
}
