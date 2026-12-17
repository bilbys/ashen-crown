// Companions (COMPANIONS team): who they are, their numbers, their banter and the named foes of their quests.
// Runtime: src/systems/companions.js (RR.Companions). Fighting and abilities: src/entities/companion.js.
// Quests and dialogue: quests_companions.js, dialogue_companions.js.
//
// Numbers follow the player, so a companion stays useful at every tier without outgrowing them:
//   power = the player's weapon damage x attack speed; abilities deal a multiple of it (about 20-25% of the player's output).
//   hpMul and armorMul multiply the player's max HP and armor.
//   range: [closest, furthest] distance they like to fight at. home: where they wait when not travelling (region-local tile).
RR.COMPANIONS = {
  kaela: {
    name: 'Kaela', npc: 'huntress', sprite: 'companions/kaela', hpMul: 0.8, armorMul: 0.8, speed: 98, range: [58, 118],
    hitFx: 'blood', home: { region: 'frostfang', interior: 'hunters_lodge' },
    recruitQuest: 'comp_kaela', loyaltyQuest: 'comp_kaela_loyal',
    upgrade: { name: 'Twin String', text: 'Every third shot looses two arrows.' },
  },
  barrow_knight: {
    name: 'Ser Halward', title: 'Barrow Knight', npc: 'barrow_knight', sprite: 'companions/barrow_knight', hpMul: 1.4, armorMul: 1.4, speed: 94, range: [0, 17],
    hitFx: 'spark', immune: ['bleed', 'poison'], home: { region: 'elder_downs', tx: 28, ty: 17, tile: 'grass' },
    recruitQuest: 'comp_knight', loyaltyQuest: 'comp_knight_loyal',
    upgrade: { name: 'Oath Renewed', text: 'While his shield is raised, you take 25% less damage beside him.' },
  },
  ashborn_mage: {
    name: 'Veyra', title: 'Ashborn Mage', npc: 'ashborn_mage', sprite: 'companions/ashborn_mage', hpMul: 0.75, armorMul: 0.7, speed: 96, range: [46, 100],
    hitFx: 'blood', immune: ['burn'], home: { region: 'ashen_wood', tx: 24, ty: 7, tile: 'ash' },
    recruitQuest: 'comp_mage', loyaltyQuest: 'comp_mage_loyal',
    upgrade: { name: 'Unburnt', text: 'Kindle heals half again as much and cleanses burning, poison and bleeding.' },
  },
};

// Named foes for quest steps: while a quest waits on `flag`, the foe stands at its spot (region-local tile) until slain.
RR.COMPANION_HUNTS = {
  iron_hunter: { quest: 'comp_kaela', flag: 'hunt_iron_hunter', name: 'The Iron Hunter', type: 'blight_knight', region: 'frostfang', tx: 27, ty: 20 },
  joren: { quest: 'comp_kaela_loyal', flag: 'hunt_joren', name: 'Joren, Frost-Taken', type: 'barrow_wight', region: 'frostfang', tx: 7, ty: 11 },
  corwin: { quest: 'comp_knight', flag: 'hunt_corwin', name: 'Ser Corwin the Hollow', type: 'barrow_wight', region: 'elder_downs', tx: 12, ty: 14 },
  marshal: { quest: 'comp_knight_loyal', flag: 'hunt_marshal', name: 'The Faithless Marshal', type: 'blight_knight', region: 'bone_fields', tx: 36, ty: 23 },
  corvane: { quest: 'comp_mage_loyal', flag: 'hunt_corvane', name: 'Father Corvane', type: 'cultist', region: 'weeping_fen', tx: 30, ty: 10 },
};

// Banter. `places` is keyed by region, dungeon or interior id; `bosses` by enemy type (any = fallback).
RR.COMPANION_LINES = {
  kaela: {
    join: ['Keep up.'], follow: ['Moving.', 'Right behind you.'], hold: ['I will watch from here.', 'Holding.'],
    part: ['You know where the lodge is.'], down: ['Not... the bow arm.'], up: ['Still breathing. Walk.'],
    hurt: ['I am bleeding. Noticed yet?', 'Too close!'], playerLow: ['Fall back. I have the shot.', 'You are bleeding on my tracks.'],
    secret: ['Good eyes. I walked past that.', 'Somebody wanted that kept.'], elite: ['That one had a name, once.', 'Clean kill.'],
    win: ['Big things fall slower. They still fall.'], bond: ['When we stop, I have something to ask you.'],
    idle: ['Wind is turning.', 'Three sets of tracks. None of them living.', 'You step loudly. I have stopped minding.', 'Pell still owes me for the salt.'],
    places: {
      hollowmere: ['Too many chimneys. I can smell supper, though.'], ashen_wood: ['No birds. Nothing to eat here but soot.'],
      weeping_fen: ['Walk where I walk. The mud lies.'], bone_fields: ['I hunt. This was not hunting.'], frostfang: ['Home. Mind the ridges.'],
      elder_downs: ['Good ground. Bad neighbours.'], sunken_coast: ['Salt ruins bowstrings. Let us be quick.'], blackspire: ['Too red. Too still. I wrote that down once.'],
      drowned_crypt: ['No wind down here. I hate that.'], duskhold_cathedral: ['High windows. Good perches. Bad company.'],
      blackspire_keep: ['If I say run, we run.'], last_lantern: ['I will take the corner with the wall behind it.'], hunters_lodge: ['Shut the door. Warmth costs.'],
    },
    bosses: {
      any: ['Watch its feet, not its eyes.'], boss_ash_knight: ['Armour has joints. Find them.'], boss_bone_colossus: ['No heart to shoot. Fine. Knees.'],
      boss_isildur: ['So that is what a king looks like. Aim for the crown.'],
    },
  },
  barrow_knight: {
    join: ['My shield is yours.'], follow: ['I march.', 'At your side.'], hold: ['I shall hold this ground.', 'None shall pass.'],
    part: ['Then I return to my stones.'], down: ['Again... the dark.'], up: ['The oath holds. So do I.'],
    hurt: ['I have died worse.', 'It is only a body.'], playerLow: ['Behind me! Behind my shield!', 'You are not permitted to fall.'],
    secret: ['We hid our dead so. And our shame.', 'A door meant for no one.'], elite: ['Rest now. I envy you.', 'He fought well. Remember that.'],
    win: ['Let the stones record it.'], bond: ['There is a grave I have not dared to visit.'],
    idle: ['I cannot recall the taste of bread.', 'In my day this road had a toll.', 'You need not walk slowly for me.', 'Nine stones. Eight of us kept faith.'],
    places: {
      hollowmere: ['A lit window. I had forgotten the colour.'], ashen_wood: ['I hunted boar beneath these trees.'], weeping_fen: ['We lost a whole company in this water.'],
      bone_fields: ['I know this field. I know these names.'], frostfang: ['The cold is nothing. The silence is something.'],
      elder_downs: ['My brothers sleep here. Tread softly.'], sunken_coast: ['The sea has come closer since I died.'], blackspire: ['His banner. I would know it in any dark.'],
      drowned_crypt: ['The dead should be drier than this.'], duskhold_cathedral: ['I was knighted beneath that window.'],
      blackspire_keep: ['I swore to guard this gate. Let me break it instead.'], last_lantern: ['They stare. I would also stare.'],
    },
    bosses: {
      any: ['Face me, not them!'], boss_ash_knight: ['Brother-knight. Lay down that sword.'], boss_bone_colossus: ['So many soldiers in one body.'],
      boss_isildur: ['My king. I have come to end my service.'],
    },
  },
  ashborn_mage: {
    join: ['Try not to stand downwind.'], follow: ['Coming.', 'Lead on, warm one.'], hold: ['I will keep the fire here.', 'Waiting. Smouldering.'],
    part: ['Emberfall needs somebody to remember it.'], down: ['Embers... low...'], up: ['Ash does not stay down.'],
    hurt: ['Careful! I crumble!', 'That was my good robe.'], playerLow: ['Hold still. This will sting.', 'Stay lit. Please.'],
    secret: ['Hidden, and not burnt. How rare.', 'The cult would have paid for that.'], elite: ['Burn clean.', 'Bright, at the end.'],
    win: ['Ha! And they called me the dangerous one.'], bond: ['May I tell you who lit the fire at Emberfall?'],
    idle: ['I do not sleep. I bank down.', 'Do you smell smoke? No. Sorry. Me.', 'Your Ysolde keeps a good flame.', 'I could light that lantern from here.'],
    places: {
      hollowmere: ['A town that keeps its fires small. Wise.'], ashen_wood: ['That was the bakery. That was my school.'], weeping_fen: ['Everything here is damp. I am sulking.'],
      bone_fields: ['Lightning. Fire with no patience.'], frostfang: ['If I go out, relight me.'], elder_downs: ['Old fires under these hills. Very old.'],
      sunken_coast: ['An entire sea. How excessive.'], blackspire: ['This ash is not from wood.'], drowned_crypt: ['Drowned and buried. Somebody was thorough.'],
      duskhold_cathedral: ['They prayed to the flame here. It listened.'], blackspire_keep: ['It is hungry. The Crown. I can feel it look at me.'],
      last_lantern: ['I promise not to lean on the curtains.'],
    },
    bosses: {
      any: ['Oh, that is large.'], boss_ash_knight: ['His fire is stolen. Let us take it back.'], boss_bone_colossus: ['Bones burn. It only takes conviction.'],
      boss_isildur: ['He burned my whole village for a crown. Look at him.'],
    },
  },
};

// Kill credit. This listener is here because data/ loads before every system, so it runs first: later listeners
// (quests, levels, bestiary, reputation) see `byPlayer: true` plus `byCompanion: <id>` for a companion's kill,
// provided the player also wounded the foe or stands nearby. Grave Oath's risen dead are not companions and change nothing.
RR.bus.on('combat:hit', ({ attacker, target, byPlayer } = {}) => {
  if (!target || target.isPlayer) return;
  if (byPlayer) target._playerHit = true;
  else if (attacker?.isCompanion) target._companionHitAt = target.scene?.time.now;
});
RR.bus.on('enemy:killed', (e = {}) => {
  const foe = e.enemy, p = e.scene?.player;
  if (e.byPlayer || !foe || foe.ally || !p || !(e.scene.time.now - foe._companionHitAt < 5000)) return;
  if (!foe._playerHit && Math.hypot(p.x - e.x, p.y - e.y) > 280) return;
  e.byPlayer = true;
  e.byCompanion = RR.Companions?.active || null;
});
