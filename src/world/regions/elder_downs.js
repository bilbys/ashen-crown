// Elder Downs: misty barrow hills between Hollowmere and Frostfang. The Nine Stones stand west of the road,
// the Old Warden's Tower is a ruin to the east. Secrets: a fake wall into Kingsbarrow, a cracked cellar wall.
// Each character is one 16x16 tile; legend in src/world/tiles.js (+ team files). Size must stay 48x32.
RR.regions.elder_downs = {
  name: 'Elder Downs',
  tier: 1,
  ambient: 'firefly',
  weather: 'fog',
  places: [
    { id: 'nine_stones', name: 'The Nine Stones', tx: 10, ty: 15, r: 6 },
    { id: 'kingsbarrow', name: 'Kingsbarrow', tx: 6, ty: 5, r: 4 },
    { id: 'wardens_tower', name: "Old Warden's Tower", tx: 36, ty: 8, r: 6 },
    { id: 'downs_crossing', name: 'Downs Crossing', tx: 26, ty: 16, r: 4 },
    { id: 'stillwater_mere', name: 'Stillwater Mere', tx: 31, ty: 23, r: 4 },
  ],
  secrets: [
    { id: 'kingsbarrow_tomb', kind: 'fake', name: 'Kingsbarrow Tomb', tx: 6, ty: 5, loot: 'speedster_helm', gold: 40 },
    { id: 'wardens_cellar', kind: 'cracked', name: "Warden's Cellar", tx: 41, ty: 7, loot: 'speedster_gloves', gold: 60 },
  ],
  decor: [
    { key: 'props/menhir', tx: 10, ty: 15, light: { radius: 40, color: 0x40e0c8, intensity: 0.6, flicker: 'magic', oy: -16 } },
    { key: 'props/watchtower_ruin', tx: 36, ty: 9 },
    // scenery (tools/make-region-tiles.js). Nothing here is solid; `flat` art lies on the ground
    { key: 'decor/elder_downs/cairn', tx: 19, ty: 13 },
    { key: 'decor/elder_downs/cairn', tx: 27, ty: 12 },
    { key: 'decor/elder_downs/cairn', tx: 14, ty: 18 },
    { key: 'decor/elder_downs/cairn', tx: 29, ty: 27 },
    { key: 'decor/elder_downs/cairn', tx: 20, ty: 20 },
    { key: 'decor/elder_downs/cairn', tx: 41, ty: 28 },
    { key: 'decor/elder_downs/fallen_menhir', tx: 12, ty: 12 },
    { key: 'decor/elder_downs/fallen_menhir', tx: 5, ty: 17 },
    { key: 'decor/elder_downs/fallen_menhir', tx: 13, ty: 10 },
    { key: 'decor/elder_downs/ruined_column', tx: 32, ty: 5 },
    { key: 'decor/elder_downs/ruined_column', tx: 41, ty: 11 },
    { key: 'decor/elder_downs/ruined_column', tx: 35, ty: 14 },
    { key: 'decor/elder_downs/barrow_banner', tx: 3, ty: 9 },
    { key: 'decor/elder_downs/barrow_banner', tx: 14, ty: 9 },
    { key: 'decor/elder_downs/barrow_banner', tx: 26, ty: 4 },
    { key: 'decor/elder_downs/mossy_log', tx: 17, ty: 4 },
    { key: 'decor/elder_downs/mossy_log', tx: 10, ty: 21 },
    { key: 'decor/elder_downs/mossy_log', tx: 35, ty: 24 },
    { key: 'decor/elder_downs/offering_stone', tx: 7, ty: 10, light: { radius: 32, color: 0x40e0c8, intensity: 0.6, flicker: 'magic', oy: -12 } },
    { key: 'decor/elder_downs/offering_stone', tx: 35, ty: 21, light: { radius: 32, color: 0x40e0c8, intensity: 0.6, flicker: 'magic', oy: -12 } },
    { key: 'decor/elder_downs/heather', tx: 16, ty: 3, flat: true },
    { key: 'decor/elder_downs/heather', tx: 29, ty: 4, flat: true },
    { key: 'decor/elder_downs/heather', tx: 40, ty: 14, flat: true },
    { key: 'decor/elder_downs/heather', tx: 19, ty: 24, flat: true },
    { key: 'decor/elder_downs/heather', tx: 3, ty: 24, flat: true },
    { key: 'decor/elder_downs/heather', tx: 44, ty: 21, flat: true },
    { key: 'decor/elder_downs/heather', tx: 30, ty: 18, flat: true },
    { key: 'decor/elder_downs/sunken_slabs', tx: 28, ty: 10, flat: true },
    { key: 'decor/elder_downs/sunken_slabs', tx: 32, ty: 15, flat: true },
    { key: 'decor/elder_downs/sunken_slabs', tx: 9, ty: 19, flat: true },
    { key: 'decor/elder_downs/sunken_slabs', tx: 41, ty: 3, flat: true },
  ],
  map: `
RTRRRTRRRRRTTTTRRRRRRR.==.RRTTRRRRTRTTTTRRRRRRTT
RR.RR.RTT.T,..TR.,.,...==.T,,,RT.RRRRTRRTR..,RTT
R,,RRRRRRRR,.,.,.,...,.==....R..,,...,,.....,,RR
RT.RRRRRRRR,.,,.,,.,...==..,RRRR......,.,.,R.,,R
RR.RRxxxxRR,,,R,....=====..,..,,......,...RR..TR
R,,RRx!xxRR,.RRRR..,=====,.......,,,.,.#######TT
TR.RRRGRRRR.,....,,,==....,.,.y..cccccc#xxxxx#.R
RR.RRRGRRRR,M,.,.,,.==.,..,.,,..kc#c#ccQx!xxx#,R
R,.,.,.,..+..,,.....==.,...,M...cc####c#xxxxx#.R
RR,.+,+.+...,...M,.,==.,.,.,..,.ccc###c#######.R
R....M...s|.,,,,...,==....,......Ccccck......,.T
T,..R.,|.,,,.|,,...,==.......,...=k.,q.y.,.,..RR
RR,RR...,,,,,....,.,=====,..,,,,,==.....,..,,.,R
T....,|,,,,,,,.|,...===============...,,.......R
...,..,,,,,,,,,,.....,.============..,.,....,...
=====,,,,,|,,,,.,,,,.,.==ccc.,,.,,.,,===========
=====|,,,,,,,,,==========cBc,........===========
.......,,,,,,,,==========ccc......,,.,.,......,.
TR.,,...,,,,y...,,.,...==.......,,.y.....R....TR
RR,...,|,,,,,|,......,,==,..,,......,,..RRRRR..T
R,,..,RRR,|...,,..,,...==.....,....,,,,,.,,,,.TR
R,,..,....,..,....,....==..,,rrrr.....,,.,....TT
R.,,,,T,..T......,.s.,,==.,.r~~~~r..,.,,,,..,.,R
RR.,T.,.,,..T,.,R,....,==...r~~~~~r..,v,,.v,..RT
T,.,,,..T,,....RRR.....==,...r~~~r.,,...,..,..RT
R,..,.......,,........,==..,,.rr..,,,,,.v.,.,..R
RR...T,.C..T.,....,.,..==,,,.........v,,,...,..R
TT..,,...T..,T.,.....,.==.,s...R.,,.,,,...,....R
T.,T,,.T.....,,,...,.,.==,.,.,RRRR....,..,,.C.RR
T,,,,.......,.,.,,,.,..==.,.,,,....,..........,R
R,TRRRT.RR......,.,.T..==.RR.TR.RR..R,.,,,R..TTR
RRTTRRRTTRRRTRRTRTTRRR.==.TRRTRRTRRRTTTRTTTRRTTR
`,
};
