// The people of the outposts (v1.4, src/world/strongholds.js): two sorts of settler, who talk about the place they live in.
{
const here = () => { const s = RR.UIKit.gameScene(), p = s?.player; return p && (RR.regionAt(p.x, p.y) || 'elder_downs'); };
const place = () => RR.STRONGHOLDS[here()] || RR.STRONGHOLDS.elder_downs;
RR.NPCS.settler_a = { id: 'settler_a', name: 'Settler', title: 'Of the new outpost', wander: 0, sprite: 'npcs/settler_a_idle', portrait: 'portraits/settler_a', dialogue: 'settler' };
RR.NPCS.settler_b = { ...RR.NPCS.settler_a, id: 'settler_b', sprite: 'npcs/settler_b_idle', portrait: 'portraits/settler_b' };
['a', 'b'].forEach((k) => { RR.SPAWN_SPRITES[`npc_settler_${k}`] = `npcs/settler_${k}_idle`; RR.ANIM_FPS[`npcs/settler_${k}_idle`] = 2; });
RR.NPCS.outpost_trader = { id: 'outpost_trader', name: 'Trader', title: 'Of the new outpost', wander: 0, sprite: 'npcs/outpost_trader_idle', portrait: 'portraits/outpost_trader', dialogue: 'outpost_trader' };
RR.SPAWN_SPRITES.npc_outpost_trader = 'npcs/outpost_trader_idle';
RR.ANIM_FPS['npcs/outpost_trader_idle'] = 2;
RR.SHOPS.outpost = { name: 'The Outpost Stall', npc: 'outpost_trader', get stock() { return RR.Outposts.wares(RR.STRONGHOLDS[here()] ? here() : 'elder_downs'); } };
const D = RR.DIALOGUE, O = RR.Outposts, task = () => O.task(here());
D.outpost_trader = {
  text: ['Three days on the road, and somebody had already put the kettle on.', 'I buy what the land gives and sell it to whoever is standing here.', () => (O.level(here()) > 1 ? 'With guards at the fire I can stock the good things.' : 'If this place ever has guards, I will send for better wares.')],
  choices: [{ text: 'What do you have?', do: { shop: 'outpost' }, kind: 'shop' }, { text: 'Trade well.', kind: 'leave' }],
};
D['settler.need'] = { branch: [{ if: () => !task(), to: 'settler.full' }, { if: () => task().done, to: 'settler.ready' }, { to: 'settler.task' }] };
D['settler.full'] = { text: 'Look at it. There is a well. People argue about whose turn it is. It is a hamlet.', next: 'settler' };
D['settler.task'] = { text: () => { const t = task(); return O.level(here()) ? `There are traders now, and what trades gets robbed. Guards would come if the land were safer. ${t.text}: ${t.have} of ${t.need}.` : `A trader would stop here if we had something to start with. ${t.text}: you have ${t.have} of ${t.need}.`; }, next: 'settler' };
D['settler.ready'] = {
  text: () => (O.level(here()) ? 'It is done? Then I can write to them tonight. They will be here by morning.' : 'You have it all with you. That is enough to begin.'),
  choices: [{ text: () => (O.level(here()) ? 'Send for the guards.' : `Take it. (${task().need} ${RR.ITEMS[task().item].name})`), do: () => O.finish(here()), to: 'settler.thanks' }, { text: 'Not yet.', kind: 'leave' }],
};
D['settler.thanks'] = { text: 'I will remember who carried it here.', next: 'settler' };
D.settler = {
  text: [() => `We saw the beacon from the road. ${place().place} has a roof again, or half of one.`, 'Sit by the fire. It is warmer than it looks.', 'The children count the lights at night. They are teaching me the names.'],
  choices: [
    { text: 'Does this place need anything?', to: 'settler.need', if: () => !!task() },
    { text: 'What was this place?', to: 'settler.place' },
    { text: 'Is anywhere still held?', to: 'settler.held' },
    { text: 'Keep the fire up.', kind: 'leave' },
  ],
};
D['settler.place'] = { text: () => place().lore, next: 'settler' };
D['settler.held'] = { text: () => { const h = Object.keys(RR.STRONGHOLDS).filter((id) => !RR.Strongholds.won(id) && RR.Passes.isOpen(id)).map((id) => RR.STRONGHOLDS[id].place); return h.length ? `They still hold ${h.slice(0, 3).join(', ')}.` : 'Nowhere you can walk to. Imagine that.'; }, next: 'settler' };
}
