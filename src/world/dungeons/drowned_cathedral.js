// The Drowned Cathedral (DROWNED). Map characters: src/world/regions/drowned_city.js.
// Its mechanic is the tide: three kinds of bell set the water low, middle or high (src/world/drowned_tide.js).
// The way: Narthex (<, middle bell) -> Nave (low bell in the west, high bell in the east)
//   low water     the pit in the west wall is dry  -> Undercroft, first Voice, a high bell; its raft floats you back out
//   middle water  shallows and raft both hold      -> Baptistery in the north-west, second Voice
//   high water    the east raft floats             -> Gallery, third Voice -> Choir loft -> the Sanctuary (bonfire)
// The Sanctuary's lever opens the shortcut to the Nave. Three Voices open the Queen's gate. Ninthbell's altar stands behind her.
// Secrets: a thin wall (G) south of the Undercroft, a cracked one (Q) in the loft. The Gallery chest is reached at low water.
// Nobody can be trapped: every bell stands on ground that is dry at every level, and from every place at every level there is
// a way both to the door and to the Queen (proved by flood fill over all water levels; keep it so when you edit the map).
RR.dungeons.drowned_cathedral = {
  name: 'The Drowned Cathedral',
  tier: 4,
  packs: { chance: 0.5, max: 3, lone: 3.5, job: 'net_caster' }, // foes in groups (RR.Packs.planFor)
  ambient: 'spore',
  darkness: 0.7,
  grade: { gain: [0.86, 1, 1.06], sat: 0.86 },
  windows: true,
  exit: { region: 'drowned_city' },
  secrets: [
    { id: 'dr_bishops_boots', name: "The Bishop's Cell", tx: 5, ty: 40, loot: ['undertow_boots'], gold: 120 },
    { id: 'dr_choir_fund', name: 'The Choir Fund', tx: 38, ty: 12, loot: ['potion_soul', 'rune_stone'], gold: 320 },
  ],
  decor: [
    { key: 'decor/drowned_city/drowned_saint', tx: 20, ty: 26, light: { radius: 34, color: 0x40e0c8, intensity: 0.6, flicker: 'magic', oy: -28 } },
    { key: 'decor/drowned_city/drowned_saint', tx: 27, ty: 26, light: { radius: 34, color: 0x40e0c8, intensity: 0.6, flicker: 'magic', oy: -28 } },
    { key: 'decor/drowned_city/drowned_saint', tx: 20, ty: 3, light: { radius: 40, color: 0x40e0c8, intensity: 0.7, flicker: 'magic', oy: -28 } },
    { key: 'decor/drowned_city/drowned_saint', tx: 28, ty: 3, light: { radius: 40, color: 0x40e0c8, intensity: 0.7, flicker: 'magic', oy: -28 } },
    { key: 'decor/drowned_city/kelp', tx: 3, ty: 36, flat: true }, { key: 'decor/drowned_city/kelp', tx: 38, ty: 17, flat: true }, { key: 'decor/drowned_city/kelp', tx: 10, ty: 18, flat: true },
    { key: 'decor/drowned_city/flotsam', tx: 7, ty: 25, flat: true }, { key: 'decor/drowned_city/flotsam', tx: 33, ty: 11, flat: true },
  ],
  map: `
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&;;@@@@@@@@@Э@@@@@@@@;;&&&&&&&&&&&&&
&&&&&&&&&&&&&;;@@@@@@@@@@@@@@@@@@;;&&&&&&&&&&&&&
&&&&&&&&&&&&&@@@?@@@@@@@@@@@@@@?@@@&&&&&&&&&&&&&
&&&&&&&&&&&&&@@@@@@@@@@@Я@@@@@@@@@@&&&&&&&&&&&&&
&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&&&&&&&&
&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&&&&&&&&
&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&&&&&&&&
&&&&&&&&&&&&&;;;?@@@@@@@@@@@@@@?;;;&&&&&&&&&&&&&
&&&&&&&&&&&&&;;;@@@@@@@@@@@@@@@@;;;&&@@@&&&&&&&&
&&&&&&&&&&&&&;;;@@@@@@@@@@@@@@@@;;;&&@@@&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&ЩЩЩЩ&&&&&&&&&&&@@@&&&&&&&&
&&&&&&&&&&&&&&&&&&&&t&@@@@&t&&&&&&&&&&Q&&&&&&&&&
&&&&&@@@@@@В@@@@@@&@@@::::@@@&@@@@@@@@@@@@@@@@&&
&&&&&@@Ч@@@@@@@@C@&@@@::::@@@&@@?@@@@@@@К@@@@@&&
&&&&&@@@;;;;;;@@@@&@B@::::@@@@@@@;;;;;;;;;;@@@&&
&&&&&@@@;;?;;;@@@@&@@@::::@@@@@@@;;;?;;?;;;@@@&&
&&&&&@@@;;;;;;@@@@&@@@::::@@@&@@@;;;;;;;;;;@@@&&
&&&&&@К@@@@@@@@К@@&@@@::::Ы@@&@@@@@М@@@@@@@@?@&&
&&&&&@@@@@@@@@@@@@&@@@::::@@@&@@@@@@@@@@@@@@@@&&
&&&&&&&&&&&&&&ЛЛ&&&&&&@@@@&&&&&&&&&&&&&&&@@&&&&&
&&&&&&&&&&&&&&ПП&&&&&&ЬЬЬЬ&&&&&&&&&&&&&&&@@&&&&&
&&&&&&&&&&&&&&ЛЛ&t&&&&@@@@&&&&t&&&&&&&&&&@@&&&&&
&&;;;;;;;&&&@@@@@@@@@@::::@@@@@@@@@@&&&@@@@@@@&&
&&;Ш;;Ч;;&&&@@@@@@@@@@::::@@@@@@@@@@&&&@Д@@@Ш@&&
&&;@@@@@;&&&@@@В@@@@@@::::@@К@@@@@@@&&&@@@@@@@&&
&&;@@@@@;&&&@@>@?@@@?@::::@?@@@?@>@@&&&@@К@@@@&&
&&;@@В@@;&&&;;@@@@@@@@::::@@@@@@@@;;&&&@@@@@@@&&
&&;@@@@@;ЖЖЖ;;@@@@>@@@::::@@@>@@@@;;ФФФ@@@@@В@&&
&&;@@@@@;ЖЖЖ@@@@@@@@@@::::@@@@@@@@;;ФФФ@@ЖЖЖ@@&&
&&;@@?@@;&&&@@@@@@>@@@::::@@@>@@@@@@&&&@@ЖCЖ@@&&
&&;@@@@М;&&&@@@@@@@@@@::::@@@@@@@@@@&&&@@ЖЖЖ@@&&
&&;@К@@@;&&&@@@@?@@@?@::::@?@@@?@@@@&&&@@@@@@@&&
&&;@@@@@;ФФФ@@@@@@@@@@::::@@@@@@@@@@&&&@@@@@@@&&
&&;;;;;;;ФФФ@@Д@@@@В@@::::@@@@В@@Ш@@&&&@@@@Ч@@&&
&&;;;;;;;&&&@@@@@@@@@@::::@@@@@@@@@@&&&@@@@@@@&&
&&&&&G&&&&&&&&&&&&&&&&@@@@&&&&&&&&&&&&&&&&&&&&&&
&&&&@@@&&&&&&&&&&&&&&&@@@@&&&&&&&&&&&&&&&&&&&&&&
&&&&@@@&&&&&&&&&&&&@@@@@@@@@@&&&&&&&&&&&&&&&&&&&
&&&&@@@&&&&&&&&&&&&@?@@@@@@@@&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&@@@@@@@Ц@@&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&@@@@@@@@@@&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&@?@@@@@@?@&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&@@@@<@@@@@&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
`,
};
