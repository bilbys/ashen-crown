// Andúril, Flame of the West (COMBAT). White-silver flame on every swing.
// Hits mark foes; the third hit on a marked foe releases "Flame of the West", a radiant burst around it.
// Heavy attacks send a piercing wave of light. +50% damage to undead, wraiths and anything summoned (Isildur's ash wraiths).
(() => {
  const U = RR.LegendaryCore.util;
  const SILVER = 0xe8f0ff, PALE = 0xb8d0ff;
  const MARK_MS = 4500; // marks fade if the foe is not struck again
  const own = (c) => typeof c.weapon === 'string' && c.weapon.startsWith('anduril'); // the sword's own procs

  const flameOfTheWest = (scene, p, target) => {
    const x = target.x, y = target.y - 4;
    const dmg = (p.stats?.damage || 10) * 1.6;
    RR.playOnce(scene, 'fx/anduril_flame', x, y - 4, { fps: 16, scale: 1.5, depth: y + 40, blend: Phaser.BlendModes.ADD });
    RR.FX.ring(scene, x, y + 4, { r0: 6, r1: 40, color: SILVER, ms: 380, width: 2 });
    RR.FX.screenFlash(scene, SILVER, 0.12, 200);
    U.burst(scene, x, y, 'fx/white_ember', { count: 22, speed: 90, life: 600, tint: PALE });
    const l = RR.Lights?.add?.(scene, { x, y }, { radius: 100, color: SILVER, intensity: 1 });
    if (l) scene.time.delayedCall(350, () => l.destroy());
    U.near(scene, x, y, 40).forEach((e) => U.hit(p, e, dmg, { knock: 160, weapon: 'anduril_flame', color: SILVER }));
    RR.FX?.shake?.(scene, 0.005, 180);
    U.proc('anduril', 'flame_of_the_west', x, y);
  };

  RR.Legendaries.anduril = {
    name: 'Andúril', color: SILVER, skin: 'characters/anduril_knight',
    desc: 'Hits mark foes; the third hit on a marked foe releases Flame of the West. Heavy attacks loose a piercing wave of light. +50% vs the undead.',

    onEquip(scene, p) {
      const st = scene._anduril = { marks: new Map() };
      st.light = RR.Lights?.add?.(scene, p, { radius: 80, color: SILVER, intensity: 0.9, flicker: 'magic', oy: -4 });
      st.flames = U.aura(scene, p, RR.FX.key(scene, 'fx/white_ember'), {
        speedY: { min: -30, max: -10 }, speedX: { min: -6, max: 6 }, lifespan: { min: 300, max: 650 },
        frequency: 45, maxAliveParticles: 20, scale: { start: 1.3, end: 0.4 }, tint: [SILVER, PALE, 0xffffff], blendMode: 'ADD',
      });
    },

    update(scene, p) {
      const st = scene._anduril;
      if (!st) return;
      if (st.flames) {
        const a = U.aim(p);
        st.flames.followOffset.set(Math.cos(a) * 9, -4 + Math.sin(a) * 9);
        st.flames.setDepth(p.y + 2);
      }
      // keep mark runes over their foes; drop stale ones
      const now = scene.time.now;
      st.marks.forEach((m, e) => {
        if (!e.active || e.dead || now - m.at > MARK_MS) { m.rune.destroy(); st.marks.delete(e); return; }
        m.rune.setPosition(Math.round(e.x), Math.round(e.y - (e.displayHeight || 16) * 0.85 - 4)).setDepth(e.y + 60);
      });
    },

    onUnequip(scene) {
      const st = scene._anduril;
      if (!st) return;
      st.light?.destroy(); st.flames?.destroy();
      st.marks.forEach((m) => m.rune.destroy());
      scene._anduril = null;
    },

    onSwing({ scene, player, heavy }) {
      U.arc(scene, player, SILVER, { scale: heavy ? 1.3 : 1 });
      const t = U.tip(player, 14);
      U.burst(scene, t.x, t.y, 'fx/white_ember', { count: 6, speed: 40, life: 320, tint: PALE });
    },

    // Marks: 1st and 2nd hits stack a rune (brighter each time), the 3rd releases Flame of the West.
    onHit(c) {
      const { scene, player, target } = c;
      const st = scene._anduril;
      if (!st || own(c) || c.spell || !target || target.dead || !target.active) return;
      let m = st.marks.get(target);
      if (!m) {
        const rune = scene.add.image(target.x, target.y - 16, RR.FX.key(scene, 'fx/mark_rune')).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
        m = { n: 0, rune, at: 0 };
        st.marks.set(target, m);
      }
      m.n++;
      m.at = scene.time.now;
      m.rune.setAlpha(m.n >= 2 ? 1 : 0.55).setScale(m.n >= 2 ? 1.3 : 1);
      if (m.n >= 3) {
        m.rune.destroy();
        st.marks.delete(target);
        flameOfTheWest(scene, player, target);
      } else U.proc('anduril', 'mark', target.x, target.y);
    },

    onKill({ scene, x, y }) {
      RR.playOnce(scene, 'fx/anduril_flame', x, y - 6, { fps: 16, scale: 0.8, depth: y + 10, blend: Phaser.BlendModes.ADD });
      U.burst(scene, x, y - 4, 'fx/white_ember', { count: 12, speed: 60, life: 500, tint: PALE });
    },

    // Piercing wave of light along the aim.
    onHeavy({ scene, player }) {
      const a = U.aim(player);
      RR.Combat.projectile(scene, player.x + Math.cos(a) * 10, player.y - 5 + Math.sin(a) * 10, {
        key: RR.FX.key(scene, 'fx/light_wave', 'fx/spark'), angle: a, speed: 200, life: 650, radius: 9, owner: player, pierce: true,
        dmg: (player.stats?.damage || 10) * 1.4, knock: 120, weapon: 'anduril_wave', blend: Phaser.BlendModes.ADD,
        burstKey: 'fx/white_ember', burstTint: SILVER,
      });
      const l = RR.Lights?.add?.(scene, { x: player.x + Math.cos(a) * 30, y: player.y + Math.sin(a) * 30 }, { radius: 70, color: SILVER, intensity: 0.8 });
      if (l) scene.time.delayedCall(300, () => l.destroy());
      U.proc('anduril', 'light_wave', player.x, player.y);
    },
  };

  // Bane of the dead: +50% against undead, wraiths and summoned things while Andúril is the active blade.
  RR.Combat.modifiers.push((ctx) => {
    if (!ctx.byPlayer || RR.LegendaryCore.activeId !== 'anduril') return;
    const d = ctx.target?.def;
    if (d && (d.undead || d.wraith || ctx.target.opts?.summoned)) ctx.dmg *= 1.5;
  });
})();
