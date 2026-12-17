// The Hollow Throne (ACT4 team): the secret under the Ashen Throne, New Game+ only. The way in is src/world/act4_throne.js.
// Route: vestibule with a bonfire (bottom) -> the long hall of kneeling kings -> the throne room, one open floor.
// Legend: & wall, @ floor, : carpet, t torch, % brazier, B bonfire, < exit stairs, Ω the Crownless King.
RR.LEGEND['Ω'] = { tile: 'crypt_floor', spawn: 'crownless_king' };
// It borrows the wall and floor sheets of Blackspire Keep until assets/dungeon/hollow_throne/{walls,floor}.png exist.
['walls', 'floor', 'pillar'].forEach((n) => {
  const own = `dungeon/hollow_throne/${n}`, keep = `dungeon/blackspire_keep/${n}`;
  if (RR.ASSETS && !RR.ASSETS[own] && RR.ASSETS[keep]) RR.ASSETS[own] = RR.ASSETS[keep];
});
RR.dungeons.hollow_throne = {
  name: 'The Hollow Throne',
  tier: 4,
  ambient: 'ash',
  darkness: 0.74,
  grade: { gain: [0.96, 0.95, 1.08], sat: 0.5 },
  exit: { region: 'blackspire' },
  decor: [
    { key: 'act4/hollow_throne', tx: 21.5, ty: 6, light: { radius: 84, color: 0xf0d890, intensity: 0.8, flicker: 'magic', oy: -34 } },
    ...[18, 25].flatMap((tx) => [24, 27, 30].map((ty) => ({ key: 'act4/kneeling_king', tx, ty }))),
  ],
  // Words on the kneeling kings (read with E; placed by src/world/act4_throne.js).
  inscriptions: [
    { tx: 18, ty: 30, text: 'We were cold, and he was bright.' },
    { tx: 25, ty: 30, text: 'We were lost, and he went first.' },
    { tx: 18, ty: 27, text: 'We were many, and he was one.' },
    { tx: 25, ty: 27, text: 'We were safe, and he was still bright.' },
    { tx: 18, ty: 24, text: 'We asked him what it was worth.' },
    { tx: 25, ty: 24, text: 'He did not know what we meant.' },
  ],
  map: `
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&t&&&&&t&&&&&&&&&&t&&&&&t&&&&&&&&&&
&&&&&&%@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@%&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@:Ω::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&@@@@@@@@@@@@@@::::@@@@@@@@@@@@@@&&&&&&
&&&&&&%@@@@@@@@@@@@@::::@@@@@@@@@@@@@%&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&t@@::::@@t&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&t@@::::@@t&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&@@::::@@&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&@@@@@@::::@@@@@@&&&&&&&&&&&&&&
&&&&&&&&&&&&&&@@@@@@::::@@@@@@&&&&&&&&&&&&&&
&&&&&&&&&&&&&&@@@@@@::::@@@@@@&&&&&&&&&&&&&&
&&&&&&&&&&&&&&@@@B@@::::@@@@@@&&&&&&&&&&&&&&
&&&&&&&&&&&&&&@@@@@@::::@@@@@@&&&&&&&&&&&&&&
&&&&&&&&&&&&&&@@@@@@::::@@@@@@&&&&&&&&&&&&&&
&&&&&&&&&&&&&&@@@@@@::::@@@@@@&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&t<<t&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
`,
};
