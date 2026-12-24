// Travellers met by the road (v1.4, src/world/wayside.js): they say what lies near, and walk on.
{
const W = { id: 'wayfarer', name: 'Traveller', title: 'Resting by the road', wander: 0, sprite: 'npcs/settler_a_idle', portrait: 'portraits/settler_a', dialogue: 'wayfarer' };
RR.NPCS.wayfarer = W;
RR.NPCS.wayfarer_b = { ...W, id: 'wayfarer_b', sprite: 'npcs/settler_b_idle', portrait: 'portraits/settler_b' };
const hint = () => { const p = RR.UIKit.gameScene()?.player; return p ? RR.Wayside.hint(p.x, p.y) : 'Mind the road.'; };
const D = RR.DIALOGUE;
D.wayfarer = {
  text: ['Sit, if you like. The road will still be there.', 'You have the look of somebody going the wrong way on purpose.', 'My feet have stopped talking to me. Good. They only ever complained.'],
  choices: [
    { text: 'What lies near here?', to: 'wayfarer.near' },
    { text: 'Where are you going?', to: 'wayfarer.where' },
    { text: 'Safe roads.', kind: 'leave' },
  ],
};
D['wayfarer.near'] = { text: hint, next: 'wayfarer' };
D['wayfarer.where'] = { text: ['To wherever the next lamp is. Then the one after.', 'Home, if it is where I left it.', 'I follow the lit beacons. It is a short walk so far.'], next: 'wayfarer' };
}
