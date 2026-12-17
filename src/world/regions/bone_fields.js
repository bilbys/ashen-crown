// Bone Fields: storm-lashed battlefield. Duskhold Cathedral door (D) north east, Grave Oath altar (L) in the graveyard.
// Each character is one 16x16 tile; legend in src/world/tiles.js. Size must stay 48x32.
RR.regions.bone_fields = {
  name: 'Bone Fields',
  ambient: 'storm',
  tier: 3,
  places: [
    { id: 'duskhold_gate', name: 'Duskhold Cathedral', tx: 38, ty: 8, r: 7 },
    { id: 'oath_cemetery', name: 'Grave Oath Cemetery', tx: 12, ty: 22, r: 6 },
    { id: 'ashen_camp', name: 'Ashen Camp', tx: 6, ty: 12, r: 4 },
    { id: 'field_of_spears', name: 'Field of Spears', tx: 36, ty: 24, r: 6 },
  ],
  secrets: [
    { id: 'mausoleum', kind: 'cracked', name: 'Sealed Mausoleum', tx: 26, ty: 25, loot: 'bonewright_helm', gold: 80 },
  ],
  weather: 'storm',
  map: `
RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR
RxxRRRRRRRRRRRRRxRRRRRbRbRRxRRRxxxxxxxxxxxxxxxxR
RxxxRbxxxxxxxxxRxxxRxxxbbRxxRxRx#############xxR
RxxRxxxxxxxxxxxxxxbxxxxbxbbbxxbx#^^^^^^^^^^^#xxR
RRRxxxbxxxxxxRxxxxxxxxxxxxxxxbxx#^^^^^^^^^^^#xxR
RxxxxxxxxxxxxxxxxxxxbxxbxxxRxxxx#^^^^^^^^^^^xxxR
RRRxxRxxkxxxxxxRxxxxRbbxxxxxbxxx#^^^^^^^^^^^#xxR
RRxxxbbxxxxxxxxxxxxxxbxxxxxxbxxx#^^^^^^^^^^^#xxR
RxRxRxxxxbxxxRxxxxxxkxxxxxxxxxxx#x####D####x#xxR
RxxxxxxxxxxxxxxxxxxbRxxxxxxbxxxxxxxxtxxxtxxxxxxR
RRxxbxxxxxxxxxqxxxxbxbRbxxxbxbxx==q====xRxqxxRxR
RRxxxxxxxxxxxxxxxbxxxxbbbxxxxxxx======xxRxxxbxRR
RRRbxcBcxxxxxxxxxxxxxbxxxbxxxxxx=xxkxxxxxqxxxxRR
RRxxxcccxxxxxxxx=================xxxxxxxxbxxxRRR
xbbxbxxbxbRxxxxx=================xxxxxxxxxxxxxxR
=================xxxxxxxxRxxbxxxxRxxxbbbxxxbxxbR
=================xxxxxxxxxxxbxxbxxbbxxxxxxxxxxRR
xxxxxxxxxxxx=xxxxRxxxxxxRRxxxxxxxxxxbxxRxxxxbxRR
RRxxxxxxxxxx=RxxxxxxxxxxxxkxxbxbxxxxxxxxxxxxxRRR
RRxRRRRRRRRR=RRRRRRRRRRxxxxxRxbxxxxxRxxxxxxxxxxR
RRxRxxxxxx%ccc%xxxxxxxRxxxxxxxxxbRxbxbxRxbxxxxRR
RRxRx+x+x+ccLcc+x+x+xxRxxbbxxxxxbxxqxxkxxxxxxxRR
RxxRxxxxxxcccccxxkxxxxRxbxxbxxxxRbbx$xxbRxxbxxRR
RxRRx+x+x+xx=xx+x+x+xxxxxxxxxxxxRbxxxqxxxxbbbxRR
RRRRxxxkxxxx=xxxxxxxxxxx#####xxxxRbxxbbRxbxxxxRR
RxRRx+x+x+xx=xx+x+x+xxxx#_!_#xxxxbxxRbxxxxbxxbRR
RxRRxxxxxNxx=xxxxxxkxxRx#___#xxxxxbxxxxbxbbbxxRR
RRxRx+x+x+xx=xx+x+x+xxRx##Q##kbxxxRxbxRxxbxxkxRR
RxxRxxqxxxxx=xxxkxxxxxRRRxxbxbxxxxxxxxxbxxxxxRxR
RRxRRRRRRRxxxxxRRRRRRRRRRxxxRxbxxxxxRxxxxxxbxxRR
RxRxxRxxRRRRRxRxxxRRbRRRRRRRRRxRRRRRbRRRRRRRxRbR
RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR
`,
};
