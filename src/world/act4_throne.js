// The secret way to the Hollow Throne (ACT4 team). Nothing here edits the map of Blackspire Keep: these are runtime objects.
// In New Game+, once Act IV is over, the four braziers in the corners of Isildur's throne room can be woken.
// The right order is in the lore pages of the four lands (src/data/lore_act4.js): winter, water, sand, fire. The corners
// lie like the lands on the atlas. A wrong one puts them all out. The fourth opens the stair for good (flags.throne_open).
// Event: throne:opened {}. The Nameless Circlet's effect is at the bottom.
(() => {
const ORDER = ['winter', 'water', 'sand', 'fire'];
const LIT = { winter: 0xa8dcff, water: 0x40c8b0, sand: 0xe8c870, fire: 0xff7a2a };
const flags = () => RR.Cond.flags();
const canOpen = () => (RR.Progress?.ngPlus || 0) > 0 && !!flags().act4_done;
RR.HollowThrone = { ORDER, canOpen };

const openStair = (scene) => {
  if (scene._darkStair || !scene.textures.exists('act4/dark_stair')) return;
  const x = 24 * RR.TILE, y = 7 * RR.TILE;
  const st = scene._darkStair = scene.add.image(x, y, 'act4/dark_stair').setDepth(5);
  st.noShadow = true;
  RR.Lights.add(scene, { x, y }, { radius: 52, color: 0xf0d890, intensity: 0.9, flicker: 'magic' });
  RR.Interact.add(scene, st, { label: 'Descend', range: 24, onUse: () => RR.enterDungeon(scene, 'hollow_throne', scene.returnTo) });
};

const braziers = (scene) => {
  const c = scene.world.spawns.filter((s) => s.type === 'brazier' && s.ty <= 12 && s.tx >= 8 && s.tx <= 38);
  if (c.length < 4) return;
  const mx = c.reduce((n, s) => n + s.tx, 0) / c.length, my = c.reduce((n, s) => n + s.ty, 0) / c.length;
  const lit = [];
  c.forEach((s) => {
    const west = s.tx < mx, north = s.ty < my;
    const land = west ? (north ? 'winter' : 'sand') : north ? 'fire' : 'water';
    const zone = scene.add.zone(s.x, s.y, 16, 16);
    zone.active = true;
    zone.act4Land = land;
    RR.Interact.add(scene, zone, {
      label: 'Wake the brazier', range: 28,
      enabled: () => canOpen() && !flags().throne_open && !lit.some((l) => l.land === land),
      onUse: () => {
        if (land !== ORDER[lit.length]) {
          lit.splice(0).forEach((l) => l.light.destroy());
          RR.FX.shake(scene, 0.004, 250);
          RR.worldMessage(scene, s.x, s.y - 14, 'The fires gutter out. Not this one. Not yet.', '#a3201c');
          return;
        }
        lit.push({ land, light: RR.Lights.add(scene, { x: s.x, y: s.y - 8 }, { radius: 100, color: LIT[land], intensity: 1, flicker: 'fire' }) });
        RR.FX.ring(scene, s.x, s.y, { r0: 4, r1: 46, color: LIT[land], ms: 600 });
        RR.Audio?.play?.('boss_phase', { throttle: 0.5 });
        RR.worldMessage(scene, s.x, s.y - 14, `It remembers the ${land}.`, '#f0d890');
        if (lit.length < ORDER.length) return;
        flags().throne_open = true;
        RR.FX.shake(scene, 0.008, 900);
        RR.FX.screenFlash(scene, 0xf0d890, 0.2, 700);
        scene.time.delayedCall(900, () => {
          openStair(scene);
          RR.worldMessage(scene, 24 * RR.TILE, 5.5 * RR.TILE, 'Something under the throne breathes in.', '#f0d890');
          RR.bus.emit('throne:opened', {});
          RR.Save?.requestSave?.();
        });
      },
    });
  });
};

RR.addWorldPlugin({
  name: 'act4_throne',
  create(scene) {
    if (!scene.isDungeon) return;
    scene._darkStair = null;
    if (scene.dungeonId === 'blackspire_keep') {
      if (flags().throne_open && canOpen()) openStair(scene); else braziers(scene);
    } else if (scene.dungeonId === 'hollow_throne') {
      RR.dungeons.hollow_throne.inscriptions.forEach((n) => {
        const x = (n.tx + 0.5) * RR.TILE, y = (n.ty + 0.5) * RR.TILE, zone = scene.add.zone(x, y, 16, 16);
        zone.active = true;
        RR.Interact.add(scene, zone, { label: 'Read', range: 20, onUse: () => RR.worldMessage(scene, 22 * RR.TILE, y - 18, `"${n.text}"`, '#e8dcb8') });
      });
    }
  },
});

// After the Crownless King falls: a breath to pick up the circlet, then the last cards.
RR.bus.on('boss:end', (e = {}) => {
  if (!e.killed || e.enemy?.type !== 'crownless_king') return;
  flags().hollow_throne_done = true;
  setTimeout(() => { if (flags().hollow_throne_done) flags().act4_epilogue = 'nameless'; }, 5000);
});

// ---------------------------------------------------------------- The Nameless Circlet: light returns when its bearer is near death
const LAST_LIGHT = { below: 0.3, heal: 0.3, radius: 80, everyMs: 90000 };
let readyAt = 0; // real time, so it does not restart with every scene
RR.bus.on('player:hurt', ({ hp, maxHp } = {}) => {
  const inv = RR.Inventory, slot = inv?.equipment?.helm;
  if ((slot?.id ?? slot) !== 'nameless_circlet' || !(hp > 0) || hp > maxHp * LAST_LIGHT.below || Date.now() < readyAt) return;
  const scene = RR.UIKit?.gameScene?.(), p = scene?.player;
  if (!p?.active) return;
  readyAt = Date.now() + LAST_LIGHT.everyMs;
  scene.time.delayedCall(60, () => {
    if (!p.active || p.state === 'dead') return;
    p.heal(Math.round(maxHp * LAST_LIGHT.heal));
    RR.FX.screenFlash(scene, 0xfff0c0, 0.25, 500);
    RR.FX.ring(scene, p.x, p.y, { r0: 6, r1: LAST_LIGHT.radius, color: 0xffe8a0, ms: 450, width: 3 });
    RR.FX.callout(scene, p.x, p.y - 26, 'LAST LIGHT', 0xffe8a0);
    const dmg = (RR.Stats?.get?.().damage || 20) * 2;
    RR.Combat.enemiesNear(scene, p.x, p.y, LAST_LIGHT.radius).forEach((en) => { if (!en.ally) RR.Combat.hit(p, en, { dmg, knock: 280, kind: 'spell' }); });
  });
});
})();
