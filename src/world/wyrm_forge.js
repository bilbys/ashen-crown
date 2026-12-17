// The machines of the Lava Forge (WYRM team): two bellows that cool the sluices, the chain lift, and the heart anvil.
// Spawned by map characters (RR.LEGEND in src/world/regions/wyrmspine.js): щ bellows, ж lift (by the bonfire), ш lift (entrance), н anvil.
// Saved in RR.Wyrm.S(). Events: wyrm:bellows {side}, wyrm:lift {}, wyrm:forged {temper}.
(() => {
const BLUE = 0x5aa8ff;
const say = (scene, at, text, color = '#e8dcb8') => RR.worldMessage(scene, at.x, at.y - 22, text, color);

// Something heavy standing on its tile.
const prop = (scene, s, key, o = {}) => {
  const spr = scene.add.sprite(s.x, s.y + 8, key, o.frame ?? 0).setOrigin(0.5, 1).setDepth(s.y + 8);
  if (o.foot !== false) {
    const foot = scene.add.zone(s.x, s.y + 3, o.w ?? 22, 8);
    scene.physics.add.existing(foot, true);
    scene.time.delayedCall(0, () => { if (scene.player?.body) scene.physics.add.collider(scene.player, foot); });
  }
  return spr;
};

RR.spawners.wyrm_bellows = (scene, s) => {
  const side = s.tx < 24 ? 'west' : 'east', st = () => RR.Wyrm.S().bellows;
  const spr = prop(scene, s, 'wyrm/bellows', { frame: st()[side] ? 2 : 0 });
  RR.Interact.add(scene, spr, {
    label: 'Work the bellows', range: 34, enabled: () => !st()[side],
    onUse: () => {
      st()[side] = true;
      [1, 2, 1, 0, 1, 2].forEach((f, i) => scene.time.delayedCall(i * 170, () => { if (spr.active) spr.setFrame(f); }));
      RR.FX.burst(scene, s.x + 12, s.y - 8, 'fx/ash', { count: 12, speed: 40, life: 800 });
      RR.Audio?.play?.('boss_phase', { throttle: 0.5 });
      scene.time.delayedCall(700, () => {
        if (!RR.FX.alive(scene)) return;
        RR.WyrmLava.open(scene, side === 'west' ? 'к' : 'з');
        const both = st().west && st().east;
        say(scene, s, both ? 'Both channels go dark. The way to the wyrm is cold.' : 'Cold air roars down the pipes. One channel goes dark.');
      });
      RR.bus.emit('wyrm:bellows', { side });
      RR.Save?.requestSave?.();
    },
  });
  return spr;
};

// The chain lift: freed from above, then it runs both ways.
const lift = (top) => (scene, s) => {
  const S = () => RR.Wyrm.S(), spr = prop(scene, s, 'wyrm/lever', { frame: S().lift ? 1 : 0, foot: false });
  (scene._wyrmLift = scene._wyrmLift || {})[top ? 'top' : 'low'] = s;
  scene.events.once('shutdown', () => { scene._wyrmLift = null; });
  RR.Interact.add(scene, spr, {
    label: () => (S().lift ? 'Ride the chain lift' : top ? 'Free the chain lift' : 'Pull the chain'), range: 24,
    onUse: () => {
      if (!S().lift && !top) { say(scene, s, 'The chain is caught fast, somewhere above.'); return; }
      if (!S().lift) { S().lift = true; spr.setFrame(1); RR.bus.emit('wyrm:lift', {}); RR.Save?.requestSave?.(); }
      const to = scene._wyrmLift?.[top ? 'low' : 'top'], p = scene.player, cam = scene.cameras.main;
      if (!to || scene._riding) return;
      scene._riding = RR.Interact.locked = true;
      p.setVelocity(0, 0);
      cam.fadeOut(260, 8, 6, 10);
      scene.events.once('shutdown', () => { if (scene._riding) RR.Interact.locked = scene._riding = false; });
      scene.time.delayedCall(320, () => {
        p.body.reset(to.x, to.y + 14);
        cam.centerOn(p.x, p.y);
        cam.fadeIn(320, 8, 6, 10);
        RR.Interact.locked = scene._riding = false;
        RR.FX.shake(scene, 0.003, 250);
      });
    },
  });
  return spr;
};
RR.spawners.wyrm_lift_top = lift(true);
RR.spawners.wyrm_lift_low = lift(false);

// The heart anvil. Reforging Wyrmglass takes the wyrm's heart, the smith's hilt, and holding the forge while the heart heats.
const ID = 'wyrmglass', NEED = ['wyrm_heart', 'wyrmglass_hilt'];
RR.TRIALS[ID] = {
  place: 'lava_forge', quest: 'wyrm_smith', altar: [45, 9], color: BLUE,
  waveVerb: 'Lay the heart in the forge', call: 'Strike the last blow',
  waves: [['forge_thrall', 'forge_thrall', 'cinder_whelp', 'cinder_whelp'], ['slag_golem!', 'forge_thrall', 'cinder_whelp']],
};
RR.SWORD_NAMES = RR.SWORD_NAMES || {};
RR.SWORD_NAMES[ID] = RR.SWORD_NAMES[ID] || 'Wyrmglass';
if (RR.ASSETS && !RR.ASSETS[`items/swords/${ID}`]) RR.ASSETS[`items/swords/${ID}`] = RR.ASSETS['wyrm/items/wyrmglass'];

RR.spawners.wyrm_anvil = (scene, s) => {
  const spr = prop(scene, s, 'wyrm/heart_anvil', { w: 34 });
  RR.Lights.add(scene, { x: s.x, y: s.y - 10 }, { radius: 74, color: BLUE, intensity: 0.9, flicker: 'fire' });
  const taken = () => !!(RR.state.world?.legendariesTaken?.[ID] || RR.Inventory?.has?.(ID));
  const ready = () => NEED.every((id) => RR.Inventory?.has?.(id));
  RR.Interact.add(scene, spr, {
    range: 38, enabled: () => !taken() && !scene._trials?.enc,
    label: () => (!ready() ? 'Read the anvil' : RR.Trials.done(ID) ? 'Reforge Wyrmglass' : RR.Trials.altarLabel(scene, ID)),
    onUse: () => {
      if (!ready()) {
        const miss = NEED.filter((id) => !RR.Inventory?.has?.(id)).map((id) => (id === 'wyrm_heart' ? "a wyrm's heart" : "the smith's own hilt"));
        say(scene, s, `The anvil waits for ${miss.join(' and ')}.`);
        return;
      }
      if (!RR.Trials.done(ID)) { RR.Trials.useAltar(scene, ID); return; }
      NEED.forEach((id) => RR.Inventory.remove(id, 1));
      const temper = RR.Wyrm.flag('wyrmglass_mercy') ? 'mercy' : 'fury';
      RR.Wyrm.flag('wyrmglass_forged', true);
      RR.takeLegendary(scene, spr, ID, BLUE, () => {});
      RR.bus.emit('wyrm:forged', { temper });
      RR.Quests?.evaluateAll?.();
      RR.Save?.requestSave?.();
    },
  });
  return spr;
};
Object.assign(RR.SPAWN_SPRITES, { wyrm_bellows: 'wyrm/bellows', wyrm_lift_top: 'wyrm/lever', wyrm_lift_low: 'wyrm/lever', wyrm_anvil: 'wyrm/heart_anvil' });
})();
