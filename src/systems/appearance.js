// RR.Appearance (CHARACTER team): the player's created look, composed at runtime from layered part PNGs.
//   RR.state.appearance = {race, body, outfit, skin, hairStyle, hairColor, eyeColor, beard, name}  (absent until a character is made)
//   RR.Appearance.get() -> that object or null;  set(a) saves it into state;  random() -> a random appearance
//   RR.Appearance.build(scene, a?, {apply}) composes textures 'characters/custom_idle' / '_walk' (same frames as
//   characters/player_*), registers their frames + looping animations like Boot does, and (apply !== false) calls
//   scene.player.setSkin('characters/custom'). Runs on world:ready unless a legendary skin is worn.
// Parts live in assets/characters/parts/ (see tools/make-character-parts.js). Skin, hair, beard and eye pixels are
// neutral greys, recoloured here with 4-tone hue-shifted ramps. Near-black pixels are outline and never cover skin.
//
// Race flavour (tiny, through RR.Combat.modifiers; only once a character exists):
//   human   Resolute:     +3% damage dealt, 3% less damage taken
//   elf     Keen-eyed:    +5% critical hit chance
//   dwarf   Stoneblood:   5% less damage taken
//   orc     Bloodrage:    +5% melee damage
//   ashborn Emberheart:   +5% damage dealt while below half health; +5% spell damage when the hit is a spell
(() => {
  const RACES = {
    human: { name: 'Human', headDy: 0, skin: 'fair', beard: 'stubble',
      text: 'Hardy folk of the lowland holds. They endure what others flee.', bonus: 'Resolute: +3% damage, -3% damage taken' },
    elf: { name: 'Elf', headDy: -1, skin: 'porcelain', beard: 'none', overlay: 'elf_ears',
      text: 'Tall and pale, the last of the twilight courts. Their eyes miss nothing.', bonus: 'Keen-eyed: +5% critical chance' },
    dwarf: { name: 'Dwarf', headDy: 4, skin: 'olive', beard: 'braided',
      text: 'Stocky delvers from under the mountains, as stubborn as their stone.', bonus: 'Stoneblood: -5% damage taken' },
    orc: { name: 'Orc-blooded', headDy: 0, skin: 'orc', beard: 'none', overlay: 'orc_tusks',
      text: 'Half-kin of the war tribes. Broad, tusked and hard to stop.', bonus: 'Bloodrage: +5% melee damage' },
    ashborn: { name: 'Ashborn', headDy: 0, skin: 'charcoal', beard: 'none', eye: 'ember',
      text: 'Born of the burning that sundered the realm. Embers still glow beneath the skin.', bonus: 'Emberheart: +5% damage below half health and with spells' },
  };
  const BODIES = { slim: 'Slim', average: 'Average', broad: 'Broad' };
  const HAIR_STYLES = { bald: 'Bald', short: 'Short', long: 'Long', braided: 'Braided', ponytail: 'Ponytail', mohawk: 'Mohawk', topknot: 'Topknot', wild: 'Wild', hood: 'Hood' };
  const HIDES_EARS = { hood: true };
  const BEARDS = { none: 'None', stubble: 'Stubble', short: 'Short', full: 'Full', braided: 'Braided' };
  // What they wore when the sky broke. Looks only: armour from the satchel does not change it.
  const OUTFITS = { vagabond: 'Vagabond', warrior: 'Warrior', bandit: 'Bandit', seer: 'Seer', penitent: 'Penitent', wretch: 'Wretch' };
  // 4-tone ramps, dark -> light, hue-shifted (cool shadows, warm lights)
  const SKIN = {
    porcelain: { name: 'Elf porcelain', ramp: ['#4e4460', '#86788e', '#c4b4bc', '#ece2de'] },
    pale: { name: 'Pale', ramp: ['#5a3442', '#98606a', '#d49c8c', '#f4cdb2'] },
    fair: { name: 'Fair', ramp: ['#54303e', '#8e5250', '#c8886a', '#ecb68c'] },
    olive: { name: 'Olive', ramp: ['#46303a', '#765244', '#a67c58', '#cca678'] },
    bronze: { name: 'Bronze', ramp: ['#3a2232', '#683e36', '#966042', '#c08a5c'] },
    deep: { name: 'Deep', ramp: ['#22141e', '#40242a', '#643a34', '#8c5a46'] },
    orc: { name: 'Orc green-grey', ramp: ['#283034', '#465844', '#6e8258', '#9aa87a'] },
    charcoal: { name: 'Ashborn charcoal', ramp: ['#1e1a26', '#2e2834', '#443c48', '#625866'] },
  };
  const HAIR = {
    black: { name: 'Black', ramp: ['#1a1420', '#2a2230', '#3e3446', '#5a4e60'] },
    brown: { name: 'Brown', ramp: ['#2c1a1e', '#4c2e26', '#704830', '#966640'] },
    auburn: { name: 'Auburn', ramp: ['#3a1420', '#6a2a22', '#9c4628', '#c86c3a'] },
    blond: { name: 'Blond', ramp: ['#4a3428', '#866636', '#c4a05a', '#eed690'] },
    red: { name: 'Red', ramp: ['#3c0c1c', '#7a1a24', '#b4302a', '#e05c3c'] },
    grey: { name: 'Grey', ramp: ['#2c2a34', '#504c56', '#78747e', '#a4a0a6'] },
    ash: { name: 'Ash white', ramp: ['#4c4654', '#807a86', '#b6b0b4', '#e6e0da'] },
    silver: { name: 'Silver', ramp: ['#2e3446', '#5a647a', '#8e9ab0', '#cad4e2'] },
    blue: { name: 'Deep blue', ramp: ['#121630', '#202c5c', '#36498c', '#5672b6'] },
    green: { name: 'Deep green', ramp: ['#10222a', '#1e3e34', '#306044', '#4e8852'] },
  };
  const EYES = {
    brown: { name: 'Brown', ramp: ['#1e1014', '#3a1e1a', '#5e3622', '#8a5a34'] },
    hazel: { name: 'Hazel', ramp: ['#20180e', '#463a1a', '#7a6a30', '#a8984a'] },
    green: { name: 'Green', ramp: ['#0e2018', '#1e4028', '#3e7a40', '#78b05a'] },
    blue: { name: 'Blue', ramp: ['#121a30', '#22386a', '#3e6aae', '#78a4dc'] },
    grey: { name: 'Grey', ramp: ['#1e2028', '#3c4048', '#6e7680', '#a8b0b8'] },
    amber: { name: 'Amber', ramp: ['#2a160a', '#6a3a10', '#c88a24', '#f0c25a'] },
    ember: { name: 'Glowing ember', ramp: ['#6a1a08', '#d4481a', '#ff8a2a', '#ffd06a'], glow: true },
    spectral: { name: 'Spectral blue', ramp: ['#1a3a9a', '#2f6ae0', '#7ac0ff', '#c8ecff'], glow: true },
  };
  const DEFAULT = { race: 'human', body: 'average', outfit: 'vagabond', skin: 'fair', hairStyle: 'short', hairColor: 'brown', eyeColor: 'blue', beard: 'stubble', name: 'Wanderer' };
  const BONUS = {
    human: (ctx) => { if (ctx.byPlayer) ctx.dmg *= 1.03; if (ctx.target?.isPlayer) ctx.dmg *= 0.97; },
    elf: (ctx) => { if (ctx.byPlayer && !ctx.crit && Math.random() < 0.05) ctx.crit = true; },
    dwarf: (ctx) => { if (ctx.target?.isPlayer) ctx.dmg *= 0.95; },
    orc: (ctx) => { if (ctx.byPlayer && (ctx.kind || 'melee') === 'melee') ctx.dmg *= 1.05; },
    ashborn: (ctx) => {
      if (!ctx.byPlayer) return;
      const p = ctx.attacker?.isPlayer ? ctx.attacker : ctx.scene?.player;
      const spell = ctx.spell || ctx.school || ctx.kind === 'spell';
      if (spell || (p && p.maxHp && p.hp < p.maxHp / 2)) ctx.dmg *= 1.05;
    },
  };

  const keys = (o) => Object.keys(o);
  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const GREY_TONES = [0x44, 0x70, 0x9c, 0xc8];
  const LEGENDARY_SKIN = /^characters\/(brisingr_knight|anduril_knight)/;
  const PREFIX = 'characters/custom';
  const PARTS = 'characters/parts/';

  // ---------------------------------------------------------------- pure compositing (no Phaser; testable in node)
  // layers: [{data (RGBA), w, h (part strip size), ramp: [[r,g,b] x4] | null, dy, skin (bool)}]
  // fw/fh/frames: output frame size and count. Returns a Uint8ClampedArray of (fw*frames) x fh RGBA.
  function composite(layers, fw, fh, frames) {
    const W = fw * frames, out = new Uint8ClampedArray(W * fh * 4);
    const skinMask = new Uint8Array(W * fh);
    for (const L of layers) {
      const lf = Math.max(1, Math.floor(L.w / fw));
      for (let f = 0; f < frames; f++) {
        const sx0 = Math.min(f, lf - 1) * fw;
        for (let y = 0; y < fh; y++) {
          const sy = y - (L.dy || 0);
          if (sy < 0 || sy >= L.h) continue;
          for (let x = 0; x < fw; x++) {
            const si = (sy * L.w + sx0 + x) * 4, a = L.data[si + 3];
            if (a < 8) continue;
            let r = L.data[si], g = L.data[si + 1], b = L.data[si + 2];
            const di = y * W + f * fw + x, o = di * 4;
            const isOutline = r < 30 && g < 30 && b < 30;
            if (isOutline) {
              if (skinMask[di]) continue;
            } else if (L.ramp && Math.max(r, g, b) - Math.min(r, g, b) <= 2) {
              let best = 0;
              for (let k = 1; k < 4; k++) if (Math.abs(r - GREY_TONES[k]) < Math.abs(r - GREY_TONES[best])) best = k;
              [r, g, b] = L.ramp[best];
            }
            out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
            skinMask[di] = L.skin && !isOutline ? 1 : 0;
          }
        }
      }
    }
    return out;
  }

  // The ordered part list for an appearance and an animation ('idle' | 'walk').
  function layerList(a, anim) {
    const race = RACES[a.race] ? a.race : DEFAULT.race, R = RACES[race];
    const body = BODIES[a.body] ? a.body : DEFAULT.body;
    const skin = (SKIN[a.skin] || SKIN[R.skin]).ramp, hair = (HAIR[a.hairColor] || HAIR.brown).ramp, eye = (EYES[a.eyeColor] || EYES.brown).ramp;
    const list = [
      { key: `body/${race}_${body}`, ramp: skin, skin: true },
      { key: `clothing/${OUTFITS[a.outfit] ? a.outfit : DEFAULT.outfit}/${race === 'ashborn' ? 'human' : race}_${body}` }, // saves from before 0.11 have no outfit
      { key: 'eyes/eyes', ramp: eye, dy: R.headDy },
    ];
    if (a.beard && a.beard !== 'none' && BEARDS[a.beard]) list.push({ key: `beard/${a.beard}`, ramp: hair, dy: R.headDy });
    if (a.hairStyle && a.hairStyle !== 'bald' && HAIR_STYLES[a.hairStyle]) list.push({ key: `hair/${a.hairStyle}`, ramp: hair, dy: R.headDy });
    if (R.overlay && !(R.overlay === 'elf_ears' && HIDES_EARS[a.hairStyle])) list.push({ key: `race/${R.overlay}`, ramp: skin, skin: true, dy: R.headDy });
    return list.map((l) => ({ ...l, key: `${PARTS}${l.key}_${anim}`, ramp: l.ramp ? l.ramp.map(hexRgb) : null }));
  }

  // ---------------------------------------------------------------- Phaser side
  const pixelCache = {};
  function partPixels(scene, key) {
    if (pixelCache[key]) return pixelCache[key];
    if (!scene.textures.exists(key)) return null;
    const img = scene.textures.get(key).getSourceImage();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
    pixelCache[key] = { data: ctx.getImageData(0, 0, img.width, img.height).data, w: img.width, h: img.height };
    return pixelCache[key];
  }

  function bakeAnim(scene, a, anim) {
    const ref = scene.textures.exists(`characters/player_${anim}`) ? scene.textures.get(`characters/player_${anim}`).getSourceImage() : null;
    const fh = ref ? ref.height : 24, frames = ref ? Math.max(1, Math.round(ref.width / fh)) : anim === 'walk' ? 4 : 2, fw = fh;
    const layers = [];
    layerList(a, anim).forEach((l) => {
      const px = partPixels(scene, l.key);
      if (px) layers.push({ ...l, ...px });
      else console.warn('[Appearance] missing part', l.key);
    });
    const data = composite(layers, fw, fh, frames);
    const key = `${PREFIX}_${anim}`, W = fw * frames;
    let tex = scene.textures.exists(key) ? scene.textures.get(key) : null;
    if (tex && (!tex.getContext || tex.width !== W || tex.height !== fh)) { scene.textures.remove(key); tex = null; }
    if (!tex) tex = scene.textures.createCanvas(key, W, fh);
    const ctx = tex.getContext();
    const img = ctx.createImageData(W, fh);
    img.data.set(data);
    ctx.clearRect(0, 0, W, fh);
    ctx.putImageData(img, 0, 0);
    for (let i = 0; i < frames; i++) if (!tex.has(i)) tex.add(i, 0, i * fw, 0, fw, fh);
    tex.refresh();
    if (!scene.anims.exists(key)) {
      scene.anims.create({ key, frames: [...Array(frames)].map((_, i) => ({ key, frame: i })), frameRate: RR.ANIM_FPS[key] || 6, repeat: -1 });
    }
  }

  Object.assign(RR.ANIM_FPS, { 'characters/custom_walk': RR.ANIM_FPS['characters/player_walk'] || 8, 'characters/custom_idle': RR.ANIM_FPS['characters/player_idle'] || 2 });

  RR.Appearance = {
    RACES, BODIES, OUTFITS, HAIR_STYLES, BEARDS, SKIN, HAIR, EYES, DEFAULT, HIDES_EARS, PREFIX,
    composite, layerList,

    get() { const a = RR.state.appearance; return a && a.race ? a : null; },

    // Store (a copy of) an appearance in RR.state.appearance.
    set(a) {
      const s = RR.ns('appearance', DEFAULT);
      Object.assign(s, DEFAULT, a);
      s.name = String(s.name || '').trim().slice(0, 16) || DEFAULT.name;
      return s;
    },

    // Race defaults for skin, beard and eyes (the creator applies them when the race changes).
    raceDefaults(race) { const R = RACES[race] || RACES.human; return { skin: R.skin, beard: R.beard, ...(R.eye ? { eyeColor: R.eye } : {}) }; },

    random(name) {
      const pick = (o) => { const k = keys(o); return k[Math.floor(Math.random() * k.length)]; };
      const race = pick(RACES);
      const a = { race, body: pick(BODIES), outfit: pick(OUTFITS), hairStyle: pick(HAIR_STYLES), hairColor: pick(HAIR), eyeColor: pick(EYES), beard: pick(BEARDS), name: name || DEFAULT.name };
      // lean towards each race's own skin, but allow any
      a.skin = Math.random() < 0.6 ? RACES[race].skin : pick(SKIN);
      if (race === 'elf' && Math.random() < 0.8) a.beard = 'none';
      if (race === 'dwarf' && a.beard === 'none') a.beard = 'full';
      return a;
    },

    // Compose characters/custom_idle + _walk. Returns true when built.
    build(scene, a = this.get(), o = {}) {
      if (!a || !scene?.textures) return false;
      try {
        bakeAnim(scene, a, 'idle');
        bakeAnim(scene, a, 'walk');
      } catch (e) { console.warn('[Appearance] build failed', e); return false; }
      if (o.apply !== false) this.apply(scene);
      return true;
    },

    // Put the custom skin on scene.player, unless a legendary skin is being worn.
    apply(scene) {
      const p = scene?.player;
      if (!p || !p.setSkin || !this.get() || !scene.textures.exists(PREFIX + '_idle')) return;
      if (LEGENDARY_SKIN.test(p.skin || '')) return;
      if (p.skin !== PREFIX) p.setSkin(PREFIX);
    },

    // Combat flavour for the chosen race (see the header).
    modifier(ctx) {
      const a = RR.Appearance.get();
      const fn = a && BONUS[a.race];
      if (fn) fn(ctx);
    },
  };

  // ---------------------------------------------------------------- wiring
  let current = null;
  const sceneAlive = (s) => { const st = s?.sys?.settings.status; return st >= Phaser.Scenes.CREATING && st < Phaser.Scenes.SHUTDOWN; };
  RR.bus.on('world:ready', (scene) => {
    current = scene;
    const mods = RR.Combat?.modifiers;
    if (Array.isArray(mods) && !mods.includes(RR.Appearance.modifier)) mods.push(RR.Appearance.modifier);
    if (!RR.Appearance.get()) return;
    if (LEGENDARY_SKIN.test(scene.player?.skin || '')) { RR.Appearance.build(scene, undefined, { apply: false }); return; }
    RR.Appearance.build(scene);
  });
  // A legendary sword's skin reverts to characters/player when unequipped: put the custom look back.
  RR.bus.on('equip:changed', () => {
    const scene = current;
    if (!sceneAlive(scene) || !RR.Appearance.get()) return;
    scene.time.delayedCall(0, () => { if (scene.player?.skin === 'characters/player') RR.Appearance.apply(scene); });
  });
})();
