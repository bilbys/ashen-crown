// Blackspire: blighted highland north east of Frostfang, the seat of Corrupted Isildur.
// Blackspire Keep (D) is sealed until the player carries the Sigil of the Crown (see src/world/dungeons/blackspire_keep.js).
// Secret: a cracked wall in the Chapel of Ash hides a reliquary.
// Each character is one 16x16 tile; legend in src/world/tiles.js (+ team files). Size must stay 48x32.
RR.regions.blackspire = {
  name: 'Blackspire',
  tier: 4,
  ambient: 'ember',
  weather: 'storm',
  darkness: 0.1,
  places: [
    { id: 'blackspire_keep', name: 'Blackspire Keep', tx: 36, ty: 9, r: 7 },
    { id: 'kingsroad', name: 'The Kingsroad', tx: 18, ty: 18, r: 4 },
    { id: 'blightmere', name: 'Blightmere', tx: 12, ty: 6, r: 5 },
    { id: 'gallows_wood', name: 'Gallows Wood', tx: 8, ty: 24, r: 6 },
    { id: 'chapel_of_ash', name: 'Chapel of Ash', tx: 35, ty: 22, r: 5 },
  ],
  secrets: [
    { id: 'chapel_reliquary', kind: 'cracked', name: 'Reliquary of Ash', tx: 41, ty: 22, loot: 'hollow_king_gloves', gold: 120 },
  ],
  decor: [
    { key: 'props/keep_gate', tx: 36, ty: 9, light: { radius: 70, color: 0xc03030, intensity: 0.8, flicker: 'magic', oy: -44 } },
  ],
  map: `
TTTRRTRRRRTRRRRTRTTRRRRRRRRTTTTTRRTRRRTRRRRRTTRR
RR//R/aaRR//bxRT///T///R///RFRFRFRFRFRFRFRFRFRxR
Rxxx/a/////x/ab//b/xxa/aa//FFFFFFFFFFFFFFFFFFF/T
R//x////aaxxa///////xa///x/FFFFFFFFFFFFFFFFFFFTR
R////bx//xwwwwwwx///////xx/FFFFFFFFFFFFFFFFFFF/R
T/////b///wwwwwwz/////x////FFFFFFFFFFFFFFFFFFFRR
R/x/bwwwa/wwwwwwx/aba//x///FFFFFFFFFFFFFFFFFFFRR
R////www/ab/wwwwx//x/////bbFFFFFFFFFFFFFFFFFFFRR
Rb/x//x//z//wwww//////////xFFFFFFFFFFFFFFFFFFF/R
RR////x//////////xa/b//b/b/FFFFFFFFFDFFFFFFFFFaT
Tbx/xa////x/a/zb//abx/xxxx/FFFccctcccccctcccFF/R
RR//////b////a///a/x/a///x////ccccccccccccccx/xR
Tab/b/aay////////////================cccccccxbRT
TT//ab//x//////xa/a/b================ax/abb//x/T
////b///b//x//j/xb///==x////u////abb//x///y/x/RT
=======================a///x//u/xba/x/ax/xxx///R
=======================///b////x///a/ba/ux//x/aR
/////b////xx/////cccc////xxxa/////////ax/x/a//TR
RR//////a////a///cBcc/xx/x/xb///x//b///a////b/aR
Tax//b////bxx////cccc/a///////a#########//a////R
T////b/b////xx/////x///////x///#_U_____#//////xT
RR//T/x/T/xjx/x///x/xx/a///b/b/#_>>_>>q####x//RR
RT///xj/b///T/x//b///a/////////__>>_>>_Q_!#//b/R
R/b/x/T/a/b//x//ax////bba/Ub///#____q__####////R
T/aT//x//aT//aaxx/xUb/abbbb////#___%___#///bb/aR
R/////aT/j///bx//b/xx/b/bx/bx//#########/ab/j/xR
RT///T/a////bT/////b//b//bbb////axxb//x/////b/RT
RbT/b////T//x///xx///b/U/a//a/bxx////b//xx//b/bT
T//xZa/////T//xa//bxbbb/xx/ba/ba/////ab/xx///b/R
RTx////////a/x//////bk//bN//bx///x/////////////R
RxR///RRxa/R///b//Tba/T//Ra////Ra/R/xxT//R//bRRT
TRRRTTRRRRRRRRRRRTRRRTRRRRTRRRRRRRRTRRRRTRRRTRRT
`,
};
