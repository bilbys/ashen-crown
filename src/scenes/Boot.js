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
      const h = tex.getSourceImage().height;
      for (let i = 0; i < n; i++) tex.add(i, 0, i * h, 0, h, h);
      this.anims.create({
        key,
        frames: [...Array(n)].map((_, i) => ({ key, frame: i })),
        frameRate: RR.ANIM_FPS[key] || 6,
        repeat: -1,
      });
    });

    // Tiles from assets/tiles/*.png packed into one strip, in RR.tileNames() order.
    const names = RR.tileNames();
    const canvas = this.textures.createCanvas('tileset', names.length * RR.TILE, RR.TILE);
    const ctx = canvas.getContext();
    names.forEach((name, i) => {
      const key = `tiles/${name}`;
      const src = this.textures.exists(key) ? this.textures.get(key).getSourceImage() : this.textures.get('tiles/missing').getSourceImage();
      if (!this.textures.exists(key)) console.warn(`missing assets/tiles/${name}.png`);
      ctx.drawImage(src, 0, 0, RR.TILE, RR.TILE, i * RR.TILE, 0, RR.TILE, RR.TILE);
    });
    canvas.refresh();

    // Average color of each tile, for the minimap.
    const px = ctx.getImageData(0, 0, names.length * RR.TILE, RR.TILE).data;
    RR.tileColors = names.map((_, i) => {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = 0; y < RR.TILE; y++) for (let x = i * RR.TILE; x < (i + 1) * RR.TILE; x++) {
        const o = (y * names.length * RR.TILE + x) * 4;
        if (px[o + 3] > 0) { r += px[o]; g += px[o + 1]; b += px[o + 2]; n++; }
      }
      return n ? [r / n, g / n, b / n] : [0, 0, 0];
    });

    this.scene.start(RR.EDITOR ? 'Editor' : RR.START_SCENE);
  }
};

