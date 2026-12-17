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
  decor: [
    // scenery (tools/make-region-tiles.js). Nothing here is solid; `flat` art lies on the ground
    { key: 'decor/bone_fields/ribcage', tx: 41, ty: 19 },
    { key: 'decor/bone_fields/ribcage', tx: 22, ty: 4 },
    { key: 'decor/bone_fields/ribcage', tx: 5, ty: 18 },
    { key: 'decor/bone_fields/rusted_swords', tx: 18, ty: 11 },
    { key: 'decor/bone_fields/rusted_swords', tx: 30, ty: 18 },
    { key: 'decor/bone_fields/rusted_swords', tx: 35, ty: 17 },
    { key: 'decor/bone_fields/rusted_swords', tx: 41, ty: 23 },
    { key: 'decor/bone_fields/rusted_swords', tx: 8, ty: 9 },
    { key: 'decor/bone_fields/war_banner', tx: 29, ty: 10 },
    { key: 'decor/bone_fields/war_banner', tx: 44, ty: 11 },
    { key: 'decor/bone_fields/war_banner', tx: 19, ty: 18 },
    { key: 'decor/bone_fields/war_banner', tx: 3, ty: 13 },
    { key: 'decor/bone_fields/war_cart', tx: 11, ty: 7 },
    { key: 'decor/bone_fields/war_cart', tx: 24, ty: 21 },
    { key: 'decor/bone_fields/spear_row', tx: 32, ty: 21 },
    { key: 'decor/bone_fields/spear_row', tx: 38, ty: 26 },
    { key: 'decor/bone_fields/spear_row', tx: 41, ty: 17 },
    { key: 'decor/bone_fields/spear_row', tx: 22, ty: 12 },
    { key: 'decor/bone_fields/broken_column', tx: 30, ty: 7 },
    { key: 'decor/bone_fields/broken_column', tx: 45, ty: 8 },
    { key: 'decor/bone_fields/broken_column', tx: 15, ty: 13 },
    { key: 'decor/bone_fields/bone_litter', tx: 26, ty: 10, flat: true },
    { key: 'decor/bone_fields/bone_litter', tx: 38, ty: 15, flat: true },
    { key: 'decor/bone_fields/bone_litter', tx: 10, ty: 17, flat: true },
    { key: 'decor/bone_fields/bone_litter', tx: 34, ty: 19, flat: true },
    { key: 'decor/bone_fields/bone_litter', tx: 23, ty: 18, flat: true },
    { key: 'decor/bone_fields/bone_litter', tx: 14, ty: 3, flat: true },
    { key: 'decor/bone_fields/fallen_shields', tx: 28, ty: 12, flat: true },
    { key: 'decor/bone_fields/fallen_shields', tx: 34, ty: 25, flat: true },
    { key: 'decor/bone_fields/fallen_shields', tx: 17, ty: 9, flat: true },
    { key: 'decor/bone_fields/fallen_shields', tx: 43, ty: 15, flat: true },
    { key: 'decor/bone_fields/fallen_shields', tx: 9, ty: 4, flat: true },
  ],
  map: `
RRRRRRRRRRRRRRRRRRRRRRx==xRRRRRRRRRRRRRRRRRRRRRR
RxxRRRRRRRRRRRRRxRRRRRb==xRxRRRxxxxxxxxxxxxxxxxR
RxxxRbxxxxxxxxxRxxxRxxx==xxxRxRx#############xxR
RxxRxxxxxxxxxxxxxxbxxxx==bbbxxbx#^^^^^^^^^^^#xxR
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
