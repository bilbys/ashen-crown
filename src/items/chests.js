// Chests and gold piles placed by map characters (ITEMS team).
//   C grass, Z ash, V snow, W mud, N dry dirt -> spawner 'chest' (E to open, stays open via RR.state.world.chestsOpened)
//   $ grass -> spawner 'gold_pile' (walk over it; taken once, RR.state.world.pickupsTaken)
// Chests in tier 3+ regions and dungeons use the 'chest_rich' table.
Object.assign(RR.LEGEND, {
  C: { tile: 'grass', spawn: 'chest', solid: true },
  Z: { tile: 'ash', spawn: 'chest', solid: true },
  V: { tile: 'snow', spawn: 'chest', solid: true },
  W: { tile: 'mud', spawn: 'chest', solid: true },
  N: { tile: 'dry_dirt', spawn: 'chest', solid: true },
  $: { tile: 'grass', spawn: 'gold_pile' },
});
RR.SPAWN_SPRITES.chest = 'props/chest_closed';
RR.SPAWN_SPRITES.gold_pile = 'items/gold_pile';
Object.assign(RR.ANIM_FPS, { 'props/chest_open': 8, 'items/coin_spin': 10 });

RR.Chests = {
  // Stable id for anything placed on a map tile: "World:12,40" or "Dungeon:crypt:5,9".
  keyOf(scene, s) {
    const dungeon = scene.scene.key === 'Dungeon' ? `${scene.dungeonId || scene.sceneData?.id || ''}:` : '';
    return `${scene.scene.key}:${dungeon}${s.tx},${s.ty}`;
  },
  world() { return RR.ns('world', { chestsOpened: {}, pickupsTaken: {} }); },
  isOpen(key) { return !!this.world().chestsOpened[key]; },

  open(scene, chest) {
    if (chest.opened) return;
    chest.opened = true;
    this.world().chestsOpened[chest.key] = true;
    RR.Interact?.remove(chest);
    // lid creak: squash, then swap to the open strip with sparkles for a moment
    scene.tweens.add({
      targets: chest, scaleX: 1.15, scaleY: 0.85, duration: 90, yoyo: true, ease: 'Quad.out',
      onComplete: () => {
        if (!chest.active) return;
        chest.setTexture('props/chest_open', 0);
        if (scene.anims.exists('props/chest_open')) {
          chest.play('props/chest_open');
          scene.time.delayedCall(1600, () => chest.active && chest.stop().setFrame(0));
        }
        const tier = RR.Loot?.tierOf(scene, chest.x, chest.y) || 1;
        const rich = tier >= 3 || scene.scene.key === 'Dungeon';
        RR.Loot?.drop(scene, chest.x, chest.y + 10, rich ? 'chest_rich' : 'chest', { tier });
      },
    });
    RR.bus.emit('chest:open', { x: chest.x, y: chest.y });
  },
};

RR.spawners.chest = (scene, s) => {
  const key = RR.Chests.keyOf(scene, s);
  const opened = RR.Chests.isOpen(key);
  const chest = scene.add.sprite(s.x, s.y + 2, opened ? 'props/chest_open' : 'props/chest_closed', 0).setOrigin(0.5, 0.6).setDepth(s.y + 8);
  chest.key = key;
  chest.opened = opened;
  if (!opened) RR.Interact?.add(scene, chest, { label: 'Open', range: 22, onUse: () => RR.Chests.open(scene, chest) });
  return chest;
};

RR.spawners.gold_pile = (scene, s) => {
  const key = RR.Chests.keyOf(scene, s);
  if (RR.Chests.world().pickupsTaken[key] || !RR.Loot) return null;
  const tier = RR.Loot.tierOf(scene, s.x, s.y);
  const amount = Phaser.Math.Between(12, 24) * tier;
  const pk = RR.Loot.spawn(scene, s.x, s.y, 'gold', { gold: amount, pile: true, still: true, persistKey: key });
  return pk?.spr || null;
};
