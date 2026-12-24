// The people of the outposts (v1.4, src/world/strongholds.js): two sorts of settler, who talk about the place they live in.
{
const here = () => { const s = RR.UIKit.gameScene(), p = s?.player; return p && (RR.regionAt(p.x, p.y) || 'elder_downs'); };
const place = () => RR.STRONGHOLDS[here()] || RR.STRONGHOLDS.elder_downs;
RR.NPCS.settler_a = { id: 'settler_a', name: 'Settler', title: 'Of the new outpost', wander: 0, sprite: 'npcs/settler_a_idle', portrait: 'portraits/settler_a', dialogue: 'settler' };
RR.NPCS.settler_b = { ...RR.NPCS.settler_a, id: 'settler_b', sprite: 'npcs/settler_b_idle', portrait: 'portraits/settler_b' };
['a', 'b'].forEach((k) => { RR.SPAWN_SPRITES[`npc_settler_${k}`] = `npcs/settler_${k}_idle`; RR.ANIM_FPS[`npcs/settler_${k}_idle`] = 2; });
const D = RR.DIALOGUE;
D.settler = {
  text: [() => `We saw the beacon from the road. ${place().place} has a roof again, or half of one.`, 'Sit by the fire. Nobody here will ask you for anything.', 'The children count the lights at night. They are teaching me the names.'],
  choices: [
    { text: 'What was this place?', to: 'settler.place' },
    { text: 'Is anywhere still held?', to: 'settler.held' },
    { text: 'Keep the fire up.', kind: 'leave' },
  ],
};
D['settler.place'] = { text: () => place().lore, next: 'settler' };
D['settler.held'] = { text: () => { const h = Object.keys(RR.STRONGHOLDS).filter((id) => !RR.Strongholds.won(id) && RR.Passes.isOpen(id)).map((id) => RR.STRONGHOLDS[id].place); return h.length ? `They still hold ${h.slice(0, 3).join(', ')}.` : 'Nowhere you can walk to. Imagine that.'; }, next: 'settler' };
}
