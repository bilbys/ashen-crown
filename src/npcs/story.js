// Story beats that are not tied to pressing E on someone.
// - New game: when the player first wakes in the Last Lantern, Maren speaks first (Act I intro).
//   Without TOWN's tavern interior (older builds) it plays on the first world load instead.
// - story:known on every world load lets always-known lore unlock (src/data/lore.js).
// - story:epilogue (emitted by Maren's epilogue dialogue) is the cue for REALM/lighting to warm the day/night palette.
RR.addWorldPlugin({
  name: 'story',
  create(scene) {
    RR.bus.emit('story:known', {});
    const flags = RR.Cond.flags();
    if (flags.intro_seen || RR.EDITOR || RR.params.has('world')) return;
    const inTavern = scene.scene.key === 'Interior' && (scene.sceneData?.id || scene.interiorId) === 'last_lantern';
    const noTavern = !RR.interiors?.last_lantern;
    if (!inTavern && !noTavern) return;
    if (RR.Quests.progressState('mq_last_lantern') !== 'active' || RR.Quests.S().active.mq_last_lantern.step !== 0) return;
    scene.time.delayedCall(900, () => {
      if (flags.intro_seen || RR.Dialogue.active || RR.UIKit?.stack?.length || !scene.sys.isActive()) return;
      RR.Dialogue.start('barkeep');
    });
  },
});
