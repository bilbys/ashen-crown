// Loads every embedded PNG, slices animation strips and builds the tileset.
RR.Boot = class extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    Object.entries(RR.ASSETS).forEach(([key, uri]) => this.load.image(key, uri));
  }

  create() {
    // Horizontal strips -> numbered frames + a looping animation with the same key.
    Object.keys(RR.ASSETS).forEach((key) => {
      const tex = this.textures.get(key);
      const n = RR.frameCount(tex);
      if (n < 2) return;
      const { width, height: h } = tex.getSourceImage(), w = Math.floor(width / n);
      for (let i = 0; i < n; i++) tex.add(i, 0, i * w, 0, w, h);
      this.anims.create({
        key,
        frames: [...Array(n)].map((_, i) => ({ key, frame: i })),
        frameRate: RR.ANIM_FPS[key] || 6,
        repeat: -1,
      });
    });

    // Tiles from assets/tiles/ (with regional art and variants) packed into the 'tileset' texture, plus RR.tileColors.
    RR.Terrain.buildTileset(this);

    this.scene.start(RR.EDITOR ? 'Editor' : RR.START_SCENE);
  }
};

