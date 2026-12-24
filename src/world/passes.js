// RR.Passes (v1.4): the guided road. A ridge runs along every border between two lands (src/world/realm.js, step 3b),
// and the ground is open only where a road crosses: a pass. A pass into a land that is not open yet is shut by
// something the story removes (stakes, ash-thorns, a wall of the dead, rime, a standing dark). No marker points at it;
// the folk of Hollowmere say where to go next, and the barrier says what it wants (E).
//   RR.PASS_RULES[region] = { kind (art assets/passes/<kind>.png), why (what E shows), open: cond (RR.Cond), gone (toast) }
//   RR.Passes.isOpen(region)   .open(region, quiet)   .shut(region)   .openAll()   .order -> regions in the order they open
//   State: RR.ns('passes', { open: {region: true} }). A land once open stays open. Events: 'pass:open' {region}.
// Meeting the condition is not enough: the warden of that road (src/world/wardens.js) steps out first, and the land opens
// when it falls. The Ashen Wood has no warden; there the barrier just gives way.
// A land with no rule is always open. Standing on a land's own ground (its core) opens it too: nobody is ever locked in.
// Old saves (before save version 5): every land already visited is open (RR.migratePasses).
(() => {
  const done = (q) => ({ quest: q, is: 'done' });
  RR.PASS_RULES = {
    ashen_wood: { kind: 'barricade', why: 'The watch has staked the west road shut. Mother Ysolde decides who walks it.', open: done('mq_keeper'), gone: 'The watch pulls the stakes aside. The west road is open.' },
    weeping_fen: { kind: 'thorn', why: 'Ash-thorns choke the road, hard as iron. Only blue fire burns them.', open: { blade: 'brisingr' }, gone: 'Brisingr burns the ash-thorns to nothing.' },
    sunken_coast: { kind: 'thorn', why: 'Ash-thorns choke the road, hard as iron. Only blue fire burns them.', open: { blade: 'brisingr' }, gone: 'Brisingr burns the ash-thorns to nothing.' },
    bone_fields: { kind: 'bone', why: 'The dead have walled the road with their own. They part for one who carries two of the six blades.', open: { blades: 2 }, gone: 'The wall of the dead falls apart before the blades.' },
    frostfang: { kind: 'ice', why: 'Rime has closed the pass. It yields to one who carries two of the six blades.', open: { blades: 2 }, gone: 'The rime cracks and falls away before the blades.' },
    blackspire: { kind: 'pall', why: 'The dark stands here like a wall. Four of the six blades would cut it.', open: { any: [{ blades: 4 }, { has: 'sigil_crown' }, { quest: 'mq_sigil', is: ['active', 'ready', 'done'] }] }, gone: 'The dark tears like cloth.' },
    pale_wood: { kind: 'ice', why: 'Rime has closed the way, older than the king\'s. It will not melt while he sits his throne.', open: { flag: 'dawn_returned' }, gone: 'The old rime runs to water in the morning light.' },
    hollow_sea: { kind: 'pall', why: 'The dark stands here like a wall. It will not lift while the king sits his throne.', open: { flag: 'dawn_returned' }, gone: 'The dark lifts with the morning.' },
    wyrmspine: { kind: 'pall', why: 'The dark stands here like a wall. It will not lift before the splinter of the Pale Wood or of the Hollow Sea is found.', open: { any: [done('mq4_pale'), done('mq4_sea'), { quest: 'mq4_wyrm', is: ['active', 'ready', 'done'] }] }, gone: 'The dark draws back from the splinter.' },
  };
  const T = RR.TILE || 16, NEAR = 64;
  const test = (c) => (c && c.blade ? !!RR.Quests?.S?.().seen?.blades?.[c.blade] || !!RR.Inventory?.has?.(c.blade) : RR.Cond.test(c));

  RR.Passes = {
    order: Object.keys(RR.PASS_RULES),
    S: () => RR.ns('passes', { open: {} }),
    isOpen(id) { return !RR.PASS_RULES[id] || !!this.S().open[id]; },
    ready(id) { return !RR.PASS_RULES[id] || test(RR.PASS_RULES[id].open); },
    open(id, quiet) {
      if (this.isOpen(id)) return false;
      this.S().open[id] = true;
      const scene = RR.UIKit?.gameScene?.();
      if (scene?._passes) this.clear(scene, id, quiet);
      if (!quiet) RR.bus.emit('toast', { text: `${RR.PASS_RULES[id].gone} The way into ${(RR.regions[id]?.name || id).replace(/^The /, 'the ')} is open.`, icon: 'ui/icon_quest' });
      RR.bus.emit('pass:open', { region: id });
      return true;
    },
    shut(id) { delete this.S().open[id]; this.rebuild(); },
    openAll() { this.order.forEach((id) => this.open(id, true)); },
    rebuild() { const s = RR.UIKit?.gameScene?.(); if (s?.scene.key === 'World') { this.destroy(s); RR.Wardens?.reset(); this.build(s); } },

    // The shut passes of this world: neighbouring pass tiles of one pair of lands form one gate.
    gates() {
      const all = RR.Realm.get(RR.USE_DRAFTS).passes, by = new Map(), out = [];
      all.forEach((p) => by.set(`${p.tx},${p.ty}`, p));
      const seen = new Set();
      all.forEach((p) => {
        const k = `${p.tx},${p.ty}`;
        if (seen.has(k)) return;
        const tiles = [], q = [p], pair = [p.a, p.b].sort().join('|');
        seen.add(k);
        while (q.length) {
          const c = q.pop(); tiles.push(c);
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
            const n = by.get(`${c.tx + i},${c.ty + j}`), nk = n && `${n.tx},${n.ty}`;
            if (n && !seen.has(nk) && [n.a, n.b].sort().join('|') === pair) { seen.add(nk); q.push(n); }
          }
        }
        out.push({ lands: pair.split('|'), tiles });
      });
      return out;
    },

    build(scene) {
      const P = scene._passes = { gates: [], group: scene.physics.add.staticGroup(), at: 0 };
      this.gates().forEach((g) => {
        const locked = g.lands.filter((id) => !this.isOpen(id));
        if (!locked.length) return;
        const kind = RR.PASS_RULES[locked[0]].kind, key = `passes/${kind}`;
        let sx = 0, sy = 0;
        const parts = g.tiles.map(({ tx, ty }) => {
          const x = tx * T + T / 2, y = ty * T + T;
          sx += x; sy += y;
          const wall = scene.add.zone(x, y - T / 2, T, T);
          scene.physics.add.existing(wall, true);
          P.group.add(wall);
          wall.removeFromDisplayList(); // hundreds of them: nothing to draw, nothing to sort
          const img = scene.textures.exists(key) ? scene.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y).setFlipX(RR.Realm.hash(tx, ty, 61) < 0.5) : null;
          if (img && kind === 'pall') img.setAlpha(0.75);
          return { wall, img };
        });
        const gate = { lands: g.lands, kind, parts, x: sx / parts.length, y: sy / parts.length - T / 2 };
        gate.r = Math.max(...g.tiles.map(({ tx, ty }) => Math.hypot(tx * T + T / 2 - gate.x, ty * T + T / 2 - gate.y)));
        // what it wants, for anyone who walks up and asks: one spot that keeps to the piece nearest the hero (update)
        const z = scene.add.zone(gate.x, gate.y, T, T).removeFromDisplayList();
        z.active = true;
        RR.Interact.add(scene, z, { label: 'Look', range: 26, onUse: () => RR.worldMessage(scene, scene.player.x, scene.player.y - 26, this.look(g.lands.find((id) => !this.isOpen(id))), '#d8cdb4') });
        gate.zone = z;
        P.gates.push(gate);
      });
      P.cols = [scene.physics.add.collider(scene.player, P.group), scene.enemies && scene.physics.add.collider(scene.enemies, P.group)].filter(Boolean);
      // a hero who stands where a ridge or a gate has grown (an old save) steps out onto open ground
      const p = scene.player, tile = p && scene.solids?.getTileAtWorldXY(p.x, p.y);
      const inGate = p && P.gates.some((g) => g.parts.some((q) => Math.abs(q.wall.x - p.x) < T / 2 && Math.abs(q.wall.y - p.y) < T / 2));
      if (p && (tile?.collides || inGate)) { const at = this.freeSpot(scene, p.x, p.y); if (at) p.body.reset(at.x, at.y); }
    },

    // The nearest open tile that is no part of a shut gate.
    freeSpot(scene, x, y) {
      const shut = new Set((scene._passes?.gates || []).flatMap((g) => g.parts.map((q) => `${Math.floor(q.wall.x / T)},${Math.floor(q.wall.y / T)}`)));
      const cx = Math.floor(x / T), cy = Math.floor(y / T);
      for (let r = 0; r < 40; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const t = scene.solids?.getTileAt(cx + i, cy + j);
        if (t && !t.collides && !shut.has(`${cx + i},${cy + j}`)) return { x: (cx + i) * T + T / 2, y: (cy + j) * T + T / 2 };
      }
      return null;
    },

    // What E on a barrier says: what it wants, or who waits behind it once you have that.
    look(id) { return RR.Wardens?.look(id) || RR.PASS_RULES[id]?.why || ''; },

    // Takes away every gate whose lands are all open now.
    clear(scene, id, quiet) {
      const P = scene._passes;
      P.gates = P.gates.filter((g) => {
        if (g.lands.some((l) => !this.isOpen(l))) return true;
        RR.Interact.remove(g.zone); g.zone.destroy();
        g.parts.forEach(({ wall, img }, n) => {
          P.group.remove(wall, true, true);
          if (!img) return;
          if (quiet) { img.destroy(); return; }
          const tint = { thorn: 0x5aa8ff, ice: 0xc8ecff, bone: 0xd8cdb4, pall: 0xc060e0, barricade: 0xa07e52 }[g.kind];
          scene.tweens.killTweensOf(img);
          scene.time.delayedCall(n * 35, () => {
            if (!img.active) return;
            if (g.kind === 'thorn') img.setTint(0x5aa8ff);
            if (!RR.LOW_FX || n % 3 === 0) RR.FX?.burst?.(scene, img.x, img.y - 8, g.kind === 'thorn' ? 'fx/spark' : 'fx/dust', { count: 4, speed: 30, life: 420, tint });
            scene.tweens.add({ targets: img, alpha: 0, scaleY: 0.3, duration: 420, onComplete: () => img.destroy() });
          });
        });
        return false;
      });
    },

    destroy(scene) {
      const P = scene._passes;
      if (!P) return;
      P.cols.forEach((c) => c.destroy());
      P.gates.forEach((g) => { RR.Interact.remove(g.zone); g.zone.destroy(); g.parts.forEach(({ img }) => img?.destroy()); });
      P.group.clear(true, true);
      scene._passes = null;
    },

    update(scene, time) {
      const P = scene._passes, p = scene.player;
      if (!P || !p?.active) return;
      if (time > (P.zoneAt || 0)) {
        P.zoneAt = time + 80;
        for (const g of P.gates) {
          if (Math.abs(g.x - p.x) > g.r + 60 || Math.abs(g.y - p.y) > g.r + 60) continue;
          let bd = Infinity;
          for (const q of g.parts) { const d = Math.hypot(q.wall.x - p.x, q.wall.y - p.y); if (d < bd) { bd = d; g.zone.x = q.wall.x; g.zone.y = q.wall.y; } }
        }
      }
      if (time < P.at) return;
      P.at = time + 300;
      // on a land's own ground: it is open (fast travel, a return scroll, the console)
      const R = RR.Realm.get(RR.USE_DRAFTS), tx = Math.floor(p.x / T), ty = Math.floor(p.y / T), i = ty * RR.Realm.SIZE + tx;
      if (R.core[i] && !RR.Wardens?.fight) this.open(RR.Realm.IDS[R.owner[i]], true);
      // at a gate with what it asks for: its warden comes, and with no warden left it gives way
      for (const g of P.gates) {
        if (Math.hypot(g.x - p.x, g.y - p.y) > g.r + NEAR) continue;
        const locked = g.lands.filter((id) => !this.isOpen(id));
        if (!locked.length || !locked.every((id) => this.ready(id))) continue;
        const free = locked.filter((id) => !RR.Wardens?.holds(id));
        if (free.length) { free.forEach((id) => this.open(id)); RR.Audio?.play?.('quest_note'); break; }
        if (!g.parts.some((q) => Math.hypot(q.wall.x - p.x, q.wall.y - p.y) < NEAR + 8)) continue;
        const here = RR.Realm.ownerAt(tx, ty); // the warden of the land beyond, not of the one underfoot
        RR.Wardens.meet(scene, g, locked.find((id) => id !== here) || locked[0], time);
        break;
      }
    },
  };

  RR.addWorldPlugin({
    create(scene) { if (scene.scene.key === 'World' && !RR.EDITOR) RR.Passes.build(scene); },
    update(scene, time) { RR.Passes.update(scene, time); },
    shutdown(scene) { if (scene._passes) scene._passes = null; },
  });

  // Saves from before the passes: every land the hero has set foot in is open.
  RR.migratePasses = (data) => {
    const st = data.state || {}, seen = st.quests?.seen?.regions || {}, vis = st.atlas?.visited || {};
    st.passes = st.passes || { open: {} };
    Object.keys(RR.PASS_RULES).forEach((id) => { if (seen[id] || vis[id]) st.passes.open[id] = true; });
  };
})();
