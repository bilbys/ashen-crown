// The ferry between the Drowned Light (Sunken Coast) and Lantern Quay (Drowned City) (DROWNED).
// Both boats are placed at runtime, so no map is edited. Old Wick's quest `dr_ferry` frees the boat on the coast
// (flags dr_ferry_lamp, then dr_ferry_open). He offers it only once the second pair of Act IV's chapters is open (RR.Ferry.ready);
// a quest already taken, or a boat already free, stays so. The boat in the city never has a condition and never costs anything: whoever is
// there, however they came, can always leave. The player stands on the far landing before the crossing is shown, so a save,
// a reload or a closed tab in the middle of it is safe. Events: ferry:sail {to}, ferry:arrive {to}.
{
// Region tiles: where the boat floats (centre x, bottom y) and where the player stands after landing.
const DOCKS = {
  coast: { region: 'sunken_coast', boat: [9, 24], land: [9, 21], to: 'city' },
  city: { region: 'drowned_city', boat: [7.5, 31], land: [7, 28], to: 'coast' },
};
const T = 16, flags = () => RR.Cond.flags();
const px = (d, [x, y]) => { const o = RR.regionOrigin(d.region); return o && { x: (o.tx + x) * T, y: (o.ty + y) * T }; };
const landing = (d) => { const q = px(d, d.land); return q && { x: q.x + 8, y: q.y + 8 }; };
const say = (text) => RR.bus.emit('toast', { text, color: 0xc88040 });

// Act IV's second pair (RR.ACT4_SECOND), or a hero who already has the chapter or knows the city.
const READY = { any: [RR.ACT4_SECOND || {}, { quest: 'mq4_drowned', is: ['active', 'ready', 'done'] }, () => !!RR.Quests?.S().seen.regions.drowned_city] };
if (RR.QUEST_DEFS?.dr_ferry) RR.QUEST_DEFS.dr_ferry.requires = READY;

RR.Ferry = {
  DOCKS,
  ready: () => RR.Ferry.isOpen() || !!RR.Quests?.progressState('dr_ferry') || RR.Cond.test(READY),
  isOpen: () => !!flags().dr_ferry_open,
  sail(scene, from) {
    const d = DOCKS[from], to = DOCKS[d.to], p = scene.player, cam = scene.cameras.main, spot = landing(to);
    if (!spot || scene._sailing || !p?.body || p.state === 'dead' || scene._dying) return false;
    if (RR.Travel?.inBossFight?.(scene) || RR.Travel?.inCombat?.(scene)) { say('Not with enemies this close. Finish the fight first.'); return false; }
    scene._sailing = RR.Interact.locked = true;
    p.setVelocity(0, 0);
    scene.physics.world.pause();
    p.iframesUntil = Math.max(p.iframesUntil || 0, scene.time.now + 6000);
    const art = [];
    const free = () => {
      scene._sailing = RR.Interact.locked = false;
      art.forEach((o) => o.destroy());
      if (scene.physics?.world?.isPaused) scene.physics.world.resume();
    };
    scene.events.once('shutdown', free);
    RR.bus.emit('ferry:sail', { to: d.to });
    cam.fadeOut(500, 4, 8, 14);
    scene.time.delayedCall(540, () => {
      if (p.state === 'dead' || !p.active) { scene.events.off('shutdown', free); free(); return; }
      p.body.reset(spot.x, spot.y);
      cam.centerOn(spot.x, spot.y);
      // nobody waits on the landing
      scene.enemies?.getChildren().forEach((e) => {
        if (e.ally || e.dead || e.boss || Math.hypot(e.x - spot.x, e.y - spot.y) > 90) return;
        if (e.state === 'windup') e.endWindup?.();
        e.target = null; e.setState?.('return');
      });
      RR.Save?.requestSave?.();
      this.crossing(scene, art, d.to === 'city');
      cam.fadeIn(350, 4, 8, 14);
      scene.time.delayedCall(2500, () => cam.fadeOut(350, 4, 8, 14));
      scene.time.delayedCall(2900, () => {
        scene.events.off('shutdown', free);
        free();
        cam.fadeIn(600, 4, 8, 14);
        p.iframesUntil = scene.time.now + 1200;
        RR.bus.emit('ferry:arrive', { to: d.to });
      });
    });
    return true;
  },
  // The boat on open water, drawn over the view.
  crossing(scene, art, east) {
    const W = RR.VIEW_W, H = RR.VIEW_H, D = 899100, sea = Math.round(H * 0.62);
    const put = (o, d) => { o.setScrollFactor(0).setDepth(D + d); art.push(o); return o; };
    put(scene.add.rectangle(0, 0, W, H, 0x060b13).setOrigin(0), 0);
    const far = put(scene.add.graphics(), 1); // the city's towers, or the lighthouse
    if (east) {
      far.fillStyle(0x101c2a, 1);
      [[0.62, 44], [0.69, 70], [0.74, 36], [0.79, 88], [0.86, 52]].forEach(([k, h]) => { const x = W * k; far.fillRect(x, sea - h, 16, h); far.fillTriangle(x - 2, sea - h, x + 8, sea - h - 16, x + 18, sea - h); });
    } else { far.fillStyle(0x101c2a, 1).fillRect(W * 0.12, sea - 70, 14, 70); far.fillStyle(0x40e0c8, 0.8).fillRect(W * 0.12 + 2, sea - 76, 10, 6); }
    put(scene.add.rectangle(0, sea, W, H - sea, 0x0b1a25).setOrigin(0), 2);
    const g = put(scene.add.graphics(), 3);
    for (let i = 0; i < 18; i++) g.fillStyle(i % 3 ? 0x142c3a : 0x2c5260, 0.8).fillRect((i * 97) % W, sea + 4 + ((i * 23) % (H - sea - 8)), 14 + (i % 4) * 8, 1);
    const boat = put(scene.add.image(Math.round(W * (east ? 0.28 : 0.72)), sea + 34, 'drowned/ferry').setOrigin(0.5, 1).setFlipX(!east), 5);
    const glow = put(scene.add.circle(boat.x, boat.y - 22, 24, 0xffa858, 0.1), 4);
    scene.tweens.add({ targets: [boat, glow], x: `+=${east ? 130 : -130}`, duration: 2900 });
    scene.tweens.add({ targets: boat, y: '+=4', angle: east ? 2 : -2, duration: 650, yoyo: true, repeat: 3, ease: 'Sine.inOut' });
  },
};

const lampDue = () => RR.Quests?.state?.('dr_ferry') === 'active' && !flags().dr_ferry_lamp;
const use = (scene, id) => {
  if (id === 'city' || RR.Ferry.isOpen()) { RR.Ferry.sail(scene, id); return; }
  if (lampDue()) {
    flags().dr_ferry_lamp = true;
    scene._ferryLamp?.set({ intensity: 0.95 });
    say('The mooring lamp burns green, then gold');
    RR.Quests.evaluateAll();
    return;
  }
  if (!RR.Ferry.ready()) { say('The rope will not come loose. Something out in the bay is not ready for you yet'); return; }
  say(flags().dr_ferry_lamp ? 'The lamp is lit. Old Wick knows the way' : 'The boat is sound, but its mooring lamp is cold. Old Wick would know');
};
const label = (id) => (id === 'city' ? 'Sail to the Sunken Coast' : RR.Ferry.isOpen() ? 'Sail to the Drowned City' : lampDue() ? 'Light the mooring lamp' : 'Look at the boat');

RR.addWorldPlugin({
  name: 'drowned_ferry',
  create(scene) {
    scene._sailing = false; scene._ferryLamp = null;
    if (scene.scene.key !== 'World') return;
    Object.entries(DOCKS).forEach(([id, d]) => {
      const at = px(d, d.boat), land = landing(d);
      if (!at || !land) return;
      const boat = scene.add.image(at.x, at.y, 'drowned/ferry').setOrigin(0.5, 1).setDepth(at.y - 20);
      boat.noShadow = true;
      scene.tweens.add({ targets: boat, y: at.y + 2, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const lamp = RR.Lights.add(scene, { x: at.x - 22, y: at.y - 24 }, { radius: 58, color: 0xffa858, intensity: id === 'city' || flags().dr_ferry_lamp ? 0.95 : 0.15, flicker: 'fire' });
      if (id === 'coast') scene._ferryLamp = lamp;
      const spot = scene.add.zone(land.x, land.y + 10, 20, 8);
      spot.active = true;
      RR.Interact.add(scene, spot, { label: () => label(id), range: 30, enabled: () => !scene._sailing, onUse: () => use(scene, id) });
    });
  },
  shutdown(scene) { scene._sailing = false; scene._ferryLamp = null; },
});
}
