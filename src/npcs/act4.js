// Act IV runtime (ACT4 team): progress, the choice and its endings, and the Epilogue screen.
//   RR.Act4.sync()             sets the chapter flags from what has really happened (bosses dead, crypt depth); safe to call any time
//   RR.Act4.cryptDepth()       deepest floor of the Endless Crypt reached so far
//   RR.Act4.choose(id)         'quench' | 'guard' | 'wear': decides the last shard, then queues the epilogue
//   RR.Act4.pages(id)          the cards of an ending: [{art, title?, text}]; id may also be 'nameless' (after the Crownless King) 'underworld' (after Vael) or 'sky' (after Solenne)
//   RR.openScreen('Epilogue', {id})   plays them
// Events: story:act4_end {ending} (the choice), story:epilogue_done {id} (the cards were read).
// The quests are in src/data/quests_act4.js, the conversations in src/data/dialogue_act4.js.
RR.Act4 = {
  RING: { quench: 'ring_last_flame', guard: 'ring_wardens', wear: 'ring_ashen_crown' },
  REP: { quench: { hollowmere: 12, ashen_cult: -12 }, guard: { hunters: 12, hollowmere: 6 }, wear: { ashen_cult: 20, hollowmere: -8 } },
  flags: () => RR.Cond.flags(),

  // The SANDS team keeps its best depth in saved state: ask its API first, else read any *crypt* or *sands* namespace.
  cryptDepth() {
    const keys = ['best', 'deepest', 'maxDepth', 'depth', 'maxFloor', 'floor', 'record'];
    let best = this.flags().act4_crypt_seen || 0;
    const read = (o) => { if (o && typeof o === 'object') keys.forEach((k) => { if (Number.isFinite(o[k])) best = Math.max(best, o[k]); }); };
    read(RR.EndlessCrypt); read(RR.Crypt);
    Object.keys(RR.state).filter((k) => /crypt|sands/i.test(k)).forEach((k) => read(RR.state[k]));
    return best;
  },

  ended(key) {
    const c = RR.ACT4_CHAPTERS[key];
    if (this.flags()[`act4_${key}_end`]) return true;
    if (c.floor) return this.cryptDepth() >= c.floor;
    return !!(RR.Quests.S().seen.bosses[c.boss] || RR.state.world?.bossesKilled?.[c.boss]);
  },
  sync() {
    if (!RR.ACT4_CHAPTERS || !RR.Quests) return;
    const f = this.flags(), seen = RR.Quests.S().seen;
    let changed = false;
    const set = (k) => { if (!f[k]) { f[k] = true; changed = true; } };
    Object.entries(RR.ACT4_CHAPTERS).forEach(([key, c]) => {
      if (this.ended(key)) { // finished, maybe long before the chapter began: nothing in it is left to do
        set(`act4_${key}_end`); set(`act4_${key}_met`);
        if (!seen.regions[c.region]) { seen.regions[c.region] = true; changed = true; }
        if (c.boss && !seen.bosses[c.boss]) { seen.bosses[c.boss] = true; changed = true; }
      } else if (!RR.NPCS?.[c.npc] && seen.regions[c.region]) set(`act4_${key}_met`); // nobody to meet: never block the story
    });
    if (changed) { RR.Quests.evaluateAll(); RR.Quests.autoStart(); }
  },

  // Puts the Act IV words of each keeper in front of their own dialogue.
  install() {
    const D = RR.DIALOGUE, f = this.flags, active = (q) => RR.Quests.progressState(q) === 'active';
    if (!D || !RR.ACT4_KEEPERS) return;
    Object.entries(RR.ACT4_KEEPERS).forEach(([key, w]) => {
      const c = RR.ACT4_CHAPTERS[key], npc = RR.NPCS?.[c.npc], id = `act4.${key}`;
      if (!npc || npc.dialogue === id) return;
      const own = D[npc.dialogue || c.npc] ? npc.dialogue || c.npc : null;
      const out = [...(own ? [{ text: 'Let us speak of other things.', to: own }] : []), { text: 'Farewell.', kind: 'leave' }];
      const go = { text: w.go, to: `${id}.yes`, kind: 'quest', do: () => { f()[`act4_${key}_met`] = true; RR.Quests.evaluateAll(); } };
      D[id] = { branch: [
        { if: () => active(c.quest) && !f()[`act4_${key}_met`], to: `${id}.first` },
        { if: () => !!f()[`act4_${key}_end`] && !!f().dawn_returned && !f()[`act4_${key}_after`], to: `${id}.after` },
        { to: own || `${id}.idle` },
      ] };
      D[`${id}.first`] = { text: w.first, choices: [{ text: w.ask[0], to: `${id}.ask` }, go] };
      D[`${id}.ask`] = { text: w.ask[1], choices: [go] };
      D[`${id}.yes`] = { text: w.yes, choices: out };
      D[`${id}.after`] = { do: { flag: `act4_${key}_after` }, text: w.after, choices: out };
      D[`${id}.idle`] = { text: 'Safe roads, {player}.' };
      npc.dialogue = id;
    });
  },

  choose(ending) {
    const f = this.flags();
    if (f.act4_choice || !this.RING[ending]) return;
    f.act4_ending = ending;
    f.act4_choice = true;
    f.act4_epilogue = ending; // owed until the cards have been read, even across a reload
    Object.entries(this.REP[ending]).forEach(([k, n]) => RR.Rep?.add?.(k, n));
    const shards = RR.Inventory?.count?.('crown_shard') || 0;
    if (shards) RR.Inventory.remove('crown_shard', shards);
    RR.Quests.giveItem(this.RING[ending], 1);
    RR.Quests.evaluateAll();
    RR.bus.emit('story:act4_end', { ending });
    RR.Save?.requestSave?.();
  },

  // Plays an owed epilogue as soon as no other screen is open.
  playOwed() {
    const id = this.flags().act4_epilogue;
    if (!id || RR.EDITOR || RR.Dialogue?.active || RR.UIKit?.stack?.length) return;
    const gs = RR.UIKit?.gameScene?.();
    if (gs?.player && gs.player.state !== 'dead' && !gs._dying && gs.sys.isActive()) RR.openScreen?.('Epilogue', { id });
  },

  // ---------------------------------------------------------------- the cards
  pages(id) {
    const art = `act4/ending_${id}`, hero = RR.state.appearance?.name || 'the wanderer';
    if (id === 'nameless') return [
      { art, title: 'THE KING BEFORE KINGS', text: 'He does not fall. He sits, the way a tired man sits at the end of a long day, and the light goes out of him in threads: a soldier\'s, a saint\'s, a queen\'s, a king\'s. Each one stops beside you for a moment, as if to ask the way. Then it climbs the stair.' },
      { art, text: 'In Duskhold a burned knight\'s armour stands empty at last. In the fen, sixty-three names are only names again. High in Blackspire a man\'s voice finishes a lullaby that it began eleven years ago.' },
      { art, text: 'He turns the place where his eyes should be toward you. He has no name to give; they cut it away with his light. But you have carried a piece of him across the whole world and back, twice, and you think you know what he is asking.' },
      { art, text: 'So you sit down on the step beside him and tell him the story. All of it. The tavern, the six blades, the king, the morning. And when you come to the part where somebody ought to have a name, you stop, and you give him one. It is nobody\'s business but yours and his.' },
      { art: 'act4/ending_quench', title: 'THE END OF THE TELLING', text: `In Hollowmere, Maren looks up from the bar. The lantern in the window has gone out by itself, for the first time since she lit it. She reaches for a match, and stops, and looks at the street, full of sun. "Well," she says. "${hero} will find the way."` },
    ];
    if (id === 'underworld') return [
      { title: 'THE LIGHT GOES OUT', text: 'Vael does not roar. The ring breaks, and the fire runs down into the rock, and for the first time since there were kings it is simply dark at the bottom of the world.' },
      { text: 'Then the chains start to fall, all over the Pit. It sounds like rain. The rows of the Orchard stand up, look about them, and leave.' },
      { title: 'THE WAY UP', text: `You climb for a long time. In Lantern Square somebody has put a chair beside the door, and a blanket, and a bowl that is still warm. ${hero} sits down.` },
      { title: 'NOT QUITE THE END', text: 'In the morning there is a thread of light standing in the square where the door was. It goes straight up into the clouds, and it does not come down. (Act VI: climb the light.)' },
    ].map((p) => ({ art: 'under/ending', ...p }));
    if (id === 'sky') return [
      { title: 'THE SUN SETS', text: 'Solenne lowers the bright sword and looks up, as if he has heard someone call his name from a long way off. Then, for the first time in a thousand years, the sun up here begins to go down.' },
      { text: 'The clouds turn gold, then red, and part under the isles like a curtain. Below them is the whole world: the fen, the peaks, the sea, a small town with a lantern in a window. It is evening in all of it, and the lamps are coming on.' },
      { text: 'He sits down on his throne, which is only a chair of white stone after all, and holds out the empty crown. You do not take it. He nods, as though that was the right answer, and he is gone before the light reaches him.' },
      { title: 'THE WAY DOWN', text: `The light carries you down slowly. In Lantern Square there are two chairs now, and a pot of tea between them. ${hero} sits down in one, and for once nobody needs anything.` },
      { title: 'ASHEN CROWN', text: 'You have beaten the game. Thank you for playing.' },
    ].map((p) => ({ art: 'sky/ending', ...p }));
    const out = { // the choice itself
      quench: [
        { title: 'THE LAST OF THE OLD SUN', text: 'Ysolde lets you do it. The shard goes into the flame, and for one breath the chapel is brighter than noon. Everyone there sees the same thing: a man with no crown, walking away from them down a long road, not looking back. Then there is a hiss, and a smell of rain.' },
        { text: 'The flame that outlived the sun is a curl of smoke. Nobody speaks. And then a child says, quite loudly, that it is not dark. She is right. It is eleven in the morning.' },
      ],
      guard: [
        { title: 'NINE NAMES', text: 'They carry it north in an iron box, and nobody carries it for longer than an hour. Where the snow never melts they cut a room out of the rock, and hang a lantern in it, and put in two chairs. There are always two chairs.' },
        { text: 'It talks to them. Of course it does. They talk over it, about sheep, and weather, and whose turn it is to cook. In the spring Aldric reports that the shard has been heard to sigh.' },
      ],
      wear: [
        { title: 'THE HAND THAT HOLDS IT', text: 'You keep it. You are careful. You never put it on. You win your battles more easily now, and you sleep a little less, and when you walk into a room the candles bow. The harvest is the best that anyone remembers.' },
        { text: 'On the Bone Fields somebody has started to carve a throne. Nobody asked them to. They say it is only in case. You should go out there and tell them to stop. You will. Tomorrow, you will.' },
      ],
    }[id];
    if (!out) return [];
    const tier = (k) => (!RR.Rep ? 1 : RR.Rep.atLeast(k, 'friendly') ? 2 : RR.Rep.atLeast(k, 'neutral') ? 1 : 0);
    out.push({ text: 'Beyond the edges of the old map, an owl complains in the Pale Wood. A caravan crosses the Hollow Sea by daylight, singing. The Wyrmspine is dark and still, and one old man there has bought a dog. Out in the bay, at the lowest tide of the year, nothing rings at all.' });
    out.push({ title: 'HOLLOWMERE', text: [
      'Hollowmere grows. They name a street after the day the sun came back, and they do not name one after you. People step aside when you walk down it. It is not quite fear. It is not quite anything else.',
      'Hollowmere grows. There are two hundred and thirty-one of them now, and Aldric has started a second page. There is always a bowl kept warm for you at the Last Lantern, and somebody is usually arguing about who gets to bring it.',
      'Hollowmere grows. The school has three pupils, and all three of them are called after you, which is causing difficulties. Maren hangs a second lantern beside the first. "That one is yours," she says. "Come home and light it."',
    ][tier('hollowmere')] });
    const hunters = [
      'The lodge in the peaks keeps its door shut to you.',
      'The hunters nod when they pass you on the road, which is, from hunters, a speech.',
      'There is a blade-hook by the fire in the hunters\' lodge with your name burned into the wood.',
    ][tier('hunters')];
    const cult = [
      'Of the Ashen Cult nothing is left but robes on the wire, and there are people in the town who cross the street so as not to look at them, or at you.',
      'The camp on the Bone Fields thins out, one by one. They come in by the east gate, without robes, and ask if there is any work.',
      id === 'wear' ? 'The Ashen Cult kneels when you ride by. You have asked them not to. They thank you for asking.' : 'Those who wore the ash have dug a garden on the Bone Fields. The first thing to come up was a weed. They put a fence around it.',
    ][tier('ashen_cult')];
    out.push({ text: `${hunters} ${cult}` });
    const C = RR.Companions, has = (k) => !!C?.recruited?.(k), up = (k) => !!C?.upgraded?.(k), mates = [];
    if (has('kaela')) mates.push(up('kaela') ? 'Kaela hunts with the door unbarred now. She says it is for the air.' : 'Kaela goes back to her peaks. Every month or so there is a brace of hares on your doorstep, and no note.');
    if (has('barrow_knight')) mates.push(up('barrow_knight') ? 'Ser Halward stands his last watch at the town gate, at his own request. At sunrise he salutes it, and the armour, very gently, sits down.' : 'Ser Halward walks the old road from end to end, looking for anyone who still needs escorting home.');
    if (has('ashborn_mage')) mates.push(up('ashborn_mage') ? 'Veyra lights the lamps of Hollowmere each evening with her bare hands. The children have stopped being afraid of it. So has she.' : 'Veyra goes back to the Ashen Wood. In spring there is one green branch, and she writes to tell you. It is the whole letter.');
    out.push({ text: mates.length ? mates.join(' ') : 'You walked all of that road by yourself. People ask you about it, sometimes: whether it was lonely. You tell them there was always a light in the window. It is nearly an answer.' });
    out.push({ title: 'THE LONG MORNING', text: id === 'wear'
      ? 'The sun comes up the next day, and the next. You are there to see it every time, since you have rather stopped sleeping. It is beautiful. Some mornings you have to remind yourself to look at it, and not at how much of it there is.'
      : `The sun comes up the next day, and the next. After a while nobody goes out into the street to watch. That is how you know that it is over. There are still roads out there, ${hero}, and things at the end of them. But they will keep until after breakfast.` });
    return out.map((p) => ({ art, ...p }));
  },
};

// ---------------------------------------------------------------- wiring
(() => {
  const A = RR.Act4;
  RR.bus.on('crypt:floor', (e = {}) => { const n = Number(e.floor ?? e.depth); if (n > (A.flags().act4_crypt_seen || 0)) A.flags().act4_crypt_seen = n; });
  ['boss:end', 'region:enter', 'dungeon:enter', 'dungeon:exit', 'game:loaded', 'quest:started', 'crypt:floor'].forEach((ev) => RR.bus.on(ev, () => A.sync()));
  RR.bus.on('enemy:killed', (e = {}) => { if (e.enemy?.boss) A.sync(); });
  RR.addWorldPlugin({
    name: 'act4',
    create(scene) { A.install(); scene._act4Next = 0; },
    update(scene, time) {
      if (time < (scene._act4Next || 0)) return;
      scene._act4Next = time + 700;
      if (A.flags().act4_epilogue) A.playOwed();
      if (RR.Quests.progressState('mq4_sea') === 'active') A.sync(); // the crypt may count its floors without an event
    },
  });
})();

// ---------------------------------------------------------------- the Epilogue screen: a painting, a few lines, E to go on
RR.EpilogueScreen = RR.registerScene(class Epilogue extends Phaser.Scene {
  constructor() { super('Epilogue'); }

  create(data = {}) {
    const K = RR.UIKit, W = RR.VIEW_W;
    K.init(this);
    RR.Screens?.holdWorld?.(this);
    this.id = data.id;
    this.cards = RR.Act4.pages(data.id);
    Object.assign(this, { n: -1, parts: [], shown: null, over: false, readyAt: 0 }); // Phaser reuses the scene object
    this.add.rectangle(0, 0, W, RR.VIEW_H, 0x050308, 1).setOrigin(0).setInteractive().on('pointerup', () => this.next());
    this.frame = this.add.rectangle(W / 2, 24, 244, 100, 0x2a2430, 1).setOrigin(0.5, 0);
    this.art = this.add.image(W / 2, 26, '__DEFAULT').setOrigin(0.5, 0).setVisible(false);
    this.hint = K.text(this, W / 2, RR.VIEW_H - 16, '', { font: 'small', color: 0x8a7e6a, align: 'center' });
    this.input.keyboard.on('keydown', (e) => { if (['e', 'E', ' ', 'Enter'].includes(e.key) || RR.Keys.is('interact', e)) this.next(); });
    this.cameras.main.fadeIn(900, 0, 0, 0);
    this.next();
  }

  next() {
    if (this.over || this.time.now < this.readyAt) return;
    if (++this.n >= this.cards.length) { this.finish(); return; }
    this.readyAt = this.time.now + 500; // a held key must not run through the cards
    const K = RR.UIKit, c = this.cards[this.n], W = RR.VIEW_W;
    this.parts.forEach((p) => p.destroy());
    this.parts = [];
    if (this.shown !== c.art) {
      this.shown = c.art;
      const ok = this.textures.exists(c.art);
      this.art.setVisible(ok); this.frame.setVisible(ok);
      if (ok) { this.art.setTexture(c.art).setAlpha(0); this.tweens.add({ targets: this.art, alpha: 1, duration: 900 }); }
    }
    let y = 136;
    if (c.title) { this.parts.push(K.text(this, W / 2, y, c.title, { font: 'title', color: 0xf0d080, align: 'center' })); y += 20; }
    this.parts.push(K.text(this, 60, y, c.text, { color: 0xd8cdb4, maxWidth: W - 120 }));
    this.parts.forEach((p, i) => { p.setAlpha(0); this.tweens.add({ targets: p, alpha: 1, delay: i * 250, duration: 600 }); });
    this.hint.setText(`${this.n + 1} / ${this.cards.length}     E  continue     Esc  skip`);
    RR.bus.emit('ui:click', {});
  }

  handleEsc() { this.finish(); return true; }

  finish() {
    if (this.over) return;
    this.over = true;
    const f = RR.Act4.flags();
    if (f.act4_epilogue === this.id) delete f.act4_epilogue;
    RR.Save?.requestSave?.();
    RR.bus.emit('story:epilogue_done', { id: this.id });
    RR.closeScreen('Epilogue');
  }
});
