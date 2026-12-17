// Weeping Fen: foggy poison swamp. The boardwalk leads to the Drowned Crypt (D) in the south east.
// Each character is one 16x16 tile; legend in src/world/tiles.js. Size must stay 48x32.
RR.regions.weeping_fen = {
  name: 'Weeping Fen',
  ambient: 'spore',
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
TTrmwwwwwwwwwwwmmrm.==mmrmrmmmmwwwwwwwwwwwmrmTmT
TTmmwwwwwwwwwwwmmzmm==mmmmm.mmmrwwwwwwwwwmmmmTmT
TT.mwwwwwwwwwwwmmmmr==mmmmmmmm.mmmmmTmmmmmmmmrTT
TTrmwwwwwwwwwwwmTmmm==T.mmrmmrrmmmmmrmT.TmmrmTTT
TTTmmmwwwwwwwmmmrmmm==mmmmmmmmgmmmmmmrm..W..mTTT
TTm.y..rmmrmmmmmrmmr==rmmmrmmmmrmmm.mrm.y...mmmT
TmT....mmmmrmTmmrmmm==mm.mmmmmmmrmmmmmm...y.mTTT
TTTmTrmmmmmrmmmzrr.m==rmmmrmmmmrmmmmmmm.....mTmT
TTrmrgmrrTmmmmmmrmmT=============mrmrmTmmm.mmTTT
Tmmmmmmmgmmrmmmmrmmmmmmmmr=======mrmmmmmmmzmmmTT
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
