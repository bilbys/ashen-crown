// Ashen Wood: burnt forest. Brisingr's shrine clearing (L) in the west, a burnt village north, a wraith grove south east.
// Each character is one 16x16 tile; legend in src/world/tiles.js. Size must stay 48x32.
RR.regions.ashen_wood = {
  name: 'Ashen Wood',
  ambient: 'ember',
  tier: 1,
  places: [
    { id: 'brisingr_clearing', name: "Brisingr's Clearing", tx: 6, ty: 15, r: 6 },
    { id: 'emberfall', name: 'Emberfall', tx: 26, ty: 6, r: 6 },
    { id: 'wraith_hollow', name: 'Wraith Hollow', tx: 38, ty: 24, r: 6 },
    { id: 'cinder_pool', name: 'Cinder Pool', tx: 17, ty: 25, r: 4 },
  ],
  secrets: [
    { id: 'cinder_hollow', kind: 'fake', name: 'Cinder Hollow', tx: 5, ty: 24, loot: 'ashguard_helm', gold: 25 },
  ],
  darkness: 0.05,
  map: `
YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY
YYaYYYYYaYYYaYaYYYYYYaYYYYYYYaYaaYYYYYYYYYYaYYaY
YYaYaaYYaaaaaYaaaaaaaaaaaaaaaaaaaaaaaYaaaaaYaaYY
YYaaaaaaaYaaaYaYa######jaaaaaaaaaaYaaaaaaaaaaYaY
Yaaaaaaaaaaaaaaaa#____#a~~a####a#aaaaaaaaaaaaaYY
YYaaaaaSaaaaYaaYa#_Z__#a~~a#____aaaaaaaaaajaYYYY
YYaaaaYaaaaaaaaaa#____#aaaa#__Z_#aaaaaaaYaaaaaaY
YYaaaYaaaaaaaaaaa###_##aaaa#____#SYYaaaaaaaYaaaY
YYaaYaYYaaaaSaaaaaaaaaaaaaS##_###aaaaYaaYaaaaaYY
YYYaaaaaaaYaaaYaaaaaSaaaaaaaaaaaaaaYaaaYYaaYaaaY
YaaYaaaaaaaaaaaYaaaaaaaaaaaaSaaaaaaaaYaaaYaaYaYY
YYaaYaaaaaYYaaYaaaaaaaaY=aaYaYaaaaYaaYaaaaaaaYYY
YaatccccctaaaaaaaYYaaYYa=aaYYaaaaYaaaaaaacBcaaYY
YaYcccLcccaaaaYaaYaaaaaa=aaaaaaaaaaaaaaaYcccaYYY
YaYcccccccYaaa===========aaaaaaaaaaYaaaaaaaYaaaa
Yaacccccccc=Ya=aaaaaaYaa=aaaaYSaaaaY============
Yaacccccccc====aaYaaaaaa=aaaYaaaaaaa============
YaYcccccccc=YaaaaSaaaaaa=============aYaaaaYaaaa
YaacccccccaYaaYaaaaaaaaaYaaa========aaaaaYaaaaYY
YYa%ccccc%aaaaaaaaaaaaYaaaaaaYaaaYaaaaaYaaaaaaYY
YYaaYaYaaYYaaaaYaaaaYaaYaaaaaaaYaaaaaYaaaaaYaaYY
YaYaYYaaaaaaaYaaaaaaaYaaaaaaaaaYaaaYaYaaaYYaaaYY
YYYYYYYYYaaaaSaYaaaaaaYaaaaaaaaaaYYaaaaaaYaYYaYY
YYYaaaaaYaaaYaaa~aaaaaaaaaYYaaaaaaaaaaajaaaYaaaY
YYYaa!aaYaaaaaa~~~~~aaaaaaaaaaaaaYaYajaaaaaYaaYY
YYYaaaaaYYaaYa~~~~~~aaYaYaYaSaYaaaaaaaZaaaaaaaaY
YaYYYGYYYaaaaa~~~~~~aSaaaaaaaaaYaaaaaaaajaaYaaYY
Yaaaaaaaaaaaaa~~~~~aaYa==aaaaaaaaaaaaaaaaaaaYaaY
YYaaaaaaaaaaaaaaaaaaaaa==aaYaaYaYYaaYaaaaaYYaYYY
YaaaaYaYaYaYaaaaaaaaaaa==aaaaYaYaaaaYYaaaaaaaaaY
YYYYYYYYYYYaYYYYYYaYYYa==aaYYYYaYYYYYYaYYaYaYYYY
YYYYYYYYYYYYYYYYYYYYYYa==aYYYYYYYYYYYYYYYYYYYYYY
`,
};
