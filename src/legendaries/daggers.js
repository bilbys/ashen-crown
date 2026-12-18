// v0.34: three legendary daggers (class 'dagger', so they pair with a second blade in the off hand). Each is the
// first-kill reward of a boss: it goes straight to the satchel with the legendary banner, once per journey.
//   misericorde  (the Bone Colossus)  a wounded foe (under 20%) is finished off and gives back a little life; bosses take more.
//   cinderkiss   (the Wyrm)           hits plant cinders (up to 5 a foe); a heavy blow, or the fifth cinder, sets them all off.
//   gloamstep    (Caelis, the Gale Warden)  a roll leaves your shade behind, which bursts; the first hit after a roll is a sure, deep critical.
// Art: assets/items/weapons/{misericorde,cinderkiss,gloamstep}.png (tools/make-dual-art.js).
(() => {
  const U = RR.LegendaryCore.util, dmg = () => RR.Stats?.get?.().damage || 24;
  const D = (id, name, stats, lore) => ({ id, name, type: 'weapon', class: 'dagger', rarity: 'legendary', icon: `items/weapons/${id}`, stack: 1, stats, price: 3000, legendary: true, effect: id, noSell: true, lore });
  Object.assign(RR.ITEMS, {
    misericorde: D('misericorde', 'Misericorde', { damage: 24, speed: 1.45, reach: 18, crit: 0.1, critMult: 0.3 },
      'The mercy knife: a narrow blade for the gap in a fallen knight\'s armor. The Colossus carried it inside its ribs for a thousand years, waiting for someone to need it.'),
    cinderkiss: D('cinderkiss', 'Cinderkiss', { damage: 26, speed: 1.38, reach: 18, crit: 0.06 },
      'Struck from a scale the wyrm shed in its sleep. It is warm in the hand, and everything it touches remembers being fire.'),
    gloamstep: D('gloamstep', 'Gloamstep', { damage: 23, speed: 1.5, reach: 18, crit: 0.15, critMult: 0.4 },
      'Caelis carried it for the one door his spear could not guard: the one behind him. It is always a step behind you too.'),
  });
  // which boss carries which dagger (first kill only)
  RR.DAGGER_BOSSES = { boss_bone_colossus: 'misericorde', boss_wyrm: 'cinderkiss', wyrm_blue_fire: 'cinderkiss', sky_tempest: 'gloamstep' }; // the Wyrm's type is wyrm_blue_fire (v1.2 fix)
  Object.assign(RR.SWORD_NAMES || {}, { misericorde: 'Misericorde', cinderkiss: 'Cinderkiss', gloamstep: 'Gloamstep' });

  // ---------------------------------------------------------------- Misericorde
  const MERCY = 0xf0f4ff;
  RR.Legendaries.misericorde = {
    name: 'Misericorde', color: MERCY, desc: 'Finishes off foes under 20% health and heals you a little. Bosses under 20% take half again as much.',
    onEquip(scene, p) { scene._mercy = { light: RR.Lights.add(scene, p, { radius: 34, color: MERCY, intensity: 0.45, flicker: 'magic', oy: -4 }) }; },
    onUnequip(scene) { scene._mercy?.light?.destroy(); scene._mercy = null; },
    onSwing({ scene, player, heavy }) { U.arc(scene, player, MERCY, { scale: heavy ? 1.2 : 0.9, alpha: 0.6 }); },
    onHit({ scene, player, target, weapon }) {
      if (weapon === 'misericorde' || !target || target.dead || !(target.hp > 0) || !target.maxHp || target.hp / target.maxHp >= 0.2) return;
      if (target.boss) { U.hit(player, target, dmg() * 0.5, { weapon: 'misericorde', kind: 'spell', knock: 0, color: MERCY }); return; }
      U.proc('misericorde', 'mercy', target.x, target.y);
      RR.FX.ring(scene, target.x, target.y - 6, { r0: 4, r1: 22, color: MERCY, ms: 260, width: 2 });
      U.burst(scene, target.x, target.y - 8, 'fx/spark', { count: 10, speed: 50, life: 420, tint: MERCY });
      U.hit(player, target, target.hp + 999, { weapon: 'misericorde', kind: 'spell', knock: 30, color: MERCY });
      const heal = Math.max(2, Math.round((player.maxHp || 100) * 0.04));
      if (player.heal) player.heal(heal); else player.hp = Math.min(player.maxHp, player.hp + heal);
    },
  };

  // ---------------------------------------------------------------- Cinderkiss
  const EMBER = 0xff8a3a, MAXC = 5;
  const ignite = (scene, p, list) => {
    if (!list.length) return;
    U.proc('cinderkiss', 'ignite', p.x, p.y);
    RR.Audio?.play?.('impact_fire', { vol: 0.3 });
    list.forEach(([e, m], i) => scene.time.delayedCall(i * 50, () => {
      m.img.destroy();
      if (!RR.FX.alive(scene) || !e.active || e.dead) return;
      RR.FX.ring(scene, e.x, e.y - 4, { r0: 4, r1: 18 + m.n * 4, color: EMBER, ms: 280, width: 3 });
      U.burst(scene, e.x, e.y - 8, 'fx/ember', { count: 6 + m.n * 2, speed: 70, life: 500, tint: EMBER });
      U.hit(p, e, dmg() * 0.32 * m.n, { weapon: 'cinderkiss', kind: 'spell', knock: 60 + m.n * 20, color: EMBER });
      U.status(e, 'burn', { dps: 2 + m.n, duration: 2500 });
    }));
  };
  RR.Legendaries.cinderkiss = {
    name: 'Cinderkiss', color: EMBER, desc: 'Hits plant cinders (up to five a foe). A heavy blow, or the fifth cinder, sets them all alight.',
    onEquip(scene, p) { scene._cinder = { marks: new Map(), light: RR.Lights.add(scene, p, { radius: 40, color: EMBER, intensity: 0.55, flicker: 'fire', oy: -4 }) }; },
    onUnequip(scene) { const st = scene._cinder; if (st) { st.light?.destroy(); st.marks.forEach((m) => m.img.destroy()); } scene._cinder = null; },
    update(scene, p, time) {
      scene._cinder?.marks.forEach((m, e) => {
        if (!e.active || e.dead || time > m.until) { m.img.destroy(); scene._cinder.marks.delete(e); return; }
        m.img.setPosition(e.x, e.y - (e.hitRadius || 8) * 2 - 6).setDepth(e.y + 40).setScale(0.6 + m.n * 0.12).setAlpha(0.7 + 0.3 * Math.sin(time / 90));
      });
    },
    onSwing({ scene, player, heavy }) {
      U.arc(scene, player, EMBER, { scale: heavy ? 1.2 : 0.9, alpha: 0.65 });
      if (heavy && scene._cinder) scene.time.delayedCall(150, () => { const st = scene._cinder; if (!st || !player.active) return; const all = [...st.marks]; st.marks.clear(); ignite(scene, player, all); });
    },
    onHit({ scene, player, target, weapon }) {
      const st = scene._cinder;
      if (!st || weapon === 'cinderkiss' || !target?.active || target.dead) return;
      let m = st.marks.get(target);
      if (!m) { if (st.marks.size >= 12) return; m = { n: 0, img: scene.add.image(target.x, target.y, 'fx/ember').setTint(EMBER).setBlendMode(Phaser.BlendModes.ADD) }; m.img.noShadow = true; st.marks.set(target, m); }
      m.n = Math.min(MAXC, m.n + 1); m.until = scene.time.now + 6000;
      if (m.n >= MAXC) { st.marks.delete(target); ignite(scene, player, [[target, m]]); }
    },
  };

  // ---------------------------------------------------------------- Gloamstep
  const GLOAM = 0xb070f0, WINDOW = 1500;
  RR.Legendaries.gloamstep = {
    name: 'Gloamstep', color: GLOAM, desc: 'A roll leaves your shade behind; it bursts a moment later. The first hit after a roll is a sure critical, and a deep one.',
    onEquip(scene, p) { scene._gloam = { until: 0, light: RR.Lights.add(scene, p, { radius: 30, color: GLOAM, intensity: 0.4, flicker: 'magic', oy: -4 }) }; },
    onUnequip(scene) { scene._gloam?.light?.destroy(); scene._gloam = null; },
    onSwing({ scene, player, heavy }) { U.arc(scene, player, GLOAM, { scale: heavy ? 1.2 : 0.9, alpha: 0.55, blend: Phaser.BlendModes.NORMAL }); },
    rolled(scene, p) {
      const st = scene._gloam;
      if (!st) return;
      st.until = scene.time.now + WINDOW;
      const x = p.x, y = p.y, shade = scene.add.sprite(x, y, p.texture.key, p.frame.name).setOrigin(p.originX, p.originY).setFlipX(p.flipX).setTint(0x2a1640).setAlpha(0.75).setDepth(y - 1);
      scene.time.delayedCall(600, () => {
        if (!RR.FX.alive(scene)) return;
        shade.destroy();
        U.proc('gloamstep', 'shade', x, y);
        RR.FX.ring(scene, x, y - 6, { r0: 4, r1: 34, color: GLOAM, ms: 300, width: 3 });
        U.burst(scene, x, y - 8, 'fx/spark', { count: 12, speed: 70, life: 500, tint: GLOAM });
        U.near(scene, x, y, 34).forEach((e) => U.hit(p, e, dmg() * 0.8, { weapon: 'gloamstep', kind: 'spell', knock: 90, color: GLOAM }));
      });
    },
    onHit({ scene, player, target, weapon }) {
      const st = scene._gloam;
      if (!st || weapon === 'gloamstep' || scene.time.now > st.until || !target?.active || target.dead) return;
      st.until = 0;
      U.proc('gloamstep', 'ambush', target.x, target.y);
      RR.FX.callout?.(scene, target.x, target.y - 26, 'AMBUSH', GLOAM);
      U.hit(player, target, dmg() * 1.2, { weapon: 'gloamstep', kind: 'spell', knock: 60, color: GLOAM, crit: true });
    },
  };
  RR.bus.on('player:roll', () => {
    const c = RR.LegendaryCore, scene = c.scene;
    if (c.activeId === 'gloamstep' && c.alive(scene) && scene.player) RR.Legendaries.gloamstep.rolled(scene, scene.player);
  });

  // ---------------------------------------------------------------- the first kill of their boss gives each dagger
  RR.bus.on('enemy:killed', (c) => {
    const id = RR.DAGGER_BOSSES[c?.type], ws = RR.worldState?.();
    if (!id || !ws || ws.legendariesTaken[id]) return;
    ws.legendariesTaken[id] = true;
    const scene = c.scene || c.enemy?.scene;
    scene?.time?.delayedCall(1800, () => {
      const p = scene?.player;
      if (!RR.Inventory?.add?.(id) && p) RR.Loot.drop(scene, p.x, p.y + 10, id); // a full satchel: it lands at your feet
      RR.bus.emit('legendary:taken', { id });
      if (RR.FX.alive(scene)) RR.legendaryBanner(scene, id, RR.Legendaries[id].color);
    });
  });
})();
