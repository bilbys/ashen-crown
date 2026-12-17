// The Crypt Warden (SANDS): mini-boss of every 5th floor of the Endless Crypt. Loads after bosses.js and enemies_sands.js.
// Unlike map bosses it comes back: its entry in bossesKilled is cleared again, and RR.SandsCrypt.run.wardenDead opens the stairs.
RR.CryptWarden = class extends RR.SandsAnim(RR.Boss) {
  die(byPlayer) {
    if (this.dead) return;
    super.die(byPlayer);
    const killed = RR.ns('world', { bossesKilled: {} }).bossesKilled;
    if (killed) delete killed[this.type];
    if (RR.SandsCrypt?.run) RR.SandsCrypt.run.wardenDead = true;
    RR.Cond.flags().sands_warden_slain = true;
    RR.Quests?.evaluateAll?.();
    RR.bus.emit('toast', { text: 'The bell stops. The stairs are open', color: '#a8fff0' });
  }
};
{
const A = RR.Attacks, SOUL = 0x40e0c8;
// The bell tolls: marked circles on and around the target, then (phase 2) a second toll while you are still moving.
const toll = {
  name: 'toll', range: 220, windup: 950, recover: 900, cooldown: 5200, weight: 2, lock: true,
  mark(e, ms) {
    const t = e.target || e, n = e.phase === 2 ? 7 : 5;
    e.tollAt = [];
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n - 1)) * Math.PI * 2 + e.x, d = i ? 36 : 0, p = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d * 0.8 };
      if (!RR.openAt(e.scene, p.x, p.y)) continue;
      e.tollAt.push(p);
      RR.Telegraph.circle(e.scene, p.x, p.y, 15, ms, { edge: SOUL });
    }
  },
  ring(e) {
    RR.Audio?.play?.('bell', { vol: 0.6, pitch: 0.6 });
    RR.FX.ring(e.scene, e.x, e.y - 8, { r0: 6, r1: 60, color: SOUL, ms: 500 });
    RR.FX.shake(e.scene, 0.005, 200);
    e.tollAt.forEach((p) => {
      RR.FX.burst(e.scene, p.x, p.y - 2, 'fx/spark', { count: 6, speed: 60, tint: SOUL });
      e.areaHit(p.x, p.y, 15, e.dmg, { knock: 120 });
    });
  },
  tell(e) { this.mark(e, e.curAttack.windupMs); },
  start(e) { this.ring(e); e.tolls = e.phase === 2 ? 1 : 0; if (e.tolls) this.mark(e, 650); },
  update(e, t) { if (!e.tolls) return t > 200; if (t < 650) return false; e.tolls = 0; this.ring(e); return true; },
};
RR.ENEMY_TYPES.crypt_warden = {
  name: 'The Crypt Warden', tex: 'sands/crypt_warden_idle', art: 'sands/crypt_warden', cls: () => RR.CryptWarden, boss: true,
  hp: 210, speed: 34, dmg: 14, armor: 3, poise: 80, staggerMs: 1300, aggro: 260, leash: 400, engage: 110, knockMul: 0.08, undead: true, hitFx: 'bone', deathFx: 'bones', shadow: true,
  body: [14, 8, 9, 23], originY: 0.9, hitRadius: 11, scale: 1.25, eye: [1, -24], phaseColor: SOUL, phase2Tint: 0xb8fff0,
  attacks: [
    toll,
    A.sweep({ name: 'bell_sweep', range: 36, reach: 42, arc: 180, windup: 720, recover: 900, cooldown: 2000, weight: 3, tint: SOUL, fxScale: 1.7 }),
    A.slam({ name: 'bell_drop', range: 46, r: 28, offset: 22, windup: 850, recover: 1000, cooldown: 3600, weight: 2, shards: 8 }),
    { ...A.summon({ name: 'roll_call', type: 'sand_husk', count: 2, max: 2, windup: 1000, cooldown: 13000, weight: 1.2, portalTint: SOUL }) },
  ],
  onPhase2(e) { const a = e.attacks.find((x) => x.name === 'toll'); if (a) a.readyAt = 0; },
  bestiary: {
    lore: 'The jailer of the Endless Crypt. It counts the dead on every fifth floor, and begins again each time one leaves.', weak: ['fire'],
    counters: { toll: 'Keep walking out of the circles. Wounded, it tolls twice.', bell_sweep: 'Get behind it.', bell_drop: 'Back off, then close in while it lifts the bell.', roll_call: 'Cut the husks down before they spread out.' },
  },
};
RR.SPAWN_SPRITES.crypt_warden = 'sands/crypt_warden_idle';
}
