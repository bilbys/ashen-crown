// Weeping Fen: foggy poison swamp. The boardwalk leads to the Drowned Crypt (D) in the south east.
// Each character is one 16x16 tile; legend in src/world/tiles.js. Size must stay 48x32.
RR.regions.weeping_fen = {
  name: 'Weeping Fen',
  ambient: 'spore',
  tier: 2,
  places: [
    { id: 'drowned_crypt_gate', name: 'The Drowned Crypt', tx: 36, ty: 23, r: 6 },
    { id: 'mirewatch', name: 'Mirewatch', tx: 27, ty: 5, r: 4 },
    { id: 'sorrowpool', name: 'The Sorrowpool', tx: 9, ty: 9, r: 6 },
    { id: 'black_reach', name: 'Black Reach', tx: 36, ty: 8, r: 6 },
  ],
  secrets: [
    { id: 'drowned_isle', kind: 'fake', name: 'The Drowned Isle', tx: 8, ty: 9, loot: 'fenwarden_gloves', gold: 40 },
  ],
  weather: 'fog',
  darkness: 0.08,
  map: `
TTTTTTTTTTTTTTTTTTTTTTm==mTTTTTTTTTTTTTTTTTTTTTT
TTmTTTTrTTT.TmTTmmTTmTm==mTm.TmTTTTmmTmmTTmmmTTT
TTmmmmTmmmmTmmrrmrmTTmm==mTTmm.TT.mTmmmTmmmmmTTT
TTTTmTmmmrrT.mrmmmrmrrm==mm.mmmmmTmrmmmmmmrrmTTT
TTmrrmmrmmrrrmmmmmTmmmm==rcBcmrmmmmmmmmrmmTmgmmT
Tmmmmmmmmrmmrmmmmmmrmmm==mcccmTmwwwwwwwwwmmmmTTT
TTmmrmwwwwwww.mmmmmm=====mTmmmmwwwwwwwwwwwrmmmTT
TTmmwwwwwwwwwwwmrmmm==mmmmm.TmmwwwwwwwwwwwmmmTTT
TTrmwwwmrmwwwwwmmrm.==mmrmrmmmmwwwwwwwwwwwmrmTmT
TTmmwwwm!mwwwwwmmzmm==mmmmm.mmmrwwwwwwwwwmmmmTmT
TT.mwwwrmrwwwwwmmmmr==mmmmmmmm.mmmmmTmmmmmmmmrTT
TTrmwwwwGwwwwwwmTmmm==T.mmrmmrrmmmmmrmT.TmmrmTTT
TTTmmmwwGwwwwmmmrmmm==mmmmmmmmgmmmmmmrm..W..mTTT
TTm.y..rmmrmmmmmrmmr==rmmmrmmmmrmmm.mrm.y...mmmT
mmmmm..mmmmrmTmmrmmm==mm.mmmmmmmrmmmmmm...y.mTTT
======================rmmmrmmmmrmmmmmmm.....mTmT
=================================mrmrmTmmm.mmTTT
mmmmmmmmgmmrmmmmrmmmmmmmmr=======mrmmmmmmmzmmmTT
Tmmrmrmm.mm.mmmmmmmmmmmmmTmmmTm======mmmmmmmmmmT
TmTrurmmmmrmmmmTmmmmTmmmmrmTmm.======mmTmmmmmmmT
TTTmrmmmwwwwwwwwwTmmmrmmmmwwwwwmmmr==mmmmmmm.mTT
TTTmmmwwwwwwwwwwwwwmmmmmmwwwwwwwmmr==mmmmmmmmTmT
TTmmmmwwwwwwwwwwwwwmmmmmmwwwwwwwmrt==mtrmmmmmmmT
TmTmmrwwwwwwwwwwwwwmmmmmmwwwwwwm####D####mmmmmmT
TmTmmmwwwwwwwwwwwwwmmmmrmmwwwwwm#;;;;;;;#mmmmrTT
Tmmrmmwwwwwwwwwwwwwmmmmmmrmmmmmm#;;W;;;;#mmmmmTT
TT.rmmmmwwwwwwwwwmmmu.mmmmmmmm.mm;g;;u;;#mmmmTmT
TTTmmmmmmmmmmrTmmrmmmmm.mmrgrmmm#;;;;;;;#mmmmTTT
TTT.mmzrmmm.mmmmmmmrmmmmmmmTm.mm####c####mmmmTTT
TTmTm.mrmmmTmmmmTTmmTm.TTTmTTmTmmmmmmmmmmmm.TmTT
TTTTTTTrTmmTTTT.TTTrTTTTTTTTTTmTTTTTTTTTTmTTTmTT
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
`,
};
