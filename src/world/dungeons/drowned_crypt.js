// The Drowned Crypt: flooded tombs under the Weeping Fen. Bone Colossus (X) guards Soulthirst (L).
// Legend: & wall, @ floor, ; flooded floor, ~ deep water, ? pillar, t torch, % brazier, < exit stairs.
// Secrets: a cracked wall (Q) west of the colossus hall hides the Flooded Ossuary; a fake wall (G) in the
// north-east hall hides the Drowned Reliquary.
// Enemies/chests use the normal map characters; the tile under them becomes crypt floor automatically.
RR.dungeons.drowned_crypt = {
  name: 'The Drowned Crypt',
  ambient: 'spore',
  weather: 'fog',
  darkness: 0.88,
  tier: 2,
  packs: { chance: 0.5, max: 3, lone: 3.5 }, // foes in groups (RR.Packs.planFor)
  secrets: [
    { id: 'flooded_ossuary', name: 'Flooded Ossuary', tx: 4, ty: 25, loot: ['fenwarden_helm'], gold: 60 },
    { id: 'drowned_reliquary', name: 'Drowned Reliquary', tx: 41, ty: 5, loot: ['fenwarden_boots'], gold: 45 },
  ],
  decor: [ // the colossus hall: its own bones in the wall, and the great drain it guards
    { key: 'dungeon/props/seal_drowned', tx: 21, ty: 25.5, flat: true },
    { key: 'dungeon/props/colossus_ribs', tx: 14, ty: 21 },
    { key: 'dungeon/props/colossus_skull', tx: 26, ty: 21, light: { radius: 44, color: 0x40e0c8, intensity: 0.7, flicker: 'magic', oy: -18 } },
    { key: 'dungeon/props/bone_heap', tx: 9.5, ty: 28, flat: true },
    { key: 'dungeon/props/bone_heap', tx: 31, ty: 28, flat: true },
  ],
  // key: 'crypt_key',   // uncomment to lock the door until the player carries this item
  exit: { region: 'weeping_fen' }, // next to the region's D door (read at runtime)
  map: `
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&t&&<&&t&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&@@@@@@@@@@@&&&&&&&&&&&t&&&t&&&&&&&&&
&&&&&&&&@?@@@@@@@?@&&&&&&&@?@@@@@@@@@?@&&&&&
&&%@@@@&@@@k@@@@@@@&&&&&&&@@@@@@@W@@@@@&@@%&
&&@@@@@&@@@@@@@k@@@&&&&&&&@@@z@@@@@@u@@G@!@&
&&@@@@@&@?@@@@@@@?@&&&&&&&@@@@@@@k@@@@@&@@@&
&&@@z@@&@@@@@@@@@@@&&&&&&&@@@@@@@@@@@@@&&&&&
&&@W@@@&&&&&;;;&&&&&&&&&&&@?@@@@@@@@@?@&&&&&
&&@@@@@&&&&&;@;&&&&&&&&&&&&&&&&@@&&&&&&&&&&&
&&&&@&&&&&&&;;;&&&&&&&&&&&&&&&&@@&&&&&&&&&&&
&&&&@&&&&&&&;;;&&&&&t&&&&&t&&&&@@&&&&&&t&&&&
&&&@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@&&&
&&&;;;~~~~;;?;;?;;;;;;u;?;;z;;;;;;;?;;?;;&&&
&&&;;g~~~~;;;;g;;;;;;;;;;;;;~~~~~;;;;;u;;&&&
&&&;;;~~~~;;;;;;;~~~~;;;;;;;~~~~~;g;;;;;;&&&
&&&;;;;;;;;;?;;?;~~~~;;;?;;;~~~~~;;?;;?;;&&&
&&&;;;;;;;;;;;;;;~~~~;;;;;;;;;;;;;;;;;;;;&&&
&&&&&&&&&&&&&&&&&&&t;;;;t&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&;u;;&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&;;;;&&&&&&&&&&&&&&&&&&&&
&&&&&&&%@@@@@@@@@@@@@@@@@@@@@@@@@@@%&&&&&&&&
&&&&&&&@@@@@@@@@?@@@@@@@@@?@@@@@@@@@&&t&&&t&
&&&&&&&@@@?@@@@@@@@@@@@@@@@@@@@@?@@@&&@@@@@&
&&&@@@&@@@@@@@@@@@@@@@@@@@@@@@@@@@@@&&@@@@@&
&&&@!@Q@@@@@@@@@@@;;;X;;;;@@@@@@@@@@@@@@@L@&
&&&@@@&@@@@@@@@@@@;;;;;;;;@@@@@@@@@@&&@@@@@&
&&&&&&&@@@?@@@@@@@@@@@@@@@@@@@@@?@@@&&@@@@@&
&&&&&&&@@@@@@@@@?@@@@@@@@@?@@@@@@@@@&&%&&&%&
&&&&&&&%@@@@@@@@@@@@@@@@@@@@@@@@@@@%&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
`,
};
