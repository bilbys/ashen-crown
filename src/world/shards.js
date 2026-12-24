// RR.Shards (v1.4): splinters of the Broken Crown as tall as a man, three in the wild ground of each land (RR.Wilds 'shard'; none in
// the Weeping Fen). Foes gather round them. Strike one until it breaks: it leaves crown-splinters. When a land's three are
// broken its sky clears (RR.Shards.climate, asked by RR.Weather).
//   State: RR.ns('shards').broken {spot id: true}. Events: shard:broken {region, left}.
(() => {
  Object.assign(RR.STRIPS, { 'props/crown_shard': 4 });
  RR.ANIM_FPS['props/crown_shard'] = 5;
  const S = RR.Shards = {
    S: () => RR.ns('shards', { broken: {} }),
    of: (region) => RR.Wilds.spots('shard').filter((s) => s.region === region),
    left(region) { return this.of(region).filter((s) => !this.S().broken[s.id]).length; },
    cleared(region) { const of = this.of(region); return of.length > 0 && of.every((s) => this.S().broken[s.id]); },
    // the climate of a cleared land: mostly open sky, and its two mildest weathers now and then
    climate(region, list) {
      if (!RR.regions[region] || !this.cleared(region)) return list;
      const mild = list.filter(([k]) => !RR.Weather.HEAVY.has(k) && k !== 'clear' && k !== 'fog').slice(0, 2).map(([k]) => [k, 1]);
      return [['clear', 5], ...mild];
    },
    broke(scene, s, x, y) {
      if (this.S().broken[s.id]) return;
      this.S().broken[s.id] = true;
      const left = this.left(s.region), name = RR.regions[s.region].name.replace(/^The /, 'the '), tier = RR.regions[s.region].tier || 1;
      RR.Loot.drop(scene, x, y + 6, 'crown_splinter', { qty: 2 });
      RR.Progress?.addXp?.(20 * tier, 'shard');
      RR.FX.ring(scene, x, y - 10, { r0: 6, r1: 60, color: 0xc890ff, ms: 500 });
      RR.bus.emit('toast', { text: left ? `A crown-shard breaks. ${left} left in ${name}` : `The last crown-shard of ${name} breaks. The sky clears.`, icon: 'ui/icon_quest', color: 0xc890ff });
      if (!left) RR.Weather.now[s.region] = { kind: 'clear', until: Date.now() + 240000 };
      RR.bus.emit('shard:broken', { region: s.region, left });
      RR.Save?.requestSave?.();
    },
    reset() { this.S().broken = {}; },
  };
  RR.addWorldPlugin({
    name: 'shards',
    create(scene) {
      RR.ENEMY_TYPES.crown_shard ??= { ...RR.ENEMY_TYPES.trial_sigil, name: 'Crown-shard', tex: 'props/crown_shard', hp: 45, body: [12, 8, 6, 26], originY: 0.92, deathFx: 'smoke' };
      scene._shards = {}; scene._shardAt = 0;
    },
    update(scene, time) {
      const p = scene.player;
      if (scene.scene.key !== 'World' || RR.EDITOR || RR.Wilds.off || !p?.active || time < scene._shardAt) return;
      scene._shardAt = time + 500;
      RR.Wilds.spots('shard').forEach((s) => {
        const near = Math.abs(s.x - p.x) < 420 && Math.abs(s.y - p.y) < 340, had = scene._shards[s.id];
        if (!near) { if (had) { had.light?.destroy(); if (had.e?.active) had.e.destroy(); delete scene._shards[s.id]; } return; }
        if (S.S().broken[s.id] || had?.e?.active) return;
        const e = RR.spawnEnemy(scene, 'crown_shard', s.x, s.y + 4, { noLoot: true });
        if (!e) return;
        e.shard = s;
        had?.light?.destroy();
        scene._shards[s.id] = { e, light: RR.Lights.add(scene, { x: s.x, y: s.y - 10 }, { radius: 64, color: 0xb070ff, intensity: 0.9, flicker: 'magic' }) };
        if (!had && Number(s.id.split(':')[2]) !== 1) RR.Packs.spawnAt(scene, RR.Wilds.foes(s.region)[0], s.x + 22, s.y + 18, { size: 2, tier: RR.regions[s.region]?.tier });
      });
    },
    shutdown(scene) { scene._shards = null; },
  });
  RR.bus.on('enemy:killed', ({ enemy, x, y, scene }) => { const s = enemy?.shard; if (!s) return; scene?._shards?.[s.id]?.light?.destroy(); S.broke(scene, s, x, y); });
})();
