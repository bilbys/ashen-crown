// Dialogue graph for Hollowmere's townsfolk. Node format: see src/systems/dialogue.js.
// Each NPC's entry node id is its NPC id (RR.NPCS[id].dialogue). Text arrays pick a random variant.
// Pattern per NPC: root branch (hand-ins first, then first meeting) -> hub with quest offers, shop, lore.
(() => {
const avail = (q) => ({ quest: q, is: 'available' });
const isA = (q, s) => ({ quest: q, is: s });
const farewell = (t = 'Farewell.') => ({ text: t, kind: 'leave' });

RR.DIALOGUE = {
  // ---------------------------------------------------------------- Brann Ashforge, blacksmith
  blacksmith: { branch: [
    { if: isA('storms_edge', 'ready'), to: 'smith.turnin' },
    { if: { met: false }, to: 'smith.first' },
    { to: 'smith.hub' },
  ] },
  'smith.first': { text: "Another knight with ash in the joints. Brann. If it's sharp, I made it, or I can mend it.", next: 'smith.hub' },
  'smith.hub': {
    text: ['Forge is hot. Talk fast.', "Hammer's waiting. What do you need?", "Mind the sparks. They're the only warm thing left in this town."],
    choices: [
      { text: 'Show me your steel.', do: { shop: 'blacksmith' }, kind: 'shop' },
      { text: "What's that broken blade on the wall?", if: avail('storms_edge'), to: 'smith.storm', kind: 'quest' },
      { text: 'About Stormbrand...', if: isA('storms_edge', 'active'), to: 'smith.storm_wait' },
      { text: 'What happened to this town?', to: 'smith.lore' },
      farewell(),
    ],
  },
  'smith.storm': {
    text: 'Stormbrand. Lightning in a blade, until the Sundering cracked it in three. I can bind it again. Frost to temper it, fire to wake it, a rune to hold it. A frost shard, an ember shard, a rune stone.',
    choices: [
      { text: "I'll find them.", do: { start: 'storms_edge' }, to: 'smith.storm_yes', kind: 'quest' },
      farewell('Not now.'),
    ],
  },
  'smith.storm_yes': { text: 'The peaks hold frost. The Ashen Wood still smoulders. Runes... the dead hoard them. Go.' },
  'smith.storm_wait': { text: ["Frost, ember, rune. I don't forge with excuses.", "Still empty-handed? The steel won't wait forever. Neither will I."], next: 'smith.hub' },
  'smith.turnin': {
    text: 'Frost, fire and the rune. Good. Stand back from the anvil.',
    choices: [{ text: 'Reforge it.', do: { complete: 'storms_edge' }, to: 'smith.turnin_done', kind: 'turnin' }],
  },
  'smith.turnin_done': { text: "There. Feel it hum? That's the storm, remembering itself. Don't waste it on rats." },
  'smith.lore': { text: 'The sky split, the sun went out like a kicked candle, and the ash came down. Six blades kept the old kingdom whole. Now they are scattered, and so are we.', next: 'smith.hub' },

  // ---------------------------------------------------------------- Mother Ysolde, priest of the Last Flame
  priest: { branch: [
    { if: isA('six_blades', 'ready'), to: 'priest.ending' },
    { if: isA('last_cathedral', 'ready'), to: 'priest.cathedral_done' },
    { if: { met: false }, to: 'priest.first' },
    { to: 'priest.main' },
  ] },
  'priest.main': { branch: [
    { if: avail('six_blades'), to: 'priest.calling' },
    { to: 'priest.hub' },
  ] },
  'priest.first': { text: "The flame told me you would come. Stand by it a while, knight. You are colder than the ash outside.", next: 'priest.main' },
  'priest.calling': {
    text: 'Six blades held back the dark: Brisingr, Rimeheart, Grave Oath, Soulthirst, Duskreaver, and Stormbrand. The Sundering flung them across the waste. Bring them home, and this flame may yet become a sun.',
    choices: [
      { text: 'I will reclaim them.', do: { start: 'six_blades' }, to: 'priest.calling_yes', kind: 'quest' },
      { text: 'Why me?', to: 'priest.why' },
    ],
  },
  'priest.why': {
    text: 'Because you rose from the ash when no one else did. The dead are rarely given a second calling. Do not waste yours.',
    choices: [
      { text: 'Then I will reclaim them.', do: { start: 'six_blades' }, to: 'priest.calling_yes', kind: 'quest' },
      farewell('Not yet.'),
    ],
  },
  'priest.calling_yes': { text: 'Then go with the flame. Brisingr burns blue in the Ashen Wood, west of here. Begin there. Rest at the bonfire whenever you return; it remembers you.', next: 'priest.hub' },
  'priest.hub': {
    text: ['The flame still burns, knight. So do you.', 'Sit. Warm your hands. The ash will wait.', 'You have reclaimed {blades} of the six. Each one makes the flame stand taller.'],
    choices: [
      { text: 'Tell me of the blue fire.', if: avail('blue_fire'), to: 'priest.blue', kind: 'quest' },
      { text: 'What waits in Duskhold?', if: avail('last_cathedral'), to: 'priest.cathedral', kind: 'quest' },
      { text: 'Bless me, Mother.', do: { heal: true }, to: 'priest.bless' },
      { text: 'What is the flame?', to: 'priest.lore' },
      farewell(),
    ],
  },
  'priest.blue': {
    text: "An altar in the Ashen Wood still burns with blue fire. Brisingr lies upon it, untouched; the wood's dead fear its light. Go west and claim it.",
    choices: [{ text: "I'll bring it back.", do: { start: 'blue_fire' }, to: 'priest.go', kind: 'quest' }, farewell('Later.')],
  },
  'priest.cathedral': {
    text: 'Duskhold Cathedral stands in the Bone Fields. My order prayed there until the Ash Knight took it. He keeps Duskreaver on his own altar. Take my abbess\'s key, and do not let him keep you as well.',
    choices: [
      { text: 'Give me the key.', kind: 'quest', to: 'priest.go', do: [{ start: 'last_cathedral' }, () => { if (!RR.Inventory?.has?.('cathedral_key')) RR.Quests.giveItem('cathedral_key'); }] },
      farewell('Not yet.'),
    ],
  },
  'priest.go': { text: ['Walk in the light.', 'The flame goes with you.'] },
  'priest.cathedral_done': {
    text: 'He is gone? Truly? Then the bells of Duskhold may ring again, some day.',
    choices: [{ text: 'He fell. The cathedral is free.', do: { complete: 'last_cathedral' }, to: 'priest.hub', kind: 'turnin' }],
  },
  'priest.bless': { text: ['The flame mends what the ash has worn away. Go, whole again.', 'Breathe. There. Your wounds remember being closed.'], next: 'priest.hub' },
  'priest.lore': { text: "The last ember of the old sun, carried here the night the sky broke. While it burns, the dead do not walk Hollowmere's streets. Rest at it, and it will raise you should you fall.", next: 'priest.hub' },
  'priest.ending': {
    text: 'Six blades. Six. I had stopped believing I would live to see it... Look. The flame is rising.',
    choices: [{ text: 'Let it burn.', do: { complete: 'six_blades' }, to: 'priest.ending2', kind: 'turnin' }],
  },
  'priest.ending2': { text: 'Whatever you were before the ash, knight, you are its ending now. Hollowmere will see a dawn.' },

  // ---------------------------------------------------------------- Pell Marrow, merchant
  merchant: { branch: [
    { if: isA('teeth_on_the_road', 'ready'), to: 'merch.turnin' },
    { if: { met: false }, to: 'merch.first' },
    { to: 'merch.hub' },
  ] },
  'merch.first': { text: 'A customer! A living one, even. Pell Marrow: potions, keys and other necessities for the end of the world. Prices are fair. Mostly.', next: 'merch.hub' },
  'merch.hub': {
    text: ['Coin for comfort, knight. Coin for comfort.', 'Back again? I knew you had taste.', 'Potions, keys, a little hope. Hope costs extra.'],
    choices: [
      { text: 'Let me see your wares.', do: { shop: 'merchant' }, kind: 'shop' },
      { text: 'You look troubled.', if: avail('teeth_on_the_road'), to: 'merch.wolves', kind: 'quest' },
      { text: 'About those wolves...', if: isA('teeth_on_the_road', 'active'), to: 'merch.wolves_wait' },
      { text: 'Anything else need doing?', if: avail('sealed_letter'), to: 'merch.letter', kind: 'quest' },
      { text: 'Any news?', to: 'merch.rumor' },
      farewell(),
    ],
  },
  'merch.wolves': {
    text: "Troubled? I'm ruined! Wolves took three mules and a cart of good glass. Thin the pack, six of the brutes, and I'll pay in honest coin. Well. Coin.",
    choices: [{ text: 'Six wolves. Done.', do: { start: 'teeth_on_the_road' }, to: 'merch.thanks', kind: 'quest' }, farewell('Not my problem.')],
  },
  'merch.thanks': { text: ['Splendid! Mind the teeth.', "You're a credit to the dead, friend."] },
  'merch.wolves_wait': { text: ['The wolves are still out there. I can hear them counting my mules.', 'Any luck? They prowl the wilds past every gate.'], next: 'merch.hub' },
  'merch.turnin': {
    text: "The howling's stopped. Was that you? Of course it was. Your coin, every piece. I counted twice.",
    choices: [{ text: 'Pleasure doing business.', do: { complete: 'teeth_on_the_road' }, to: 'merch.hub', kind: 'turnin' }],
  },
  'merch.letter': {
    text: "Since you're so reliable: this letter goes to Sexton Hale in the graveyard. Sealed, you'll note. Sealed things stay sealed, yes?",
    choices: [{ text: "I'll deliver it.", do: { start: 'sealed_letter' }, to: 'merch.thanks', kind: 'quest' }, farewell('Not a chance.')],
  },
  'merch.rumor': {
    text: [
      'They say the cathedral bells rang last night. No bell-ringers left, mind you.',
      "Old Nettle buys bone dust. Don't ask what for. I didn't.",
      "Brann won't say it, but he's stared at that broken sword for a year. Bring him something to forge.",
      'The Frostfang caravans stopped coming. Ice in the passes, or something worse in the ice.',
    ],
    next: 'merch.hub',
  },

  // ---------------------------------------------------------------- Old Nettle, fen witch
  witch: { branch: [
    { if: isA('bog_remedy', 'ready'), to: 'witch.turnin' },
    { if: { met: false }, to: 'witch.first' },
    { to: 'witch.hub' },
  ] },
  'witch.first': { text: "Hm. You smell of graves and cold iron. Sit if you like, ashen thing. Nettle doesn't bite. Much.", next: 'witch.hub' },
  'witch.hub': {
    text: ['The fen whispers, the peaks groan. What is it, little knight?', 'Brewing. Always brewing. Speak.', 'Mind the reeds. Some of them are listening.'],
    choices: [
      { text: 'Need help with your brewing?', if: avail('bog_remedy'), to: 'witch.bog', kind: 'quest' },
      { text: 'You spoke of a frozen heart.', if: avail('frozen_heart'), to: 'witch.frost', kind: 'quest' },
      { text: 'What lies in the fen?', if: avail('fen_swallowed'), to: 'witch.fen', kind: 'quest' },
      { text: 'Show me your brews.', do: { shop: 'witch' }, kind: 'shop' },
      { text: 'Read my fortune.', to: 'witch.fortune' },
      farewell(),
    ],
  },
  'witch.bog': {
    text: 'The ash-cough is in half the town. I can brew against it, but I need bone dust, five pinches, and soul essence, two drops. The dead carry both. They have no use for it.',
    choices: [{ text: "I'll gather them.", do: { start: 'bog_remedy' }, to: 'witch.ok', kind: 'quest' }, farewell('Not now.')],
  },
  'witch.frost': {
    text: 'Three nights I dreamed it: a heart of rime, still beating, under the Frostfang snow. A blade wearing the shape of a heart. North, ashen thing. Mind the wolves.',
    choices: [{ text: "I'll find it.", do: { start: 'frozen_heart' }, to: 'witch.ok', kind: 'quest' }, farewell('Strange dreams.')],
  },
  'witch.fen': {
    text: 'The fen swallowed a crypt, and the crypt swallowed a sword that drinks souls. A colossus of bone guards it, stitched from everyone the fen ever drowned. South, through the reeds. Find the crypt key first.',
    choices: [{ text: "I'll take the sword.", do: { start: 'fen_swallowed' }, to: 'witch.ok', kind: 'quest' }, farewell('Not today.')],
  },
  'witch.ok': { text: ['Good. Off you go.', "Mm. Don't die. Dead things make poor errand-runners."] },
  'witch.turnin': {
    text: 'Bone dust and soul essence. Yes, yes... Here: draughts for you, and coin for your trouble. The town will cough a little less.',
    choices: [{ text: 'Take them.', do: { complete: 'bog_remedy' }, to: 'witch.hub', kind: 'turnin' }],
  },
  'witch.fortune': {
    text: [
      "I see ash. A great deal of ash. Also a sword. It's always a sword with your sort.",
      "The bones say you'll die again. And again. And get up every time. Lucky bones.",
      'A blue fire in the west. A white one in the north. Go and look, before someone else does.',
      "Your future's foggy. That's the fen, not you. Probably.",
    ],
    next: 'witch.hub',
  },

  // ---------------------------------------------------------------- Sexton Hale, gravekeeper
  gravekeeper: { branch: [
    { if: isA('restless_dead', 'ready'), to: 'grave.turnin' },
    { if: { all: [isA('sealed_letter', 'done'), { notFlag: 'letter_read' }] }, to: 'grave.letter' },
    { if: { met: false }, to: 'grave.first' },
    { to: 'grave.hub' },
  ] },
  'grave.first': { text: "Careful where you step. Everyone here was somebody. I'm Hale. I dig, I bury, and lately I bury the same folk twice.", next: 'grave.hub' },
  'grave.letter': { text: 'A letter? From Pell? Hm. He owes me for three burials and pays in apologies. Typical. My thanks anyway, knight.', do: { flag: 'letter_read' }, next: 'grave.hub' },
  'grave.hub': {
    text: ['The dead are quiet today. Mostly.', "Shovel's sharp, ground's hard. What brings you?", 'A visitor still breathing. Rare thing, these days.'],
    choices: [
      { text: 'Why bury them twice?', if: avail('restless_dead'), to: 'grave.restless', kind: 'quest' },
      { text: 'How goes the digging?', if: isA('restless_dead', 'active'), to: 'grave.restless_wait' },
      { text: 'Tell me of the Bone Fields.', if: avail('oath_beneath'), to: 'grave.oath', kind: 'quest' },
      { text: 'Who lies here?', to: 'grave.lore' },
      farewell(),
    ],
  },
  'grave.restless': {
    text: "Since the Sundering, the dead get up. Skeletons, mostly; the bones remember walking. Put eight down for good and I'll pay what the church pays me. Not much, but it's yours.",
    choices: [{ text: 'Eight it is.', do: { start: 'restless_dead' }, to: 'grave.ok', kind: 'quest' }, farewell('Let them walk.')],
  },
  'grave.ok': { text: ['Good. Aim for the skull.', "I'll dig the holes."] },
  'grave.restless_wait': { text: ['Still walking, are they? Keep at it.', 'Bones in the fields, bones in the woods. Plenty to go round.'], next: 'grave.hub' },
  'grave.turnin': {
    text: "Eight? You've done more good than my shovel in a month. Here. And this: something to keep your soul where it belongs.",
    choices: [{ text: 'Let them rest.', do: { complete: 'restless_dead' }, to: 'grave.hub', kind: 'turnin' }],
  },
  'grave.oath': {
    text: "East lie the Bone Fields, where the old kingdom buried its armies. An altar stands among the graves, and on it a blade sworn to the dead: Grave Oath. The dead obey whoever holds it. Don't let it go to your head.",
    choices: [{ text: "I'll claim it.", do: { start: 'oath_beneath' }, to: 'grave.ok', kind: 'quest' }, farewell('Another time.')],
  },
  'grave.lore': {
    text: [
      'Farmers, mostly. A baker. Two knights who thought they were heroes. Be a better one.',
      "That one's my brother. Never could stay put, and he's worse now.",
      'Half the stones have no names. The ash ate the letters. I remember them anyway.',
    ],
    next: 'grave.hub',
  },
};
})();
