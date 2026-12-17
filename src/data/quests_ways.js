// Faction quests (WAYS team): two each for Hollowmere, the Hunters and the Ashen Cult. They open at a certain standing
// (RR.Rep, src/data/factions.js). Dialogue, and the choices that pay out standing: src/data/dialogue_ways.js.
(() => {
const rep = (f, tier) => () => !!RR.Rep?.atLeast(f, tier);
const done = (q) => ({ quest: q, is: 'done' });
const npc = (id, o) => Object.defineProperty(o, 'target', { enumerable: true, get: () => RR.npcTarget?.(id) || null }); // resolved when the atlas asks
const Q = {
  // ---------------------------------------------------------------- Hollowmere
  ways_grain: {
    title: 'Two Hundred and Seven', giver: 'reeve', turnIn: 'reeve', region: 'hollowmere',
    requires: [done('mq_last_lantern'), rep('hollowmere', 'friendly')],
    summary: 'Grain is going missing from the town store. Aldric trusts you to ask quietly.',
    journal: 'Aldric counts the grain every night, and every week it comes up two sacks short. He will not accuse anyone in a town this small. He wants someone people like to ask the questions: first the sexton, who is awake when nobody else is, and then whoever the sexton names.',
    journalDone: 'The count comes out even now, or Aldric has stopped saying when it does not. Either way, I know where the sacks went, and who ate.',
    steps: [
      npc('gravekeeper', { type: 'flag', flag: 'ways_grain_hale', text: 'Ask Sexton Hale who walks the town at night' }),
      npc('merchant', { type: 'flag', flag: 'ways_grain_pell', text: 'Put it to Pell Marrow' }),
    ],
    rewards: { gold: 160, items: { potion_health_greater: 2 } },
  },
  ways_lantern_road: {
    title: 'The Lantern Road', giver: 'barkeep', turnIn: 'barkeep', region: 'hollowmere',
    requires: rep('hollowmere', 'honoured'),
    summary: 'Carry the Last Lantern\'s flame to three cold waystations, so that travellers can find their way in.',
    journal: 'Before the Sundering there was a fire at every day\'s walk, and the last one was the lantern in Maren\'s window. She has cut me a taper from the lantern itself. If I kneel at the fires on the Downs, in the fen and on the Bone Fields and feed them with it, the road will be lit again from three sides.',
    journalDone: 'Maren stood in the door and looked north, east and south in turn. "There," she said. "Now they only have to walk." The first carter from the Downs came in two nights later.',
    steps: [
      { type: 'flag', flag: 'ways_lit_elder_downs', text: 'Rest at the bonfire on the Elder Downs and feed it with the taper', target: { region: 'elder_downs', place: 'downs_crossing' } },
      { type: 'flag', flag: 'ways_lit_weeping_fen', text: 'Rest at the bonfire in the Weeping Fen', target: { region: 'weeping_fen', place: 'mirewatch' } },
      { type: 'flag', flag: 'ways_lit_bone_fields', text: 'Rest at the bonfire on the Bone Fields', target: { region: 'bone_fields', place: 'ashen_camp' } },
    ],
    rewards: { gold: 250, items: { soul_lantern: 1 } },
  },

  // ---------------------------------------------------------------- the Hunters
  ways_old_grey: {
    title: 'The Old Grey', giver: 'huntress', turnIn: 'huntress', region: 'frostfang',
    requires: [done('kaela_white_hunt'), rep('hunters', 'friendly')],
    summary: 'Something taught the wolves to hunt in silence. Kaela wants its guard thinned and its den found.',
    journal: 'Kaela has found the one that teaches them: an old grey she-wolf who was here before the Sundering and has outlived every hunter who went after her. Thin the pack around her, Kaela says, and she will have to move the den. Then we will have a decision to make. She said "we". I do not think she noticed.',
    journalDone: 'The old grey is dealt with, one way or the other. Kaela carved a small wolf above the lodge door and would not say whether it was a trophy or a warning.',
    steps: [{ type: 'kill', enemy: 'wolf', region: ['frostfang', 'elder_downs'], count: 7, text: 'Thin the old grey\'s pack in the peaks and on the Downs', target: { region: 'frostfang', place: 'wolfjaw_pass' } }],
    rewards: { gold: 180, items: { potion_health_greater: 2 } },
  },
  ways_lodge_table: {
    title: 'A Place at the Table', giver: 'huntress', turnIn: 'huntress', region: 'blackspire',
    requires: [done('ways_old_grey'), rep('hunters', 'honoured')],
    summary: 'To sit at the lodge table, bring down something that hunts you back.',
    journal: 'There are nine chairs at the lodge table and Kaela eats alone at it. The rule is older than she is: to take a chair, bring down something that was hunting you. She says the blight knights of Blackspire will do. Three, because the first might be luck and the second might be temper.',
    journalDone: 'I have a chair. Kaela set two bowls out without a word. It was the best stew I have ever had, and it was not good stew.',
    steps: [
      { type: 'reach', region: 'blackspire', text: 'Cross into Blackspire (east of Frostfang)' },
      { type: 'kill', enemy: 'blight_knight', count: 3, text: 'Bring down blight knights', target: { region: 'blackspire', place: 'kingsroad' } },
    ],
    rewards: { gold: 300, items: { 'frost_mail|knight_plate': 1 } },
  },

  // ---------------------------------------------------------------- the Ashen Cult
  ways_crates: {
    title: 'Unmarked Crates', giver: 'merchant', turnIn: 'merchant', region: 'bone_fields',
    requires: [done('teeth_on_the_road'), { flag: 'ways_cult_talk' }, rep('ashen_cult', 'neutral')],
    onStart: { give: { ways_crate: 1 } },
    summary: 'Pell has a crate for the Ashen Camp, and he would rather you did not ask who lives there.',
    journal: 'Pell sells to the cult of the Hollow Crown. Not weapons, he says, and he looked me in the eye when he said it, which he never does. There is a chalk crown on the ground by the fire at the Ashen Camp, on the Bone Fields. I am to leave the crate on it and go. The lid is not nailed very well.',
    journalDone: 'Bread, bandages and Nettle\'s cough draught. The people at the Ashen Camp are the ones Hollowmere had no beds for. The cult took them in. It also took them in.',
    steps: [{ type: 'flag', flag: 'ways_crate_left', text: 'Leave the crate on the chalk crown at the Ashen Camp', target: { region: 'bone_fields', place: 'ashen_camp' } }],
    rewards: { gold: 110, items: { potion_soul: 1 } },
  },
  ways_voices: {
    title: 'What the Crown Keeps', giver: 'patron_widow_kess', turnIn: 'patron_widow_kess', region: 'hollowmere',
    requires: [done('ways_crates'), rep('ashen_cult', 'friendly')],
    summary: 'The cult has told Widow Kess that the crown remembers her husband\'s voice. It is true. That is the trouble.',
    journal: 'A woman from the Ashen Camp told Kess that the Hollow Crown keeps the voice of everyone the ash ever took, and that with three drops of soul essence the cult can let one of them speak. Ysolde told me the same thing about the crown, as a warning. Kess is not asking me whether it is safe. She is asking me for three drops of soul essence.',
    journalDone: 'I made the choice, or I made Kess\'s choice for her. I have gone over it since. I do not think there was a kind one.',
    steps: [{ type: 'collect', items: { soul_essence: 3 }, text: 'Gather three drops of soul essence' }],
    rewards: { take: { soul_essence: 3 }, gold: 120, items: { ring_onyx: 1 } },
  },
};
Object.entries(Q).forEach(([id, q]) => { q.id = id; q.objectives = q.steps; });
Object.assign(RR.QUEST_DEFS = RR.QUEST_DEFS || {}, Q);
if (RR.ITEMS && !RR.ITEMS.ways_crate) RR.ITEMS.ways_crate = { id: 'ways_crate', name: 'Unmarked Crate', type: 'key', rarity: 'uncommon', icon: 'ways/crate', stack: 1, stats: {}, price: 0, noSell: true, quest: true,
  lore: 'No label, no seal. It smells of fresh bread and fen herbs, which is not what you expected.' };

// The Lantern Road: resting at a fire while the quest runs feeds it.
RR.bus.on('bonfire:rest', ({ scene } = {}) => {
  if (scene?.scene.key !== 'World' || RR.Quests.progressState('ways_lantern_road') !== 'active') return;
  const flag = `ways_lit_${scene.currentRegion}`, f = RR.Cond.flags();
  if (f[flag] || !Q.ways_lantern_road.steps.some((s) => s.flag === flag)) return;
  f[flag] = true;
  RR.bus.emit('toast', { text: 'The fire takes the lantern\'s flame and stands up straight.', color: 0xf0d080 });
  RR.Quests.evaluateAll();
});

// Unmarked Crates: the chalk crown by the Ashen Camp fire.
RR.addWorldPlugin({
  name: 'ways_crate_mark',
  create(scene) {
    const o = scene.scene.key === 'World' && RR.regionOrigin?.('bone_fields');
    if (!o || !scene.textures.exists('ways/crate_mark')) return;
    const T = RR.TILE, x = (o.tx + 9.5) * T, y = (o.ty + 13.5) * T, flags = () => RR.Cond.flags();
    const state = () => RR.Quests.progressState('ways_crates');
    const mark = scene.add.image(x, y, 'ways/crate_mark').setDepth(5), crate = scene.add.image(x, y - 2, 'ways/crate').setDepth(y + 5);
    const show = () => { mark.setVisible(state() !== null); crate.setVisible(!!flags().ways_crate_left && state() !== 'done'); };
    show();
    const evs = ['quest:started', 'quest:progress', 'quest:completed'];
    evs.forEach((e) => RR.bus.on(e, show));
    scene.events.once('shutdown', () => evs.forEach((e) => RR.bus.off(e, show)));
    RR.Interact.add(scene, mark, {
      label: 'Leave the crate', range: 24, enabled: () => state() === 'active' && !flags().ways_crate_left,
      onUse: () => {
        RR.Inventory?.remove?.('ways_crate', 1);
        flags().ways_crate_left = true;
        RR.bus.emit('toast', { text: 'The lid slips. Bread, bandages, cough draught. Somewhere behind the tents, a child coughs.' });
        RR.Quests.evaluateAll();
        show();
      },
    });
  },
});
})();
