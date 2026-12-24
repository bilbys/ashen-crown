// RR.Wildlife (v1.4): small animals of the open lands. They sit about, look up, and run or fly when somebody comes near. A handful
// at a time, only round the camera; none in the Weeping Fen, which has its own life. Purely to look at.
(() => {
  const T = RR.TILE || 16, MAX = 7, NAMES = ['rabbit', 'snow_hare', 'crow', 'gull', 'ptarmigan', 'sand_lizard', 'ember_newt'];
  NAMES.forEach((n) => { RR.STRIPS[`wildlife/${n}`] = 4; });
  const FLIES = { crow: 1, gull: 1, ptarmigan: 1 };
  RR.WILDLIFE = { hollowmere: ['crow', 'rabbit'], elder_downs: ['rabbit', 'rabbit', 'crow'], ashen_wood: ['crow', 'ember_newt'], sunken_coast: ['gull', 'gull', 'rabbit'], bone_fields: ['crow'], frostfang: ['snow_hare', 'ptarmigan'],
    pale_wood: ['snow_hare', 'ptarmigan'], blackspire: ['crow'], hollow_sea: ['sand_lizard'], wyrmspine: ['ember_newt', 'ember_newt', 'crow'] };
  const add = (scene) => {
    const v = scene.cameras.main.worldView, out = scene._wildReady;
    let x, y;
    for (let n = 0; n < 12; n++) { // the first time anywhere in view, later from beyond its edge
      const side = out && Math.random() < 0.5;
      x = v.x + Math.random() * v.width; y = v.y + Math.random() * v.height;
      if (out) { if (side) x = Math.random() < 0.5 ? v.x - 20 : v.right + 20; else y = Math.random() < 0.5 ? v.y - 16 : v.bottom + 16; }
      if (RR.openAt(scene, x, y) && !scene._wet?.(Math.floor(x / T), Math.floor(y / T)) && Math.hypot(x - scene.player.x, y - scene.player.y) > 70) break;
      x = null;
    }
    const kinds = x != null && RR.WILDLIFE[RR.regionAt(x, y)];
    if (!kinds) return;
    const kind = Phaser.Utils.Array.GetRandom(kinds), herd = kind === 'crow' || kind === 'gull' ? Phaser.Math.Between(1, 3) : 1;
    for (let i = 0; i < herd; i++) {
      const s = scene.add.image(x + i * 9 - 9, y + (i % 2) * 7, `wildlife/${kind}`, 0).setOrigin(0.5, 0.95).setFlipX(Math.random() < 0.5);
      s.setDepth(s.y); s.kind = kind; s.lookAt = 0; s.mode = 'sit'; s.shy = 44 + Math.random() * 26;
      scene._wild.push(s);
    }
  };
  RR.addWorldPlugin({
    name: 'wildlife',
    create(scene) { scene._wild = scene.scene.key === 'World' && !RR.EDITOR ? [] : null; scene._wildAt = 0; scene._wildReady = false; },
    update(scene, time, delta) {
      const W = scene._wild, p = scene.player;
      if (!W || !p?.active) return;
      const v = scene.cameras.main.worldView, dt = Math.min(delta, 60) / 1000;
      if (time > scene._wildAt) {
        scene._wildAt = time + (scene._wildReady ? 1400 : 60);
        if (W.length < (RR.lowFx?.() ? 3 : MAX)) add(scene); else scene._wildReady = true;
        if (time > 4000) scene._wildReady = true;
      }
      for (let i = W.length - 1; i >= 0; i--) {
        const s = W[i], far = s.x < v.x - 60 || s.x > v.right + 60 || s.y < v.y - 60 || s.y > v.bottom + 60;
        if (far || s.alpha <= 0) { s.destroy(); W.splice(i, 1); continue; }
        if (s.mode === 'sit') {
          if (time > s.lookAt) { s.lookAt = time + 500 + Math.random() * 2200; s.setFrame(Math.random() < 0.45 ? 1 : 0); if (Math.random() < 0.25) s.setFlipX(!s.flipX); }
          const d = Math.hypot(s.x - p.x, s.y - p.y);
          if (d < s.shy) { const a = Math.atan2(s.y - p.y, s.x - p.x) + Phaser.Math.FloatBetween(-0.5, 0.5); s.mode = 'go'; s.t = 0; s.vx = Math.cos(a) * 95; s.vy = Math.sin(a) * 60; s.setFlipX(s.vx < 0); if (FLIES[s.kind] && s.kind !== 'ptarmigan') RR.bus.emit('wildlife:flush', { x: s.x, y: s.y, kind: s.kind }); }
          continue;
        }
        s.t += dt; s.setFrame(2 + (Math.floor(s.t * 9) % 2));
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (FLIES[s.kind]) { s.y -= Math.min(70, s.t * 90) * dt; s.setDepth(s.y + 60); if (s.t > 1.6) s.setAlpha(Math.max(0, 1 - (s.t - 1.6) * 1.5)); continue; }
        s.setDepth(s.y);
        if (!RR.openAt(scene, s.x + s.vx * 0.08, s.y + s.vy * 0.08)) { s.vx = -s.vx * 0.6; s.vy = (Math.random() - 0.5) * 120; s.setFlipX(s.vx < 0); }
        if (s.t > 1.3) { s.mode = 'sit'; s.setFrame(0); s.shy = 40 + Math.random() * 30; }
      }
    },
    shutdown(scene) { scene._wild = null; },
  });
})();
