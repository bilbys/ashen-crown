// Bestiary text (CODEX). The list of pages itself is built at runtime from RR.ENEMY_TYPES (src/systems/bestiary.js),
// so a type without an entry here still gets a page with fallback text.
//   RR.BESTIARY[type] = { lore, weak: [lines], counters: {attackName: text}, group?, need?: [lore, ways, mastered] kills }
// An enemy def may also carry its own `bestiary: {...}` with the same fields, or `bestiary: false` to stay out of the book.
// Types are looked up with and without a 'boss_' or 'guardian_' prefix.
RR.BESTIARY = {
  skeleton: {
    lore: 'Arnhollow buried its soldiers with their swords, as a courtesy. Since the Sundering they have been returning it.',
    weak: ['Little poise: one heavy blow breaks its swing.'],
  },
  ghoul: {
    lore: 'Not the dead, but those who ate them in the first winter after the sky broke. They have not been hungry for anything else since.',
    weak: ['It bolts when badly hurt. Finish it before it runs.'],
  },
  wolf: {
    lore: 'The packs of the Frostfang learned that battlefields are easier hunting than deer. They have grown fat, and unafraid.',
    weak: ['After a missed lunge it stands winded. That is your moment.'],
  },
  wraith: {
    lore: 'A grief with no body left to carry it. It does not hate you. It only wants somewhere warm to be.',
    weak: ['No flesh to bleed. Light and fire trouble it.'],
  },
  cultist: {
    lore: 'They saw the crown fall and called it a sunrise. Each of them has given up a name to the ash, and none can tell you whose.',
    weak: ['Frail up close. Run them down between castings.'],
  },
  bat: {
    lore: 'They roosted in the cathedral bells until the bells stopped. Now they roost in anything that does not move fast enough.',
    weak: ['One good hit is enough. Let it come to you.'],
  },
  spider: {
    lore: 'The fen-folk once kept them to spin burial silk. The fen-folk are gone. The spiders kept the trade.',
    weak: ['Stay out of the web and it must come close to bite.'],
  },
  bog_slime: {
    lore: 'What the Weeping Fen makes of everything that sinks in it. Now and then a ring or a tooth drifts through the middle.',
    weak: ['Slow, and slower to turn. It splits in two when it dies: leave room.'],
  },
  drowned_sailor: {
    lore: 'Crews of the king\'s last fleet. At night they stand in the surf and face the lighthouse, waiting for an order to come ashore.',
    weak: ['Heavy on its feet. Circle it, and watch the chain hand.'],
  },
  barrow_wight: {
    lore: 'The old kings of the Downs were walled in with their guards still breathing. The guards have had a long time to think about it.',
    weak: ['Frost is home to it, but its blade arm is slow. Press it.'],
  },
  blight_knight: {
    lore: 'Isildur\'s own guard. They would not leave him when the crown took hold, so it took hold of them as well.',
    weak: ['The shield stops light blows from the front. Use heavy attacks, or get behind it.'],
  },
  ash_wraith: {
    lore: 'Embers that remember being people. The Hollow King calls them by name, and they come, because nobody else does.',
    weak: ['Fragile. Put them out first, then turn back to their master.'],
  },
  ash_knight: {
    lore: 'Ser Aldous held the doors of Duskhold while the congregation burned behind him. He was told to let no one out. He is still holding them.',
    weak: ['Fire does nothing to a man already burnt.', 'Heavy blows break his guard and leave him reeling.'],
  },
  bone_colossus: {
    lore: 'The Drowned Crypt ran out of room, so its dead were stacked, and then they stood up together. No part of it agrees on where to go.',
    weak: ['Too slow to turn. Strike after a slam, and from the side.', 'Deal with the small ones it calls, or be buried by them.'],
  },
  isildur: {
    lore: 'He took up the crown to save his people from the dark. It fed on light, and he was the brightest thing in Arnhollow. Some of him is still in there, holding the door shut from the inside.',
    weak: ['When the crown blazes he tires after every great stroke.', 'Break his poise with heavy blows. Even a king can kneel.'],
  },
  guardian_flame: {
    lore: 'An empty suit of armour with blue fire where the man should be. It was lit to guard Brisingr, and nobody ever told it to stop.',
    weak: ['It carries its own flame. Do not answer with fire.'],
  },
  guardian_ice: {
    lore: 'The last warden of the passes, frozen standing at his post. The glacier grew around him out of respect.',
    weak: ['Cold cannot slow it. Patience can.'],
  },
  guardian_oath: {
    lore: 'Marshal of the company that swore the Grave Oath. Every name in the ledger is crossed out but this one.',
    weak: ['The tower shield faces you. Make it turn.'],
  },
  guardian_storm: {
    lore: 'A storm-priest drowned with the lightning still between his hands. He will not open them until someone stronger asks.',
    weak: ['He hates to be crowded. Stay close and keep moving.'],
  },
};

// How to answer an attack, by its name in the enemy's attack list. A type's own `counters` win over these.
RR.BESTIARY_COUNTERS = {
  thrust: 'A quick straight stab. Step to the side, then strike.',
  cleave: 'A wide sweep. Roll back, or straight through it.',
  bone_toss: 'Thrown down a straight line. Sidestep it.',
  swipes: 'Two fast claws. Roll after the first is drawn, not before.',
  pounce: 'It crouches, then leaps where you stood. Move late.',
  lunge: 'It goes where it aimed. Step across its path.',
  rend: 'Short and quick. Back off a pace and let it miss.',
  howl: 'Rouses its kin. Cut it down before the howl ends.',
  phase: 'It fades and streaks through you. Roll as it fades.',
  frost_wail: 'A ring of cold around it. Step out of the circle.',
  soul_bolts: 'Three shots, each aimed anew. Keep moving one way.',
  cast: 'A slow bolt along a marked line. Walk aside.',
  hellfire: 'The ground is marked before it burns. Leave the circles.',
  call_bats: 'A long chant. Interrupt it.',
  dive: 'It drops in a straight line. Swing as it arrives.',
  screech: 'A short burst around it. Keep a sword\'s length away.',
  leap: 'It lands where you stood. Do not stand there.',
  bite: 'Only a danger at arm\'s length.',
  web: 'Lobbed at your feet. Caught, you move at half pace.',
  acid_spit: 'Leaves a burning pool. Fight on clean ground.',
  cutlass: 'Two heavy cuts. The second is the slower.',
  anchor: 'Thrown high onto a marked spot. Walk out from under it.',
  grapple: 'A hook on a chain. If it lands, roll at once: the cutlass follows.',
  curse: 'A sigil under your feet. Leave it before it closes.',
  grave_blade: 'A broad chilling cut. Roll through and strike its back.',
  raise_dead: 'It calls up help. Stagger it, or thin them out quickly.',
  shield_charge: 'A long straight rush. Sidestep and punish its back.',
  overhead: 'Slow, and very heavy. Never be in front of it.',
  shield_bash: 'A short shove when you crowd it. Keep to its side.',
  ember_dash: 'A burning streak. Roll across it, not along it.',
  cinder: 'A crawling wave of ash. Step around it.',
  sweep: 'A burning half circle; when wounded he does it twice.',
  firewave: 'Fire runs down the marked lanes. Stand between them.',
  charge: 'He crosses the room in a breath. Dodge to the side.',
  slam: 'Both fists onto the marked ring. When wounded, a second follows.',
  bash: 'A backhand for those in front. Work from the flanks.',
  summon: 'It shakes loose some of its dead. Cut them down early.',
  combo: 'Three strokes, the last the worst. Save your roll for it.',
  shards: 'Crown shards in a fan. Stand in the gaps.',
  royal_thrust: 'A long lunge down one line. Step off it.',
  ash_wraiths: 'He calls the faithful. Put them out first.',
  fire_sweep: 'Fire crosses the floor. Find the edge of it, or roll through.',
  blink_slash: 'He vanishes and strikes from behind. Roll when he reappears.',
  shockwave: 'Rings of force with gaps. Walk through the gaps.',
  maul_sweep: 'Nearly a full half circle. Roll back, then come in behind it.',
  pyre_fall: 'It leaps onto the marked ground. Leave the circle, then punish the landing.',
  kindle: 'Blue fire wakes on the marked spots and lingers. Draw it to clean ground.',
  cinders: 'Three bolts in a fan. Stand in a gap.',
  glacier_fist: 'The fist is slow, but ice flies from where it lands. Roll as it falls.',
  ice_lances: 'Three fast lances in a fan. Slip between the lines.',
  whiteout: 'A wide ring that freezes. Run from it early; do not test it.',
  avalanche: 'A long straight charge. Step off the line and it tires itself.',
  oath_cleave: 'A broad cut from the shield side. Roll through, not back.',
  shield_rush: 'He comes behind the shield. Sidestep, and his back is yours.',
  grave_call: 'He strikes the ground around him and bones fly out. Back well away.',
  muster: 'He calls two of his company. Break his poise to stop him.',
  strikes: 'Lightning falls on every mark, the first on you. Keep walking.',
  storm_step: 'He vanishes and lands on the mark in a burst. Get clear of it.',
  sparks: 'Three quick sparks, each aimed anew. Circle him.',
  thunderclap: 'A burst for those who crowd him. Step out, then straight back in.',
};
