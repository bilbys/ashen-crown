// Fish, fishing treasures and bottle messages (CODEX). src/systems/fishing.js turns these into items and runs the minigame.
//
// RR.FISH[id]: the item id is 'fish_<id>', the icon assets/codex/fish/<id>.png.
//   water   which page of the angler's log: lake | bog | sea | ice | dark (water inside dungeons)
//   places  {region id or '#<water>': weight}. A region's own number wins over its '#water' number.
//   time    {dawn, day, dusk, night: weight multiplier}; phases not listed count as 1
//   size    [min, max] cm. hard 1-4: speed and width of the timing bar. price: full value (shops pay 30%).
//   use     what eating it does (one fish meal at a time)
//   hint    shown in the log until it is caught
(() => {
  const meal = (heal, stats, secs) => ({ heal, buff: { id: 'fish_meal', stats, duration: secs * 1000 } });

  RR.FISH = {
    // ---- lakes and rivers (Hollowmere, the Ashen Wood, the Elder Downs)
    ash_minnow: { name: 'Ash Minnow', water: 'lake', rarity: 'common', places: { '#lake': 10 }, size: [6, 14], hard: 1, price: 12, use: meal(8, { maxStamina: 6 }, 60),
      lore: 'Grey to the bone. The water here has been thick with ash for eleven years, and this is what learned to like it.', hint: 'Small, grey and everywhere the lakes are.' },
    mudback_loach: { name: 'Mudback Loach', water: 'lake', rarity: 'common', places: { '#lake': 7, elder_downs: 9 }, size: [12, 28], hard: 1, price: 16, use: meal(12, { maxHp: 6 }, 60),
      lore: 'It tastes of the bottom, because that is where it has been. Maren makes a soup of it and does not say so.', hint: 'Keeps to the mud of any quiet lake.' },
    lantern_carp: { name: 'Lantern Carp', water: 'lake', rarity: 'uncommon', places: { hollowmere: 5, '#lake': 2 }, time: { dawn: 0.5, day: 0.15, dusk: 2, night: 2 }, size: [30, 62], hard: 2, price: 45, use: meal(20, { maxMana: 12, manaRegen: 0.4 }, 120),
      lore: 'It carries a small light of its own. Hollowmere put its lanterns in the windows so the carp would not feel alone, or so the children are told.', hint: 'Look for a light under the water, once the sun is down.' },
    old_greyjaw: { name: 'Old Greyjaw', water: 'lake', rarity: 'epic', places: { hollowmere: 0.5, elder_downs: 0.8, '#lake': 0.4 }, time: { dawn: 3, day: 0.3, dusk: 1, night: 0.3 }, size: [95, 148], hard: 4, price: 260, use: meal(40, { damage: 2, maxHp: 15 }, 240),
      lore: 'A pike older than the Sundering, with a scrap of gilt circlet grown into its brow. Nobody knows whose. It has never bowed to anyone either.', hint: 'The lakes have a king. He is said to rise at first light.' },
    // ---- the fen
    bog_eel: { name: 'Bog Eel', water: 'bog', rarity: 'common', places: { '#bog': 10 }, size: [25, 70], hard: 1, price: 16, use: meal(12, { poisonResist: 0.1 }, 90),
      lore: 'Slippery, bad tempered and good for you. Old Nettle buys the skins and will not say why.', hint: 'Anything that pulls in the bog is probably one of these.' },
    weeping_pike: { name: 'Weeping Pike', water: 'bog', rarity: 'uncommon', places: { weeping_fen: 5, '#bog': 2 }, time: { night: 0.2 }, size: [40, 88], hard: 2, price: 42, use: meal(18, { crit: 0.02 }, 120),
      lore: 'Dark lines run from its eyes like tears. It weeps for nobody; it has eaten all of them.', hint: 'A striped hunter that works the fen by daylight.' },
    witchgill: { name: 'Witchgill', water: 'bog', rarity: 'uncommon', places: { weeping_fen: 5, '#bog': 2 }, time: { dawn: 0.4, day: 0.1, dusk: 1, night: 2.5 }, size: [18, 36], hard: 3, price: 55, use: meal(10, { spellPower: 5, maxMana: 10 }, 120),
      lore: 'Its gills glow when someone nearby is lying. The fen-folk used to bring one to weddings.', hint: 'Something in the fen glows green after dark.' },
    grave_catfish: { name: 'Grave Catfish', water: 'bog', rarity: 'rare', places: { '#bog': 1.2 }, time: { day: 0.4, dusk: 1.5, night: 1.5 }, size: [80, 190], hard: 3, price: 110, use: meal(30, { maxHp: 18 }, 180),
      lore: 'The fen is full of things it should not have been fed. This one has been fed most of them.', hint: 'Very large, very old, and found where the drowned are.' },
    // ---- the sea
    grey_mackerel: { name: 'Grey Mackerel', water: 'sea', rarity: 'common', places: { '#sea': 10 }, size: [22, 44], hard: 1, price: 16, use: meal(12, { maxStamina: 10 }, 75),
      lore: 'They still run along the Gravewater every year. It is the only thing on this coast that arrives on time.', hint: 'Runs in shoals all along the coast.' },
    drowned_herring: { name: 'Drowned Herring', water: 'sea', rarity: 'common', places: { '#sea': 8 }, time: { night: 1.6 }, size: [14, 30], hard: 1, price: 14, use: meal(10, { maxHp: 6 }, 60),
      lore: 'Its eyes shine like a lighthouse lamp. Old Wick throws them back. He says they are only looking for the way in.', hint: 'Common on the coast, commoner at night.' },
    blackfin_cod: { name: 'Blackfin Cod', water: 'sea', rarity: 'uncommon', places: { '#sea': 4 }, time: { dawn: 1.5, dusk: 1.5 }, size: [45, 110], hard: 2, price: 46, use: meal(22, { armor: 2 }, 120),
      lore: 'Salt it and it keeps for a year. The king\'s fleet sailed with eleven barrels of it. Ten came back.', hint: 'A deep-water fish that comes inshore when the light is low.' },
    glass_squid: { name: 'Glass Squid', water: 'sea', rarity: 'uncommon', places: { '#sea': 4 }, time: { dawn: 0.3, day: 0.05, dusk: 1, night: 2 }, size: [20, 55], hard: 3, price: 60, use: meal(10, { maxMana: 15, spellPower: 4 }, 120),
      lore: 'You can read through it. Tidecaller priests did, and wrote down what they saw, and then walked into the sea.', hint: 'Almost invisible, and only there at night.' },
    tide_ray: { name: 'Tide Ray', water: 'sea', rarity: 'rare', places: { '#sea': 1.2 }, time: { dawn: 1.5, day: 0.5, dusk: 1.5 }, size: [70, 160], hard: 3, price: 120, use: meal(25, { moveSpeed: 0.05, maxStamina: 10 }, 180),
      lore: 'It does not swim so much as change its mind about where it is. The eyes are the same green as the Drowned Light.', hint: 'A wide shadow over the sand, when day and night trade places.' },
    // ---- under the ice (Frostfang)
    rimefin_trout: { name: 'Rimefin Trout', water: 'ice', rarity: 'common', places: { '#ice': 10 }, size: [20, 48], hard: 2, price: 22, use: meal(16, { maxStamina: 8 }, 90),
      lore: 'Cold enough to burn the hand. Kaela eats them raw and calls anyone who does not a southerner.', hint: 'Waits under the ice of the Glass Mere.' },
    pale_char: { name: 'Pale Char', water: 'ice', rarity: 'uncommon', places: { '#ice': 5 }, time: { night: 0.3 }, size: [28, 60], hard: 2, price: 50, use: meal(22, { lifesteal: 0.01, maxHp: 8 }, 120),
      lore: 'White as the snow above it, with fins the red of something under the snow.', hint: 'Follows the pale daylight through the ice.' },
    glacier_sturgeon: { name: 'Glacier Sturgeon', water: 'ice', rarity: 'rare', places: { '#ice': 1.3 }, size: [110, 240], hard: 4, price: 150, use: meal(35, { armor: 3, maxHp: 12 }, 180),
      lore: 'Plated like a knight, and slower to forgive. Some of the scars on this one are from spears nobody makes any more.', hint: 'A great armoured thing, deep under the ice. Bring patience.' },
    // ---- dark water (dungeons)
    crypt_blindfish: { name: 'Crypt Blindfish', water: 'dark', rarity: 'rare', places: { '#dark': 10 }, size: [10, 26], hard: 2, price: 75, use: meal(14, { crit: 0.03 }, 120),
      lore: 'It has no eyes and no need of them. It turns to face you anyway.', hint: 'There is still water below the ground. Something lives in it.' },
  };
  Object.entries(RR.FISH).forEach(([id, f]) => { f.id = id; f.item = `fish_${id}`; f.icon = `codex/fish/${id}`; });

  RR.FISH_WATERS = { lake: 'Lakes and Rivers', bog: 'The Fen', sea: 'The Sea', ice: 'Under the Ice', dark: 'Dark Water' };

  // Things on the hook that are not fish.
  RR.FISH_TREASURE = {
    chance: 0.09,
    relic: { id: 'tidecallers_eye', water: ['sea', 'bog'], after: 6 }, // once, and not before this many catches
    weights: { bottle: 5, gear: 3, relic: 1.5 },
  };

  // Bottle messages by secret id. A secret without one gets a plain hint built from its map (src/systems/fishing.js).
  RR.BOTTLES = {
    sea_cave: 'Third night in the cave. The cliff looks whole from the beach, north of the ruins, but a man can walk straight into it. We left the good helm behind. -- the Gull\'s men',
    grey_gull_cache: 'If the Gull does not float again, look ashore, a few paces south-east of her. The captain buried his strongbox there. He was never good at digging deep.',
    drowned_cellar: 'To the next keeper: I have closed the cellar. The north wall of the round room is only painted to look like one. Walk as if you do not believe in it.',
    cinder_hollow: 'The trees burned but the hollow did not. In the Ashen Wood there is a rock that casts no heat. It is not a rock. We waited out the fire inside.',
    kingsbarrow_tomb: 'They sealed the king under the Elder Downs and then sealed the men who knew the door. I am the last. The stone by the barrow is a lie. Push through.',
    wardens_cellar: 'The watchtower fell but its cellar held. The wall is cracked now. One good swing, with both hands, and the warden\'s things are yours. I am too old.',
    rime_grotto: 'Kaela laughs at me, but I saw a wolf walk into the cliff east of the summit, and walk out fed.',
    frozen_shrine: 'West side of the peaks, low down. The ice-wall there has a crack you can hear the wind through. Bring something heavy.',
    drowned_isle: 'There is an island in the fen that the maps leave out. The reeds around it look like solid stone until you lean on them.',
    mausoleum: 'We bricked the mausoleum up in a hurry, in the Bone Fields, with the enemy at our backs. It was poor work. It will not stand a real blow.',
    chapel_reliquary: 'The chapel in Blackspire still has its reliquary. The mortar has rotted. God forgive whoever breaks it, and God send someone soon.',
    flooded_ossuary: 'The crypt has more rooms than the priests admit. Where the water moves and there is no wind, there is a door.',
    hidden_chantry: 'Duskhold keeps a chantry for prayers it was ashamed of. Count the walls from inside, then from outside.',
    kings_treasury: 'The king had his treasury walled so that he would not be tempted. He was tempted by something else.',
  };

  // Old Wick gives the rod away. dialogue.js loaded just before this file.
  const D = RR.DIALOGUE || {}, hub = D['wick.hub'];
  if (hub?.choices) {
    const at = hub.choices.findIndex((c) => c.kind === 'leave');
    hub.choices.splice(at < 0 ? hub.choices.length : at, 0, { text: 'Does anything still bite out here?', if: () => !RR.Fishing?.hasRod(), to: 'wick.rod' });
    D['wick.rod'] = {
      do: () => RR.Fishing?.giveRod(),
      text: 'Bite? Everything bites out here. But yes. Fish too. Take my spare rod; my hands shake too much for it now. Stand still by any water, cast, and wait for the float to go under. Then keep your head. Not before, and not after. And if a bottle comes up, read it. Somebody meant you to.',
      next: 'wick.hub',
    };
  }
})();
