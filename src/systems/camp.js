// Your camp (v0.23; out in the open since v0.35): a ruined clearing in Hollowmere's own land, west of the town, rebuilt project by
// project at the planning table (screen 'Camp'). Clearing the rubble comes first and is a step of Maren's first quest (v0.39):
// haul the six heaps away by hand and the fire lights itself (rest, respawn, fast travel); then a stash, a forge, an alembic,
// a garden, a trophy rack and tents. Projects cost no gold (v0.39): each has tasks to finish (deeds counted in `tally`
// from the day the ruin was found, materials brought along) and is built once they are all done.
//   RR.Camp.built(id) / .canBuild(id) -> {ok, why} / .build(id) / .tasks(id) -> [{text, have, need, done}]
//   RR.CAMP_PROJECTS: name, text, tasks [{text, need, have()}], mats {id: n} (taken when built), needs (project first)
//   Trophies (world bosses drop them) hang on the wall for small lasting bonuses (RR.CAMP_TROPHIES, folded into RR.Stats).
//   The stash: RR.Camp.stash() is a list of slot objects (screen 'Stash'). The garden grows potions every GARDEN_MS.
//   The camp itself is built in the World scene by the 'camp-site' plugin below, around site() (open ground near Hollowmere's
//   west gate). Art: assets/camp/ (tools/make-camp-art.js, tools/make-camp-yard-art.js). The old interior 'camp' is unused.
//   State: RR.ns('camp', {built: {}, trophies: {}, stash: [], gardenAt: 0, rubble: {}, tally: {}}).  Event: camp:built {id}.
{
const T = (k) => () => RR.Camp.S().tally[k] || 0;
const GREAT = ['boss_ash_knight', 'boss_bone_colossus', 'uw_gaoler'];
RR.CAMP_PROJECTS = {
  clear: { name: 'Clear the rubble', text: 'Haul the stones away by hand. The last of them makes a fire ring: rest at it, come back to it when you fall, travel to it.',
    tasks: [{ text: 'Haul away the heaps of rubble', need: 6, have: () => Object.keys(RR.Camp.S().rubble).length }], mats: {} },
  stash: { name: 'Stash chest', text: 'A strongbox for what you do not want to carry. 40 slots.', needs: 'clear',
    tasks: [{ text: 'Gather from spots in the wild (ore, herbs, wood)', need: 4, have: T('gather') }], mats: { iron_ore: 3 } },
  forge: { name: 'Forge', text: 'An anvil and a forge of your own: craft arms and armour here.', needs: 'clear',
    tasks: [{ text: 'Slay foes out in the world', need: 30, have: T('kills') }, { text: 'Make something at a workbench or alembic', need: 1, have: T('craft') }], mats: { iron_ore: 4, ember_shard: 1 } },
  alembic: { name: 'Alembic', text: 'A still of your own: brew potions, bombs and oils here, as at Nettle\'s.', needs: 'clear',
    tasks: [{ text: 'Make things at a workbench or alembic', need: 3, have: T('craft') }], mats: { grimleaf: 3, fen_cap: 2 } },
  garden: { name: 'Garden', text: 'Herb beds. Every ten minutes they give two healing potions.', needs: 'clear',
    tasks: [{ text: 'Pick grimleaf or fen caps in the wild', need: 6, have: T('herbs') }], mats: { grimleaf: 2 } },
  trophies: { name: 'Trophy rack', text: 'Hang the trophies of great foes here. Each gives a small lasting bonus.', needs: 'clear',
    tasks: [{ text: 'Bring down a great foe: the Ash Knight, the Bone Colossus or the Gaoler', need: 1, have: () => GREAT.filter((b) => RR.state.world?.bossesKilled?.[b]).length }], mats: { driftwood: 4 } },
  beds: { name: 'Tents', text: 'Tents for you and your companions. Sleep until morning and wake well rested.', needs: 'clear',
    tasks: [{ text: 'Win a companion to your side', need: 1, have: () => Object.keys(RR.COMPANIONS || {}).filter((id) => RR.Companions?.recruited?.(id)).length },
      { text: 'Catch fish', need: 3, have: T('fish') }], mats: { beast_hide: 2 } },
};
// the deeds the tasks count
const bump = (k, n = 1) => { const t = RR.Camp.S().tally; t[k] = (t[k] || 0) + n; };
RR.bus.on('enemy:killed', ({ byPlayer, noLoot } = {}) => { if (byPlayer && !noLoot) bump('kills'); });
RR.bus.on('node:gather', ({ kind } = {}) => { bump('gather'); if (kind === 'herb' || kind === 'mushroom') bump('herbs'); });
RR.bus.on('craft:made', () => bump('craft'));
RR.bus.on('fish:caught', () => bump('fish'));
// saves from before v0.39: a clearing built with gold counts for Maren's quest
RR.bus.on('game:loaded', () => { if (RR.Camp.built('clear') && !RR.Cond.flags().camp_cleared) { RR.Cond.flags().camp_cleared = true; RR.Quests?.evaluateAll?.(); } });
}
// boss: who drops it (every kill until you own or have hung it; saves where the boss is already dead get it on load)
RR.CAMP_TROPHIES = {
  trophy_marshal: { stats: { armor: 3 }, text: '+3 armor', boss: 'boss_ash_knight' },
  trophy_colossus: { stats: { critMult: 0.1 }, text: '+10% critical damage', boss: 'boss_bone_colossus' },
  trophy_chains: { stats: { maxHp: 12 }, text: '+12 health', boss: 'uw_gaoler' },
};
Object.assign(RR.ITEMS, {
  trophy_marshal: { id: 'trophy_marshal', name: 'Horned Helm of the Ash Knight', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_marshal', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Still warm from the fire inside it. Hang it somewhere it can watch the door.' },
  trophy_colossus: { id: 'trophy_colossus', name: 'Heart of the Bone Colossus', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_colossus', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'It beats once a minute. Smiths would give a great deal to work beside it.' },
  trophy_chains: { id: 'trophy_chains', name: 'The Gaoler\'s Shackle', type: 'key', rarity: 'epic', icon: 'items/trophies/trophy_chains', stack: 1, stats: {}, price: 0, noSell: true, special: true,
    lore: 'Broken at last. Whatever he kept locked up, he has stopped keeping it.' },
});
{
  const owed = (id) => !RR.Camp.S().trophies[id] && !RR.Inventory.has(id) && !RR.Inventory.grid.some((s) => s?.id === id);
  RR.bus.on('boss:end', ({ killed, enemy } = {}) => {
    const id = killed && Object.keys(RR.CAMP_TROPHIES).find((k) => RR.CAMP_TROPHIES[k].boss === enemy?.type);
    if (id && owed(id) && enemy.scene) RR.dropStoryItems(enemy.scene, enemy.x, enemy.y, [id]);
  });
  RR.bus.on('game:loaded', () => Object.entries(RR.CAMP_TROPHIES).forEach(([id, t]) => { if (RR.state.world?.bossesKilled?.[t.boss] && owed(id)) RR.Inventory.add(id, 1); }));
}

RR.Camp = {
  SITE: { tx: 80, ty: 134 }, // the v0.15 realm tile the ruin is placed near (west of Hollowmere, off the road); see site()
  GARDEN_MS: 10 * 60 * 1000,
  STASH_SIZE: 40,
  S: () => { const s = RR.ns('camp', { built: {}, trophies: {}, stash: [], gardenAt: 0, rubble: {}, tally: {} }); s.rubble = s.rubble || {}; s.tally = s.tally || {}; return s; },
  built(id) { return !!this.S().built[id]; },
  // every task of a project, the materials to bring included: [{text, have, need, done}]
  tasks(id) {
    const p = RR.CAMP_PROJECTS[id], inv = RR.Inventory, built = this.built(id);
    if (!p) return [];
    return [
      ...(p.tasks || []).map((t) => { const have = Math.min(t.need, t.have()); return { text: t.text, have: built ? t.need : have, need: t.need, done: built || have >= t.need }; }),
      ...Object.entries(p.mats || {}).map(([m, n]) => { const have = Math.min(n, inv.count(m)); return { text: `Bring ${RR.ITEMS[m]?.name || m}`, have: built ? n : have, need: n, done: built || have >= n, mat: m }; }),
    ];
  },
  canBuild(id) {
    const p = RR.CAMP_PROJECTS[id];
    if (!p) return { ok: false, why: '' };
    if (this.built(id)) return { ok: false, why: 'Built' };
    if (p.needs && !this.built(p.needs)) return { ok: false, why: `First: ${RR.CAMP_PROJECTS[p.needs].name}` };
    const left = this.tasks(id).find((t) => !t.done);
    if (left) return { ok: false, why: left.text };
    return { ok: true, why: '' };
  },
  build(id) {
    if (!this.canBuild(id).ok) return false;
    const p = RR.CAMP_PROJECTS[id], inv = RR.Inventory;
    Object.entries(p.mats || {}).forEach(([m, n]) => inv.remove(m, n));
    this.S().built[id] = true;
    if (id === 'clear') { RR.Cond.flags().camp_cleared = true; RR.Quests?.evaluateAll?.(); }
    if (id === 'garden') this.S().gardenAt = Date.now();
    this.dirty = true; // the camp rebuilds itself when the screen closes
    RR.bus.emit('toast', { text: `Camp: ${p.name} done`, color: 0xffd34a, icon: 'ui/icon_quest' });
    RR.bus.emit('camp:built', { id });
    RR.Save?.save?.();
    return true;
  },

  // One heap of the ruin hauled away (it fades out); with the last one the rubble is cleared and the fire lit.
  haul(scene, i, img) {
    const s = this.S();
    if (s.rubble[i] || this.built('clear')) return;
    s.rubble[i] = true;
    RR.Cond.flags().camp_found = true;
    if (img) { RR.Interact.remove?.(img); scene.tweens.add({ targets: img, alpha: 0, y: img.y + 4, duration: 450 }); RR.FX.burst?.(scene, img.x, img.y - 6, 'fx/spark', { count: 8, speed: 50, life: 400, tint: 0x8a7a6a }); }
    RR.FX.shake?.(scene, 0.002, 120);
    const left = RR.LAYOUT_RUBBLE - Object.keys(s.rubble).length;
    if (left > 0) { RR.bus.emit('toast', { text: `Rubble hauled away: ${left} heap${left > 1 ? 's' : ''} left`, color: RR.UIKit.colors.muted }); RR.Quests?.evaluateAll?.(); return; }
    scene.time.delayedCall(500, () => {
      this.build('clear');
      RR.bus.emit('toast', { text: 'You stack the last stones into a ring and light a fire', color: 0xffb060 });
    });
  },

  // Bonuses of the hung trophies, added to RR.Stats.
  stats() {
    const out = {};
    Object.keys(this.S().trophies).forEach((id) => Object.entries(RR.CAMP_TROPHIES[id]?.stats || {}).forEach(([k, v]) => { out[k] = (out[k] || 0) + v; }));
    return out;
  },
  hangTrophies() {
    const inv = RR.Inventory, got = Object.keys(RR.CAMP_TROPHIES).filter((id) => !this.S().trophies[id] && inv.count(id) > 0);
    got.forEach((id) => { inv.remove(id, 1); this.S().trophies[id] = true; RR.bus.emit('toast', { text: `${RR.ITEMS[id].name} hung: ${RR.CAMP_TROPHIES[id].text}`, color: 0xffd34a }); });
    if (!got.length) RR.bus.emit('toast', { text: Object.keys(this.S().trophies).length ? 'No new trophies to hang' : 'Great foes drop trophies: the Ash Knight, the Bone Colossus, the Gaoler. Bring them here.', color: RR.UIKit.colors.muted });
    else this.dirty = true;
    return got.length;
  },

  gardenReady() { return this.built('garden') && Date.now() - this.S().gardenAt >= this.GARDEN_MS; },
  harvest() {
    if (!this.gardenReady()) {
      const m = Math.ceil((this.GARDEN_MS - (Date.now() - this.S().gardenAt)) / 60000);
      RR.bus.emit('toast', { text: `The herbs need ${m} more minute${m === 1 ? '' : 's'}`, color: RR.UIKit.colors.muted });
      return false;
    }
    if (!RR.Inventory.add('potion_health', 2)) { RR.bus.emit('toast', { text: 'Your satchel is full', color: RR.UIKit.colors.danger }); return false; }
    this.S().gardenAt = Date.now();
    RR.bus.emit('toast', { text: 'Harvested: 2 Healing Potions', color: 0x8ad07a });
    return true;
  },

  rest(scene) {
    const p = scene.player;
    if (p) { p.heal?.(p.maxHp); p.restoreStamina?.(p.maxStamina); }
    RR.bus.emit('toast', { text: 'You rest by the fire. Your wounds close.', color: 0xffb060 });
  },
  sleep(scene) {
    this.rest(scene);
    RR.TimeOfDay.set(0.3);
    RR.Inventory.buffs.push({ id: 'well_rested', name: 'Well Rested', stats: { maxStamina: 15, moveSpeed: 0.05 }, until: Date.now() + 10 * 60 * 1000, tick: 0 });
    RR.Inventory.changed();
    RR.bus.emit('toast', { text: 'You sleep until morning and wake well rested: more stamina and a lighter step for 10 minutes.', color: 0xb8c8ff });
  },

  // The stash: slot objects kept between visits. Key items stay with you.
  stash() { return this.S().stash; },
  deposit(index) {
    const inv = RR.Inventory, obj = inv.grid[index], st = this.stash();
    if (!obj) return false;
    const it = inv.def(obj.id);
    if (it?.type === 'key') { RR.bus.emit('toast', { text: 'Key items stay with you', color: RR.UIKit.colors.muted }); return false; }
    const max = inv.stackMax(obj.id);
    let left = obj.qty || 1;
    if (max > 1 && !obj.affixes) st.forEach((s) => { if (left && s.id === obj.id && !s.affixes && s.qty < max) { const n = Math.min(left, max - s.qty); s.qty += n; left -= n; } });
    if (left && st.length >= this.STASH_SIZE) { RR.bus.emit('toast', { text: 'The stash is full', color: RR.UIKit.colors.danger }); if (left === (obj.qty || 1)) return false; }
    if (left && st.length < this.STASH_SIZE) { st.push({ ...obj, qty: left }); left = 0; }
    if (left) obj.qty = left; else inv.grid[index] = null;
    inv.changed();
    return true;
  },
  withdraw(i) {
    const inv = RR.Inventory, st = this.stash(), obj = st[i];
    if (!obj) return false;
    const max = inv.stackMax(obj.id);
    let left = obj.qty || 1;
    if (max > 1 && !obj.affixes) inv.grid.forEach((s) => { if (left && s && s.id === obj.id && !s.affixes && s.qty < max) { const n = Math.min(left, max - s.qty); s.qty += n; left -= n; } });
    while (left > 0) {
      const e = inv.firstEmpty();
      if (e < 0) break;
      const n = max > 1 && !obj.affixes ? Math.min(left, max) : left;
      inv.grid[e] = { ...obj, qty: n };
      left -= n;
    }
    if (left === (obj.qty || 1)) { RR.bus.emit('toast', { text: 'Your satchel is full', color: RR.UIKit.colors.danger }); return false; }
    if (left) obj.qty = left; else st.splice(i, 1);
    inv.changed();
    return true;
  },

  // The middle of the camp: open ground in Hollowmere's land, west of the town's west gate, with room for the whole camp.
  site() {
    if (this._site) return this._site;
    const R = RR.Realm, made = R.get(RR.USE_DRAFTS), N = R.SIZE, T = RR.TILE, o = RR.regionOrigin('hollowmere');
    const open = (x, y) => x >= 0 && y >= 0 && x < N && y < N && made.land[y * N + x] && !made.core[y * N + x] && !RR.LEGEND[made.rows[y][x]]?.solid && made.rows[y][x] !== '=' && !R.isSea?.(x, y);
    const roomy = (x, y) => { if (RR.regionAt(x * T, y * T) !== 'hollowmere') return false; for (let j = -5; j <= 4; j++) for (let i = -7; i <= 7; i++) if (!open(x + i, y + j)) return false; return true; };
    const tx = o.tx - 11, ty = o.ty + 16;
    for (let r = 0; r < 40; r++) for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) if ((Math.abs(x - tx) === r || Math.abs(y - ty) === r) && roomy(x, y)) return (this._site = { tx: x, ty: y });
    const f = R.fromV3 ? R.fromV3(this.SITE.tx, this.SITE.ty) : this.SITE; // the old ruin's place, if nothing is roomy enough
    return (this._site = { tx: f.tx, ty: f.ty });
  },
};

// The camp in the open, built from what is done. Rebuilt in place when a project is finished.
{
  const X = (n) => `interior/extra/${n}`;
  const LAYOUT = { // tile offsets from site(): [dx, dy]
    desk: [-3, -1], fire: [0, 0], stash: [-6, 1], forge: [5, -1], anvil: [3, -1], alembic: [5, 2], garden: [-4, 3],
    rack: [0, -4], tents: [[-4, -4], [4, -4]], banners: [[-6, -3], [6, -3]], mates: [[2, 2], [-2, 2], [1, 3]],
    stakes: [[-7, -2], [-7, 0], [-7, 2], [7, -2], [7, 0], [7, 2]], rubble: [[-4, -2, 'rubble'], [2, -3, 'rubble_b'], [-1, 2, 'rubble'], [4, 1, 'rubble_b'], [-5, 2, 'rubble_b'], [1, -1, 'rubble']],
  };
  RR.LAYOUT_RUBBLE = LAYOUT.rubble.length;
  const build = (scene) => {
    const C = RR.Camp, b = (id) => C.built(id), T = RR.TILE, s = C.site(), objs = [], walls = scene.physics.add.staticGroup();
    const at = ([dx, dy]) => [(s.tx + dx) * T + 8, (s.ty + dy) * T + 8];
    const put = (key, pos, o = {}) => {
      if (!scene.textures.exists(key)) return null;
      const [x, y] = at(pos), img = o.anim ? scene.add.sprite(x, y + (o.oy ?? 8), key, 0) : scene.add.image(x, y + (o.oy ?? 8), key);
      img.setOrigin(0.5, 1).setDepth(o.flat ? y - 12 : y + (o.oy ?? 8) - 2);
      if (o.anim && scene.anims.exists(key)) img.play(key);
      objs.push(img);
      if (o.solid) { const z = scene.add.zone(x, y + (o.oy ?? 8) - o.solid[1] / 2, o.solid[0], o.solid[1]); walls.add(z); objs.push(z); }
      if (o.label) RR.Interact.add(scene, img, { label: o.label, range: o.range ?? 26, onUse: o.onUse });
      if (o.light) objs.push(RR.Lights.add(scene, { x, y: y - 4 }, o.light));
      return img;
    };
    put('interior/desk', LAYOUT.desk, { solid: [28, 8], label: () => (b('clear') ? 'Plan the camp' : 'Plan the clearing'), onUse: () => RR.openScreen('Camp') });
    if (!b('clear')) { // six heaps to haul away by hand; the last one makes the fire ring
      LAYOUT.rubble.forEach(([dx, dy, k], i) => {
        if (C.S().rubble[i]) return;
        const img = put(`camp/${k}`, [dx, dy], { solid: [14, 6], label: 'Haul the rubble away', range: 24, onUse: () => C.haul(scene, i, img) });
      });
      return { objs, walls };
    }
    LAYOUT.banners.forEach((p) => put('camp/banner', p, { solid: [6, 4] }));
    LAYOUT.stakes.forEach((p) => put('camp/stake', p, { solid: [6, 4] }));
    // a real bonfire: rest, respawn, fast travel
    put('camp/fire_ring', LAYOUT.fire, { flat: true, oy: 6 });
    const [fx, fy] = at(LAYOUT.fire);
    const fire = RR.spawners.bonfire?.(scene, { x: fx, y: fy, tx: s.tx, ty: s.ty, type: 'bonfire', ch: 'B' });
    if (fire) objs.push(fire);
    if (b('stash')) put(X('strongbox'), LAYOUT.stash, { solid: [14, 6], label: 'Open the stash', onUse: () => RR.openScreen('Stash') });
    if (b('forge')) {
      put('interior/forge', LAYOUT.forge, { anim: true, solid: [28, 10], label: 'Use the forge', onUse: () => RR.openScreen('Crafting', { station: 'forge' }), light: { radius: 56, color: 0xff8a3a, intensity: 0.9, flicker: 'fire' } });
      put('interior/anvil', LAYOUT.anvil, { solid: [14, 6] });
    }
    if (b('alembic')) put(X('alembic'), LAYOUT.alembic, { anim: true, solid: [14, 6], label: 'Use the alembic', onUse: () => RR.openScreen('Crafting', { station: 'alchemy' }), light: { radius: 34, color: 0x7ad040, intensity: 0.7, flicker: 'magic' } });
    if (b('garden')) put('camp/garden', LAYOUT.garden, { flat: true, label: () => (C.gardenReady() ? 'Harvest the herbs' : 'The herbs are growing'), onUse: () => C.harvest() });
    if (b('trophies')) {
      put('camp/rack', LAYOUT.rack, { solid: [40, 6], label: 'Hang your trophies', onUse: () => { if (C.hangTrophies()) C.dirty = true; } });
      const [rx, ry] = at(LAYOUT.rack);
      Object.keys(RR.CAMP_TROPHIES).forEach((id, i) => { if (C.S().trophies[id] && scene.textures.exists(`items/trophies/${id}`)) objs.push(scene.add.image(rx - 10 + i * 10, ry - 11, `items/trophies/${id}`).setDepth(ry + 8)); });
    }
    if (b('beds')) {
      put('camp/tent', LAYOUT.tents[0], { solid: [30, 10], label: 'Sleep until morning', onUse: () => C.sleep(scene) });
      put('camp/tent_b', LAYOUT.tents[1], { solid: [30, 10] });
      const CO = RR.ns('companions', {});
      Object.entries(RR.COMPANIONS || {}).filter(([id]) => CO.recruited?.[id] && CO.active !== id).forEach(([id, d], i) => {
        const p = LAYOUT.mates[i];
        if (!p || !d.npc || !RR.NPCS?.[d.npc]) return;
        const [x, y] = at(p), npc = new RR.NPC(scene, x, y, d.npc);
        (scene.npcs = scene.npcs || []).push(npc); objs.push(npc);
      });
    }
    return { objs, walls };
  };
  const clear = (scene) => {
    const c = scene._camp;
    if (!c) return;
    c.objs.forEach((o) => { RR.Interact.remove?.(o); if (scene.npcs) scene.npcs = scene.npcs.filter((n) => n !== o); o.destroy?.(); });
    c.walls.destroy(true);
    scene._camp = null;
  };
  const make = (scene) => {
    clear(scene);
    scene._camp = build(scene);
    scene._camp.col = scene.physics.add.collider(scene.player, scene._camp.walls);
    scene.campSite = scene._camp.objs[0];
  };
  RR.addWorldPlugin({
    name: 'camp-site',
    create(scene) { if (scene.scene.key === 'World') make(scene); },
    update(scene) {
      if (scene.scene.key !== 'World' || !RR.Camp.dirty || RR.UIKit.stack.length || scene.sys.isPaused()) return;
      RR.Camp.dirty = false;
      scene._camp?.col?.destroy();
      make(scene);
    },
  });
}
