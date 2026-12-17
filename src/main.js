// Phaser 3.90 can emit the same keydown event several times when two DOM key events land in one frame
// (slow laptops): a toggle like M would open and close again. Each scene handles each DOM event once.
{
  const KP = Phaser.Input.Keyboard.KeyboardPlugin.prototype;
  const emit = KP.emit;
  KP.emit = function (name, ev, ...rest) {
    if (ev && typeof ev === 'object' && 'keyCode' in ev && typeof name === 'string' && name.startsWith('key')) {
      const seen = ev.__rrSeen || (ev.__rrSeen = new Map()); // keyboard plugin (one per scene) -> names emitted
      let names = seen.get(this);
      if (!names) seen.set(this, (names = new Set()));
      if (names.has(name)) return false;
      names.add(name);
    }
    return emit.call(this, name, ev, ...rest);
  };
}

// ?play skips the title screen (loads the save or starts a new game) - handy for testing.
if (RR.params.has('play')) RR.START_SCENE = 'World';

// Scene list: Boot first, then every scene that called RR.registerScene (in load order).
RR.game = new Phaser.Game({
  type: RR.FORCE_CANVAS ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'game',
  width: RR.VIEW_W,
  height: RR.VIEW_H,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#07060a',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: false } },
  input: { gamepad: true },
  scene: [RR.Boot, ...RR.SCENES.filter((s) => s !== RR.Boot)],
});
