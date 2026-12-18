// Skill tree data (GROWTH team): three constellations of twelve perks, and Weapon Mastery on a second page (`page: 1`). Effects live in src/systems/progression.js
// (RR.Perks) and src/entities/player.js; the screen is src/scenes/SkillTree.js.
// Perk: {name, branch, x, y (position on the 480x270 sky), ranks (default 1), req: [ids, any one of them opens it],
//   text: string or (rank) => string, stats: per-rank bonus folded into RR.Stats, capstone}
// Icons: assets/growth/perks/<id>.png (12x12).
RR.SKILL_BRANCHES = {
  blade:    { name: 'Blade',    x: 82,  color: 0xf08a4a, dim: 0x5a2a20 },
  arcane:   { name: 'Arcane',   x: 240, color: 0x8ab0ff, dim: 0x2a3668 },
  survival: { name: 'Survival', x: 398, color: 0x8ad07a, dim: 0x244a34 },
  mastery:  { name: 'Weapon Mastery', x: 240, color: 0xc8d4e8, dim: 0x343a4a, page: 1 },
};
RR.SKILL_PAGES = [{ name: 'Constellations', tab: 'Skills', sky: 'growth/sky' }, { name: 'Weapon Mastery', tab: 'Mastery', sky: 'growth/sky_mastery' }];
RR.CAPSTONE_POINTS = 10; // points in the branch before its capstone opens

RR.SKILLS = {
  // ------------------------------------------------------------------ BLADE (a sword)
  keen_edge: { name: 'Keen Edge', branch: 'blade', x: 82, y: 186, ranks: 3, text: (r) => `Your attacks deal ${r * 1.5}% more damage.` },
  long_arm: { name: 'Long Arm', branch: 'blade', x: 82, y: 161, req: ['keen_edge'], stats: { reach: 2 }, text: 'Your swings reach a little further.' },
  fourth_cut: { name: 'Fourth Cut', branch: 'blade', x: 82, y: 138, req: ['long_arm'], text: 'Your combo gains a fourth hit: a full spin that strikes everything around you.' },
  quick_hands: { name: 'Quick Hands', branch: 'blade', x: 38, y: 138, ranks: 2, req: ['fourth_cut'], text: (r) => `Heavy attacks charge ${r * 15}% faster.` },
  open_vein: { name: 'Open Vein', branch: 'blade', x: 126, y: 138, ranks: 2, req: ['fourth_cut'], text: (r) => `The last hit of a combo makes foes bleed for 3 seconds, for ${r * 15}% of your damage each second.` },
  cold_riposte: { name: 'Cold Riposte', branch: 'blade', x: 62, y: 112, req: ['fourth_cut'], text: 'After a perfect dodge, every foe your next swing hits takes a critical blow, and you have a second longer to land it.' },
  sunder: { name: 'Sunder', branch: 'blade', x: 102, y: 112, req: ['fourth_cut'], text: 'Heavy attacks break a foe\'s balance half again as fast, so big enemies stagger sooner.' },
  crescent_wave: { name: 'Crescent Wave', branch: 'blade', x: 62, y: 86, req: ['cold_riposte'], text: 'A heavy attack throws a wave of light that passes through foes for half of your damage.' },
  executioner: { name: 'Executioner', branch: 'blade', x: 102, y: 86, req: ['sunder'], text: 'You deal 20% more damage to foes below a quarter of their health.' },
  iron_stance: { name: 'Iron Stance', branch: 'blade', x: 62, y: 60, req: ['crescent_wave'], text: 'Blows no longer interrupt you while you charge a heavy attack, and they hurt 25% less.' },
  blood_momentum: { name: 'Blood Momentum', branch: 'blade', x: 102, y: 60, req: ['executioner'], text: 'A kill returns 20 stamina and makes your swings 12% faster for 3 seconds.' },
  echoing_blade: { name: 'Echoing Blade', branch: 'blade', x: 82, y: 34, capstone: true, req: ['iron_stance', 'blood_momentum'], text: 'Half a second after the last hit of a combo, a phantom blade repeats it for 40% of its damage.' },

  // ------------------------------------------------------------------ ARCANE (a flame)
  deep_well: { name: 'Deep Well', branch: 'arcane', x: 240, y: 186, ranks: 3, stats: { maxMana: 6 }, text: (r) => `You hold ${r * 6} more mana.` },
  kindled_mind: { name: 'Kindled Mind', branch: 'arcane', x: 208, y: 170, ranks: 3, req: ['deep_well'], stats: { spellPower: 3 }, text: (r) => `Your spells deal ${r * 3}% more damage.` },
  blade_communion: { name: 'Blade Communion', branch: 'arcane', x: 272, y: 170, req: ['deep_well'], text: 'Striking a foe with your blade returns 1 mana.' },
  forked_spell: { name: 'Forked Spell', branch: 'arcane', x: 240, y: 152, req: ['deep_well'], text: 'When a spell hits, a spark leaps to another foe nearby for 35% of the damage.' },
  quick_tongue: { name: 'Quick Tongue', branch: 'arcane', x: 197, y: 138, ranks: 2, req: ['kindled_mind'], text: (r) => `Your spells are ready again ${r * 8}% sooner.` },
  spellblade: { name: 'Spellblade', branch: 'arcane', x: 283, y: 138, req: ['blade_communion'], text: 'After casting a spell, your next swing within 3 seconds deals 35% more damage.' },
  familiar_flame: { name: 'Familiar Flame', branch: 'arcane', x: 240, y: 118, req: ['forked_spell'], text: 'Each spell leaves a wisp behind that hunts down the nearest foe.' },
  overflow: { name: 'Overflow', branch: 'arcane', x: 203, y: 106, req: ['quick_tongue'], text: 'A spell cast at full mana deals 25% more damage.' },
  mana_ward: { name: 'Mana Ward', branch: 'arcane', x: 277, y: 106, req: ['spellblade'], text: 'While you have mana, a fifth of every blow drains it instead of your health.' },
  lingering_curse: { name: 'Lingering Curse', branch: 'arcane', x: 217, y: 72, req: ['overflow', 'familiar_flame'], text: 'Burning, frost, poison and bleeding last 40% longer on your foes.' },
  soul_tithe: { name: 'Soul Tithe', branch: 'arcane', x: 263, y: 72, req: ['mana_ward', 'familiar_flame'], text: 'A foe slain by a spell gives back 8 mana.' },
  thrice_spoken: { name: 'Thrice Spoken', branch: 'arcane', x: 240, y: 34, capstone: true, req: ['lingering_curse', 'soul_tithe'], text: 'Every third spell costs no mana and can be cast again at once.' },

  // ------------------------------------------------------------------ SURVIVAL (a tree)
  hardy: { name: 'Hardy', branch: 'survival', x: 398, y: 186, ranks: 3, stats: { maxHp: 4 }, text: (r) => `You have ${r * 4} more health.` },
  thick_skin: { name: 'Thick Skin', branch: 'survival', x: 398, y: 161, ranks: 3, req: ['hardy'], stats: { armor: 1 }, text: (r) => `You have ${r} more armor.` },
  tireless: { name: 'Tireless', branch: 'survival', x: 366, y: 148, ranks: 2, req: ['thick_skin'], text: (r) => `Stamina returns ${r * 12}% faster.` },
  light_feet: { name: 'Light Feet', branch: 'survival', x: 430, y: 148, ranks: 2, req: ['thick_skin'], text: (r) => `Dodging costs ${r * 3} less stamina.` },
  field_medicine: { name: 'Field Medicine', branch: 'survival', x: 398, y: 130, req: ['thick_skin'], text: 'Healing potions restore a quarter more.' },
  pathfinder: { name: 'Pathfinder', branch: 'survival', x: 348, y: 121, req: ['tireless'], text: 'You move 10% faster when no foe is near.' },
  unseen_step: { name: 'Unseen Step', branch: 'survival', x: 448, y: 121, req: ['light_feet'], text: 'Perfect dodges are easier to time, and each one restores a little health.' },
  keepers_rest: { name: 'Keeper\'s Rest', branch: 'survival', x: 372, y: 100, req: ['field_medicine', 'pathfinder'], text: 'For 3 minutes after you rest at a bonfire, you regain 1 health each second.' },
  ash_double: { name: 'Ash Double', branch: 'survival', x: 424, y: 100, req: ['field_medicine', 'unseen_step'], text: 'Dodging near foes leaves an ash figure that lures lesser foes, then bursts. Once every 4 seconds.' },
  grave_robber: { name: 'Grave Robber', branch: 'survival', x: 366, y: 68, req: ['keepers_rest'], text: 'One foe in four drops a little extra gold.' },
  last_stand: { name: 'Last Stand', branch: 'survival', x: 430, y: 68, req: ['ash_double'], text: 'A blow that would kill you leaves you with 1 health and a moment of safety. Ready again after you rest, or in 3 minutes.' },
  lantern_unquenched: { name: 'Lantern Unquenched', branch: 'survival', x: 398, y: 34, capstone: true, req: ['grave_robber', 'last_stand'], text: 'Below a third of your health, you take 20% less damage and every kill heals you.' },

  // ------------------------------------------------------------------ WEAPON MASTERY (spear, hammer, daggers; second page)
  arms_drill: { name: 'Arms Drill', branch: 'mastery', x: 240, y: 186, ranks: 3, text: (r) => `Spears, hammers and daggers deal ${r * 3}% more damage, and blocking costs ${r * 5}% less stamina.` },
  long_haft: { name: 'Long Haft', branch: 'mastery', x: 192, y: 158, ranks: 2, req: ['arms_drill'], text: (r) => `Your spear reaches ${r * 3} further.` },
  shield_wall: { name: 'Shield Wall', branch: 'mastery', x: 240, y: 150, ranks: 2, req: ['arms_drill'], text: (r) => `Your shield stops ${r * 10}% more of each blow.` },
  heavy_hands: { name: 'Heavy Hands', branch: 'mastery', x: 288, y: 158, ranks: 2, req: ['arms_drill'], text: (r) => `Hammer swings are ${r * 8}% faster.` },
  skewer: { name: 'Skewer', branch: 'mastery', x: 180, y: 116, req: ['long_haft'], text: 'A charged spear thrust reaches further and makes every foe it runs through bleed.' },
  clean_parry: { name: 'Clean Parry', branch: 'mastery', x: 240, y: 110, req: ['shield_wall'], text: 'Raise your shield just as a blow lands to turn it aside: no damage, the foe reels, and your next swing is a critical blow.' },
  aftershock: { name: 'Aftershock', branch: 'mastery', x: 300, y: 116, req: ['heavy_hands'], text: 'Half a second after a hammer slam, a wider second shockwave follows for half the damage.' },
  keeper_light: { name: 'Keeper\'s Light', branch: 'mastery', x: 240, y: 74, req: ['skewer', 'clean_parry', 'aftershock'], text: 'Your lantern burns 40% wider, and foes inside its light take 10% more damage.' },
  twin_fangs: { name: 'Twin Fangs', branch: 'mastery', x: 150, y: 176, ranks: 2, req: ['arms_drill'], text: (r) => `Two daggers swing ${r * 6}% faster, and your off hand strikes ${r * 10}% harder.` },
  flurry: { name: 'Flurry', branch: 'mastery', x: 128, y: 136, req: ['twin_fangs'], text: 'Your charged twin stab strikes a third time and makes foes bleed.' },
  master_at_arms: { name: 'Master at Arms', branch: 'mastery', x: 240, y: 34, capstone: true, req: ['keeper_light'], text: 'The last hit of a spear, hammer or dagger combo strikes a second time, and every blow you block gives back 10 stamina.' },
};
Object.entries(RR.SKILLS).forEach(([id, p]) => { p.id = id; p.ranks = p.ranks || 1; p.req = p.req || []; p.icon = `growth/perks/${id}`; });
