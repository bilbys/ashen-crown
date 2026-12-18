// Reeve's Hall: Hollowmere's stone council hall. A red runner leads from the door to the council table, under the
// great map of the realm; a hearth warms the west end and the clerk's corner keeps the tithes and petitions.
// Legend and def format: src/world/doors.js. Extra props: tools/make-interior-art-extra.js (assets/interior/extra/).
{
const FIRE = 0xff8a3a, CANDLE = 0xffb060, MOON = 0x7088c8;
const X = (n) => `interior/extra/${n}`;
const candelabra = (tx, ty) => ({ key: X('candelabra'), tx, ty, solid: true, sh: 6, light: { radius: 52, color: CANDLE, intensity: 0.85, flicker: 'fire', oy: 22 } });
const pillar = (tx, ty) => ({ key: 'interior/post', tx, ty, solid: true, sh: 6 });
Object.assign(RR.ANIM_FPS, { [X('candelabra')]: 7 });
RR.interiors.town_hall = {
  name: "Reeve's Hall",
  exitTo: { region: 'hollowmere', tx: 40, ty: 14 },
  light: { darkness: 0.8, color: 0x07060c },
  npcs: [{ id: 'reeve', tx: 12.5, ty: 5.2 }],
  props: [
    // the west hearth
    { key: 'interior/hearth', tx: 3, ty: 3, z: -16, solid: true, w: 3, sh: 10 },
    { key: 'interior/fire', tx: 3, ty: 3, z: -8, light: { radius: 84, color: FIRE, intensity: 1, flicker: 'fire', oy: 4 } },
    { key: 'interior/rug_round', tx: 3.5, ty: 6, flat: true },
    { key: 'interior/chair', tx: 2, ty: 6 }, { key: 'interior/chair', tx: 5, ty: 6, flip: true },
    { key: X('log_pile'), tx: 1.5, ty: 9, solid: true, w: 2, sh: 8 },
    // the council: the realm on the wall, the Reeve's seat at the head of the table
    { key: X('wall_map'), tx: 12.5, ty: 2, flat: true, label: 'Study the map', notes: [
      'A red thread runs from Hollowmere to Blackspire. Someone has pinned a note to the Keep: "Sealed. The Sigil of the Crown, and nothing else."',
      'Duskhold Cathedral is circled twice in charcoal. Beside it: "The Ash Knight keeps the Sigil. Nobody who went to ask came back."',
      'The Sunken Coast is marked with a single lamp, crossed out. Under it, smaller: "Wick still keeps it lit. Somehow."',
    ] },
    { key: X('banner_crown'), tx: 9, ty: 2, flat: true }, { key: X('banner_crown'), tx: 16, ty: 2, flat: true },
    { key: 'interior/banner', tx: 6, ty: 2, flat: true }, { key: 'interior/banner', tx: 19, ty: 2, flat: true },
    { key: X('council_chair'), tx: 12.5, ty: 5, z: -10 },
    { key: 'interior/war_table', tx: 12.5, ty: 7, solid: true, w: 4, sh: 16 },
    { key: 'interior/chair', tx: 9, ty: 7 }, { key: 'interior/chair', tx: 16, ty: 7, flip: true },
    { key: 'interior/chair', tx: 11, ty: 8 }, { key: 'interior/chair', tx: 14, ty: 8, flip: true },
    { key: 'interior/candle', tx: 11, ty: 7, lift: 22, z: 3, light: { radius: 30, color: CANDLE, intensity: 0.7, flicker: 'fire', oy: 8 } },
    candelabra(8, 4), candelabra(17, 4), candelabra(8, 10), candelabra(17, 10),
    // the hall's pillars and the guard at the door
    pillar(5, 9), pillar(20, 9), pillar(5, 13), pillar(20, 13),
    // petitioners wait their turn on benches either side of the runner
    { key: 'interior/bench', tx: 8.5, ty: 12, solid: true, w: 2, sh: 6 }, { key: 'interior/bench', tx: 16.5, ty: 12, solid: true, w: 2, sh: 6 },
    { key: 'interior/bench', tx: 8.5, ty: 14, solid: true, w: 2, sh: 6 }, { key: 'interior/bench', tx: 17.5, ty: 14, solid: true, w: 2, sh: 6 },
    { key: 'interior/rug_round', tx: 21.5, ty: 12, flat: true }, { key: 'interior/chair', tx: 21, ty: 12 }, { key: 'interior/chair', tx: 23, ty: 11, flip: true },
    { key: X('armor_stand'), tx: 10, ty: 14, solid: true, sh: 6 }, { key: X('armor_stand'), tx: 15, ty: 14, solid: true, sh: 6, flip: true },
    { key: X('bounty_board'), tx: 2.5, ty: 10.5, label: 'Bounty board', onUse: () => RR.openScreen('Bounties') },
    { key: 'interior/notice_board', tx: 2.5, ty: 13, label: 'Read the petitions', notes: [
      'Petition: the Weeping Fen has crept another field closer. The Marrow family asks for drainage, or a boat.',
      'Petition: something knocks under the graveyard at night. Sexton Hale says it is only the frost. Hale is lying.',
      'Edict of Reeve Aldric: any soul who brings back the Sigil of the Crown shall dine in this hall for life.',
      'Petition (unsigned): the old lighthouse is burning green again. Please make it stop.',
    ] },
    // the clerk's corner: tithes and paperwork
    { key: 'interior/bookshelf', tx: 21.5, ty: 3, solid: true, w: 2, sh: 12 },
    { key: 'interior/bookshelf', tx: 23.5, ty: 3, solid: true, w: 2, sh: 12 },
    { key: 'interior/desk', tx: 22.5, ty: 6, solid: true, w: 2, sh: 10 },
    { key: X('scroll_pile'), tx: 23, ty: 6, lift: 12, z: 3 },
    { key: 'interior/candle', tx: 21.5, ty: 6, lift: 14, z: 3, light: { radius: 36, color: CANDLE, intensity: 0.8, flicker: 'fire', oy: 8 } },
    { key: 'interior/chair', tx: 22, ty: 7 },
    { key: X('strongbox'), tx: 24, ty: 8, solid: true },
    { key: X('scroll_pile'), tx: 21, ty: 10 },
    { key: 'interior/crate', tx: 24, ty: 14, solid: true }, { key: X('scroll_pile'), tx: 24, ty: 13 },
    { key: X('cobweb'), tx: 24, ty: 3, flat: true, flip: true, alpha: 0.7 },
    // cold light through the tall windows
    ...[4, 21].map((tx) => ({ tx, ty: 1, light: { radius: 26, color: MOON, intensity: 0.45, oy: -4 } })),
  ],
  map: `
nnnnnnnnnnnnnnnnnnnnnnnnnn
nnnn)nnnnnnnnnnnnnnnn)nnnn
nnnnnnnnnnnnnnnnnnnnnnnnnn
nlllllllllllllllllllllllln
nlllllllllllllllllllllllln
nlllllllllllllllllllllllln
nlllllllllllllllllllllllln
nlllllllllllllllllllllllln
nlllllllllllllllllllllllln
nlllllllllllooolllllllllln
nlllllllllllooolllllllllln
nlllllllllllooolllllllllln
nlllllllllllooolllllllllln
nlllllllllllooolllllllllln
nlllllllllllooolllllllllln
nnnnnnnnnnnnnpnnnnnnnnnnnn
`,
};
}
