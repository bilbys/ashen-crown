// Your camp (v0.23): an old ruin west of Hollowmere that you rebuild project by project (src/systems/camp.js).
// The props are worked out each time you come in, from what is built: rubble at first; then the fire, the stash,
// the forge, the garden, the trophy wall (with the trophies hung on it) and the beds (recruited companions rest here).
{
const X = (n) => `interior/extra/${n}`, FIRE = 0xff8a3a;
RR.interiors.camp = {
  get name() { return RR.Camp?.built('clear') ? 'Your Camp' : 'The Old Ruin'; },
  get exitTo() { const s = RR.Camp.site(), o = RR.regionOrigin('hollowmere'); return { region: 'hollowmere', tx: s.tx - o.tx, ty: s.ty - o.ty + 1 }; },
  light: { darkness: 0.82, color: 0x07060c },
  get npcs() {
    if (!RR.Camp?.built('beds')) return [];
    const C = RR.ns('companions', {}), spots = [{ tx: 15, ty: 9.5 }, { tx: 18, ty: 9.5 }, { tx: 21, ty: 9.5 }];
    return Object.entries(RR.COMPANIONS || {}).filter(([id]) => C.recruited?.[id] && C.active !== id).map(([id, d], i) => d.npc && spots[i] && { id: d.npc, ...spots[i] }).filter(Boolean);
  },
  get props() {
    const C = RR.Camp, b = (id) => C?.built(id), out = [];
    // the planning desk is always there
    out.push({ key: 'interior/desk', tx: 20.5, ty: 12, solid: true, w: 2, sh: 10, label: 'Plan the camp', onUse: () => RR.openScreen('Camp') });
    out.push({ key: 'interior/candle', tx: 20, ty: 12, lift: 14, z: 3, light: { radius: 36, color: 0xffb060, intensity: 0.8, flicker: 'fire', oy: 8 } });
    if (!b('clear')) {
      [[4, 5, 'rubble'], [8, 9, 'rubble_b'], [13, 6, 'rubble'], [16, 11, 'rubble_b'], [11, 11, 'rubble'], [19, 5, 'rubble_b'], [5, 10, 'rubble_b']].forEach(([tx, ty, k]) => out.push({ key: `camp/${k}`, tx, ty, solid: true, sh: 6 }));
      out.push({ tx: 12, ty: 1, light: { radius: 40, color: 0x7088c8, intensity: 0.5, oy: -4 } }); // moonlight through the broken roof
      return out;
    }
    out.push({ key: 'camp/fire_ring', tx: 11.5, ty: 8, flat: true });
    out.push({ key: 'interior/fire', tx: 11.5, ty: 7.8, z: 1, label: 'Rest by the fire', onUse: (s) => C.rest(s), light: { radius: 90, color: FIRE, intensity: 1, flicker: 'fire', oy: 4 } });
    out.push({ key: X('log_pile'), tx: 9, ty: 7 }, { key: 'interior/stool', tx: 14, ty: 8 });
    if (b('stash')) out.push({ key: X('strongbox'), tx: 3, ty: 4, solid: true, label: 'Open the stash', onUse: () => RR.openScreen('Stash') });
    if (b('forge')) {
      out.push({ key: 'interior/forge', tx: 19.5, ty: 4, solid: true, w: 2, sh: 12, label: 'Use the forge', onUse: () => RR.openScreen('Crafting', { station: 'forge' }), light: { radius: 60, color: FIRE, intensity: 0.9, flicker: 'fire', oy: 10 } });
      out.push({ key: 'interior/anvil', tx: 17, ty: 5, solid: true }, { key: 'interior/weapon_rack', tx: 22, ty: 4, solid: true, w: 2, sh: 10 });
    }
    if (b('garden')) out.push({ key: 'camp/garden', tx: 4.5, ty: 12, flat: true, label: () => (C.gardenReady() ? 'Harvest the herbs' : 'The herbs are growing'), onUse: () => C.harvest() });
    if (b('trophies')) {
      out.push({ key: 'camp/trophy_wall', tx: 11.5, ty: 2.6, flat: true, label: 'Hang your trophies', onUse: (s) => { if (C.hangTrophies()) C.dirty = true; } });
      Object.keys(RR.CAMP_TROPHIES).forEach((id, i) => { if (C.S().trophies[id]) out.push({ key: `items/trophies/${id}`, tx: 10 + i * 1.15, ty: 2.4, flat: true, lift: 2 }); });
    }
    if (b('beds')) [[15, 11], [18, 11], [21.5, 9]].forEach(([tx, ty], i) => out.push({ key: i ? 'interior/cot' : 'interior/bed', tx, ty, solid: true, sh: 10, ...(i ? {} : { label: 'Sleep until morning', onUse: (s) => C.sleep(s) }) }));
    out.push({ key: 'interior/banner', tx: 6, ty: 2, flat: true }, { key: 'interior/banner', tx: 17, ty: 2, flat: true });
    return out;
  },
  map: `
nnnnnnnnnnnnnnnnnnnnnnnnn
nnnnnnnnnnnnnnnnnnnnnnnnn
nnnnnnnnnnnnnnnnnnnnnnnnn
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nllllllllllllllllllllllln
nnnnnnnnnnnnpnnnnnnnnnnnn
`,
};
}
