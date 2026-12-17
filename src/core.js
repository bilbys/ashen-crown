// Global namespace shared by every source file (no ES modules: they break on file://).
// See docs/CONTRACTS.md for how systems talk to each other.
window.RR = window.RR || {};

RR.params = new URLSearchParams(location.search);
RR.DEBUG = RR.params.has('debug');
RR.FORCE_CANVAS = RR.params.has('canvas');
RR.EDITOR = RR.params.has('editor');
RR.USE_DRAFTS = RR.params.has('drafts'); // play the editor's unsaved region drafts
RR.LOW_FX = RR.params.has('lowfx');

RR.TILE = 16;
RR.VIEW_W = 480;
RR.VIEW_H = 270;

RR.regions = {};     // filled by src/world/regions/*.js
RR.dungeons = {};    // filled by src/world/dungeons/*.js
RR.interiors = {};   // filled by src/world/interiors/*.js (enterable buildings)

// ---- Global event bus: systems communicate through events, never by editing each other's files.
RR.bus = new Phaser.Events.EventEmitter();

// ---- Spawners: map spawn type (from RR.LEGEND[ch].spawn) -> function(scene, spawn) returning the object (optional).
RR.spawners = {};

// ---- World plugins: { name, create(scene), update(scene, time, delta), shutdown(scene) } - all optional.
// Called by World (and Dungeon) scenes in registration order.
RR.worldPlugins = [];
RR.addWorldPlugin = (p) => { RR.worldPlugins.push(p); return p; };

// ---- Scenes register themselves; main.js builds the scene list. Boot is always first.
RR.SCENES = [];
RR.registerScene = (cls) => { RR.SCENES.push(cls); return cls; };
RR.START_SCENE = 'World'; // a title screen file may change this to 'Menu'

// ---- Persistent game state (the save system serializes this whole object).
// Each system owns one namespace and creates it with defaults: RR.ns('quests', {active: {}, done: {}})
RR.state = {};
RR.ns = (name, defaults) => {
  if (!RR.state[name]) RR.state[name] = JSON.parse(JSON.stringify(defaults || {}));
  else if (defaults) Object.keys(defaults).forEach((k) => { if (!(k in RR.state[name])) RR.state[name][k] = JSON.parse(JSON.stringify(defaults[k])); });
  return RR.state[name];
};

// Horizontal strips of square frames become animations automatically. Other shapes: name the strip here, key -> number of frames.
RR.STRIPS = {};
RR.frameCount = (tex) => {
  if (RR.STRIPS[tex.key]) return RR.STRIPS[tex.key];
  const src = tex.getSourceImage();
  return src.width > src.height && src.width % src.height === 0 ? src.width / src.height : 1;
};

// Play a strip once and destroy the sprite (for one-shot FX like fx/fire_burst).
RR.playOnce = (scene, key, x, y, opts = {}) => {
  if (!scene.textures.exists(key)) return null;
  const s = scene.add.sprite(x, y, key, 0).setDepth(opts.depth ?? y + 1);
  if (opts.tint) s.setTint(opts.tint);
  if (opts.scale) s.setScale(opts.scale);
  if (opts.rotation) s.setRotation(opts.rotation);
  if (opts.blend) s.setBlendMode(opts.blend);
  if (scene.anims.exists(key)) {
    s.play({ key, repeat: 0, frameRate: opts.fps || 14 });
    s.once('animationcomplete', () => s.destroy());
  } else scene.time.delayedCall(opts.life || 300, () => s.destroy());
  return s;
};

// Per-animation speed overrides (frames per second, default 6). Any file may add: Object.assign(RR.ANIM_FPS, {...})
RR.ANIM_FPS = {
  'characters/player_walk': 8,
  'characters/player_idle': 2,
  'enemies/skeleton_walk': 6,
  'props/bonfire': 10,
};

// Which sprite represents each spawn type in the map editor. Any file may add entries.
RR.SPAWN_SPRITES = {
  player: 'characters/player_idle',
  bonfire: 'props/bonfire',
  skeleton: 'enemies/skeleton_walk',
};
