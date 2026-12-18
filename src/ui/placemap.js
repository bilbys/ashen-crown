// RR.PlaceMap: the map of a place off the overworld (a building, a dungeon, the Green Pit, the sky, the underworld).
// M opens the Atlas on the overworld and the PlaceMap screen (scenes/PlaceMap.js) everywhere else.
//   state: RR.state.placemaps = {fog: {placeId: base64 bitset, one bit per tile}}
// Buildings are shown whole; dungeons and realms are charted as you walk them (REVEAL tiles around you).
(() => {
  const REVEAL = 8;
  const state = () => RR.ns('placemaps', { fog: {} });
  const cache = {}; // placeId -> {w, h, bits: Uint8Array}

  const PM = RR.PlaceMap = {
    REVEAL,
    // id and title of the place a scene shows
    place(scene) {
      if (!scene?.world) return null;
      if (scene.interiorId) return { id: 'in:' + scene.interiorId, name: RR.interiors?.[scene.interiorId]?.name || 'Indoors', whole: true };
      if (scene.dungeonId) return { id: 'dg:' + scene.dungeonId, name: RR.dungeons?.[scene.dungeonId]?.name || 'Below', whole: false };
      return null;
    },
    bits(id, w, h) {
      let c = cache[id];
      if (c && c.w === w && c.h === h) return c;
      const bits = new Uint8Array(Math.ceil(w * h / 8)), raw = (() => { try { return atob(state().fog[id] || ''); } catch (e) { return ''; } })();
      for (let i = 0; i < Math.min(raw.length, bits.length); i++) bits[i] = raw.charCodeAt(i);
      return (cache[id] = { w, h, bits, dirty: false });
    },
    seen(c, x, y) { const i = y * c.w + x; return x >= 0 && y >= 0 && x < c.w && y < c.h && (c.bits[i >> 3] >> (i & 7)) & 1; },
    reveal(scene) {
      const pl = PM.place(scene), p = scene.player;
      if (!pl || pl.whole || !p) return;
      const { width: w, height: h } = scene.world, c = PM.bits(pl.id, w, h), T = RR.TILE;
      const cx = Math.floor(p.x / T), cy = Math.floor(p.y / T);
      if (c.lx === cx && c.ly === cy) return;
      c.lx = cx; c.ly = cy;
      for (let y = cy - REVEAL; y <= cy + REVEAL; y++) for (let x = cx - REVEAL; x <= cx + REVEAL; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h || (x - cx) ** 2 + (y - cy) ** 2 > REVEAL * REVEAL) continue;
        const i = y * w + x;
        if (!((c.bits[i >> 3] >> (i & 7)) & 1)) { c.bits[i >> 3] |= 1 << (i & 7); c.dirty = true; }
      }
    },
    // write the charted tiles into the save (on map changes and before saving)
    flush() {
      Object.entries(cache).forEach(([id, c]) => {
        if (!c.dirty) return;
        let s = '';
        c.bits.forEach((b) => { s += String.fromCharCode(b); });
        state().fog[id] = btoa(s);
        c.dirty = false;
      });
    },
    forget() { Object.keys(cache).forEach((k) => delete cache[k]); },
    // What a map character is drawn as: 'floor', 'wall', 'water', 'lava', 'void' (open sky) or null (nothing).
    kind(ch) {
      const L = RR.LEGEND[ch];
      if (!L) return ch === ' ' ? null : 'wall';
      if (L.skyVoid) return 'void';
      const t = L.tile || '';
      if (/lava|magma|ember_pool/.test(t)) return 'lava';
      if (/water|sea|bog|pool|tide/.test(t)) return 'water';
      return L.solid && !L.spawn ? 'wall' : 'floor';
    },
  };

  RR.addWorldPlugin({
    name: 'place-map',
    create(scene) { scene._pmT = 0; },
    update(scene, time, delta) {
      if (!scene.dungeonId || (scene._pmT += delta || 16) < 200) return;
      scene._pmT = 0;
      PM.reveal(scene);
    },
    shutdown() { PM.flush(); },
  });
  RR.bus.on('game:loaded', () => PM.forget());
  RR.bus.on('game:new', () => PM.forget());
})();
