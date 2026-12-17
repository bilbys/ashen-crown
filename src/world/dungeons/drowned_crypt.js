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
  secrets: [
    { id: 'flooded_ossuary', name: 'Flooded Ossuary', tx: 4, ty: 25, loot: ['fenwarden_helm'], gold: 60 },
    { id: 'drowned_reliquary', name: 'Drowned Reliquary', tx: 41, ty: 5, loot: ['fenwarden_boots'], gold: 45 },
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
