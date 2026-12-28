// The Ice Palace (tier 3, PALE). Door: the D tile of the Pale Wood.
// Its own rule: moonlight. Beams leave the sources (μ), turn at the mirrors (λ: use one to turn it) and open a moon door (π) when
// they reach a lock (ρ). The hub's second frame is empty until you fetch the Moon Lens (υ) across the slick ice (γ) of the west gallery.
//   hub -> gallery (lens) -> hub beam opens the hall of mirrors -> its beam opens the choir -> antechamber (bonfire) -> the Huntsman
//   ζ lever in the antechamber opens the gate ι straight back to the hub and the stairs.
// Secrets: a cracked wall (Q) at the north end of the gallery; a fake wall (G) north of the choir, and behind it a moon door
// that opens only when the Huntsman is dead. Which lock opens which door, and the mirrors' starting sides: src/world/pale_palace.js.
// Other characters: src/world/regions/pale_wood.js (δ ε σ τ), props.js (& @ : ? % <). Check a changed map with a flood fill.
if (RR.ASSETS?.['pale/slick'] && !RR.ASSETS['tiles/pale_slick']) RR.ASSETS['tiles/pale_slick'] = RR.ASSETS['pale/slick'];
Object.assign(RR.LEGEND, {
  'γ': { tile: 'pale_slick' },
  'ξ': { tile: 'pale_slick', spawn: 'pale_spikes', ownTile: true },
  'λ': { tile: 'crypt_floor', solid: true, spawn: 'pale_mirror' },
  'μ': { tile: 'crypt_wall', solid: true, spawn: 'pale_moon_source', ownTile: true },
  'ρ': { tile: 'crypt_wall', solid: true, spawn: 'pale_moon_lock', ownTile: true },
  'π': { tile: 'crypt_floor', solid: true, spawn: 'pale_moon_door' },
  'υ': { tile: 'crypt_floor', spawn: 'pale_lens' },
  'ζ': { tile: 'crypt_floor', solid: true, spawn: 'pale_lever' },
  'ι': { tile: 'crypt_floor', solid: true, spawn: 'pale_gate' },
  'χ': { tile: 'crypt_floor', spawn: 'pale_huntsman' },
});
Object.assign(RR.SPAWN_SPRITES, {
  pale_spikes: 'pale/spikes', pale_mirror: 'pale/mirror_0', pale_moon_source: 'pale/moon_source', pale_moon_lock: 'pale/moon_lock_0', pale_moon_door: 'pale/moon_door',
  pale_lens: 'pale/lens', pale_lever: 'pale/lever_0', pale_gate: 'pale/moon_door', pale_huntsman: 'pale/huntsman_idle',
});
RR.dungeons.ice_palace = {
  name: 'The Ice Palace',
  ambient: 'snow',
  darkness: 0.78,
  tier: 3,
  packs: { chance: 0.5, max: 3, lone: 3.5, job: 'rime_weaver' }, // foes in groups (RR.Packs.planFor)
  grade: { gain: [0.88, 0.97, 1.16], sat: 0.95 },
  secrets: [
    { id: 'palace_larder', kind: 'cracked', name: 'The Larder of Names', tx: 4, ty: 21, loot: ['ring_moonpetal', 'potion_soul'], gold: 120 },
    { id: 'palace_glove_room', kind: 'fake', name: 'The Room He Never Entered', tx: 45, ty: 11, loot: ['palehunt_gloves'], gold: 200 },
  ],
  decor: [
    { key: 'decor/pale_wood/column', tx: 28, ty: 21 }, { key: 'decor/pale_wood/column', tx: 23, ty: 21 },
    { key: 'decor/pale_wood/moonpetals', tx: 45, ty: 9, flat: true }, { key: 'decor/pale_wood/moonpetals', tx: 5, ty: 22, flat: true },
  ],
  exit: { region: 'pale_wood' }, // next to the region's D door (read at runtime)
  map: `
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&%@@@@@@@@@@@@@@@@@@@@%&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&@?@@@@@@@@@@@@@@@@@@?@&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@χ@@@@@@@@@@@&&&&&&@@@@@&&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&@@!@@&&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&@@@@@&&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&&&π&&&&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&@N@@@@@&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&@@@@@@@&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&@@@@@@@&&&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&&&&&&&&G&&&&&&&&
&&&&&&&&&&&&&&&@?@@@@@@@@@@@@@@@@@@?@&%@@@@@@@@@@@@&&&
&&&&&&&&&&&&&&&@@@@@@@@@@@@@@@@@@@@@@&@@@@@@::@@@N@&&&
&&&&&&&&&&&&&&&%@@@@@@@@@@@@@@@@@@@@%&@@@@@@::@@@@@&&&
&&&&&&&&&&&&&&&&&&&&&&&&&@@&&&&&&&&&&&?@@@δ@::@δ@@?&&&
&&&&&&&&&&&&&&&&&&&&&&&&&@@&&&&&&&&&&&@@@@@@::@@@@@&&&
&&&@@@@@@@&&&&&&&&&&&&&&&@@&&&&&&&&&&&@@@@@@::@@@@@&&&
&&&@!@@@τ@&&&&&&&&&&%@@@@@@@@@@%&&&&&&@@@@@@::@@ε@@&&&
&&&@@@@@@@&&&&&&&&&&@@@@::::@@@@@@@@@@@@@σ@@::@@@@@&&&
&&&@@@@@@@&&&&&&&&&&@@B@::::@@@@@@@@@@@τ@@@@::@@@@@&&&
&&&@@@@@@@&&&&&&&&&&@@@@::::@@@@&&&&&&@@@@@@::@@@@%&&&
&&&&&Q&&&&&&&&&&&&&&@@@@::::@@τ@&&&&&&&&&&&&@@&&&&&&&&
&&&@@@γγγγγγγ&&&&&&&@@ζ@@@@@@@@@&&&&&&&&&&&&@@&&&&&&&&
&&&@@@γγγγγNγ&&&&&&&&&&&&@@&&&&&&&&&&&&&&&&&ππ&&&&&&&&
&&&γδγγγγγγγγ&&&&&&&&&&&&ιι&&&&&&&&&&&&&&ρ&&@@&&&&&&&&
&&&γγγγγγξξξγ&&&&&&&&&&&&@@&&&&&&&&&&&&@@@@@@@@@@@%&&&
&&&γξξγγγγγγγ&&&%@@@@@@@@::@@@@@@@@%&&&@@@@@@@@@@@@&&&
&&&γγγγ?γγγγγ&&&@@@@@@@@@::@@@@@@@@@&&μ@@@@@@@@@λ@@&&&
&&&γγγγγγγγγγ&&μ@@@@@@@@@::@@@λ@@@@@&&&@@@@@@@@@@@@&&&
&&&γγγξξξξξγγ&&&@@@@@ε@@@::@@@@@@@δ@&&&@@@σ@@@@@@@@&&&
&&&γγγγγγγγ@@&&&@@@@@@@@@::@@@@@@@@@&&&@@@@@@@@@@@@&&&
&&&γγ?γγγγγ@@@@@@@@?@@@@@::@@@@@@?@@@π@@@@@@@?@@@@@&&&
&&&γγγγγ?γγ@@@@@@@@@@@@@@::@@σ@@@@@@@π@@@@@@@@@ε@@@&&&
&&&γγγγγγγγ@@&&&@@@@@@@@@::@@@@@@@@@&&&@@@@@?@@@@@@&&&
&&&ξγγξξξγγγγ&&&@@@?@@@@@::@@@@@@@@@&&&@@@@@@@@@@@@&&&
&&&γγγγγγγγγγ&&&@@@@@@δ@@::@@@λ@@@@@ρ&&@@@@@@@@@@@@&&&
&&&γγγγγ?γγγγ&&&@@@@@@@@@::@@@@@@@@@&&&@@λ@@@@@@λ@@&&&
&&&γγσγγγξξξγ&&&@@@@@@@@@::@@@@@@@@@&&&@@@@@@@@@@@@&&&
&&&@@@@γγγγγγ&&&&&&&&&&&@::@&&&&&&&&&&&@N@@@@@@@@@%&&&
&&&@υ@@γγγγγγ&&&&&&&&&&&@::@&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&@::@&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&%τ@@@::@@@@%&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&@@@@@::@@@@@&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&@@@@@::@σ@@@&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&@@?@@::@@?@@&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&@@@@@::@@@@@&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&@@δ@@::@@@@@&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&@@@@@::@@@@@&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&<<&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&
`,
};
