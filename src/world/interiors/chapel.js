// Chapel of the Last Flame: Mother Ysolde's nave. Secret: the north wall left of the altar is no wall at all (})
// and steps lead down into the old crypt. Legend: src/world/doors.js.
{
const holy = (tx, ty) => ({ key: 'interior/candles', tx, ty, light: { radius: 40, color: 0xffb860, intensity: 0.85, flicker: 'fire', oy: 8 } });
RR.interiors.chapel = {
  name: 'Chapel of the Last Flame',
  exitTo: { region: 'hollowmere', tx: 31, ty: 9 },
  light: { darkness: 0.84, color: 0x07050c },
  npcs: [{ id: 'priest', tx: 13, ty: 12 }],
  props: [
    // nave
    { key: 'interior/altar', tx: 10, ty: 11, solid: true, w: 3, sh: 12, light: { radius: 58, color: 0xffd070, intensity: 0.9, flicker: 'magic', oy: 22 } },
    holy(7, 10), holy(13, 10),
    { key: 'interior/banner', tx: 7, ty: 9 }, { key: 'interior/banner', tx: 13, ty: 9 },
    ...[14, 16, 18, 20].flatMap((ty) => [3, 7, 13, 17].map((tx) => ({ key: 'interior/pew', tx, ty, solid: true, w: 3, sh: 8 }))),
    holy(1, 13), holy(19, 13), holy(1, 21), holy(19, 21),
    { key: 'interior/bones', tx: 2, ty: 10 }, // someone was digging here once
    // coloured light falling through the windows
    ...[[4, 0x8a7aff], [10, 0xffc060], [16, 0xff6a7a]].map(([tx, color]) => ({ tx, ty: 9, light: { radius: 30, color, intensity: 0.55, flicker: 'magic', oy: 2 } })),
    // the crypt below
    { key: 'interior/sarcophagus', tx: 7.5, ty: 4, solid: true, w: 2, sh: 18 },
    { key: 'interior/coffin', tx: 1, ty: 4, solid: true, sh: 24 }, { key: 'interior/coffin', tx: 12, ty: 5, solid: true, sh: 24 },
    { key: 'interior/bones', tx: 5, ty: 6 }, { key: 'interior/bones', tx: 10, ty: 3 },
    { key: 'interior/candle', tx: 9.5, ty: 5, light: { radius: 34, color: 0x5aa0e8, intensity: 0.8, flicker: 'magic', oy: 8 } },
    { key: 'interior/candle', tx: 5, ty: 3, light: { radius: 30, color: 0x5aa0e8, intensity: 0.7, flicker: 'magic', oy: 8 } },
  ],
  map: `
nnnnnnnnnnnnnnnnnnnnn
nnnnnnnnnnnnnnnnnnnnn
nnnnnnnnnnnnnnnnnnnnn
nllllllllllCllnnnnnnn
nllllllllllllnnnnnnnn
nllllllllllllnnnnnnnn
nll{lllllllllnnnnnnnn
nnn}nnnnnnnnnnnnnnnnn
nnn})nnnnn)nnnnn)nnnn
nnn}nnnnnnnnnnnnnnnnn
nllllllllllllllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nllllllllooolllllllln
nnnnnnnnnnpnnnnnnnnnn
`,
};
}
