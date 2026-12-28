// The guards of a hamlet (v1.5, src/systems/outposts.js): allies who keep to their post, fight what comes near it and walk back.
// The fallen are replaced when the hero rests. Art: enemies/outpost_guard.png (tools/make-outpost-art.js).
{
const A = RR.Attacks, WATCH = 110, LEASH = 150;
RR.OutpostGuard = class extends RR.Enemy {
  fromPost(o) { return Phaser.Math.Distance.Between(o.x, o.y, this.home.x, this.home.y); }
  findTarget() {
    let best = null, d = WATCH;
    this.scene.enemies.getChildren().forEach((e) => { if (this.validTarget(e) && this.fromPost(e) < d) { best = e; d = this.fromPost(e); } });
    return best;
  }
  think(now, delta, slow) {
    if (['idle', 'wander', 'follow'].includes(this.state)) { // the base class would trail the hero
      this.setVelocity(0, 0);
      if (this.fromPost(this) > 12) { this.setState('return'); return; }
      if (now < this.thinkAt) return;
      this.thinkAt = now + 260;
      this.target = this.findTarget();
      if (this.target) this.onAggro();
      return;
    }
    if (this.state === 'chase' && this.fromPost(this) > LEASH) { this.target = null; this.setState('return'); return; }
    super.think(now, delta, slow);
  }
};
RR.ENEMY_TYPES.outpost_guard = { name: 'Guard', tex: 'enemies/outpost_guard', cls: () => RR.OutpostGuard, ally: true, hp: 90, speed: 52, dmg: 14, armor: 5, poise: 30, aggro: WATCH, hitFx: 'blood', deathFx: 'blood',
  attacks: [A.lunge({ name: 'guard_thrust', range: 24, speed: 170, time: 200, hitR: 11, windup: 420, recover: 600, slash: true }), A.sweep({ name: 'guard_cut', range: 21, reach: 23, arc: 130, windup: 480, recover: 650, cooldown: 2200, weight: 0.8 })] };
}
