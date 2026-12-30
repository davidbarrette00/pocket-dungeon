// All game content and balance numbers live here.
export const TYPES = ['steel', 'fire', 'frost', 'storm'];

export const TYPE = {
  steel: { name: 'Steel', color: '#e4dccb', dark: '#8f8678', perk: 'Crits far more often' },
  fire: { name: 'Fire', color: '#ff7b3d', dark: '#a83a1c', perk: 'Burns for 3 turns' },
  frost: { name: 'Frost', color: '#86d0ff', dark: '#3a7cab', perk: 'Freezes: the foe loses a turn and its wind-up' },
  storm: { name: 'Storm', color: '#ffdf4f', dark: '#a8821a', perk: 'Arcs to foes nearby' },
};

// p: base power, reach: tiles, pierce: hits everything in the line, sweep: hits all around you
export const SHAPES = {
  steel: [
    { id: 'sword', name: 'Shortsword', p: 5 },
    { id: 'axe', name: 'Reaper Axe', p: 4.2, sweep: true },
    { id: 'dagger', name: 'Thorn Dagger', p: 4, crit: 0.25 },
    { id: 'spear', name: 'Long Spear', p: 4.4, reach: 2, pierce: true },
  ],
  fire: [
    { id: 'sword', name: 'Torch Blade', p: 4.8 },
    { id: 'wand', name: 'Ember Wand', p: 3.5, reach: 4 },
    { id: 'hammer', name: 'Cinder Maul', p: 4.2, status: 2 },
  ],
  frost: [
    { id: 'dagger', name: 'Ice Pick', p: 4.6, crit: 0.1 },
    { id: 'wand', name: 'Rime Wand', p: 3.4, reach: 4 },
    { id: 'hammer', name: 'Glacier Hammer', p: 4, sweep: true },
  ],
  storm: [
    { id: 'rod', name: 'Spark Rod', p: 4.3, reach: 2 },
    { id: 'spear', name: 'Thunder Javelin', p: 3.6, reach: 4, pierce: true },
    { id: 'flail', name: 'Tempest Flail', p: 4.4, status: 2 },
  ],
};

export const RARITY = [
  { name: 'Common', mul: 1, affixes: 0, color: '#cdbfae' },
  { name: 'Fine', mul: 1.15, affixes: 0, color: '#9fd07a' },
  { name: 'Rare', mul: 1.28, affixes: 1, color: '#6fb6f2' },
  { name: 'Mythic', mul: 1.45, affixes: 2, color: '#f28cc0' },
];

export const AFFIX = {
  leech: { name: 'Thirsting', desc: 'Heal 2 when it kills' },
  keen: { name: 'Keen', desc: '+15% crit chance' },
  brutal: { name: 'Brutal', desc: '+35% damage to foes below half health' },
  opener: { name: 'Ambusher', desc: '+40% damage to unhurt foes' },
  gilded: { name: 'Gilded', desc: 'Kills drop 3 extra gold' },
  lucid: { name: 'Lucid', desc: 'Builds 1 extra flow per strike' },
  hunting: { name: 'Hunting', desc: '+30% damage from range', range: true },
  duelling: { name: 'Duelling', desc: 'Marks add 25% more to its strikes', range: false },
};

// Shoot first, then close in. A hit from 2 or more tiles away marks a foe, and a marked foe can be leapt at.
// Landing hits everyone around. The next strike on a marked foe
// from right beside it uses the marks up. bonus: extra damage per mark, leap: how far off a
// marked foe may be to jump at it, crash: what the landing does to the others around, push: tiles it is knocked back, close: power of far-reaching weapons up close
export const MARK = { max: 2, bonus: 0.5, leap: 3, crash: 0.5, push: 2, far: 3, close: 0.75 };
// Kills in quick succession. turns: how long a streak waits for the next kill, dmg: extra damage per kill up to `top` kills,
// every: kills between rewards (heal: share of max health, charge for the skill, gold)
export const STREAK = { turns: 3, dmg: 0.05, top: 10, every: 3, heal: 0.06, charge: 3, gold: 4 };

export const BIOMES = [
  { name: 'The Bone Cellar', foes: ['rat', 'bat', 'skeleton', 'slime'], boss: 'king',
    floor: '#4b3444', floor2: '#523a4b', wall: '#93697a', top: '#6d4a5d', edge: '#b98a92', deep: '#1c1220' },
  { name: 'The Drowned Halls', foes: ['crab', 'toad', 'drowned', 'slime'], boss: 'maw',
    floor: '#1f4a50', floor2: '#23535a', wall: '#4f9791', top: '#2f6c6d', edge: '#8bd0bd', deep: '#0b2227' },
  { name: 'The Fungal Deep', foes: ['spider', 'shroom', 'beetle', 'moth'], boss: 'brood',
    floor: '#2f3a2c', floor2: '#354231', wall: '#7f9a4f', top: '#4d6339', edge: '#c3d67c', deep: '#141a17' },
  { name: 'The Rust Foundry', foes: ['imp', 'golem', 'hound', 'bat'], boss: 'titan',
    floor: '#5a2a22', floor2: '#642f25', wall: '#b45f3c', top: '#7f3d2b', edge: '#eaa066', deep: '#240d0c' },
  { name: 'The Star Vault', foes: ['sentry', 'mote', 'duelist', 'beetle'], boss: 'astronomer',
    floor: '#2b2f58', floor2: '#313664', wall: '#c39a4a', top: '#6b5a52', edge: '#f2d48a', deep: '#11122a' },
  { name: 'The Pale Hollow', foes: ['wisp', 'knight', 'eye', 'hound'], boss: 'hollow',
    floor: '#a59c9e', floor2: '#afa6a7', wall: '#efe6dc', top: '#cbbfbb', edge: '#ffffff', deep: '#4a4350' },
];
export const FLOORS = BIOMES.length * 3;

// How hard every hit on the hero lands. Can be changed at any moment, even during a run
export const MODES = {
  easy: { name: 'Easy', desc: 'Foes hit 35% softer.', hurt: 0.65 },
  normal: { name: 'Normal', desc: 'The dungeon as intended.', hurt: 1 },
  hard: { name: 'Hard', desc: 'Foes hit 35% harder.', hurt: 1.35 },
};
export const HERO_HP = 40;

// hp and dmg are floor-1 values and scale with depth
export const FOES = {
  rat: { name: 'Cellar Rat', hp: 9, dmg: 2.2, xp: 2, weak: 'fire', res: null, ai: 'walk' },
  bat: { name: 'Gloom Bat', hp: 7, dmg: 2.2, xp: 2, weak: 'storm', res: 'fire', ai: 'flit' },
  skeleton: { name: 'Skeleton', hp: 14, dmg: 3, xp: 3, weak: 'steel', res: 'frost', ai: 'walk' },
  slime: { name: 'Slime', hp: 13, dmg: 2.2, xp: 3, weak: 'frost', res: 'steel', ai: 'walk', splits: true },
  crab: { name: 'Anvil Crab', hp: 15, dmg: 2.8, xp: 3, weak: 'storm', res: 'steel', ai: 'walk' },
  toad: { name: 'Spit Toad', hp: 10, dmg: 3.2, xp: 3, weak: 'steel', res: 'frost', ai: 'shoot' },
  drowned: { name: 'Drowned One', hp: 15, dmg: 3.2, xp: 3, weak: 'fire', res: 'storm', ai: 'walk' },
  imp: { name: 'Coal Imp', hp: 10, dmg: 3, xp: 3, weak: 'frost', res: 'fire', ai: 'shoot' },
  golem: { name: 'Slag Golem', hp: 20, dmg: 5, xp: 5, weak: 'storm', res: 'steel', ai: 'slam' },
  hound: { name: 'Ash Hound', hp: 13, dmg: 3.6, xp: 4, weak: 'steel', res: 'fire', ai: 'charge' },
  wisp: { name: 'Pale Wisp', hp: 10, dmg: 3, xp: 4, weak: 'fire', res: 'steel', ai: 'flit' },
  knight: { name: 'Hollow Knight', hp: 19, dmg: 4.6, xp: 5, weak: 'frost', res: 'storm', ai: 'slam' },
  eye: { name: 'Watcher', hp: 12, dmg: 3.6, xp: 4, weak: 'steel', res: 'frost', ai: 'shoot' },
  spider: { name: 'Cave Spider', hp: 9, dmg: 2.8, xp: 3, weak: 'fire', res: null, ai: 'flit' },
  shroom: { name: 'Puffcap', hp: 13, dmg: 3.8, xp: 3, weak: 'steel', res: 'storm', ai: 'slam', pops: true },
  beetle: { name: 'Horned Beetle', hp: 16, dmg: 3.4, xp: 4, weak: 'storm', res: 'steel', ai: 'charge' },
  moth: { name: 'Dusk Moth', hp: 9, dmg: 3, xp: 3, weak: 'frost', res: 'fire', ai: 'shoot' },
  sentry: { name: 'Brass Sentry', hp: 16, dmg: 3.6, xp: 4, weak: 'storm', res: 'fire', ai: 'shoot' },
  mote: { name: 'Star Mote', hp: 9, dmg: 3, xp: 3, weak: 'frost', res: 'storm', ai: 'flit' },
  duelist: { name: 'Gilded Duelist', hp: 15, dmg: 3.8, xp: 4, weak: 'fire', res: 'frost', ai: 'walk' },
  king: { name: 'The Bone King', hp: 62, dmg: 4, xp: 12, weak: 'fire', res: 'frost', boss: true, moves: ['cross', 'summon', 'lane'], minion: 'skeleton', stones: 2 },
  maw: { name: 'Tidemaw', hp: 66, dmg: 3.8, xp: 14, weak: 'storm', res: 'frost', boss: true, moves: ['lane', 'rain', 'block'], stones: 3 },
  brood: { name: 'The Broodmother', hp: 74, dmg: 4, xp: 15, weak: 'fire', res: 'storm', boss: true, moves: ['summon', 'rain', 'cross', 'block'], minion: 'spider', stones: 4 },
  titan: { name: 'The Forge Titan', hp: 84, dmg: 4.2, xp: 16, weak: 'frost', res: 'fire', boss: true, moves: ['block', 'cross', 'rain', 'summon'], minion: 'imp', stones: 5 },
  astronomer: { name: 'The Astronomer', hp: 90, dmg: 4.2, xp: 18, weak: 'steel', res: 'storm', boss: true, moves: ['cross', 'lane', 'rain', 'summon'], minion: 'mote', stones: 7 },
  hollow: { name: 'The Hollow', hp: 96, dmg: 4.2, xp: 20, weak: 'steel', res: 'fire', boss: true, shifts: true, moves: ['lane', 'rain', 'block', 'cross', 'summon'], minion: 'wisp', stones: 10 },
};

// Strikes to charge a Surge, and how hard the active and the other weapons hit during it
export const FLOW = { full: 6, min: 4, active: 1.5, others: 0.7 };

// Things carried in the bag. aim: you choose a tile within `range`; others work where you stand
export const ITEMS = {
  potion: { name: 'Potion', desc: 'Heal 30', heal: 30, cost: 18 },
  bandage: { name: 'Bandage', desc: 'Heal 10', heal: 10, cost: 7 },
  bomb: { name: 'Bomb', desc: '3 by 3 blast', more: 'Blasts 3 by 3 tiles. It never hurts you.', aim: true, dmg: 12, cost: 12 },
  acid: { name: 'Acid', desc: 'Strips resistance', more: 'Splashes 3 by 3 tiles. For 5 turns foes lose their resistance and take 30% more damage.', aim: true, dmg: 2.5, turns: 5, cost: 11 },
  smoke: { name: 'Smoke', desc: 'Stuns nearby foes', more: 'Foes within 3 tiles lose 2 turns. Bosses lose 1.', reach: 3, cost: 11 },
  blink: { name: 'Blink', desc: 'Jump to a tile', more: 'Jump to any free tile in sight.', aim: true, cost: 9 },
};
export const BAG = { slots: 3, stack: 3, range: 5 };
export const UTILITIES = ['bomb', 'bomb', 'acid', 'acid', 'smoke', 'blink'];

// Companions fight on their own after each of your turns. If one falls it is back on the next floor.
// reach: tiles it can strike from, every: turns between strikes
export const COMPANIONS = {
  wolf: { name: 'Bone Wolf', type: 'steel', hp: 16, dmg: 2.6, reach: 1, every: 1, role: 'Bites the closest foe every turn' },
  drake: { name: 'Ember Drake', type: 'fire', hp: 11, dmg: 2.4, reach: 3, every: 2, role: 'Breathes fire from 3 tiles away and sets foes alight' },
  owl: { name: 'Snow Owl', type: 'frost', hp: 10, dmg: 1.8, reach: 4, every: 3, role: 'Freezes a foe every third turn, first of all one about to attack' },
  fox: { name: 'Storm Fox', type: 'storm', hp: 11, dmg: 1.9, reach: 3, every: 2, targets: 3, role: 'Zaps up to three foes at once' },
  golem: { name: 'Moss Golem', type: 'steel', hp: 26, dmg: 1.5, reach: 1, every: 1, taunt: true, mend: 5, role: 'Draws attacks away from you and heals you a little every fifth turn' },
};

// What the hero can ask of a companion. Switching takes no turn
export const STANCES = {
  attack: { name: 'Attack', desc: 'Goes after foes', hurt: 1 },
  defend: { name: 'Defend', desc: 'Stays clear of foes, takes half damage and slowly recovers', hurt: 0.5 },
};

// Things on the floor to fight with. barrel damage grows with depth like a bomb; spikes cost the hero a share of their health
export const TRAPS = { barrel: 14, spikes: 10, prick: 0.1 };
// What the next floor can hold. Two are offered at camp, except before a boss.
export const TWISTS = {
  armory: { name: 'Armory', icon: 'chest', desc: 'Two chests, one elite guard' },
  horde: { name: 'War camp', icon: 'gold', desc: 'More foes, double gold' },
  powder: { name: 'Powder store', icon: 'barrel', desc: 'Barrels to kick into foes' },
  thorns: { name: 'Spike halls', icon: 'spikes', desc: 'Spikes all over, and a potion' },
  garden: { name: 'Old garden', icon: 'shrine', desc: 'A shrine and fewer foes' },
  vault: { name: 'Moon vault', icon: 'stone', desc: 'Two moonstones, two elites' },
  kennel: { name: 'Kennels', icon: 'cage', desc: 'A companion to free' },
  altar: { name: 'Lost altar', icon: 'altar', desc: 'A power to claim, two elites' },
  dark: { name: 'Pitch dark', icon: 'eye', desc: 'Short sight, two chests' },
};

// Powers: big abilities, one of each per run, claimed at altars: on the first floor, after every boss and on some paths.
// needs: a damage type you must carry, or a companion
export const POWERS = {
  quake: { name: 'Meteor Leap', icon: 'meteor', desc: 'Your leaps crash down 2 tiles around you for full damage' },
  chain: { name: 'Chain Leap', icon: 'boot', desc: 'A leap that kills takes no time, so you can act again at once' },
  blast: { name: 'Corpse Blast', icon: 'skull', desc: 'Foes you kill burst and hurt everyone beside them' },
  wildfire: { name: 'Wildfire', icon: 'rage', desc: 'Burning foes that die set everyone beside them alight', needs: 'fire' },
  shatter: { name: 'Shatter', icon: 'shard', desc: 'Frozen foes that die burst into ice and freeze everyone beside them', needs: 'frost' },
  thunder: { name: 'Thunderhead', icon: 'cloud', desc: 'Every third strike calls lightning on four foes in sight' },
  blades: { name: 'Ghost Blades', icon: 'blades', desc: 'Two blades circle you and cut everyone beside you each turn' },
  gravity: { name: 'Gravity Well', icon: 'spiral', desc: 'Your skill first drags every foe in sight towards you' },
  glow: { name: 'Afterglow', icon: 'star', desc: 'Your skill keeps 40% of its charge when you use it' },
  reaper: { name: 'Executioner', icon: 'scythe', desc: 'Your strikes finish any foe left below a quarter of its health' },
  momentum: { name: 'Momentum', icon: 'wing', desc: 'After a kill, your next step takes no time' },
  twin: { name: 'Shadow Twin', icon: 'mask', desc: 'A shadow repeats each of your strikes for 40% damage' },
  colossus: { name: 'Colossus', icon: 'heart', desc: '+50% max health' },
  glass: { name: 'Glass Edge', icon: 'shard', desc: '+60% damage, but 30% less max health' },
  vampire: { name: 'Blood Pact', icon: 'drop', desc: 'Every kill in a streak after the first heals you' },
  midas: { name: 'Midas Touch', icon: 'gold', desc: '+1% damage for every 4 gold you carry, up to 50%' },
  bomber: { name: 'Bombardier', icon: 'bomb', desc: 'Bombs and barrels blast 5 by 5 tiles for 50% more damage' },
  trail: { name: 'Powder Trail', icon: 'barrel', desc: 'One kill in four leaves a barrel behind' },
  aegis: { name: 'Aegis', icon: 'shield', desc: 'Every 8 turns a shield appears that blocks one hit' },
  rime: { name: 'Rime Armor', icon: 'flake', desc: 'Foes that hit you up close may freeze' },
  split: { name: 'Split Shot', icon: 'arrows', desc: 'Your shots also hit everyone beside the target for half damage' },
  whirl: { name: 'Whirling Steel', icon: 'whirl', desc: 'Your close strikes also hit everyone around you for 40% damage' },
  overload: { name: 'Overload', icon: 'nova', desc: 'A Surge also hits every foe within 2 tiles' },
  legion: { name: 'Pack Fury', icon: 'paw', desc: 'Your companion acts twice each turn', needs: 'pet' },
  // these join the altars once their feat is done
  crowd: { name: 'Crowd Fighter', icon: 'fist', desc: '+8% damage for each foe within 3 tiles, up to 48%', feat: 'crowd' },
  after: { name: 'Afterimage', icon: 'ghost', desc: 'Your leaps also hit everyone around the spot you left', feat: 'leaps' },
  star: { name: 'Falling Star', icon: 'comet', desc: 'Every eighth kill calls a star down on the thickest crowd', feat: 'streak' },
  last: { name: 'Last Stand', icon: 'sun', desc: 'Once every 3 floors, a killing blow leaves you at a third of your health and blasts everyone near', feat: 'clean' },
  pinball: { name: 'Pinball', icon: 'ball', desc: 'Foes you knock into others hurt them both badly', feat: 'spikes' },
  slayer: { name: 'Giant Slayer', icon: 'crown', desc: '+35% damage to elites and bosses', feat: 'elites' },
  echo: { name: 'Echo', icon: 'echo', desc: 'Every other skill you use costs no charge', feat: 'win' },
  overkill: { name: 'Overkill', icon: 'burst', desc: 'Damage beyond what a foe had left jumps to the closest one', feat: 'massacre' },
};

// Feats. how: 'sum' adds up over all runs, 'most' keeps the best, of: read from the profile
export const FEATS = [
  { id: 'crowd', key: 'turn', n: 4, name: 'Crowd Pleaser', desc: 'Kill 4 foes in one turn', stones: 3, power: 'crowd' },
  { id: 'leaps', key: 'leaps', n: 40, how: 'sum', name: 'Frequent Flyer', desc: 'Leap at 40 foes', stones: 3, power: 'after' },
  { id: 'streak', key: 'streak', n: 12, name: 'Unstoppable', desc: 'Reach a streak of 12 kills', stones: 4, power: 'star' },
  { id: 'spikes', key: 'spikes', n: 10, how: 'sum', name: 'Pincushion', desc: 'Send 10 foes onto spikes', stones: 4, power: 'pinball' },
  { id: 'elites', key: 'elites', n: 20, how: 'sum', name: 'Trophy Hunter', desc: 'Beat 20 elites', stones: 5, power: 'slayer' },
  { id: 'clean', key: 'clean', n: 1, name: 'Untouched', desc: 'Beat a boss without being hurt on its floor', stones: 5, power: 'last' },
  { id: 'massacre', key: 'turn', n: 8, name: 'Massacre', desc: 'Kill 8 foes in one turn', stones: 6, power: 'overkill' },
  { id: 'win', of: p => p.wins, n: 1, name: 'Daybreak', desc: 'Break the Hollow on floor 18', stones: 10, power: 'echo' },
  { id: 'barrel', key: 'barrel', n: 4, name: 'Short Fuse', desc: 'Catch 4 foes in one barrel blast', stones: 4 },
  { id: 'forge', key: 'plus', n: 5, name: 'Master Smith', desc: 'Forge a weapon to +5', stones: 4 },
  { id: 'friend', key: 'pet', n: 9, name: 'Old Friends', desc: 'Raise a companion to level 9', stones: 5 },
  { id: 'hoard', key: 'powers', n: 7, name: 'Overflowing', desc: 'Hold 7 powers in one run', stones: 6 },
  { id: 'kills', key: 'kills', n: 1000, how: 'sum', name: 'Thousand Cuts', desc: 'Kill 1000 foes', stones: 10 },
  { id: 'veteran', of: p => Math.max(...Object.keys(CLASSES).map(k => masteryOf(p.mastery?.[k] || 0).lvl)), n: 6, name: 'Veteran', desc: 'Reach mastery 6 with a hero', stones: 8 },
  { id: 'band', of: p => Object.keys(CLASSES).filter(k => (p.heroes?.[k] || 0) >= 7).length, n: 6, name: 'Band of Six', desc: 'Reach floor 7 with all six heroes', stones: 12 },
  { id: 'abyss', key: 'floor', n: 24, name: 'Into the Dark', desc: 'Reach floor 24', stones: 12 },
];
// Mastery: a hero earns a point per floor and two more per boss, and keeps them for good.
export const MASTERY = {
  top: 10, need: l => 6 + 4 * l, health: 2, dmg: 0.02, haste: 0.15,
  gifts: { 3: 'a second skill', 5: 'a hero upgrade at the start of every run', 7: 'both skills charge 15% faster', 10: 'two powers from the first altar' },
};
export function masteryOf(points) {
  let lvl = 1, have = points;
  while (lvl < MASTERY.top && have >= MASTERY.need(lvl)) { have -= MASTERY.need(lvl); lvl++; }
  return { lvl, have: lvl < MASTERY.top ? have : 0, need: lvl < MASTERY.top ? MASTERY.need(lvl) : 0 };
}

// Heroes. hp is added to HERO_HP, start is the weapon shape per slot, need: strikes and kills to charge the skill
export const CLASSES = {
  warrior: { name: 'Warrior', sprite: 'hero', color: '#ff8a7a', hp: 0, guard: 2, start: { steel: 'sword' }, perk: '+2 guard, so every hit hurts less',
    skill: { id: 'slam', name: 'Slam', icon: 'shield', need: 17, desc: 'Hit everyone beside you, throw them back, and block all damage until your next turn' },
    second: { id: 'skyfall', name: 'Skyfall', icon: 'comet', need: 26, desc: 'Jump into the thickest crowd in sight. Hit and stun everyone within 2 tiles of where you land' } },
  ranger: { name: 'Ranger', sprite: 'ranger', color: '#b6e06a', hp: 0, start: { steel: 'dagger', storm: 'spear' }, perk: 'Your first shot at an unhurt foe marks it twice',
    skill: { id: 'volley', name: 'Volley', icon: 'arrows', need: 11, desc: 'Shoot every foe in sight, marking each one' },
    second: { id: 'hail', name: 'Arrow Storm', icon: 'hail', need: 26, desc: 'For 4 turns arrows rain on every foe in sight while you do as you please' } },
  mage: { name: 'Mage', sprite: 'mage', color: '#86d0ff', hp: -5, start: { steel: 'dagger', fire: 'wand', frost: 'wand' }, perk: '+25% Fire, Frost and Storm damage',
    skill: { id: 'nova', name: 'Nova', icon: 'nova', need: 13, desc: 'Every element you carry bursts out 2 tiles around you' },
    second: { id: 'freeze', name: 'Deep Freeze', icon: 'flake', need: 26, desc: 'Freeze every foe in sight for 3 turns. Bosses thaw after 1' } },
  rogue: { name: 'Rogue', sprite: 'rogue', color: '#d79ac9', hp: -6, dodge: 0.1, crit: 0.1, start: { steel: 'dagger', fire: 'sword' }, perk: '+10% dodge and +10% crit chance', unlock: { stat: 'best', n: 4, text: 'Reach floor 4' },
    skill: { id: 'vanish', name: 'Vanish', icon: 'mask', need: 14, desc: 'Foes lose sight of you for 3 turns. Your first strike from hiding deals triple damage' },
    second: { id: 'dance', name: 'Knife Dance', icon: 'blades', need: 26, desc: 'Dart through the foes in sight for 7 strikes, too fast to be hit until your next turn' } },
  tamer: { name: 'Beastmaster', sprite: 'tamer', color: '#e8d2ae', hp: 0, kin: 0.3, start: { steel: 'spear' }, perk: 'Starts with a companion. Companions have 30% more health and damage', unlock: { stat: 'rescued', n: 2, text: 'Rescue 2 companions' },
    skill: { id: 'howl', name: 'Howl', icon: 'paw', need: 12, desc: 'Your companion regains half its health and acts twice for 4 turns. Foes nearby lose a turn' },
    second: { id: 'stampede', name: 'Stampede', icon: 'hoof', need: 26, desc: 'A spirit herd tramples every foe in sight and throws them back' } },
  berserker: { name: 'Berserker', sprite: 'berserker', color: '#ff9a4d', hp: -6, start: { steel: 'axe' }, rage: 0.3, perk: 'Up to +30% damage as your health drops', unlock: { stat: 'best', n: 7, text: 'Reach floor 7' },
    skill: { id: 'rampage', name: 'Rampage', icon: 'rage', need: 20, desc: 'Your next 3 strikes take no time at all, so foes cannot answer' },
    second: { id: 'dare', name: 'Blood Call', icon: 'roar', need: 26, desc: 'Drag every foe in sight to you, hit all beside you, and heal 6% for each one dragged' } },
};

// Attribute upgrades found during a run
export const BOONS = {
  might: { name: 'Might', desc: '+12% damage with everything' },
  vital: { name: 'Vitality', desc: '+8 max health, and heal 8' },
  guard: { name: 'Guard', desc: '+2 guard, so every hit hurts less' },
  dodge: { name: 'Quickstep', desc: '+6% chance to dodge' },
  crit: { name: 'Precision', desc: '+7% crit chance' },
  feast: { name: 'Feast', desc: 'Heal 1 on every kill' },
  greed: { name: 'Greed', desc: '+25% gold found' },
  rhythm: { name: 'Rhythm', desc: 'A Surge takes 1 less flow to charge' },
  flask: { name: 'Field Medic', desc: 'Potions and bandages heal 30% more' },
  hunter: { name: 'Headhunter', desc: 'Each mark adds 20% more to a close strike', range: true },
  quick: { name: 'Quick Draw', desc: 'After a finisher, your next shot marks twice', range: true, once: true },
  bond: { name: 'Bond', desc: '+30% companion health and damage' },
  focus: { name: 'Focus', desc: 'Your skill charges 20% faster', skill: true, most: 3 },
  spikes: { name: 'Spiked Shield', desc: 'Foes beside you are hurt when they hit you', cls: 'warrior' },
  bulwark: { name: 'Bulwark', desc: 'Slam blocks all damage for one more turn', cls: 'warrior', once: true },
  eagle: { name: 'Eagle Eye', desc: 'Long-range weapons reach 1 tile further and hit 15% harder from range', cls: 'ranger', most: 2 },
  barrage: { name: 'Barrage', desc: '+40% Volley damage', cls: 'ranger' },
  wide: { name: 'Wide Nova', desc: 'Nova reaches 1 tile further and hits 20% harder', cls: 'mage', most: 2 },
  overflow: { name: 'Overflow', desc: 'A Surge also charges your skill by a third', cls: 'mage', once: true },
  shadow: { name: 'Long Shadow', desc: 'Vanish lasts 2 turns longer', cls: 'rogue', most: 2 },
  cutthroat: { name: 'Cutthroat', desc: 'Strikes from hiding deal 50% more', cls: 'rogue' },
  pack: { name: 'Pack Leader', desc: 'Howl lasts 3 turns longer', cls: 'tamer', most: 2 },
  treats: { name: 'Treats', desc: 'Potions and bandages also heal your companion', cls: 'tamer', once: true },
  blood: { name: 'Bloodlust', desc: 'A kill during Rampage adds another free strike', cls: 'berserker', once: true },
  scars: { name: 'Scar Tissue', desc: '+14 max health, and heal 14', cls: 'berserker' },
  steel: { name: 'Steel Adept', desc: '+25% Steel damage', type: 'steel' },
  fire: { name: 'Fire Adept', desc: '+25% Fire damage', type: 'fire' },
  frost: { name: 'Frost Adept', desc: '+25% Frost damage', type: 'frost' },
  storm: { name: 'Storm Adept', desc: '+25% Storm damage', type: 'storm' },
};

// Permanent upgrades bought with moonstones. They count at once, also in a run that is under way
export const SANCTUM = [
  { id: 'vigor', name: 'Vigor', desc: '+5 max health', max: 12, base: 2, step: 1 },
  { id: 'wrath', name: 'Wrath', desc: '+6% damage', max: 12, base: 3, step: 2 },
  { id: 'ward', name: 'Ward', desc: '+1 guard, so every hit hurts less', max: 5, base: 3, step: 2 },
  { id: 'arsenal', name: 'Arsenal', desc: 'Start with one more weapon slot filled', max: 3, base: 5, step: 5 },
  { id: 'steel', name: 'Steel Rite', desc: '+8% Steel damage', max: 5, base: 2, step: 1, type: 'steel' },
  { id: 'fire', name: 'Fire Rite', desc: '+8% Fire damage', max: 5, base: 2, step: 1, type: 'fire' },
  { id: 'frost', name: 'Frost Rite', desc: '+8% Frost damage', max: 5, base: 2, step: 1, type: 'frost' },
  { id: 'storm', name: 'Storm Rite', desc: '+8% Storm damage', max: 5, base: 2, step: 1, type: 'storm' },
  { id: 'purse', name: 'Purse', desc: '+15 starting gold', max: 4, base: 2, step: 1 },
  { id: 'fortune', name: 'Fortune', desc: 'Rarer weapons turn up more often', max: 5, base: 3, step: 2 },
  { id: 'flask', name: 'Field Kit', desc: 'Start with 1 more potion', max: 2, base: 6, step: 6 },
  { id: 'whistle', name: 'Whistle', desc: 'Start each run with a companion you rescued and kept alive', max: 1, base: 8, step: 0 },
  { id: 'kin', name: 'Kinship', desc: '+10% companion health and damage', max: 5, base: 2, step: 1 },
  { id: 'insight', name: 'Insight', desc: 'One more choice at each level up', max: 1, base: 12, step: 0 },
  { id: 'fury', name: 'Long Fury', desc: 'Kill streaks last 1 turn longer', max: 2, base: 6, step: 6 },
  { id: 'rites', name: 'Altar Rites', desc: 'One more power to choose from at every altar', max: 2, base: 10, step: 10 },
  { id: 'omen', name: 'Second Look', desc: 'Once more per run, trade the choices on offer for new ones', max: 3, base: 5, step: 5 },
  { id: 'phoenix', name: 'Second Dawn', desc: 'Once per run, rise again at half health', max: 1, base: 18, step: 0 },
];
export const sanctumCost = (u, lvl) => u.base + u.step * lvl;
