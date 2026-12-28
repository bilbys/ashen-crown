// Quest book helpers (STORY-B): the data view the QuestBook scene reads, tracking, and the J / L keys.
//   RR.QuestBook.open(data) / toggle(scene) / canOpen(scene)
//   RR.QuestBook.tabs()            -> [{id, label, ribbon}]
//   RR.QuestBook.entries(tabId)    -> rows for the left page: {kind:'act'|'group'|'quest'|'lore'|'beast'|'fish'|'note'|'empty', ...}
//   RR.QuestBook.detail(row)       -> what the right page shows for that row
//   RR.QuestBook.isTracked(id) / toggleTrack(id) / canTrack(id)
// The Bestiary and Angling tabs (CODEX) read RR.Bestiary and RR.Fishing (src/systems/).
// Quest data comes from RR.Quests (src/systems/quests.js); everything is read guarded, so half-finished data never throws.
(() => {
  const TABS = [
    { id: 'main', label: 'Main Story', ribbon: 'questbook/ribbon_red' },
    { id: 'side', label: 'Side Quests', ribbon: 'questbook/ribbon_green' },
    { id: 'done', label: 'Completed', ribbon: 'questbook/ribbon_gold' },
    { id: 'lands', label: 'Lands', ribbon: 'questbook/ribbon_ash' }, // v1.5: what is left in each land
    { id: 'lore', label: 'Lore', ribbon: 'questbook/ribbon_blue' },
    { id: 'beasts', label: 'Bestiary', ribbon: 'codex/ribbon_violet' },
    { id: 'fish', label: 'Angling', ribbon: 'codex/ribbon_teal' },
  ];
  const ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };
  const OPEN_STATES = ['active', 'ready'];

  // Fallback tracking state, used only when RR.Quests has no pin().
  const own = () => RR.ns('questbook', { tracked: null });

  const QB = {
    TABS,
    tabs: () => TABS,
    // Remembered between openings (not saved): last tab and selection per tab.
    view: { tab: 'main', sel: {} },

    quests() {
      let list = [];
      try { list = RR.Quests?.list?.() || []; } catch (e) { console.warn('[QuestBook] quest list failed', e); }
      return list.filter((q) => q && q.id);
    },

    act(n) {
      const a = RR.QUEST_ACTS?.[n];
      const legacy = RR.ACTS?.[n];
      const title = (a && (a.title || a.name)) || (typeof a === 'string' ? a : null) || legacy || `Act ${ROMAN[n] || n}`;
      return { n, title, blurb: (a && a.blurb) || '' };
    },

    entries(tab) {
      if (tab === 'lore') return this.loreEntries();
      if (tab === 'lands') return this.landEntries();
      if (tab === 'beasts') return this.beastEntries();
      if (tab === 'fish') return this.fishEntries();
      const qs = this.quests();
      const rows = [];
      const quest = (q) => ({ kind: 'quest', id: q.id, title: q.title || q.id, state: q.state, main: !!q.main, act: q.act || null });
      if (tab === 'main') {
        const mine = qs.filter((q) => q.main && OPEN_STATES.includes(q.state));
        const acts = [...new Set(mine.map((q) => q.act || 0))].sort((a, b) => a - b);
        acts.forEach((n) => {
          if (n) rows.push({ kind: 'act', ...this.act(n) });
          mine.filter((q) => (q.act || 0) === n).forEach((q) => rows.push(quest(q)));
        });
        if (!mine.length) rows.push({ kind: 'empty', text: 'The story has not yet found you. Rest, and listen to the townsfolk.' });
      } else if (tab === 'side') {
        const mine = qs.filter((q) => !q.main && OPEN_STATES.includes(q.state));
        // quests ready to hand in first
        mine.sort((a, b) => (b.state === 'ready') - (a.state === 'ready')).forEach((q) => rows.push(quest(q)));
        if (!mine.length) rows.push({ kind: 'empty', text: 'No errands in hand. Folk in need are easy to find in Hollowmere.' });
      } else if (tab === 'done') {
        const mine = qs.filter((q) => q.state === 'done');
        const main = mine.filter((q) => q.main), side = mine.filter((q) => !q.main);
        if (main.length) { rows.push({ kind: 'group', title: 'The Main Story' }); main.forEach((q) => rows.push(quest(q))); }
        if (side.length) { rows.push({ kind: 'group', title: 'Side Quests' }); side.forEach((q) => rows.push(quest(q))); }
        if (!mine.length) rows.push({ kind: 'empty', text: 'Nothing finished yet. Every tale ends somewhere.' });
      }
      return rows;
    },

    loreEntries() {
      const lore = RR.LORE || {};
      const ids = Object.keys(lore);
      if (!ids.length) return [{ kind: 'empty', text: 'These pages are still blank.' }];
      const rows = [], groups = [];
      ids.forEach((id) => { const g = lore[id]?.group || 'Lore'; if (!groups.includes(g)) groups.push(g); });
      groups.forEach((g) => {
        rows.push({ kind: 'group', title: g });
        ids.filter((id) => (lore[id]?.group || 'Lore') === g).forEach((id) => {
          const open = RR.QuestBookLore?.isUnlocked(id);
          rows.push({ kind: 'lore', id, title: open ? lore[id].title || id : '???', locked: !open });
        });
      });
      return rows;
    },

    // ---- Lands (v1.5): counts of what is done and what is left, never where. Everything is read from the systems' own state.
    // The two realms are known once entered.
    REALMS: { under: { name: 'The Underworld', tier: 4, has: (id) => id.startsWith('uw_') }, sky: { name: 'The Empyrean', tier: 4, has: (id) => id.startsWith('sky_') } },
    landsOf() {
      const seen = RR.state.atlas?.visited || {}, deep = Object.keys(RR.Quests?.S?.().seen?.dungeons || {}), on = (has) => deep.some(has);
      const lands = [...RR.Wilds.LANDS, 'drowned_city'].filter((id) => RR.regions[id]).map((id) => ({ id, name: RR.regions[id].name, known: !!seen[id] }));
      return [...lands, ...Object.entries(this.REALMS).map(([id, d]) => ({ id, name: d.name, known: on(d.has) }))];
    },
    roomsOf(id) {
      const real = this.REALMS[id], L = RR.LockedRooms.LIST;
      return Object.keys(L).filter((r) => (real ? real.has(L[r].place) : !Object.values(this.REALMS).some((q) => q.has(L[r].place)) && RR.dungeons[L[r].place].exit?.region === id));
    },
    // [{text, done, have, need}] for one land
    landSteps(id) {
      const out = [], add = (text, have, need) => { if (need) out.push({ text, have, need, done: have >= need, progress: need > 1 ? `${have}/${need}` : '' }); };
      const wild = (key, won) => { const l = RR.Wilds.spots(key).filter((s) => s.region === id); return [l.filter((s) => won(s.id)).length, l.length]; };
      if (RR.STRONGHOLDS[id]) add(`Win back ${RR.STRONGHOLDS[id].place}`, RR.Strongholds.won(id) ? 1 : 0, 1);
      if (RR.BEACONS[id]) add('Light the beacon', RR.Beacons.isLit(id) ? 1 : 0, 1);
      if (RR.OUTPOSTS[id] && RR.Strongholds.state(id) === 'outpost') add('Raise the outpost', RR.Outposts.level(id), RR.Outposts.MAX);
      if (RR.Wilds.LANDS.includes(id)) {
        add('Named foes slain', ...((l) => [l.filter((h) => RR.Heroes.slain(h.id)).length, l.length])(Object.values(RR.HEROES).filter((h) => h.region === id)));
        add('Crown-shards broken', ...wild('shard', (k) => RR.Shards.S().broken[k]));
        add('Cursed chests opened', ...wild('cursed', (k) => RR.Cursed.S().open[k]));
        add('Ambushes beaten', ...wild('ambush', (k) => RR.Ambush.S().sprung[k]));
        add('Old sights found', ...wild('sight', (k) => RR.Wayside.S().seen[k]));
      }
      const rooms = this.roomsOf(id);
      add('Marked rooms won below ground', rooms.filter((r) => RR.LockedRooms.won(r)).length, id === 'sky' ? 0 : rooms.length);
      if (id === 'sky') add('Marked rooms won', rooms.filter((r) => RR.LockedRooms.won(r)).length, rooms.length);
      return out;
    },
    landEntries() {
      const row = (l) => { const s = l.known ? this.landSteps(l.id) : [], n = s.filter((q) => q.done).length; return { kind: 'land', id: l.id, title: l.known ? l.name : '???', locked: !l.known, right: l.known && s.length ? (n === s.length ? 'Done' : `${n}/${s.length}`) : '' }; };
      const all = this.landsOf(), up = all.filter((l) => !this.REALMS[l.id]), deep = all.filter((l) => this.REALMS[l.id]);
      return [{ kind: 'group', title: 'Arnhollow' }, ...up.map(row), { kind: 'group', title: 'Below and Above' }, ...deep.map(row)];
    },
    landDetail(row) {
      if (row.locked) return { kind: 'land', locked: true, title: '???', group: 'Not yet walked', text: 'You have not set foot there. The roads will open in their own time.' };
      const id = row.id, r = RR.regions[id], B = RR.BEACONS[id];
      const lit = B && RR.Beacons.isLit(id), place = RR.STRONGHOLDS[id]?.place;
      const text = !B ? 'No beacon was ever raised here.' : lit ? 'The beacon burns, and the roads are quiet.' : RR.Beacons.ready(id) ? 'The beacon would catch now. Go and light it.'
        : !RR.Beacons.deed(id) ? `The beacon is cold. ${B.need}${RR.Strongholds.won(id) ? '' : `, and win back ${place}`}, and it will catch.` : `The beacon is cold. It will not catch while ${place} is held.`;
      return { kind: 'land', title: row.title, group: `Danger ${['', 'I', 'II', 'III', 'IV'][r?.tier || this.REALMS[id]?.tier || 1]}`, text, steps: this.landSteps(id), stepsTitle: 'What is left' };
    },

    beastEntries() {
      const B = RR.Bestiary, types = B?.types() || [];
      if (!types.length) return [{ kind: 'empty', text: 'These pages are still blank.' }];
      const rows = [], groups = {};
      types.forEach((t) => { const g = B.group(t); (groups[g] = groups[g] || []).push(t); });
      Object.entries(groups).sort(([, a], [, b]) => B.isBoss(a[0]) - B.isBoss(b[0])).forEach(([g, list]) => { // bosses last
        rows.push({ kind: 'group', title: g, count: `${list.filter((t) => B.stage(t) >= 4).length}/${list.length}` });
        list.forEach((t) => {
          const st = B.stage(t);
          rows.push({ kind: 'beast', id: t, title: st ? B.entry(t).name : '???', locked: !st, right: st >= 4 ? 'Mastered' : st && !B.isBoss(t) ? `${B.kills(t)}/${B.need(t)[2]}` : '' });
        });
      });
      return rows;
    },

    fishEntries() {
      const F = RR.Fishing, all = Object.values(RR.FISH || {});
      if (!F || !all.length) return [{ kind: 'empty', text: 'These pages are still blank.' }];
      const rows = [];
      Object.entries(RR.FISH_WATERS).forEach(([w, title]) => {
        const list = all.filter((f) => f.water === w);
        if (!list.length) return;
        rows.push({ kind: 'group', title, count: `${list.filter((f) => F.log(f.id)).length}/${list.length}` });
        list.forEach((f) => { const l = F.log(f.id); rows.push({ kind: 'fish', id: f.id, title: l ? f.name : '???', locked: !l, right: l ? `${l.best} cm` : '' }); });
      });
      const notes = F.notes();
      if (notes.length) {
        rows.push({ kind: 'group', title: 'Found in Bottles' });
        notes.forEach((n, i) => rows.push({ kind: 'note', id: `note_${n.id}`, title: `Message ${i + 1}`, text: n.text }));
      }
      return rows;
    },

    fishDetail(row) {
      const f = RR.FISH[row.id], l = RR.Fishing.log(row.id), water = RR.FISH_WATERS[f.water];
      if (!l) return { kind: 'fish', locked: true, title: '???', group: water, text: RR.Fishing.hasRod() ? f.hint : `${f.hint} You will need a rod. Old Wick, at the lighthouse on the Sunken Coast, may have one to spare.` };
      const u = f.use || {}, eat = [u.heal && `${u.heal} health`, ...Object.entries(u.buff?.stats || {}).map(([k, v]) => `+${RR.STAT_INFO?.[k]?.fmt(v) ?? v} ${(RR.STAT_INFO?.[k]?.label || k).toLowerCase()}`)].filter(Boolean).join(', ');
      return {
        kind: 'fish', title: f.name, group: water, icon: f.icon, text: f.lore,
        facts: [['Caught', String(l.n)], ['Largest', `${l.best} cm`], ['Eaten', `${eat}${u.buff ? ` for ${Math.round(u.buff.duration / 1000)} s` : ''}`]],
      };
    },

    // Right page for a quest: prefers RR.Quests.journal(id), else builds a plain view from the def.
    detail(row) {
      if (!row) return null;
      if (row.kind === 'lore') {
        const l = RR.LORE?.[row.id] || {};
        return row.locked
          ? { kind: 'lore', locked: true, title: '???', group: l.group || 'Lore', text: 'This page is yet unwritten. Some secret, some blade, some fallen foe still keeps its words.' }
          : { kind: 'lore', title: l.title || row.id, group: l.group || 'Lore', text: l.text || '' };
      }
      if (row.kind === 'beast') return row.locked
        ? { kind: 'beast', locked: true, title: '???', group: RR.Bestiary.group(row.id), text: 'You have not met this one yet. Others have. They did not write it down.' }
        : { kind: 'beast', title: row.title, ...RR.Bestiary.entry(row.id) };
      if (row.kind === 'fish') return this.fishDetail(row);
      if (row.kind === 'land') return this.landDetail(row);
      if (row.kind === 'note') return { kind: 'note', title: 'A Message', group: 'Found in Bottles', icon: 'codex/bottle', text: row.text };
      if (row.kind !== 'quest') return null;
      let j = null;
      try { j = RR.Quests?.journal?.(row.id); } catch (e) { console.warn('[QuestBook] journal failed', row.id, e); }
      if (j) return { kind: 'quest', ...j, giverName: j.giverName || RR.NPCS?.[j.giver]?.name || null };
      const d = RR.QUEST_DEFS?.[row.id] || {}, q = RR.Quests?.get?.(row.id) || {};
      const rewards = [];
      if (d.rewards?.gold) rewards.push({ gold: d.rewards.gold, text: `${d.rewards.gold} gold` });
      Object.entries(d.rewards?.items || {}).forEach(([spec, n]) => {
        const id = String(spec).split('|').find((i) => RR.ITEMS?.[i]); const it = id && RR.ITEMS[id];
        if (it) rewards.push({ id, icon: it.icon, rarity: it.rarity, text: it.name + (n > 1 ? ` x${n}` : '') });
      });
      return {
        kind: 'quest', id: row.id, title: d.title || row.title, state: q.state || row.state, main: !!d.main, act: d.act || null,
        giverName: RR.NPCS?.[d.giver]?.name || null, text: d.journal || d.summary || '',
        steps: q.objective ? [{ text: q.objective, done: !!q.done, current: !q.done, progress: q.progress || null }] : [], rewards,
      };
    },

    // ---- tracking: one quest at a time, shared by the main story and side quest pages
    canTrack(id) { const st = RR.Quests?.state?.(id) ?? RR.Quests?.get?.(id)?.state; return OPEN_STATES.includes(st); },
    isTracked(id) {
      if (RR.Quests?.current) return RR.Quests.current()?.id === id;
      return own().tracked === id;
    },
    toggleTrack(id) {
      if (!this.canTrack(id)) return false;
      if (RR.Quests?.pin) RR.Quests.pin(id);
      else { const s = own(); s.tracked = s.tracked === id ? null : id; RR.bus.emit('quest:progress', { id, quest: RR.Quests?.get?.(id) }); }
      return this.isTracked(id);
    },

    // ---- opening
    canOpen(scene) {
      if (!RR.game?.scene?.getScene('QuestBook')) return false;
      if (RR.UIKit?.stack?.length) return false;
      if (RR.Interact?.locked) return false;
      if (scene?.player?.state === 'dead') return false;
      if (RR.game.scene.getScene('UI')?.dead) return false;
      return true;
    },
    open(data = {}) { return RR.openScreen ? RR.openScreen('QuestBook', data) : false; },
    toggle(scene) {
      const top = RR.UIKit?.stack?.[RR.UIKit.stack.length - 1];
      if (top === 'QuestBook') return RR.closeScreen('QuestBook');
      return this.canOpen(scene) ? this.open() : false;
    },
  };
  RR.QuestBook = QB;

  // J / L open the book from World, Dungeon and Interior (the paused world ignores keys; the book closes itself).
  RR.addWorldPlugin({
    name: 'questbook-keys',
    create(scene) {
      if (scene.input?.keyboard) RR.Keys.on(scene, 'quests', (e) => { if (!e?.repeat) QB.toggle(scene); });
    },
  });
})();
