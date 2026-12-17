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
  decor: [
    // scenery (tools/make-region-tiles.js). Nothing here is solid; `flat` art lies on the ground
    { key: 'decor/ashen_wood/charred_log', tx: 9, ty: 8 },
    { key: 'decor/ashen_wood/charred_log', tx: 29, ty: 20 },
    { key: 'decor/ashen_wood/charred_log', tx: 32, ty: 25 },
    { key: 'decor/ashen_wood/charred_log', tx: 9, ty: 28 },
    { key: 'decor/ashen_wood/charred_log', tx: 41, ty: 17 },
    { key: 'decor/ashen_wood/ember_stump', tx: 12, ty: 19, light: { radius: 30, color: 0xff6a2a, intensity: 0.6, flicker: 'fire', oy: -9 } },
    { key: 'decor/ashen_wood/ember_stump', tx: 21, ty: 11, light: { radius: 30, color: 0xff6a2a, intensity: 0.6, flicker: 'fire', oy: -9 } },
    { key: 'decor/ashen_wood/ember_stump', tx: 34, ty: 21, light: { radius: 30, color: 0xff6a2a, intensity: 0.6, flicker: 'fire', oy: -9 } },
    { key: 'decor/ashen_wood/ember_stump', tx: 23, ty: 26, light: { radius: 30, color: 0xff6a2a, intensity: 0.6, flicker: 'fire', oy: -9 } },
    { key: 'decor/ashen_wood/burnt_cart', tx: 27, ty: 14 },
    { key: 'decor/ashen_wood/burnt_cart', tx: 17, ty: 11 },
    { key: 'decor/ashen_wood/burnt_fence', tx: 17, ty: 9 },
    { key: 'decor/ashen_wood/burnt_fence', tx: 31, ty: 10 },
    { key: 'decor/ashen_wood/burnt_fence', tx: 12, ty: 4 },
    { key: 'decor/ashen_wood/fallen_chimney', tx: 26, ty: 3 },
    { key: 'decor/ashen_wood/fallen_chimney', tx: 35, ty: 10 },
    { key: 'decor/ashen_wood/ash_drift', tx: 13, ty: 6, flat: true },
    { key: 'decor/ashen_wood/ash_drift', tx: 35, ty: 12, flat: true },
    { key: 'decor/ashen_wood/ash_drift', tx: 19, ty: 21, flat: true },
    { key: 'decor/ashen_wood/ash_drift', tx: 43, ty: 25, flat: true },
    { key: 'decor/ashen_wood/ash_drift', tx: 10, ty: 26, flat: true },
    { key: 'decor/ashen_wood/ash_drift', tx: 30, ty: 3, flat: true },
    { key: 'decor/ashen_wood/cinder_crack', tx: 15, ty: 19, flat: true },
    { key: 'decor/ashen_wood/cinder_crack', tx: 39, ty: 20, flat: true },
    { key: 'decor/ashen_wood/cinder_crack', tx: 28, ty: 22, flat: true },
    { key: 'decor/ashen_wood/cinder_crack', tx: 40, ty: 7, flat: true },
    { key: 'decor/ashen_wood/cinder_crack', tx: 16, ty: 8, flat: true },
    { key: 'decor/ashen_wood/fallen_beams', tx: 35, ty: 5, flat: true },
    { key: 'decor/ashen_wood/fallen_beams', tx: 13, ty: 10, flat: true },
  ],
  map: `
YYYYYYYYYYYYYYYYYYYYYYa==aYYYYYYYYYYYYYYYYYYYYYY
YYaYYYYYaYYYaYaYYYYYYaa==aYYYaYaaYYYYYYYYYYaYYaY
YYaYaaYYaaaaaYaaaaaaaaa==aaaaaaaaaaaaYaaaaaYaaYY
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
