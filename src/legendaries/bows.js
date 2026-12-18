// v1.2: three legendary bows for the off hand. With a bow there, the right mouse button draws it instead of the heavy
// attack: hold to draw (the ring fills), let go to loose. A quick shot costs a little stamina; a full draw hits much
// harder and wakes the bow's power. Each is the first-kill reward of a boss, like the daggers.
//   moonbane     (the Pale Huntsman)  silver arrows; a full draw splits into three.
//   tidewhisper  (the Drowned Queen)  arrows chill; a full draw pierces every foe in its line.
//   sunwake      (the Crypt Warden)   arrows burn; a full draw bursts into flame where it lands.
// Art: assets/items/offhand/<id>.png (also drawn in the hand), assets/bows/<id>_arrow.png (tools/make-bows-art.js).
(() => {
  const B = (id, name, stats, lore) => ({ id, name, type: 'offhand', offhand: 'bow', rarity: 'legendary', icon: `items/offhand/${id}`, stack: 1, stats, price: 3000, legendary: true, noSell: true, lore });
  Object.assign(RR.ITEMS, {
    moonbane: B('moonbane', 'Moonbane', { damage: 22, crit: 0.08 },
      'The Huntsman strung it with a thread of moonlight and never once missed. It does not like the sun, and it does not like you, but it will do.'),
    tidewhisper: B('tidewhisper', 'Tidewhisper', { damage: 20, armor: 2 },
      'Carved from the keel of the Queen\'s own ship. Put your ear to the limb and you hear the sea, and something under it, counting.'),
    sunwake: B('sunwake', 'Sunwake', { damage: 24 },
      'The Warden kept it in the dark for an age, and still it is warm. The string hums the hour before dawn.'),
  });

  // id -> {color, boss, quick(o), full(o)}: o is the arrow's options, changed in place
  RR.BOWS = {
    moonbane: { color: 0xc8dcff, boss: 'pale_huntsman', desc: 'A full draw splits into three silver arrows.' },
    tidewhisper: { color: 0x70f0e0, boss: 'drowned_queen', desc: 'Arrows chill. A full draw pierces every foe in its line.' },
    sunwake: { color: 0xffa040, boss: 'crypt_warden', desc: 'Arrows burn. A full draw bursts into flame where it lands.' },
  };
  RR.BOW_BOSSES = Object.fromEntries(Object.entries(RR.BOWS).map(([id, b]) => [b.boss, id]));
  RR.BOW_TUNING = { draw: 650, min: 120, quick: 0.75, full: 1.7, stamina: 10, fullStamina: 18, speed: 300, fullSpeed: 380, life: 900 };
  RR.isBow = (it) => it?.offhand === 'bow';

  RR.Bows = {
    // Loose an arrow from the player toward the aim. charged: a full draw.
    loose(p, charged) {
      const scene = p.scene, bow = p.stats.offhand, id = bow?.id, cfg = RR.BOWS[id];
      if (!cfg || !scene) return;
      const T = RR.BOW_TUNING, base = (RR.Stats?.get?.().damage || 20) * 0.5 + (bow.stats?.damage || 20) * 0.5;
      const ang = p.aimAngle, x = p.x + Math.cos(ang) * 8, y = p.y - 6 + Math.sin(ang) * 8;
      const key = scene.textures.exists(`bows/${id}_arrow`) ? `bows/${id}_arrow` : 'companions/arrow';
      const shot = (a, mult, extra = {}) => RR.Combat.projectile(scene, x, y, {
        key, angle: a, speed: charged ? T.fullSpeed : T.speed, dmg: base * mult, life: T.life, radius: 5, owner: p, knock: charged ? 130 : 60,
        weapon: bow, burstKey: 'fx/spark', burstTint: cfg.color, ...extra,
      });
      const mult = charged ? T.full : T.quick;
      if (id === 'moonbane') {
        if (charged) [-0.16, 0, 0.16].forEach((o) => shot(ang + o, mult * 0.75));
        else shot(ang, mult);
      } else if (id === 'tidewhisper') {
        shot(ang, mult, { status: { kind: 'chill', dps: 0, duration: charged ? 3500 : 2000 }, pierce: charged, burstKey: 'fx/snow' });
      } else if (id === 'sunwake') {
        shot(ang, mult, {
          status: { kind: 'burn', dps: charged ? 5 : 3, duration: 2500 }, burstKey: 'fx/ember',
          onHit: charged ? (f, s) => RR.Bows.flare(scene, p, s.x, s.y, base) : null,
        });
      }
      RR.FX.burst(scene, x, y, 'fx/spark', { count: charged ? 8 : 3, speed: 40, life: 220, tint: cfg.color, blend: Phaser.BlendModes.ADD });
      RR.Audio?.play?.('swing', { vol: charged ? 0.55 : 0.35 });
      if (charged) RR.FX.shake(scene, 0.002, 80);
      RR.bus.emit('bow:loosed', { id, charged });
    },
    // Sunwake's full draw: a burst of flame that scorches the ground.
    flare(scene, p, x, y, base) {
      if (!RR.FX.alive(scene)) return;
      RR.FX.ring(scene, x, y, { r0: 4, r1: 30, color: 0xffa040, ms: 300, width: 3 });
      RR.FX.burst(scene, x, y, 'fx/ember', { count: 14, speed: 80, life: 500, tint: 0xffa040 });
      RR.Combat.foesOf(p, x, y, 30).forEach((f) => RR.Combat.hit(p, f, { dmg: base * 0.6, knock: 90, kind: 'spell', weapon: p.stats.offhand, status: { kind: 'burn', dps: 4, duration: 2500 } }));
      RR.Combat.hazard(scene, x, y, { r: 14, life: 2000, dmg: Math.max(2, base * 0.08), tick: 400, owner: p, status: { kind: 'burn', dps: 3, duration: 1500 } });
    },
  };

  // the first kill of their boss gives each bow
  RR.bus.on('enemy:killed', (c) => {
    const id = RR.BOW_BOSSES[c?.type], ws = RR.worldState?.();
    if (!id || !ws || ws.legendariesTaken[id]) return;
    ws.legendariesTaken[id] = true;
    const scene = c.scene || c.enemy?.scene;
    scene?.time?.delayedCall(1800, () => {
      const p = scene?.player;
      if (!RR.Inventory?.add?.(id) && p) RR.Loot.drop(scene, p.x, p.y + 10, id);
      RR.bus.emit('legendary:taken', { id });
      if (RR.FX.alive(scene)) RR.legendaryBanner(scene, id, RR.BOWS[id].color, 'Legendary bow claimed');
    });
  });
})();
