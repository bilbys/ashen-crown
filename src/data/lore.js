// Lore entries for the quest book's Lore ribbon (STORY-B renders them and tracks unlocks in src/ui/questbook_lore.js).
//   RR.LORE[id] = { group, title, text, unlock: {event, match} }
//   The entry unlocks the first time RR.bus emits `event` with a payload where every key of `match` equals the
//   payload's value (dotted paths allowed, e.g. 'enemy.type').
//   Helper events from src/systems/quests.js: 'secrets:count' {count} after each new secret, 'story:known' {} on every world load.
(() => {
const always = { event: 'story:known' };
const quest = (id) => ({ event: 'quest:completed', match: { id } });
const blade = (id) => ({ event: 'legendary:taken', match: { id } });
const boss = (type) => ({ event: 'boss:end', match: { 'enemy.type': type, killed: true } });
const secrets = (count) => ({ event: 'secrets:count', match: { count } });

RR.LORE = {
  // ---- the realm
  sundering: {
    group: 'The Realm', title: 'The Sundering', unlock: always,
    text: 'In the last year of Arnhollow the sky split from east to west, the sun went out like a kicked candle, and ash fell for forty days. The old songs call that night the Sundering. Everyone who lived through it remembers a different sound.',
  },
  hollowmere: {
    group: 'The Realm', title: 'Hollowmere', unlock: always,
    text: 'A market town on the old king\'s road, too small to burn properly. It kept a single ember of the old sun alive in its chapel, and the dead have never once walked its streets. Its people call it the last lit town. They mean it as a boast and a warning.',
  },
  last_lantern: {
    group: 'The Realm', title: 'The Last Lantern', unlock: quest('mq_last_lantern'),
    text: 'The tavern was called the Crooked Hart until the Sundering. Maren\'s husband Jory hung a lantern in the window that night so travellers could find their way in out of the ash. He went out to look for stragglers and did not come back. Maren has not let the lantern go out since.',
  },
  isildur: {
    group: 'The Realm', title: 'Isildur, King of Arnhollow', unlock: quest('mq_keeper'),
    text: 'The last king of Arnhollow was loved, which is rarer than being feared. When the realm began to die he went looking for a cure and came back wearing the Ashen Crown. For a year the harvests were good. Then the light began to go out of everything he touched.',
  },
  ashen_crown: {
    group: 'The Realm', title: 'The Ashen Crown', unlock: quest('mq_sigil'),
    text: 'A circlet of grey iron that is always warm. It feeds on light: the sun first, then fire, then the light behind a person\'s eyes. It gives back strength, and certainty, and the voice of everyone its wearer has lost. Isildur heard his dead queen in it. He never took it off again.',
  },
  dawn: {
    group: 'The Realm', title: 'The First Dawn', unlock: quest('mq_hollow_king'),
    text: 'Eleven years after the Sundering the sky over the Elder Downs went red at the edges, and it was not fire. Reeve Aldric sent a boy up the bell tower to be sure. Hollowmere stood in the street and watched the sun come up as if it were a stranger they had heard of.',
  },
  // ---- the blades
  blade_brisingr: { group: 'The Six Blades', title: 'Brisingr', unlock: blade('brisingr'), text: 'A champion\'s blade, forged with a word for fire in its steel. It burns blue because it burns cleaner than anything the Crown can eat. The dead of the Ashen Wood circle its altar at a careful distance, like wolves around a campfire.' },
  blade_rimeheart: { group: 'The Six Blades', title: 'Rimeheart', unlock: blade('rimeheart'), text: 'Carried by the warden of the northern passes, who was said to have no heartbeat. The blade has one instead. Put your ear to the flat of it on a still night and you can hear it, slow and cold and patient.' },
  blade_grave_oath: { group: 'The Six Blades', title: 'Grave Oath', unlock: blade('grave_oath'), text: 'The sword the king\'s marshals swore their armies on. Every soldier who swore on it owes it one more fight, alive or dead. The Bone Fields are full of men still waiting to pay.' },
  blade_soulthirst: { group: 'The Six Blades', title: 'Soulthirst', unlock: blade('soulthirst'), text: 'A healer\'s blade, once. It was made to draw sickness out of a wound and into the steel. Something went wrong in the Sundering. Now it draws everything out, and gives some of it back to whoever holds it.' },
  blade_stormbrand: { group: 'The Six Blades', title: 'Stormbrand', unlock: { event: 'item:added', match: { id: 'stormbrand' } }, text: 'Forged on the night of a storm that lasted a week, by a smith who kept working through all of it: Brann\'s grandfather. It broke in three on the night of the Sundering, and Brann looked at the pieces every morning until they were whole again.' },
  blade_duskreaver: { group: 'The Six Blades', title: 'Duskreaver', unlock: blade('duskreaver'), text: 'The cathedral\'s own blade, kept on the altar of Duskhold to cut the last hour of the day from the first hour of night. The Ash Knight took it for himself. In his hands it only ever cut one way.' },
  blade_anduril: { group: 'The Six Blades', title: 'Andúril, Flame of the West', unlock: { event: 'item:added', match: { id: 'anduril' } }, text: 'The sword that was broken, and forged again, and broken again inside the king who carried it. Isildur bore it before he bore the crown. It burned clean the moment the crown fell from his head, as if it had only been waiting for him to let go.' },
  blade_wards: { group: 'The Six Blades', title: 'The Chained Altars', unlock: { event: 'trial:start', match: {} }, text: 'The champions did not trust the years. Each blade was chained to its altar with a task only a living hand would bother to finish: a fire to light, a cup to carry, an hour to keep. Then something was told to stand beside it, and was never told to stop.' },
  // ---- foes
  guardian_flame: { group: 'Foes', title: 'The Cinder Warden', unlock: boss('guardian_flame'), text: 'A suit of the old watch with nobody in it. When the Ashen Wood burned, the warden stayed at his post because the order to leave never reached him. The fire moved in where he had been, and took over his duties.' },
  guardian_ice: { group: 'Foes', title: 'The Rime Sentinel', unlock: boss('guardian_ice'), text: 'It stood so long on the summit that the glacier mistook it for a stone and grew around it. Kaela\'s people left it a cup of something hot every midwinter. In the morning the cup was always empty, and always frozen.' },
  guardian_oath: { group: 'Foes', title: 'The Oathbound Champion', unlock: boss('guardian_oath'), text: 'He carried the marshals\' oaths nailed to his shield so that no one could say they had forgotten. Every name on those papers is buried within sight of the altar. He knew where each one lay, and he called on them in order of rank.' },
  guardian_storm: { group: 'Foes', title: 'The Tempest Warden', unlock: boss('guardian_storm'), text: 'A priest who prayed for the storm to break over the king\'s enemies. It did. It broke over everyone else as well, and it has not let him come down since.' },
  boss_colossus: { group: 'Foes', title: 'The Bone Colossus', unlock: boss('boss_bone_colossus'), text: 'Sexton Hale counted sixty-three names in the Colossus. He knew most of them. The fen built it from everyone it drowned and set it to guard the one blade that could have saved them.' },
  boss_ash_knight: { group: 'Foes', title: 'The Ash Knight', unlock: boss('boss_ash_knight'), text: 'Ser Calder, Isildur\'s sworn shield. When the king put on the crown, Calder swore to guard him from anyone who would take it off. He kept that oath until the fire burned everything else out of him, and then he kept it anyway.' },
  boss_isildur: { group: 'Foes', title: 'Corrupted Isildur', unlock: boss('boss_isildur'), text: 'At the end the crown had eaten so much of him that there was very little king left to kill. But there was some. When he fell, he said a name. It was not yours, and it was not the crown\'s.' },
  // ---- Lysa's verses: one per few secrets found
  verse_1: { group: 'Lysa\'s Verses', title: 'First Verse: The Mason\'s Door', unlock: secrets(1), text: '"The masons of Arnhollow built a door in every wall, / and a wall in every door, and laughed about it all." Some walls are only painted stone. Walk at them and see.' },
  verse_2: { group: 'Lysa\'s Verses', title: 'Second Verse: The Cracked Stone', unlock: secrets(3), text: '"Where the stone is cracked, the stone is tired, / and tired things will break if you are tired of them." A heavy blow breaks what a light one only bruises.' },
  verse_3: { group: 'Lysa\'s Verses', title: 'Third Verse: The Green Road', unlock: secrets(5), text: '"The old roads did not die, they only went to ground, / and grew a coat of leaves, and wait there to be found." Where the trees stand too regular, there is a path behind them.' },
  verse_4: { group: 'Lysa\'s Verses', title: 'Fourth Verse: The Keeper\'s Cellar', unlock: secrets(8), text: '"Under every light there is a little dark, / under every keeper\'s chair a keeper\'s mark." The lighthouse and the chapel both keep rooms beneath them.' },
  verse_5: { group: 'Lysa\'s Verses', title: 'Last Verse: The Watchers', unlock: secrets(13), text: '"Thirteen doors found, and every one an older door behind." You have found more of Arnhollow\'s hiding places than any bard alive. Lysa says that makes you a song, whether you like it or not.' },
  // ---- people
  people_maren: { group: 'People', title: 'Maren of the Last Lantern', unlock: { event: 'dialogue:open', match: { npcId: 'barkeep' } }, text: 'Keeper of the bar, the beds and the lantern in the window. Widowed on the night of the Sundering. Has not let the lantern go out in eleven years and has opinions about anyone who suggests she might.' },
  people_kess: { group: 'People', title: 'Davin\'s Last Log', unlock: quest('kess_letters'), text: '"Turning for home. Fair wind. Tell K. to put the kettle on." The last page of a sailor\'s log, kept for eleven years by a lighthouse keeper who could not bring himself to post it.' },
};
})();
