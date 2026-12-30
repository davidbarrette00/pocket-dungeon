// Pure rules: no DOM, no timers. A run is plain JSON, so it can be saved at any moment.
import { TYPES, TYPE, SHAPES, RARITY, AFFIX, BIOMES, FLOORS, FOES, BOONS, SANCTUM, FLOW, ITEMS, BAG, UTILITIES, COMPANIONS, STANCES, CLASSES, TRAPS, TWISTS, POWERS, FEATS, MASTERY, masteryOf, STREAK, MARK, MODES, HERO_HP, sanctumCost } from './data.js';

export const W = 17, H = 21;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const I = (x, y) => y * W + x;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const manh = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---------- random ----------
export function rnd(run) {
  run.rng = (run.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(run.rng ^ (run.rng >>> 15), 1 | run.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (run, a, b) => a + Math.floor(rnd(run) * (b - a + 1));
const pick = (run, arr) => arr[Math.floor(rnd(run) * arr.length)];
const chance = (run, p) => rnd(run) < p;
function shuffle(run, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = ri(run, 0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- profile (kept between runs) ----------
export const newProfile = () => ({ v: 1, stones: 0, up: {}, runs: 0, wins: 0, best: 0, tier: 0, kills: 0, friends: [], rescued: 0, heroes: {}, mastery: {}, tally: {}, feats: {}, cls: 'warrior', deep: true });
// Brings a saved profile up to date.
export function upgradeProfile(p) {
  if (!p.deep) { p.deep = true; for (const k in p.heroes || {}) if (p.heroes[k] > 12) p.heroes[k] = FLOORS + 1; } // cleared when there were 12 floors
  if (!p.mastery) p.mastery = Object.fromEntries(Object.entries(p.heroes || {}).map(([k, f]) => [k, masteryPoints(f)])); // a head start for what was reached before
  if (!p.tally) { p.tally = { kills: p.kills || 0, floor: p.best || 0 }; p.feats = {}; }
  return p;
}
export const masteryPoints = floors => floors + 2 * Math.floor((floors - 1) / 3);
export const mastery = (p, cls) => masteryOf(p.mastery?.[cls] || 0);
export const unlocked = (p, id) => { const u = CLASSES[id].unlock; return !u || Math.max(p[u.stat] || 0, u.stat === 'rescued' ? p.friends?.length || 0 : 0) >= u.n; };
export const upLevel = (p, id) => p.up[id] || 0;
export function buyUpgrade(p, id) {
  const u = SANCTUM.find(s => s.id === id), l = upLevel(p, id);
  if (!u || l >= u.max || p.stones < sanctumCost(u, l)) return false;
  p.stones -= sanctumCost(u, l);
  p.up[id] = l + 1;
  return true;
}
// Moonstones can be spent as soon as they are found; run.paid is how many this run has handed over.
export function bankStones(p, run) {
  if (run.banked) return;
  p.stones += run.stones - (run.paid || 0);
  run.paid = run.stones;
}
// Closes the books on a finished run, once.
export function bank(p, run) {
  if (run.banked) return;
  bankStones(p, run);
  const was = run.counted || { kills: 0, met: 0, pts: 0 }, met = (run.met || []).length, pts = masteryPoints(run.floor + (run.phase === 'won' ? 1 : 0));
  run.banked = true; run.counted = { kills: run.kills, met, pts }; // a run that goes on after its win is counted in two parts
  if (!run.endless) p.runs++;
  p.kills += run.kills - was.kills;
  p.best = Math.max(p.best, run.floor);
  p.rescued = (p.rescued || 0) + met - was.met;
  p.mastery = { ...p.mastery, [run.cls]: (p.mastery?.[run.cls] || 0) + pts - was.pts };
  p.heroes = { ...p.heroes, [run.cls]: Math.max(p.heroes?.[run.cls] || 0, run.phase === 'won' ? FLOORS + 1 : run.floor) };
  p.friends = [...new Set([...(p.friends || []), ...(run.met || [])])].filter(k => !run.lost?.includes(k)); // the dead stay dead
  if (run.phase === 'won') { p.wins++; p.tier = Math.max(p.tier, run.tier + 1); }
}
// Hands what the run did over to the profile, and returns the feats that completes.
export function claimFeats(p, run) {
  const t = run.tally || {}; run.tally = {};
  for (const k in t) p.tally[k] = SUMS.has(k) ? (p.tally[k] || 0) + t[k] : Math.max(p.tally[k] || 0, t[k]);
  const done = FEATS.filter(f => !p.feats[f.id] && featCount(p, f) >= f.n);
  for (const f of done) { p.feats[f.id] = true; p.stones += f.stones; if (f.power) (run.known ||= []).push(f.power); (run.feats ||= []).push(f.id); }
  return done;
}
const SUMS = new Set(FEATS.filter(f => f.how === 'sum').map(f => f.key));
export const featCount = (p, f) => Math.min(f.n, (f.of ? f.of(p) : p.tally[f.key]) || 0);
const more = (run, k, n = 1) => { if (n > 0) (run.tally ||= {})[k] = (run.tally[k] || 0) + n; };
const most = (run, k, n) => { if (n > ((run.tally ||= {})[k] || 0)) run.tally[k] = n; };

// ---------- weapons ----------
export function makeWeapon(run, type, floor, luck = 0, ranged = false) {
  const shape = pick(run, SHAPES[type].filter(s => !ranged || s.reach >= MARK.far));
  const r = rnd(run) + luck * 0.05 + floor * 0.012;
  const rar = r > 1.0 ? 3 : r > 0.82 ? 2 : r > 0.5 ? 1 : 0;
  const affixes = shuffle(run, Object.keys(AFFIX).filter(a => AFFIX[a].range === undefined || AFFIX[a].range === (shape.reach >= MARK.far))).slice(0, RARITY[rar].affixes);
  return { type, shape: shape.id, rar, ilvl: floor, plus: 0, affixes };
}
export const shapeOf = w => SHAPES[w.type].find(s => s.id === w.shape);
export const isRanged = w => shapeOf(w).reach >= MARK.far;
export const power = w => shapeOf(w).p * RARITY[w.rar].mul * (1 + 0.15 * (w.ilvl - 1 + w.plus));
export const shownPower = w => Math.round(power(w) * 2);
export function weaponName(w) {
  const a = w.affixes[0] ? AFFIX[w.affixes[0]].name + ' ' : '';
  return a + shapeOf(w).name + (w.plus ? ' +' + w.plus : '');
}
export function weaponTraits(w) {
  const s = shapeOf(w), t = [];
  if (s.reach) t.push(`Reaches ${s.reach} tiles${isRanged(w) ? ', weaker up close' : ''}`);
  if (s.pierce) t.push('Pierces the whole line');
  if (s.sweep) t.push('Hits everyone around you');
  if (s.crit) t.push(`+${Math.round(s.crit * 100)}% crit chance`);
  if (s.status) t.push(w.type === 'fire' ? 'Burns twice as hard' : 'Arcs at full strength');
  for (const a of w.affixes) t.push(AFFIX[a].desc);
  return t;
}
export const forgeCost = w => 10 + w.plus * 7 + w.ilvl * 2;
export const salvage = w => 4 + w.ilvl * 2 + w.rar * 5 + w.plus * 4;

// ---------- run ----------
// Brings a run saved by an older version up to date.
export function upgradeRun(run) {
  if (run.flow === undefined) { run.flow = 0; delete run.recent; }
  if (!run.bag) { // flask charges became potions in a bag
    run.bag = Array(BAG.slots).fill(null);
    if (run.hero.flask) run.bag[0] = { id: 'potion', n: Math.min(BAG.stack, run.hero.flask) };
    delete run.hero.flask; delete run.hero.flaskMax;
    run.props = run.props.map(p => (p.kind === 'potion' ? { ...p, kind: 'item', id: 'potion', n: 1 } : p));
    if (run.camp) run.camp.goods = [];
  }
  if (run.pet === undefined) { run.pet = null; run.met = []; run.base.kin = 0; }
  if (!run.lost) { run.lost = []; run.stance = 'attack'; }
  if (!run.mode) { run.mode = 'normal'; run.hero.mhp += 10; run.hero.hp += 10; } // heroes got sturdier
  if (!run.cls) { run.cls = 'warrior'; run.charge = CLASSES.warrior.skill.need; }
  if (!run.powers) { run.powers = []; run.streak = 0; run.streakT = 0; }
  if (!run.mastery) { run.mastery = 1; run.charge2 = 0; run.known = []; run.omens = run.rites = run.fury = 0; run.tally = {}; }
  return run;
}
export const startHealth = (p, cls) => HERO_HP + CLASSES[cls].hp + 5 * upLevel(p, 'vigor') + MASTERY.health * (mastery(p, cls).lvl - 1);
export function newRun(profile, seed = (Math.random() * 2 ** 31) | 0, tier = 0, friend = null, cls = 'warrior') {
  const u = id => upLevel(profile, id);
  const C = CLASSES[cls], M = mastery(profile, cls).lvl, hp = startHealth(profile, cls), plain = (type, shape) => (shape ? { type, shape, rar: 0, ilvl: 1, plus: 0, affixes: [] } : null);
  const run = {
    v: 1, seed, rng: seed, tier, mode: 'normal', cls, charge: C.skill.need, floor: 0, turn: 0, phase: 'play', nid: 1,
    gold: 15 * u('purse'), stones: 0, kills: 0, luck: u('fortune'), choices: 3 + u('insight'), phoenix: u('phoenix'),
    mastery: M, charge2: 0, known: FEATS.filter(f => f.power && profile.feats?.[f.id]).map(f => f.power), omens: u('omen'), rites: u('rites'), fury: u('fury'), tally: {},
    base: { might: 0.06 * u('wrath') + MASTERY.dmg * (M - 1), steel: 0.08 * u('steel'), fire: 0.08 * u('fire'), frost: 0.08 * u('frost'), storm: 0.08 * u('storm'), kin: 0.1 * u('kin') },
    hero: { x: 0, y: 0, hp, mhp: hp, lvl: 1, xp: 0, guard: u('ward') },
    boons: {}, powers: [], streak: 0, streakT: 0, slots: Object.fromEntries(TYPES.map(t => [t, plain(t, C.start[t])])),
    active: 'steel', flow: 0, queue: [], bag: [{ id: 'potion', n: 1 + u('flask') }, { id: 'bandage', n: 1 }, null], pet: null, met: [], lost: [], stance: 'attack',
  };
  for (const t of shuffle(run, ['fire', 'frost', 'storm']).filter(t => !run.slots[t]).slice(0, u('arsenal'))) run.slots[t] = makeWeapon(run, t, 1, 0);
  if (M >= 5) applyBoon(run, pick(run, Object.keys(BOONS).filter(id => BOONS[id].cls === cls)));
  run.charge2 = M >= 3 ? skillNeed(run, 1) : 0; run.charge = skillNeed(run);
  if (cls === 'tamer' || (friend && u('whistle'))) run.pet = { k: friend || 'wolf', lvl: 0, extra: 0, hp: 1, x: -9, y: -9, cd: 0 };
  nextFloor(run);
  return run;
}
// Applies one upgrade bought while a run is under way.
export function grant(run, id) {
  const h = run.hero;
  if (id === 'vigor') { h.mhp += 5; h.hp += 5; }
  if (id === 'ward') h.guard++;
  if (id === 'wrath') run.base.might += 0.06;
  if (id === 'kin') run.base.kin += 0.1;
  if (TYPE[id]) run.base[id] += 0.08;
  if (id === 'purse') run.gold += 15;
  if (id === 'fortune') run.luck++;
  if (id === 'insight') run.choices++;
  if (id === 'phoenix') run.phoenix++;
  if (id === 'omen') run.omens++;
  if (id === 'rites') run.rites++;
  if (id === 'fury') run.fury++;
  if (id === 'flask') stow(run, 'potion', 1);
  if (id === 'arsenal') { const t = shuffle(run, TYPES.filter(t => !run.slots[t]))[0]; if (t) run.slots[t] = makeWeapon(run, t, run.floor, 0); }
}
export const biome = run => BIOMES[Math.floor((run.floor - 1) / 3) % BIOMES.length]; // the endless descent starts over
export const isBossFloor = run => run.floor % 3 === 0;
export const xpNeed = lvl => 9 + lvl * 7;
const boon = (run, id) => run.boons[id] || 0;
export const has = (run, id) => run.powers.includes(id);
export const hero = run => CLASSES[run.cls];
const depth = run => run.floor - 1; // slightly steeper the deeper it gets, because powers and forging add up
const past = run => Math.max(0, run.floor - FLOORS); // below the last boss it gets steeper every floor
const hpScale = run => (1 + 0.56 * depth(run) + 0.02 * depth(run) ** 2) * (1 + 0.3 * run.tier) * 1.08 ** past(run);
const dmgScale = run => (1 + 0.42 * depth(run) + 0.018 * depth(run) ** 2) * (1 + 0.22 * run.tier) * 1.06 ** past(run);

export function stats(run) {
  const b = id => boon(run, id), C = hero(run);
  return {
    might: 1 + run.base.might + 0.12 * b('might') + (C.rage || 0) * (1 - run.hero.hp / run.hero.mhp)
      + STREAK.dmg * Math.min(STREAK.top, run.streak) + (has(run, 'glass') ? 0.6 : 0) + (has(run, 'midas') ? Math.min(0.5, run.gold / 400) : 0)
      + (has(run, 'crowd') ? 0.08 * Math.min(6, run.foes.filter(f => f.awake && cheb(f, run.hero) <= 3).length) : 0),
    guard: run.hero.guard + (C.guard || 0) + 2 * b('guard'),
    dodge: Math.min(0.5, 0.03 + (C.dodge || 0) + 0.06 * b('dodge')),
    crit: 0.05 + (C.crit || 0) + 0.07 * b('crit'),
    feast: b('feast'),
    greed: 1 + 0.25 * b('greed'),
    type: t => 1 + run.base[t] + 0.25 * b(t) + (run.cls === 'mage' && t !== 'steel' ? 0.25 : 0),
  };
}
// Flow: every strike adds to it, a weakness adds double. Once full, the next strike is a
// Surge: the active weapon hits harder and every other weapon you carry strikes too.
export const flowMax = run => Math.max(FLOW.min, FLOW.full - boon(run, 'rhythm'));
export const surging = run => run.flow >= flowMax(run);

// ---------- map ----------
export function nextFloor(run, twist = null) {
  run.floor++; run.twist = isBossFloor(run) ? null : twist; run.hurt = false; most(run, 'floor', run.floor);
  run.map = null; run.foes = []; run.props = [];
  isBossFloor(run) ? arena(run) : rooms(run);
  run.seen = '0'.repeat(W * H);
  if (run.pet) { run.pet.lvl++; most(run, 'pet', petStats(run).lvl); call(run); }
  look(run);
  run.phase = 'play';
  ready(run);
}
export const tile = (run, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : run.map[I(x, y)]);
export const open = (run, x, y) => tile(run, x, y) !== '#';
export const foeAt = (run, x, y) => run.foes.find(f => f.x === x && f.y === y);
const propAt = (run, x, y) => run.props.find(p => p.x === x && p.y === y);
const isHero = (run, x, y) => run.hero.x === x && run.hero.y === y;
const isPet = (run, x, y) => !!run.pet && !run.pet.down && run.pet.x === x && run.pet.y === y;
const kindAt = (run, x, y, kind) => run.props.find(p => p.kind === kind && p.x === x && p.y === y);
export const barrelAt = (run, x, y) => kindAt(run, x, y, 'barrel');
export const spikesAt = (run, x, y) => !!kindAt(run, x, y, 'spikes');
const free = (run, x, y) => open(run, x, y) && !foeAt(run, x, y) && !isHero(run, x, y) && !isPet(run, x, y) && !barrelAt(run, x, y);

function rooms(run) {
  const g = Array(W * H).fill('#');
  const carve = (x, y) => { g[I(x, y)] = '.'; };
  const list = [];
  for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 2; cx++) {
    const w = ri(run, 4, 6), h = ri(run, 3, 5);
    const x = 1 + cx * 8 + ri(run, 0, 7 - w), y = 1 + cy * 7 + ri(run, 0, 5 - h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) carve(x + i, y + j);
    // a pillar gives you something to dodge around
    if (w >= 5 && h >= 5 && chance(run, 0.6)) g[I(x + (w >> 1), y + (h >> 1))] = '#';
    list.push({ x, y, w, h, cx, cy, cells: null });
  }
  const mid = r => {
    const x = r.x + (r.w >> 1), y = r.y + (r.h >> 1);
    return g[I(x, y)] === '#' ? { x: x - 1, y } : { x, y };
  };
  const link = (a, b) => {
    let { x, y } = mid(a); const t = mid(b), horiz = chance(run, 0.5);
    const goX = () => { while (x !== t.x) { x += Math.sign(t.x - x); carve(x, y); } };
    const goY = () => { while (y !== t.y) { y += Math.sign(t.y - y); carve(x, y); } };
    horiz ? (goX(), goY()) : (goY(), goX());
  };
  const near = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy) === 1;
  const inTree = [pick(run, list)], links = new Set();
  while (inTree.length < list.length) {
    const a = pick(run, inTree), b = pick(run, list.filter(r => near(a, r)));
    if (inTree.includes(b)) continue;
    link(a, b); links.add(a); inTree.push(b);
  }
  const extra = pick(run, list); link(extra, pick(run, list.filter(r => near(extra, r))));
  run.map = g.join('');
  for (const r of list) {
    r.cells = [];
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) if (g[I(r.x + i, r.y + j)] === '.') r.cells.push({ x: r.x + i, y: r.y + j });
  }
  const start = pick(run, list);
  Object.assign(run.hero, pick(run, start.cells));
  const dist = distances(run, run.hero);
  const far = list.filter(r => r !== start).sort((a, b) => dist[I(b.cells[0].x, b.cells[0].y)] - dist[I(a.cells[0].x, a.cells[0].y)]);
  const spot = r => pick(run, r.cells.filter(c => !propAt(run, c.x, c.y) && free(run, c.x, c.y)));
  const put = (r, kind, more) => { const c = spot(r); if (c) run.props.push({ kind, ...c, ...more }); };
  put(far[0], 'stairs');
  const others = far.slice(1), tw = run.twist;
  put(pick(run, others), 'chest');
  if (run.floor === 1 || tw === 'armory' || tw === 'dark' || chance(run, 0.45)) put(pick(run, others), 'chest');
  const lay = id => put(pick(run, others), 'item', { id, n: 1 });
  lay('bandage'); if (chance(run, 0.5)) lay('bandage');
  if (tw === 'thorns' || chance(run, 0.3)) lay('potion');
  if (chance(run, 0.6)) lay(pick(run, UTILITIES));
  if (tw === 'garden' || chance(run, 0.35)) put(pick(run, others), 'shrine');
  if (tw === 'vault') for (let i = 0; i < 2; i++) put(pick(run, others), 'stone');
  if (tw === 'kennel' ? true : !run.pet ? run.floor === 1 || chance(run, 0.5) : chance(run, 0.15)) put(pick(run, others), 'cage', { k: pick(run, Object.keys(COMPANIONS).filter(k => k !== run.pet?.k)) });
  if (tw === 'altar') put(pick(run, others), 'altar');
  if (run.floor === 1) put(start, 'altar'); // every run begins with a power of its own
  // packs of small foes around a big one, to jump into, and a few loners
  const packs = Math.max(1, (run.floor === 1 ? 1 : run.floor < 8 ? 2 : 3) + (tw === 'horde' ? 2 : tw === 'garden' ? -1 : 0));
  for (let i = 0; i < packs; i++) {
    const r = far[(i + 1) % far.length], mid = spot(r); if (!mid) continue;
    const k = pick(run, biome(run).foes), near = r.cells.filter(c => cheb(c, run.hero) > 2 && !propAt(run, c.x, c.y) && free(run, c.x, c.y)).sort((a, b) => manh(a, mid) - manh(b, mid));
    near.slice(0, 1 + ri(run, 3, run.floor < 4 ? 4 : 5)).forEach((c, j) => spawn(run, j ? k : pick(run, biome(run).foes), c.x, c.y, j ? 0.45 : 1));
  }
  const loners = 3 + Math.min(2, Math.floor(run.floor / 5)) + (tw === 'garden' ? -1 : 0);
  for (let i = 0; i < loners; i++) {
    const c = spot(far[(i + (i > 0 ? packs : 0)) % far.length]);
    if (c && cheb(c, run.hero) > 2) spawn(run, pick(run, biome(run).foes), c.x, c.y);
  }
  const grown = () => run.foes.filter(f => !f.elite && !f.small);
  if (grown().length && (run.floor === 2 || ['armory', 'vault', 'altar'].includes(tw) || chance(run, 0.4))) makeElite(pick(run, grown()));
  if ((tw === 'vault' || tw === 'altar') && grown().length) makeElite(pick(run, grown()));
  scatter(run, 'barrel', far, tw === 'powder' ? 7 : ri(run, 1, 2)); scatter(run, 'spikes', far, tw === 'thorns' ? 12 : run.floor > 1 ? ri(run, 0, 3) : 0);
}
// Lays barrels or spikes in rooms where they never wall anything off.
function scatter(run, kind, list, n) {
  for (let tries = 0; n > 0 && tries < 40; tries++) {
    const r = pick(run, list), c = pick(run, r.cells);
    if (propAt(run, c.x, c.y) || !free(run, c.x, c.y) || cheb(c, run.hero) < 2) continue;
    const p = { kind, ...c }; run.props.push(p);
    const d = distances(run, run.hero); let cut = false;
    for (let y = 0; y < H && !cut; y++) for (let x = 0; x < W && !cut; x++) cut = d[I(x, y)] === 999 && open(run, x, y) && !barrelAt(run, x, y) && !spikesAt(run, x, y);
    if (cut) run.props.pop(); else n--;
  }
}
function arena(run) {
  const g = Array(W * H).fill('#');
  for (let y = 4; y < 16; y++) for (let x = 3; x < 14; x++) g[I(x, y)] = '.';
  for (const [x, y] of shuffle(run, [[5, 6], [11, 6], [5, 13], [11, 13], [5, 10], [11, 10]]).slice(0, 4)) g[I(x, y)] = '#';
  run.map = g.join('');
  Object.assign(run.hero, { x: 8, y: 15 });
  const b = spawn(run, biome(run).boss, 8, 7);
  b.awake = true; b.cd = 2;
  for (const [x, y] of shuffle(run, [[4, 8], [12, 8], [4, 12], [12, 12]]).slice(0, 2)) run.props.push({ kind: 'barrel', x, y });
}
function spawn(run, k, x, y, mul = 1) {
  const d = FOES[k], hp = Math.max(1, Math.round(d.hp * hpScale(run) * mul));
  const f = { id: run.nid++, k, x, y, hp, mhp: hp, dmg: d.dmg * dmgScale(run) * (mul < 1 ? 0.55 : 1), weak: d.weak, res: d.res, burn: 0, burnD: 0, ice: 0, iceCd: 0, awake: false, wind: null, cd: 0 };
  if (mul < 1) f.small = true;
  run.foes.push(f);
  return f;
}
function makeElite(f) { f.elite = true; f.hp = f.mhp = Math.round(f.mhp * 1.9); f.dmg *= 1.3; }

export function distances(run, from, rough = false) {
  const d = new Int16Array(W * H).fill(999), q = [I(from.x, from.y)], shut = new Set(run.props.filter(p => p.kind === 'barrel' || (p.kind === 'spikes' && !rough)).map(p => I(p.x, p.y)));
  d[q[0]] = 0; // nobody walks into barrels or spikes by themselves
  for (let i = 0; i < q.length; i++) {
    const x = q[i] % W, y = (q[i] / W) | 0;
    for (const [dx, dy] of DIRS) {
      const n = I(x + dx, y + dy);
      if (d[n] === 999 && open(run, x + dx, y + dy) && !shut.has(n)) { d[n] = d[q[i]] + 1; q.push(n); }
    }
  }
  return d;
}
export function sees(run, a, b) {
  const n = cheb(a, b);
  for (let i = 1; i < n; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / n), y = Math.round(a.y + ((b.y - a.y) * i) / n);
    if (!open(run, x, y)) return false;
  }
  return true;
}
export const visible = (run, x, y) => cheb(run.hero, { x, y }) <= (run.twist === 'dark' ? 3 : 5) && sees(run, run.hero, { x, y });
export const isSeen = (run, x, y) => run.seen[I(x, y)] === '1';
function look(run) {
  const s = run.seen.split('');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (visible(run, x, y)) s[I(x, y)] = '1';
  run.seen = s.join('');
  for (const f of run.foes) if (visible(run, f.x, f.y)) f.awake = true;
}
export const danger = run => run.foes.some(f => f.awake && visible(run, f.x, f.y));

// ---------- hero attacks ----------
// The foes a weapon would hit in a direction.
export function targets(run, dx, dy, type) {
  const w = run.slots[type]; if (!w) return [];
  const s = shapeOf(w), hit = [];
  for (let i = 1; i <= (s.reach || 1) + (isRanged(w) ? boon(run, 'eagle') : 0); i++) {
    const x = run.hero.x + dx * i, y = run.hero.y + dy * i;
    if (!open(run, x, y)) break;
    const f = foeAt(run, x, y);
    if (f) { hit.push(f); if (!s.pierce) break; }
  }
  if (hit.length && s.sweep) for (const f of run.foes) if (!hit.includes(f) && cheb(f, run.hero) === 1) hit.push(f);
  return hit;
}
// Acid strips a foe's resistance and leaves it open to everything.
export const matchup = (f, type) => (f.weak === type ? 1.6 : f.res === type && !f.acid ? 0.55 : 1) * (f.acid ? 1.3 : 1);
const critChance = (run, w, st) => st.crit + (w.type === 'steel' ? 0.15 : 0) + (shapeOf(w).crit || 0) + (w.affixes.includes('keen') ? 0.15 : 0);

// How much distance and marks change a blow.
const beside = (run, f) => cheb(f, run.hero) === 1;
export const markBonus = (run, w) => MARK.bonus + 0.2 * boon(run, 'hunter') + (w?.affixes.includes('duelling') ? 0.25 : 0);
const spacing = (run, w, f) => (beside(run, f) ? (isRanged(w) ? MARK.close : 1) * (1 + (f.mark || 0) * markBonus(run, w)) : (w.affixes.includes('hunting') ? 1.3 : 1) * (1 + 0.15 * boon(run, 'eagle')));

// Roughly how much good a weapon would do, so the hero can reach for the best one.
function worth(run, type, foes) {
  const w = run.slots[type], s = shapeOf(w), st = stats(run), one = power(w) * st.might * st.type(type) * (1 + 0.8 * critChance(run, w, st));
  let sum = 0;
  for (const f of foes) {
    let d = one * matchup(f, type) * spacing(run, w, f);
    if (w.affixes.includes('brutal') && f.hp < f.mhp / 2) d *= 1.35;
    if (w.affixes.includes('opener') && f.hp === f.mhp) d *= 1.4;
    if (type === 'fire' && !f.burn) d *= 1 + 0.4 * (s.status || 1);
    if (type === 'frost' && f.iceCd <= 0 && d < f.hp) d *= f.wind ? 3 : 1.2; // stopping a wind-up is worth more than damage
    sum += Math.min(d, f.hp * 1.1) + d * 0.05; // little reward for overkill
  }
  if (type === 'storm') sum += one * (s.status ? 1 : 0.5) * Math.min(2, run.foes.filter(f => !foes.includes(f) && f.awake && cheb(f, foes[0]) <= 2 && sees(run, foes[0], f)).length);
  return sum;
}
// The weapon the hero would use when striking this way, or null if nothing is in reach.
export function bestStrike(run, dx, dy) {
  let best = null;
  for (const type of TYPES) {
    const foes = targets(run, dx, dy, type);
    if (!foes.length || !foes[0].awake) continue;
    const score = worth(run, type, foes);
    if (!best || score > best.score) best = { type, foes, score };
  }
  return best;
}
// A marked foe a few tiles away can be jumped at, unless the way or the landing spot is bad.
function leapAt(run, dx, dy) {
  const h = run.hero;
  for (let i = 1; i <= MARK.leap; i++) {
    const x = h.x + dx * i, y = h.y + dy * i, f = foeAt(run, x, y);
    if (f) {
      const at = { x: x - dx, y: y - dy };
      if (i === 1 || !f.awake || !f.mark || ['stairs', 'spikes'].includes(propAt(run, at.x, at.y)?.kind)) return null;
      return run.foes.some(o => o.wind?.cells.some(c => c[0] === at.x && c[1] === at.y)) ? null : at;
    }
    if (!free(run, x, y)) return null;
  }
  return null;
}
// What a swipe in this direction does: a strike from here, or a leap followed by a strike.
export function plan(run, dx, dy) {
  const at = leapAt(run, dx, dy), h = run.hero, { x, y } = h;
  if (!at) {
    const kick = kickPlan(run, dx, dy); if (kick) return kick;
    const hit = bestStrike(run, dx, dy), shot = barrelShot(run, dx, dy);
    return shot && !(hit?.score >= shot.score) ? shot : hit;
  }
  Object.assign(h, at); const hit = bestStrike(run, dx, dy); Object.assign(h, { x, y });
  return hit && { ...hit, leap: at };
}
// ---------- barrels and spikes ----------
// A barrel blows up 3 by 3 tiles. It hurts foes, never the hero or the companion, and sets off other barrels.
const nearBlast = (run, x, y) => { const cells = splash(run, x, y); return run.foes.filter(f => cells.some(c => c[0] === f.x && c[1] === f.y)); };
const blastWorth = (run, foes) => foes.reduce((s, f) => s + Math.min(f.hp, TRAPS.barrel * hpScale(run)), 0);
// Kicked, a barrel rolls until it meets something.
export function kickPlan(run, dx, dy) {
  const h = run.hero; let x = h.x + dx, y = h.y + dy;
  if (!barrelAt(run, x, y)) return null;
  for (;;) {
    const nx = x + dx, ny = y + dy, foe = foeAt(run, nx, ny);
    if (foe || barrelAt(run, nx, ny)) { x = nx; y = ny; break; }
    if (!open(run, nx, ny) || isPet(run, nx, ny) || ['chest', 'shrine', 'cage', 'altar'].includes(propAt(run, nx, ny)?.kind)) break;
    x = nx; y = ny;
  }
  const foes = nearBlast(run, x, y).filter(f => isSeen(run, f.x, f.y));
  return { kick: { x, y }, foes, score: blastWorth(run, foes) };
}
// A wand or javelin can set off a barrel that stands next to a foe.
function barrelShot(run, dx, dy) {
  let best = null;
  for (const type of TYPES) {
    const w = run.slots[type]; if (!w || !isRanged(w)) continue;
    for (let i = 2; i <= shapeOf(w).reach + boon(run, 'eagle'); i++) {
      const x = run.hero.x + dx * i, y = run.hero.y + dy * i;
      if (!open(run, x, y) || foeAt(run, x, y)) break;
      if (!barrelAt(run, x, y)) continue;
      const foes = nearBlast(run, x, y).filter(f => f.awake), score = blastWorth(run, foes);
      if (foes.length && !(best?.score >= score)) best = { type, foes, score, barrel: { x, y } };
      break;
    }
  }
  return best;
}
function boom(run, x, y, ev) {
  run.props = run.props.filter(p => !(p.kind === 'barrel' && p.x === x && p.y === y));
  const cells = splash(run, x, y), dmg = TRAPS.barrel * hpScale(run) * (has(run, 'bomber') ? 1.5 : 1);
  ev.push({ e: 'boom', x, y, cells }); most(run, 'barrel', nearBlast(run, x, y).length);
  for (const f of nearBlast(run, x, y)) if (f.hp > 0 && run.phase === 'play') hurt(run, f, Math.max(1, Math.round(dmg * (0.9 + rnd(run) * 0.2))), 'bomb', ev);
  setOff(run, cells, ev);
}
function setOff(run, cells, ev) { for (const [x, y] of cells) if (run.phase === 'play' && barrelAt(run, x, y)) boom(run, x, y, ev); }
function kick(run, dx, dy, to, ev) {
  const x0 = run.hero.x + dx, y0 = run.hero.y + dy, b = barrelAt(run, x0, y0);
  run.props = run.props.filter(p => p !== b);
  ev.push({ e: 'kick', x0, y0, dx, dy, ...to }); boom(run, to.x, to.y, ev);
}
function pierce(run, f, ev) { // a foe lands on spikes
  if (!spikesAt(run, f.x, f.y)) return;
  ev.push({ e: 'spiked', x: f.x, y: f.y }); more(run, 'spikes'); hurt(run, f, Math.max(1, Math.round(TRAPS.spikes * hpScale(run))), 'spikes', ev);
}
// Puts the right weapon in hand before the fight reaches the hero.
export function ready(run) {
  const here = DIRS.map(([dx, dy]) => plan(run, dx, dy)).filter(p => p?.type).sort((a, b) => b.score - a.score)[0];
  if (here) { run.active = here.type; return; }
  const f = run.foes.filter(f => f.awake && visible(run, f.x, f.y)).sort((a, b) => manh(a, run.hero) - manh(b, run.hero))[0];
  if (f) run.active = TYPES.filter(t => run.slots[t]).sort((a, b) => worth(run, b, [f]) - worth(run, a, [f]))[0];
}

function strike(run, { type, foes }, ev) {
  run.active = type;
  const w = run.slots[type], surge = surging(run), main = foes[0];
  ev.push({ e: 'swing', type, x: main.x, y: main.y, reach: shapeOf(w).reach || 1, surge });
  const gain = (matchup(main, type) > 1 ? 2 : 1) + (w.affixes.includes('lucid') ? 1 : 0);
  run.flow = surge ? 0 : Math.min(flowMax(run), run.flow + gain);
  charge(run, 1 + (surge && boon(run, 'overflow') ? Math.ceil(skillNeed(run) / 3) : 0), ev);
  let mul = surge ? FLOW.active : 1;
  if (run.hidden > 0) { mul *= 3 + 0.5 * boon(run, 'cutthroat') * 3; run.hidden = 0; ev.push({ e: 'ambush', x: main.x, y: main.y }); }
  const kills = run.kills, near = beside(run, main);
  blow(run, type, foes, mul, ev, true);
  extras(run, type, foes, near, surge, ev);
  if (run.kills > kills && has(run, 'momentum')) run.free = true;
  if (surge && run.phase === 'play') {
    for (const t of TYPES) {
      if (t === type || !run.slots[t]) continue;
      // if the target is already down, the rest of the Surge moves on to whoever is closest
      const next = main.hp > 0 ? main : run.foes.filter(f => cheb(f, main) <= 2 && sees(run, main, f)).sort((a, b) => cheb(a, main) - cheb(b, main))[0];
      if (!next || run.phase !== 'play') break;
      ev.push({ e: 'surge', type: t, x: next.x, y: next.y });
      blow(run, t, [next], FLOW.others, ev);
    }
  } else if (surging(run)) ev.push({ e: 'flowfull' });
}
// What powers add to a strike.
function extras(run, type, foes, near, surge, ev) {
  const main = foes[0], w = run.slots[type], hitAll = (list, mul) => { for (const f of list) if (f.hp > 0 && run.phase === 'play') blow(run, type, [f], mul, ev); };
  const others = ok => run.foes.filter(f => !foes.includes(f) && f.awake && ok(f));
  if (has(run, 'twin')) { const f = main.hp > 0 ? main : others(f => cheb(f, main) <= 1)[0]; if (f) { ev.push({ e: 'shade', x: f.x, y: f.y }); hitAll([f], 0.4); } }
  if (near && has(run, 'whirl')) { const list = others(f => beside(run, f)); if (list.length) { ev.push({ e: 'whirl' }); hitAll(list, 0.4); } }
  if (!near && has(run, 'split')) hitAll(others(f => cheb(f, main) <= 1), 0.5);
  if (surge && has(run, 'overload')) { ev.push({ e: 'ring', type, x: run.hero.x, y: run.hero.y, r: 2 }); hitAll(others(f => cheb(f, run.hero) <= 2 && visible(run, f.x, f.y)), 0.7); }
  if (has(run, 'thunder') && (run.thunder = ((run.thunder || 0) + 1) % 3) === 0) {
    const n = power(w) * stats(run).might * 0.7;
    for (const f of shuffle(run, inSight(run, 5)).slice(0, 4)) if (run.phase === 'play') { ev.push({ e: 'arc', x0: f.x + 0.4, y0: f.y - 3, x: f.x, y: f.y }); hurt(run, f, Math.max(1, Math.round(n * matchup(f, 'storm'))), 'storm', ev); }
  }
}
// Landing a leap shakes everyone around, the leapt at foe aside: that one takes the strike.
function crash(run, type, foes, ev) {
  const r = has(run, 'quake') ? 2 : 1, h = run.hero;
  ev.push({ e: 'crash', x: h.x, y: h.y, r });
  for (const f of inSight(run, r)) if (!foes.includes(f) && f.hp > 0 && run.phase === 'play') blow(run, type, [f], has(run, 'quake') ? 1 : MARK.crash, ev);
}
// One weapon landing on some foes, with its damage type's side effect.
// own: the hero's own strike, which is what places and uses marks.
function blow(run, type, foes, mul, ev, own = false) {
  const w = run.slots[type], s = shapeOf(w), st = stats(run), main = foes[0];
  const base = power(w) * st.might * st.type(type) * mul;
  const critP = critChance(run, w, st);
  let first = 0;
  for (const f of foes) {
    if (f.hp <= 0) continue;
    const crit = chance(run, critP), m = matchup(f, type);
    const near = beside(run, f), whole = f.hp === f.mhp, marks = own && near ? f.mark || 0 : 0;
    let d = base * (0.9 + rnd(run) * 0.2) * m * (crit ? 1.8 : 1) * (own ? spacing(run, w, f) : 1);
    if (w.affixes.includes('brutal') && f.hp < f.mhp / 2) d *= 1.35;
    if (w.affixes.includes('opener') && f.hp === f.mhp) d *= 1.4;
    if (has(run, 'slayer') && (f.elite || FOES[f.k].boss)) d *= 1.35;
    d = Math.max(1, Math.round(d)); first ||= d;
    if (type === 'fire') { f.burn = 3; f.burnD = Math.max(f.burnD, Math.max(1, Math.round(d * 0.2 * (s.status || 1)))); }
    if (type === 'frost' && f.iceCd <= 0) {
      f.ice = 1; f.iceCd = FOES[f.k].boss ? 6 : 3; f.wind = null;
      ev.push({ e: 'freeze', x: f.x, y: f.y });
    }
    if (marks) { f.mark = 0; if (marks >= MARK.max) { ev.push({ e: 'finish', x: f.x, y: f.y }); if (boon(run, 'quick')) run.quick = true; } }
    hurt(run, f, d, type, ev, { crit, weak: m > 1, res: m < 1 });
    if (f.hp > 0 && own && has(run, 'reaper') && !FOES[f.k].boss && f.hp < f.mhp / 4) hurt(run, f, f.hp, type, ev, { crit: true });
    if (f.hp <= 0 || !own) continue;
    if (marks >= MARK.max) push(run, f, ev);
    if (!near) { f.mark = Math.min(MARK.max, (f.mark || 0) + (run.quick || (whole && run.cls === 'ranger') ? 2 : 1)); run.quick = false; ev.push({ e: 'mark', id: f.id, x: f.x, y: f.y, n: f.mark }); }
  }
  if (type === 'storm' && run.phase === 'play') {
    const near = run.foes.filter(f => f.hp > 0 && !foes.includes(f) && cheb(f, main) <= 2 && sees(run, main, f)).sort((a, b) => cheb(a, main) - cheb(b, main)).slice(0, 2);
    for (const f of near) {
      const m = matchup(f, 'storm');
      ev.push({ e: 'arc', x0: main.x, y0: main.y, x: f.x, y: f.y });
      hurt(run, f, Math.max(1, Math.round(first * (s.status ? 1 : 0.5) * (m < 1 ? m : 1))), 'storm', ev, { weak: m > 1, res: m < 1 });
    }
  }
}
// A finisher throws the foe back, which opens the distance again. Hitting something stuns it.
function push(run, f, ev, any = false) {
  const dx = Math.sign(f.x - run.hero.x), dy = Math.sign(f.y - run.hero.y);
  if (FOES[f.k].boss || (dx && dy && !any)) return;
  let slam = false; f.wind = null;
  for (let i = 0; i < (f.elite ? 1 : MARK.push) && !slam; i++) {
    const x = f.x + dx, y = f.y + dy;
    if (barrelAt(run, x, y)) { boom(run, x, y, ev); slam = true; } else if (!step(run, f, x, y)) {
      slam = true; const o = has(run, 'pinball') && foeAt(run, x, y);
      if (o) { const n = armed(run, 1.1); ev.push({ e: 'clash', x, y }); for (const c of [o, f]) if (run.phase === 'play') hurt(run, c, n, 'steel', ev); }
    } else pierce(run, f, ev);
    if (f.hp <= 0 || run.phase !== 'play') return;
  }
  if (slam) f.stun = Math.max(f.stun || 0, 1);
  ev.push({ e: 'push', id: f.id, x: f.x, y: f.y, slam });
}
// The damage of the weapon in hand, for what powers do on their own.
const armed = (run, mul) => Math.max(1, Math.round(power(run.slots[run.active] || Object.values(run.slots).find(Boolean)) * stats(run).might * mul));
function hurt(run, f, d, type, ev, extra = {}) {
  if (f.hp <= 0) return;
  f.hp -= d; f.awake = true;
  ev.push({ e: 'hit', id: f.id, x: f.x, y: f.y, n: d, type, ...extra });
  if (f.hp > 0) return;
  const spill = has(run, 'overkill') && !FOES[f.k].boss ? Math.min(d - 1, -f.hp) : 0, at = { x: f.x, y: f.y };
  kill(run, f, extra.pet ? null : type, ev);
  if (spill > 0 && run.phase === 'play') {
    const o = run.foes.filter(o => o.hp > 0 && cheb(o, at) <= 3 && sees(run, at, o)).sort((a, b) => cheb(a, at) - cheb(b, at))[0];
    if (o) { ev.push({ e: 'arc', x0: at.x, y0: at.y, x: o.x, y: o.y, gold: true }); hurt(run, o, spill, type, ev, { pet: extra.pet }); }
  }
}
function kill(run, f, type, ev) {
  const d = FOES[f.k], st = stats(run), h = run.hero, w = run.slots[type];
  run.foes = run.foes.filter(o => o !== f);
  run.kills++; charge(run, f.small ? 1 : 2, ev);
  if (run.rage > 0 && boon(run, 'blood')) run.rage++;
  ev.push({ e: 'die', k: f.k, x: f.x, y: f.y, id: f.id, boss: d.boss, small: f.small });
  run.streak++; run.streakT = STREAK.turns + run.fury + 1; // counted down at the end of this turn too
  if (run.streak > 1) ev.push({ e: 'streak', n: run.streak, x: f.x, y: f.y });
  more(run, 'kills'); most(run, 'streak', run.streak); if (f.elite) more(run, 'elites'); if (d.boss && !run.hurt) most(run, 'clean', 1);
  const prize = run.streak % STREAK.every === 0;
  if (prize) charge(run, STREAK.charge, ev);
  let heal = st.feast + (w?.affixes.includes('leech') ? 2 : 0) + (prize ? Math.ceil(h.mhp * STREAK.heal) : 0) + (has(run, 'vampire') && run.streak > 1 ? Math.ceil(h.mhp * 0.03) : 0);
  if (heal && h.hp < h.mhp) { h.hp = Math.min(h.mhp, h.hp + heal); ev.push({ e: 'heal', n: heal }); }
  let gold = d.boss ? 30 + run.floor * 4 : f.small ? 1 : ri(run, 2, 4) + Math.floor(run.floor / 2);
  if (f.elite) gold += 10;
  if (prize) gold += STREAK.gold;
  if (w?.affixes.includes('gilded')) gold += 3;
  if (run.twist === 'horde') gold *= 2;
  addGold(run, gold, ev, f);
  if (d.boss) {
    run.props = run.props.filter(p => p.kind !== 'barrel');
    addStones(run, Math.round(d.stones * (1 + 0.5 * run.tier)), ev, f);
    for (const o of run.foes) { o.hp = 0; ev.push({ e: 'die', k: o.k, x: o.x, y: o.y, id: o.id }); }
    run.foes = [];
    if (run.floor === FLOORS && !run.endless) { run.phase = 'won'; ev.push({ e: 'won' }); return; }
    spoils(run);
  } else if (f.elite) addStones(run, 1 + run.tier, ev, f);
  else if (d.splits && !f.small) {
    let n = 0;
    for (const [dx, dy] of shuffle(run, [[0, 0], ...DIRS])) if (n < 2 && free(run, f.x + dx, f.y + dy)) { const s = spawn(run, f.k, f.x + dx, f.y + dy, 0.4); s.awake = true; s.cd = 1; n++; }
  }
  if (!d.boss) corpse(run, f, type, ev);
  if (has(run, 'star') && run.phase === 'play' && (run.stars = ((run.stars || 0) + 1) % 8) === 0) fall(run, ev);
  if (!d.boss && !f.small && !propAt(run, f.x, f.y)) {
    const r = rnd(run), id = r < 0.09 ? 'bandage' : r < 0.13 ? pick(run, UTILITIES) : null;
    if (id) run.props.push({ kind: 'item', id, n: 1, x: f.x, y: f.y });
  }
  h.xp += f.small ? 1 : d.xp * (f.elite ? 2 : 1);
  while (h.xp >= xpNeed(h.lvl)) { h.xp -= xpNeed(h.lvl); h.lvl++; run.queue.push({ kind: 'level', opts: rollBoons(run, run.choices) }); ev.push({ e: 'level' }); }
}
function spoils(run) { run.props.push({ kind: 'stairs', x: 8, y: 4 }, { kind: 'chest', x: 7, y: 5, fine: true }, { kind: 'item', id: 'potion', n: 1, x: 9, y: 5 }, { kind: 'item', id: pick(run, UTILITIES), n: 1, x: 9, y: 4 }, { kind: 'altar', x: 7, y: 4 }); }
// After the win the same run may go on, for as long as it lasts.
export function descend(run) {
  if (run.phase !== 'won') return false;
  run.phase = 'play'; run.endless = true; run.banked = false; run.queue = []; run.hero.hp = run.hero.mhp; spoils(run); look(run); ready(run); return true;
}
// Every eighth kill, for Falling Star.
function fall(run, ev) {
  const foes = inSight(run, 6), near = f => run.foes.filter(o => cheb(o, f) <= 1), at = foes.sort((a, b) => near(b).length - near(a).length)[0]; if (!at) return;
  const n = armed(run, 2.2), list = near(at); ev.push({ e: 'star', x: at.x, y: at.y });
  for (const f of list) if (run.phase === 'play') hurt(run, f, n, 'fire', ev);
}
// What a dying foe does to the ones beside it.
function corpse(run, f, type, ev) {
  const near = run.foes.filter(o => cheb(o, f) <= 1), burst = (has(run, 'blast') ? 0.3 : 0) + (FOES[f.k].pops ? 0.4 : 0);
  if (has(run, 'wildfire') && (f.burn > 0 || type === 'fire')) for (const o of near) { o.burn = 3; o.burnD = Math.max(o.burnD, f.burnD, 1); ev.push({ e: 'ignite', x: o.x, y: o.y }); }
  if (has(run, 'shatter') && (f.ice > 0 || type === 'frost') && near.length) {
    ev.push({ e: 'shatter', x: f.x, y: f.y });
    for (const o of near) if (run.phase === 'play' && o.hp > 0) { if (o.iceCd <= 0) { o.ice = 1; o.iceCd = FOES[o.k].boss ? 6 : 3; o.wind = null; } hurt(run, o, Math.max(1, Math.round(f.mhp * 0.25)), 'frost', ev); }
  }
  if (burst) { ev.push({ e: 'pop', x: f.x, y: f.y }); for (const o of near) if (run.phase === 'play' && o.hp > 0) hurt(run, o, Math.max(1, Math.round(f.mhp * burst)), 'bomb', ev); }
  if (has(run, 'trail') && chance(run, 0.25) && !propAt(run, f.x, f.y) && free(run, f.x, f.y) && block(run, f, 1).length === 8) run.props.push({ kind: 'barrel', x: f.x, y: f.y }); // never in a doorway
}
export function rollPowers(run, n) {
  const ids = Object.keys(POWERS).filter(id => !has(run, id) && (!POWERS[id].feat || run.known.includes(id)) && !(POWERS[id].needs === 'pet' ? !run.pet : POWERS[id].needs && !run.slots[POWERS[id].needs]));
  return shuffle(run, ids).slice(0, n);
}
export function addPower(run, id) {
  const h = run.hero; run.powers.push(id); most(run, 'powers', run.powers.length);
  if (id === 'colossus') { const n = Math.round(h.mhp * 0.5); h.mhp += n; h.hp += n; }
  if (id === 'glass') { h.mhp = Math.round(h.mhp * 0.7); h.hp = Math.min(h.hp, h.mhp); }
}
function addGold(run, n, ev, at) { n = Math.round(n * stats(run).greed); run.gold += n; ev.push({ e: 'gold', n, x: at.x, y: at.y }); }
function addStones(run, n, ev, at) { run.stones += n; ev.push({ e: 'stone', n, x: at.x, y: at.y }); }
export function rollBoons(run, n) {
  const ids = Object.keys(BOONS).filter(id => (!BOONS[id].type || run.slots[id]) && !(id === 'rhythm' && flowMax(run) <= FLOW.min) && !(id === 'bond' && !run.pet)
    && !(BOONS[id].range && !TYPES.some(t => run.slots[t] && isRanged(run.slots[t]))) && !(BOONS[id].once && run.boons[id]) && !(BOONS[id].most <= boon(run, id))
    && !(BOONS[id].cls && BOONS[id].cls !== run.cls) && !(id === 'focus' && skillNeed(run) <= 6)), out = shuffle(run, ids).slice(0, n);
  // most level ups offer something for the skill
  const own = shuffle(run, ids.filter(id => (BOONS[id].cls || BOONS[id].skill) && !out.includes(id)));
  if (n > 2 && own.length && !out.some(id => BOONS[id].cls || BOONS[id].skill) && chance(run, 0.6)) out[n - 1] = own[0];
  return out;
}

// ---------- hero skills ----------
// Charged by strikes and kills, never by waiting. Using one takes the turn, unless it says otherwise.
// n: 0 for the skill every hero starts with, 1 for the one learned through mastery.
export const skillOf = (run, n = 0) => (n ? hero(run).second : hero(run).skill);
export const hasSecond = run => run.mastery >= 3;
export const chargeOf = (run, n = 0) => (n ? run.charge2 : run.charge);
export const skillNeed = (run, n = 0) => Math.max(5, Math.round(skillOf(run, n).need * (1 - 0.2 * boon(run, 'focus')) * (run.mastery >= 7 ? 1 - MASTERY.haste : 1)));
export const skillReady = (run, n = 0) => (!n || hasSecond(run)) && chargeOf(run, n) >= skillNeed(run, n);
function charge(run, n, ev) {
  if (run.rage > 0 || run.using) return; // a skill never pays for the next one
  const was = skillReady(run), was2 = skillReady(run, 1);
  run.charge = Math.min(skillNeed(run), run.charge + n);
  if (hasSecond(run)) run.charge2 = Math.min(skillNeed(run, 1), run.charge2 + n);
  if ((!was && skillReady(run)) || (!was2 && skillReady(run, 1))) ev.push({ e: 'charged' });
}
const inSight = (run, r) => run.foes.filter(f => cheb(f, run.hero) <= r && visible(run, f.x, f.y));
export const novaReach = run => 2 + boon(run, 'wide');
// The foes a skill would touch right now; null for skills that need none.
export function skillFoes(run, n = 0) {
  const id = skillOf(run, n).id;
  return n ? inSight(run, 5) : id === 'slam' ? inSight(run, 1) : id === 'volley' ? inSight(run, 5) : id === 'nova' ? inSight(run, novaReach(run)) : null;
}
export const canSkill = (run, n = 0) => run.phase === 'play' && !run.queue.length && skillReady(run, n) && (skillFoes(run, n)?.length !== 0 || (has(run, 'gravity') && inSight(run, 5).length > 0));
function drag(run, ev) { // the closest come first, so they make room for nobody but themselves
  const d = distances(run, run.hero, true);
  ev.push({ e: 'drag', x: run.hero.x, y: run.hero.y });
  for (const f of inSight(run, 5).sort((a, b) => d[I(a.x, a.y)] - d[I(b.x, b.y)])) if (!FOES[f.k].boss) for (let i = 0; i < 4; i++) {
    const c = block(run, f, 1).map(([x, y]) => ({ x, y })).filter(c => free(run, c.x, c.y) && cheb(c, run.hero) < cheb(f, run.hero)).sort((a, b) => manh(a, run.hero) - manh(b, run.hero))[0];
    if (!c) break; f.x = c.x; f.y = c.y; f.wind = null;
  }
}
// The open tile in sight with the most foes around it.
function thick(run) {
  let best = null, top = 0; const h = run.hero;
  for (let y = h.y - 5; y <= h.y + 5; y++) for (let x = h.x - 5; x <= h.x + 5; x++) {
    if (!(isHero(run, x, y) || (free(run, x, y) && visible(run, x, y) && !['stairs', 'spikes'].includes(propAt(run, x, y)?.kind)))) continue;
    const v = run.foes.reduce((s, f) => s + (cheb(f, { x, y }) <= 2 && sees(run, { x, y }, f) ? (cheb(f, { x, y }) <= 1 ? 1.2 : 1) * (FOES[f.k].boss ? 3 : 1) : 0), 0) - cheb(h, { x, y }) * 0.01;
    if (v > top) { top = v; best = { x, y }; }
  }
  return best;
}
function useSkill(run, n, ev) { // returns whether it took the turn
  const id = skillOf(run, n).id, h = run.hero, key = n ? 'charge2' : 'charge';
  run.using = true;
  if (!(has(run, 'echo') && (run.echo = !run.echo) === false)) run[key] = has(run, 'glow') ? Math.floor(skillNeed(run, n) * 0.4) : 0; else ev.push({ e: 'echo' });
  if (has(run, 'gravity')) drag(run, ev);
  const foes = skillFoes(run, n) || [];
  ev.push({ e: 'skill', id, n, x: h.x, y: h.y, r: id === 'nova' ? novaReach(run) : 1 });
  const alive = () => foes.filter(f => f.hp > 0 && run.foes.includes(f));
  const pickFor = (f, types) => types.filter(t => run.slots[t]).sort((a, b) => power(run.slots[b]) * matchup(f, b) - power(run.slots[a]) * matchup(f, a))[0];
  if (id === 'slam') {
    for (const [dx, dy] of DIRS) { const k = kickPlan(run, dx, dy); if (k && run.phase === 'play') kick(run, dx, dy, k.kick, ev); }
    if (run.phase !== 'play') return true;
    run.block = 1 + boon(run, 'bulwark');
    for (const f of alive()) { blow(run, pickFor(f, TYPES), [f], 1.2, ev); if (run.phase !== 'play') return true; if (f.hp > 0) push(run, f, ev, true); }
  }
  if (id === 'volley') for (const f of alive()) {
    if (f.hp <= 0) continue;
    const far = TYPES.filter(t => run.slots[t] && isRanged(run.slots[t])), t = pickFor(f, far.length ? far : TYPES);
    ev.push({ e: 'shot', type: t, x0: h.x, y0: h.y, x: f.x, y: f.y });
    blow(run, t, [f], 1.1 * (1 + 0.4 * boon(run, 'barrage')), ev); if (run.phase !== 'play') return true;
    if (f.hp > 0) { f.mark = Math.min(MARK.max, (f.mark || 0) + 1); ev.push({ e: 'mark', id: f.id, x: f.x, y: f.y, n: f.mark }); }
  }
  if (id === 'nova') {
    const own = ['fire', 'frost', 'storm'].filter(t => run.slots[t]);
    for (const t of own.length ? own : ['steel']) {
      ev.push({ e: 'ring', type: t, x: h.x, y: h.y, r: novaReach(run) });
      for (const f of alive()) { blow(run, t, [f], 0.75 * (1 + 0.2 * boon(run, 'wide')), ev); if (run.phase !== 'play') return true; }
    }
    for (const p of run.props.filter(p => p.kind === 'barrel' && cheb(p, h) <= novaReach(run) && visible(run, p.x, p.y))) if (run.phase === 'play' && barrelAt(run, p.x, p.y)) boom(run, p.x, p.y, ev);
  }
  if (id === 'vanish') { run.hidden = 4 + 2 * boon(run, 'shadow'); for (const f of run.foes) if (!f.wind) f.cd = Math.max(f.cd, 1); }
  if (id === 'howl') {
    run.howl = 5 + 3 * boon(run, 'pack'); const p = livePet(run);
    if (p) { const most = petStats(run).mhp; p.hp = Math.min(most, p.hp + Math.ceil(most / 2)); p.cd = 0; }
    for (const f of inSight(run, 3)) if (!FOES[f.k].boss) { f.stun = Math.max(f.stun || 0, 1); f.wind = null; }
  }
  if (id === 'rampage') { run.rage = 3; return false; }
  // ---- second skills ----
  const hit = (f, mul) => blow(run, pickFor(f, TYPES), [f], mul, ev), stun = f => { if (f.hp > 0) { f.stun = Math.max(f.stun || 0, 1); f.wind = null; } };
  if (id === 'skyfall') {
    const at = thick(run) || h; ev.push({ e: 'leap', x0: h.x, y0: h.y, x: at.x, y: at.y }); h.x = at.x; h.y = at.y;
    ev.push({ e: 'crash', x: h.x, y: h.y, r: 2 });
    for (const f of inSight(run, 2)) if (f.hp > 0) { hit(f, 1.7); if (run.phase !== 'play') return true; stun(f); }
    pickUp(run, ev);
  }
  if (id === 'hail') run.hail = 5;
  if (id === 'freeze') { ev.push({ e: 'ring', type: 'frost', x: h.x, y: h.y, r: 5 }); for (const f of foes) { f.ice = FOES[f.k].boss ? 1 : 3; f.iceCd = f.ice + 2; f.wind = null; f.awake = true; ev.push({ e: 'freeze', x: f.x, y: f.y }); hurt(run, f, armed(run, 0.7), 'frost', ev); if (run.phase !== 'play') return true; } }
  if (id === 'dance') {
    run.block = 1;
    for (let i = 0; i < 7; i++) {
      const left = inSight(run, 5).sort((a, b) => (a.cut || 0) - (b.cut || 0) || cheb(a, h) - cheb(b, h))[0]; if (!left) break;
      left.cut = (left.cut || 0) + 1; ev.push({ e: 'dart', x: left.x, y: left.y }); hit(left, 1.05); if (run.phase !== 'play') return true;
    }
    for (const f of run.foes) delete f.cut;
  }
  if (id === 'stampede') { ev.push({ e: 'herd', x: h.x, y: h.y }); for (const f of alive()) { if (f.hp <= 0) continue; hit(f, livePet(run) ? 1.9 : 1.5); if (run.phase !== 'play') return true; if (f.hp > 0) { stun(f); push(run, f, ev, true); if (run.phase !== 'play') return true; } } }
  if (id === 'dare') {
    drag(run, ev); const heal = Math.min(h.mhp - h.hp, Math.ceil(h.mhp * 0.06) * foes.length); if (heal > 0) { h.hp += heal; ev.push({ e: 'heal', n: heal, big: true }); }
    for (const f of inSight(run, 1)) { hit(f, 1.5); if (run.phase !== 'play') return true; stun(f); }
  }
  return true;
}

// ---------- companions ----------
export const livePet = run => (run.pet && !run.pet.down ? run.pet : null);
export function petStats(run, p = run.pet) {
  const d = COMPANIONS[p.k], bond = (1 + 0.3 * boon(run, 'bond')) * (1 + (run.base.kin || 0) + (hero(run).kin || 0)), l = p.lvl + p.extra - 1;
  return { lvl: l + 1, mhp: Math.round(d.hp * (1 + 0.42 * l) * bond), dmg: d.dmg * (1 + 0.34 * l) * bond };
}
function call(run) { // brings the companion to the hero's side in full health
  const p = run.pet, h = run.hero, d = distances(run, h);
  let best = null;
  for (let y = h.y - 3; y <= h.y + 3; y++) for (let x = h.x - 3; x <= h.x + 3; x++) if (free(run, x, y) && d[I(x, y)] < 9 && (!best || d[I(x, y)] < d[I(best.x, best.y)])) best = { x, y };
  Object.assign(p, best || { x: -9, y: -9 }, { down: !best, hp: petStats(run).mhp, cd: 0 });
}
function hitPet(run, dmg, from, ev) {
  const p = livePet(run); if (!p) return;
  const n = Math.max(1, Math.round(dmg * MODES[run.mode || 'normal'].hurt * STANCES[run.stance].hurt * (0.9 + rnd(run) * 0.2)));
  p.hp -= n; ev.push({ e: 'petouch', n, x: p.x, y: p.y, id: from.id });
  if (p.hp <= 0) { ev.push({ e: 'petdown', k: p.k, x: p.x, y: p.y }); run.lost.push(p.k); run.pet = null; } // for good
}
function petStrike(run, p, foes, ev) {
  const d = COMPANIONS[p.k], dmg = petStats(run).dmg;
  p.cd = d.every;
  for (const f of foes) {
    const m = matchup(f, d.type), n = Math.max(1, Math.round(dmg * m * (0.9 + rnd(run) * 0.2)));
    ev.push({ e: 'petswing', x0: p.x, y0: p.y, x: f.x, y: f.y, type: d.type });
    if (d.type === 'fire') { f.burn = 3; f.burnD = Math.max(f.burnD, Math.max(1, Math.round(n * 0.3))); }
    if (d.type === 'frost' && f.iceCd <= 0) { f.ice = 1; f.iceCd = FOES[f.k].boss ? 6 : 3; f.wind = null; ev.push({ e: 'freeze', x: f.x, y: f.y }); }
    hurt(run, f, n, d.type, ev, { pet: true, weak: m > 1, res: m < 1 });
    if (run.phase !== 'play') return;
  }
}
// Defending: slip away from foes and marked tiles without losing sight of the hero.
function petHide(run, p, foes, hot) {
  const dh = distances(run, run.hero), worth = c => (hot.has(I(c.x, c.y)) ? -50 : 0) + Math.min(...foes.map(f => (manh(f, c) === 1 ? -10 : Math.min(4, manh(f, c)) * 1.5))) - Math.max(0, dh[I(c.x, c.y)] - 2) * 1.6;
  for (let n = 0; n < 2; n++) {
    const c = shuffle(run, DIRS).map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).filter(c => free(run, c.x, c.y)).sort((a, b) => worth(b) - worth(a))[0];
    if (!c || worth(c) <= worth(p)) return;
    p.x = c.x; p.y = c.y;
  }
}
function petTurn(run, ev) {
  if (run.pet?.down) call(run); // there was no room for it beside the hero before
  const p = livePet(run); if (!p) return;
  const h = run.hero, d = COMPANIONS[p.k], hot = new Set(run.foes.flatMap(f => (f.wind ? f.wind.cells.map(([x, y]) => I(x, y)) : [])));
  if (p.cd > 0) p.cd--;
  if (d.mend && run.turn % d.mend === 0 && h.hp < h.mhp) { const n = Math.min(h.mhp - h.hp, 1 + Math.ceil(petStats(run).lvl / 3)); h.hp += n; ev.push({ e: 'heal', n }); }
  const around = () => shuffle(run, DIRS).map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).filter(c => free(run, c.x, c.y) && !spikesAt(run, c.x, c.y) && !hot.has(I(c.x, c.y)));
  if (run.stance === 'defend') {
    const near = run.foes.filter(f => f.awake && cheb(f, h) <= 7);
    if (near.length) { if (run.turn % 2 === 0) p.hp = Math.min(petStats(run).mhp, p.hp + Math.ceil(petStats(run).mhp * 0.03)); return petHide(run, p, near, hot); }
  }
  if (hot.has(I(p.x, p.y))) { const c = around()[0]; if (c) { p.x = c.x; p.y = c.y; } return; } // never stands in a marked tile if it can help it
  const foes = run.foes.filter(f => f.awake && cheb(f, h) <= 6);
  const inReach = foes.filter(f => (d.reach > 1 ? cheb(p, f) <= d.reach && sees(run, p, f) : manh(p, f) === 1));
  if (inReach.length) {
    if (p.cd > 0) return;
    const score = f => matchup(f, d.type) * 2 - manh(p, f) * 0.1 + (d.type === 'frost' ? (f.iceCd > 0 ? -5 : f.wind ? 6 : 0) : 0);
    return petStrike(run, p, inReach.sort((a, b) => score(b) - score(a)).slice(0, d.targets || 1), ev);
  }
  if (!foes.length) p.hp = Math.min(petStats(run).mhp, p.hp + Math.ceil(petStats(run).mhp * 0.04));
  // close in on the nearest foe, or keep up with the hero
  const prey = foes.length && manh(p, h) <= 5 ? foes.sort((a, b) => manh(p, a) - manh(p, b))[0] : null, goal = prey || h;
  const to = distances(run, goal);
  for (let n = !prey && to[I(p.x, p.y)] > 3 ? 2 : 1; n > 0; n--) {
    if (to[I(p.x, p.y)] <= 1) break;
    const c = around().sort((a, b) => to[I(a.x, a.y)] - to[I(b.x, b.y)])[0];
    if (c && to[I(c.x, c.y)] < to[I(p.x, p.y)]) { p.x = c.x; p.y = c.y; }
  }
}
export const trainPetCost = run => 12 + run.floor * 3 + run.pet.extra * 9;

// ---------- foes ----------
function hitHero(run, dmg, from, ev) {
  const h = run.hero, st = stats(run);
  if (h.hp <= 0) return;
  if (run.block > 0) { ev.push({ e: 'block', id: from.id }); return; }
  if (run.aegis) { run.aegis = false; run.aegisT = 0; ev.push({ e: 'block', id: from.id }); return; }
  if (chance(run, st.dodge)) { ev.push({ e: 'dodge' }); return; }
  const d = Math.max(1, Math.round(dmg * MODES[run.mode || 'normal'].hurt * (0.9 + rnd(run) * 0.2) * (14 / (14 + st.guard))));
  h.hp -= d;
  ev.push({ e: 'ouch', n: d, x: from.x, y: from.y, id: from.id });
  run.hurt = true;
  if (h.hp <= 0) {
    if (has(run, 'last') && !(run.floor < run.stand)) {
      run.stand = run.floor + 3; h.hp = Math.ceil(h.mhp / 3); run.block = 1; ev.push({ e: 'phoenix', text: 'Last Stand' }, { e: 'crash', x: h.x, y: h.y, r: 2 });
      for (const f of inSight(run, 2)) if (run.phase === 'play') hurt(run, f, armed(run, 2), 'fire', ev);
    } else if (run.phoenix > 0) { run.phoenix--; h.hp = Math.ceil(h.mhp / 2); ev.push({ e: 'phoenix' }); }
    else { h.hp = 0; run.phase = 'dead'; run.killer = FOES[from.k].name; ev.push({ e: 'dead' }); }
  }
  if (has(run, 'rime') && cheb(from, h) === 1 && from.iceCd <= 0 && chance(run, 0.6)) { from.ice = 1; from.iceCd = FOES[from.k].boss ? 6 : 3; from.wind = null; ev.push({ e: 'freeze', x: from.x, y: from.y }); }
  if (boon(run, 'spikes') && run.phase === 'play' && cheb(from, h) === 1 && from.hp > 0) hurt(run, from, Math.max(1, Math.round(2.5 * boon(run, 'spikes') * hpScale(run))), 'steel', ev, { pet: true });
}
const step = (run, f, x, y) => { if (free(run, x, y)) { f.x = x; f.y = y; return true; } return false; };
function chase(run, f, dist) {
  const opts = shuffle(run, DIRS).map(([dx, dy]) => ({ x: f.x + dx, y: f.y + dy })).filter(c => free(run, c.x, c.y) && (!spikesAt(run, c.x, c.y) || spikesAt(run, f.x, f.y))).sort((a, b) => dist[I(a.x, a.y)] - dist[I(b.x, b.y)]);
  if (opts[0] && dist[I(opts[0].x, opts[0].y)] <= dist[I(f.x, f.y)]) step(run, f, opts[0].x, opts[0].y);
}
function lineTo(run, f, len, throughAll) {
  const h = run.hero, dx = Math.sign(h.x - f.x), dy = Math.sign(h.y - f.y);
  if (dx && dy) return null;
  const cells = []; let found = false;
  for (let i = 1; i <= len; i++) {
    const x = f.x + dx * i, y = f.y + dy * i;
    if (!open(run, x, y)) break;
    cells.push([x, y]);
    if (isHero(run, x, y)) { found = true; if (!throughAll) break; }
    else if (!throughAll && foeAt(run, x, y)) break;
  }
  return found ? { cells, dx, dy } : null;
}
const block = (run, c, r) => {
  const out = [];
  for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++) if (open(run, x, y) && !(x === c.x && y === c.y)) out.push([x, y]);
  return out;
};
function bossMove(run, f, ev) {
  const h = run.hero, d = FOES[f.k];
  let m = pick(run, d.moves);
  if (m === 'summon' && run.foes.length > 3) m = d.moves[0];
  if (m === 'summon') {
    let n = 0;
    for (const [x, y] of shuffle(run, block(run, f, 2))) if (n < 2 && free(run, x, y)) { spawn(run, d.minion, x, y, 0.5).awake = true; n++; }
    ev.push({ e: 'summon', x: f.x, y: f.y });
  } else {
    let cells = [];
    if (m === 'cross') for (const [dx, dy] of DIRS) for (let i = 1; i < 12 && open(run, f.x + dx * i, f.y + dy * i); i++) cells.push([f.x + dx * i, f.y + dy * i]);
    if (m === 'lane') { const horiz = Math.abs(h.x - f.x) >= Math.abs(h.y - f.y); for (let i = 0; i < Math.max(W, H); i++) for (let o = 0; o < 2; o++) cells.push(horiz ? [i, h.y - o] : [h.x - o, i]); }
    if (m === 'block') cells = cheb(f, h) <= 2 ? block(run, f, 2) : [[h.x, h.y], ...block(run, h, 1)];
    if (m === 'rain') cells = [[h.x, h.y], ...shuffle(run, block(run, h, 3)).slice(0, 16)];
    f.wind = { cells: cells.filter(([x, y]) => open(run, x, y)), mul: 1.6 };
    ev.push({ e: 'windup' });
  }
  f.cd = ri(run, 2, 4);
}
function foeTurn(run, f, dist, ev) {
  const d = FOES[f.k], h = run.hero;
  if (f.iceCd > 0) f.iceCd--;
  if (f.ice > 0) { f.ice--; return; }
  if (f.stun > 0) { f.stun--; return; }
  if (!f.awake) return;
  if (d.shifts && run.turn % 5 === 0) {
    f.weak = pick(run, TYPES.filter(t => t !== f.weak)); f.res = pick(run, TYPES.filter(t => t !== f.weak));
    ev.push({ e: 'shift', x: f.x, y: f.y, type: f.weak });
  }
  if (f.wind) {
    const w = f.wind; f.wind = null;
    ev.push({ e: 'blast', cells: w.cells, k: f.k });
    const hitIt = w.cells.some(([x, y]) => isHero(run, x, y));
    const p = livePet(run);
    if (p && w.cells.some(([x, y]) => p.x === x && p.y === y)) hitPet(run, f.dmg * w.mul * 0.6, f, ev);
    if (w.dash) { let n = 0; while (n < w.cells.length && f.hp > 0 && step(run, f, w.cells[n][0], w.cells[n][1])) { n++; pierce(run, f, ev); } }
    if (hitIt) hitHero(run, f.dmg * w.mul, f, ev);
    setOff(run, w.cells, ev); // its own swing can light a barrel
    f.cd = Math.max(f.cd, d.boss ? 1 : 2); // a missed swing leaves an opening
    return;
  }
  const pet = livePet(run), byPet = !!pet && manh(f, pet) === 1;
  // foes prefer the hero, unless the companion is the only one in reach or draws their attention
  const onPet = byPet && (manh(f, h) !== 1 || (COMPANIONS[pet.k].taunt && run.stance === 'attack')), near = manh(f, h) === 1 || onPet;
  if (run.hidden > 0 && !onPet) { if (chance(run, 0.5)) { const [dx, dy] = pick(run, DIRS); step(run, f, f.x + dx, f.y + dy); } return; } // cannot find the hero
  const hit = mul => (onPet ? hitPet(run, f.dmg * mul, f, ev) : hitHero(run, f.dmg * mul, f, ev));
  if (f.cd > 0) f.cd--;
  if (d.boss) {
    if (f.cd <= 0) return bossMove(run, f, ev);
    if (near) return hit(0.8);
    return chase(run, f, dist);
  }
  const wind = (cells, mul, dash) => { f.wind = { cells, mul, dash }; ev.push({ e: 'windup' }); };
  if (d.ai === 'slam') {
    if (f.cd > 0) return;
    if (near) return wind(block(run, f, 1), 1.3);
    chase(run, f, dist); f.cd = 1; return;
  }
  if (d.ai === 'shoot' || d.ai === 'charge') {
    const l = f.cd <= 0 && (d.ai === 'charge' ? !near : true) && lineTo(run, f, d.ai === 'shoot' ? 5 : 4, d.ai === 'charge');
    if (l) { f.cd = 2; return wind(l.cells, d.ai === 'charge' ? 1.4 : 1.1, d.ai === 'charge'); }
  }
  if (near) { if (f.cd <= 0 || d.ai !== 'walk') hit(d.ai === 'shoot' ? 0.6 : 1); return; }
  if (d.ai === 'flit' && chance(run, 0.35)) { const [dx, dy] = pick(run, DIRS); step(run, f, f.x + dx, f.y + dy); return; }
  chase(run, f, dist);
}

// ---------- the turn ----------
function endTurn(run, ev) {
  run.turn++;
  for (const f of [...run.foes]) if (f.burn > 0 && f.hp > 0) { f.burn--; hurt(run, f, Math.max(1, f.burnD), 'fire', ev, { tick: true }); if (!f.burn) f.burnD = 0; }
  for (const f of [...run.foes]) if (f.acid > 0 && f.hp > 0) { hurt(run, f, f.acidD, 'acid', ev, { tick: true }); f.acid--; }
  if (has(run, 'blades')) { const n = Math.max(1, Math.round(power(run.slots[run.active] || Object.values(run.slots).find(Boolean)) * stats(run).might * 0.35)); for (const f of run.foes.filter(f => beside(run, f))) if (run.phase === 'play') hurt(run, f, n, 'steel', ev, { pet: true, tick: true }); }
  if (has(run, 'aegis') && !run.aegis && (run.aegisT = (run.aegisT || 0) + 1) >= 8) { run.aegis = true; ev.push({ e: 'aegis' }); }
  if (run.hail > 0 && run.phase === 'play') for (const f of inSight(run, 5)) if (f.hp > 0 && run.phase === 'play') { ev.push({ e: 'arrow', x: f.x, y: f.y }); run.using = true; blow(run, TYPES.filter(t => run.slots[t]).sort((a, b) => power(run.slots[b]) * matchup(f, b) - power(run.slots[a]) * matchup(f, a))[0], [f], 0.6, ev); delete run.using; }
  if (run.phase === 'play') petTurn(run, ev);
  if (run.phase === 'play') {
    const dist = distances(run, run.hero);
    for (const more of [run.howl > 0, has(run, 'legion')]) if (more && livePet(run) && run.phase === 'play') petTurn(run, ev);
    ev.push({ e: 'foes' });
    for (const f of [...run.foes].sort((a, b) => dist[I(a.x, a.y)] - dist[I(b.x, b.y)])) if (run.foes.includes(f) && run.hero.hp > 0) foeTurn(run, f, dist, ev);
  }
  for (const k of ['block', 'hidden', 'howl', 'hail', 'streakT']) if (run[k] > 0) run[k]--;
  if (!run.streakT) run.streak = 0;
  look(run);
}
// ---------- the bag ----------
export const hasRoom = (run, id) => run.bag.some(s => !s || (s.id === id && s.n < BAG.stack));
function stow(run, id, n) { // returns what did not fit
  while (n > 0 && hasRoom(run, id)) {
    const s = run.bag.find(s => s?.id === id && s.n < BAG.stack);
    if (s) s.n++; else run.bag[run.bag.indexOf(null)] = { id, n: 1 };
    n--;
  }
  return n;
}
export const healFor = (run, id) => Math.round(ITEMS[id].heal * (1 + 0.3 * boon(run, 'flask')));
export const splash = (run, x, y, r = has(run, 'bomber') ? 2 : 1) => {
  const out = [];
  for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) if (open(run, i, j)) out.push([i, j]);
  return out;
};
export const canAim = (run, id, x, y) => cheb(run.hero, { x, y }) <= BAG.range && open(run, x, y) && visible(run, x, y) && (id !== 'blink' || free(run, x, y));
// Where the hero would throw it if left to choose.
export function bestAim(run, id) {
  let best = null, top = 0;
  const foes = run.foes.filter(f => f.awake && visible(run, f.x, f.y)), h = run.hero, hot = (x, y) => run.foes.some(f => f.wind?.cells.some(c => c[0] === x && c[1] === y));
  for (let y = h.y - BAG.range; y <= h.y + BAG.range; y++) for (let x = h.x - BAG.range; x <= h.x + BAG.range; x++) {
    if (!canAim(run, id, x, y)) continue;
    let v = 0;
    if (id === 'blink') v = 1 + (foes.length ? Math.min(...foes.map(f => manh(f, { x, y }))) * 3 : 0) + manh(h, { x, y }) * 0.1 - (hot(x, y) ? 50 : 0);
    else for (const f of foes) if (cheb(f, { x, y }) <= (has(run, 'bomber') ? 2 : 1)) v += 1 + (FOES[f.k].boss || f.elite ? 1 : 0) + (f.x === x && f.y === y ? 0.5 : 0) - (id === 'acid' && f.acid ? 0.9 : 0);
    if (v > top) { top = v; best = { x, y }; }
  }
  return best;
}
export const canUseItem = (run, i) => { const s = run.bag[i]; return !!s && (!ITEMS[s.id].heal || run.hero.hp < run.hero.mhp); };
function useItem(run, i, x, y, ev) {
  if (!canUseItem(run, i)) return false;
  const s = run.bag[i], id = s.id, d = ITEMS[id], h = run.hero;
  if (d.aim && !canAim(run, id, x, y)) return false;
  if (--s.n <= 0) run.bag[i] = null;
  if (d.heal && boon(run, 'treats') && livePet(run)) run.pet.hp = Math.min(petStats(run).mhp, run.pet.hp + healFor(run, id));
  if (d.heal) { const n = Math.min(h.mhp - h.hp, healFor(run, id)); h.hp += n; ev.push({ e: 'heal', n, big: true }); }
  if (id === 'blink') { ev.push({ e: 'blink', x0: h.x, y0: h.y, x, y }); h.x = x; h.y = y; pickUp(run, ev); }
  if (id === 'smoke') {
    ev.push({ e: 'smoke', r: d.reach });
    for (const f of run.foes) if (cheb(f, h) <= d.reach && visible(run, f.x, f.y)) { f.stun = FOES[f.k].boss ? 1 : 2; f.wind = null; f.awake = true; }
  }
  if (id === 'bomb' || id === 'acid') {
    const cells = splash(run, x, y), dmg = Math.round(d.dmg * hpScale(run) * (id === 'bomb' && has(run, 'bomber') ? 1.5 : 1));
    ev.push({ e: 'throw', id, x, y, cells });
    for (const f of run.foes.filter(f => cells.some(c => c[0] === f.x && c[1] === f.y))) {
      if (id === 'acid') { f.acid = d.turns; f.acidD = Math.max(1, dmg); f.awake = true; }
      else hurt(run, f, Math.max(1, Math.round(dmg * (0.9 + rnd(run) * 0.2))), 'bomb', ev);
    }
    if (id === 'bomb') setOff(run, cells, ev);
  }
  return true;
}
function pickUp(run, ev) {
  const p = propAt(run, run.hero.x, run.hero.y), h = run.hero;
  if (!p) return;
  const gone = () => { run.props = run.props.filter(o => o !== p); };
  if (p.kind === 'item') {
    p.n = stow(run, p.id, p.n);
    if (!p.n) { gone(); ev.push({ e: 'pick', text: ITEMS[p.id].name }); }
    else if (!p.asked) { p.asked = true; run.queue.push({ kind: 'swap', x: p.x, y: p.y }); }
  }
  if (p.kind === 'chest') {
    gone(); ev.push({ e: 'chest' });
    addGold(run, ri(run, 4, 8) + run.floor, ev, p);
    if (chance(run, 0.12 + 0.02 * run.luck)) addStones(run, 1, ev, p);
    const empty = TYPES.filter(t => !run.slots[t]), far = TYPES.filter(t => SHAPES[t].some(s => s.reach >= MARK.far));
    const wand = run.floor < 4 && !TYPES.some(t => run.slots[t] && isRanged(run.slots[t])); // every run gets something to shoot with early on
    const type = wand ? pick(run, empty.some(t => far.includes(t)) ? empty.filter(t => far.includes(t)) : far) : empty.length && (run.floor < 3 || chance(run, 0.65)) ? pick(run, empty) : pick(run, TYPES);
    run.queue.push({ kind: 'loot', weapon: makeWeapon(run, type, run.floor + (p.fine ? 1 : 0), run.luck + (p.fine ? 5 : 0), wand) });
  }
  if (p.kind === 'cage') { gone(); ev.push({ e: 'shrine' }); if (!run.met.includes(p.k)) run.met.push(p.k); run.lost = run.lost.filter(k => k !== p.k); run.queue.push({ kind: 'friend', k: p.k, x: p.x, y: p.y }); }
  if (p.kind === 'altar') { gone(); ev.push({ e: 'altar' }); for (let i = run.mastery >= 10 && !run.powers.length ? 2 : 1; i > 0; i--) { const opts = rollPowers(run, 3 + run.rites); if (opts.length) run.queue.push({ kind: 'power', opts }); else addGold(run, 50, ev, p); } }
  if (p.kind === 'stone') { gone(); addStones(run, 1, ev, p); }
  if (p.kind === 'shrine') { gone(); ev.push({ e: 'shrine' }); run.queue.push({ kind: 'level', shrine: true, opts: rollBoons(run, 2) }); }
  if (p.kind === 'stairs') { ev.push({ e: 'stairs' }); enterCamp(run, ev); }
}

// Player actions. Returns the list of things that happened, for the view to animate.
export function act(run, a) {
  const kills = run.kills, ev = turn(run, a);
  if (run.kills > kills) most(run, 'turn', run.kills - kills);
  return ev;
}
function turn(run, a) {
  const ev = [], h = run.hero;
  if (run.phase !== 'play' || run.queue.length) return ev;
  if (a.t === 'item') {
    if (useItem(run, a.i, a.x, a.y, ev) && run.phase === 'play') endTurn(run, ev);
    ready(run); return ev;
  }
  // a strike during Rampage takes no time: nobody else acts
  const after = () => { if (run.phase === 'play') { if (run.rage > 0) { run.rage--; ev.push({ e: 'free', left: run.rage }); look(run); } else endTurn(run, ev); } ready(run); return ev; };
  if (a.t === 'skill') {
    if (!canSkill(run, a.n || 0)) return ev;
    const took = useSkill(run, a.n || 0, ev); delete run.using;
    if (took && run.phase === 'play') endTurn(run, ev);
    ready(run); return ev;
  }
  if (a.t === 'wait') {
    const p = propAt(run, h.x, h.y);
    if (p?.kind === 'item') { p.asked = false; pickUp(run, ev); if (run.queue.length) return ev; }
    ev.push({ e: 'wait' }); endTurn(run, ev); ready(run); return ev;
  }
  if (a.t === 'move') {
    // walk: step even if a foe further along is in reach
    const jump = a.walk ? null : plan(run, a.dx, a.dy);
    if (jump?.leap) {
      const from = { x: h.x, y: h.y };
      ev.push({ e: 'leap', x0: h.x, y0: h.y, ...jump.leap }); Object.assign(h, jump.leap); more(run, 'leaps');
      const kills = run.kills, foes = [...jump.foes];
      strike(run, jump, ev); if (run.phase === 'play') crash(run, jump.type, foes, ev);
      if (has(run, 'after') && run.phase === 'play') { const list = run.foes.filter(f => f.hp > 0 && cheb(f, from) <= 1 && !foes.includes(f)); ev.push({ e: 'ring', type: jump.type, ...from, r: 1 }); for (const f of list) if (f.hp > 0 && run.phase === 'play') blow(run, jump.type, [f], 1, ev); }
      if (run.phase === 'play') pickUp(run, ev);
      if (run.phase === 'play' && run.kills > kills && has(run, 'chain') && !(run.rage > 0)) { ev.push({ e: 'free', text: 'Again!' }); look(run); ready(run); return ev; }
      return after();
    }
    if (jump?.kick) { kick(run, a.dx, a.dy, jump.kick, ev); return after(); }
    if (jump?.barrel) { run.active = jump.type; ev.push({ e: 'swing', type: jump.type, ...jump.barrel }); boom(run, jump.barrel.x, jump.barrel.y, ev); return after(); }
    const hit = bestStrike(run, a.dx, a.dy);
    if (hit && !(a.walk && open(run, h.x + a.dx, h.y + a.dy) && !foeAt(run, h.x + a.dx, h.y + a.dy))) { strike(run, hit, ev); return after(); }
    const x = h.x + a.dx, y = h.y + a.dy;
    if (isPet(run, x, y)) { run.pet.x = h.x; run.pet.y = h.y; h.x = x; h.y = y; } // trade places
    if (!isHero(run, x, y) && !free(run, x, y)) { ev.push({ e: 'bump', dx: a.dx, dy: a.dy }); return ev; }
    h.x = x; h.y = y; ev.push({ e: 'step' });
    if (spikesAt(run, x, y)) { const n = Math.min(h.hp - 1, Math.max(1, Math.round(h.mhp * TRAPS.prick))); h.hp -= n; ev.push({ e: 'spiked', x, y }, { e: 'ouch', n }); } // painful, never deadly
    pickUp(run, ev);
    if (run.free && run.phase === 'play') { run.free = false; ev.push({ e: 'free' }); look(run); ready(run); return ev; } // Momentum
    if (run.phase === 'play') { endTurn(run, ev); ready(run); }
  }
  return ev;
}

// ---------- choices ----------
export function applyBoon(run, id) {
  run.boons[id] = boon(run, id) + 1;
  const h = run.hero;
  if (id === 'vital') { h.mhp += 8; h.hp += 8; }
  if (id === 'scars') { h.mhp += 14; h.hp += 14; }
  if (id === 'focus') { run.charge = Math.min(run.charge, skillNeed(run)); run.charge2 = Math.min(run.charge2, skillNeed(run, 1)); }
  if (id === 'bond' && livePet(run)) run.pet.hp = petStats(run).mhp;
}
// Second Look: other choices than the ones on offer, as far as there are any.
export function reroll(run) {
  const q = run.queue[0]; if (!(run.omens > 0) || !['level', 'power'].includes(q?.kind)) return false;
  const roll = n => (q.kind === 'power' ? rollPowers(run, n) : rollBoons(run, n)), all = roll(99), other = all.filter(id => !q.opts.includes(id));
  if (!other.length) return false;
  run.omens--; q.opts = [...other, ...all.filter(id => q.opts.includes(id))].slice(0, q.opts.length); return true;
}
export function choose(run, i) { // answers the first item in the queue
  const q = run.queue[0]; if (!q) return;
  if (q.kind === 'level') { if (!q.opts[i]) return; applyBoon(run, q.opts[i]); }
  if (q.kind === 'power') { if (!q.opts[i]) return; addPower(run, q.opts[i]); }
  if (q.kind === 'loot') {
    const old = run.slots[q.weapon.type];
    if (i === 0) { run.slots[q.weapon.type] = q.weapon; if (old) run.gold += salvage(old); }
    else run.gold += salvage(q.weapon);
  }
  if (q.kind === 'friend' && i === 0) { run.stance = 'attack'; run.pet = { k: q.k, lvl: run.floor, extra: 0, hp: 1, x: -9, y: -9, cd: 0 }; call(run); }
  if (q.kind === 'swap' && run.bag[i]) { // trade places with what is on the floor
    const p = propAt(run, q.x, q.y), old = run.bag[i];
    run.bag[i] = { id: p.id, n: p.n }; p.id = old.id; p.n = old.n;
  }
  run.queue.shift();
  if (run.phase === 'play') ready(run);
}
// Two ways down, unless a boss waits below. Without a companion, a kennel often is one of them.
function rollPaths(run) {
  if (isBossFloor({ floor: run.floor + 1 })) return null;
  const ids = shuffle(run, Object.keys(TWISTS).filter(k => k !== run.twist && k !== 'kennel')).slice(0, 2);
  if (!run.pet && chance(run, 0.5)) ids[1] = 'kennel';
  return ids;
}
function enterCamp(run, ev) {
  const h = run.hero;
  if (run.floor % 2 === 0) addStones(run, 1, ev, h); // depth itself pays a little
  h.hp = Math.min(h.mhp, h.hp + Math.ceil(h.mhp * 0.2));
  const empty = TYPES.filter(t => !run.slots[t]);
  const type = pick(run, empty.length ? empty : TYPES);
  const w = makeWeapon(run, type, run.floor + 1, run.luck + 2);
  run.camp = { train: rollBoons(run, 2), trained: 0, offer: w, offerCost: 16 + run.floor * 4 + w.rar * 10, meals: 0, goods: [chance(run, 0.5) ? 'potion' : 'bandage', pick(run, UTILITIES)], paths: rollPaths(run) };
  run.phase = 'camp';
}
export const trainCost = run => 16 + run.floor * 3 + run.camp.trained * 14;
export const mealCost = run => 8 + run.floor * 2 + run.camp.meals * 8;
export const goodCost = (run, id) => ITEMS[id].cost + run.floor * (id === 'bandage' ? 1 : 2);
export function campDo(run, what, arg) {
  if (run.phase !== 'camp') return false;
  const c = run.camp, h = run.hero, pay = n => (run.gold >= n ? ((run.gold -= n), true) : false);
  if (what === 'forge') { const w = run.slots[arg]; if (!w || !pay(forgeCost(w))) return false; w.plus++; most(run, 'plus', w.plus); return true; }
  if (what === 'train') { if (!c.train.includes(arg) || !pay(trainCost(run))) return false; applyBoon(run, arg); c.trained++; c.train = c.train.filter(t => t !== arg); return true; }
  if (what === 'meal') { if (h.hp >= h.mhp || !pay(mealCost(run))) return false; h.hp = Math.min(h.mhp, h.hp + Math.ceil(h.mhp * 0.35)); c.meals++; return true; }
  if (what === 'buy') { if (!c.offer || !pay(c.offerCost)) return false; const old = run.slots[c.offer.type]; if (old) run.gold += salvage(old); run.slots[c.offer.type] = c.offer; c.offer = null; return true; }
  if (what === 'pet') { if (!run.pet || !pay(trainPetCost(run))) return false; run.pet.extra++; most(run, 'pet', petStats(run).lvl); return true; }
  if (what === 'good') { const id = c.goods[arg]; if (!id || !hasRoom(run, id) || !pay(goodCost(run, id))) return false; stow(run, id, 1); c.goods[arg] = null; return true; }
  if (what === 'leave') { const to = c.paths?.[+arg || 0]; run.camp = null; nextFloor(run, to); return true; }
  return false;
}
export function giveUp(run) { run.phase = 'dead'; run.killer = null; run.queue = []; }

// First step of the shortest path to a tile, through known ground only.
export function pathStep(run, x, y) {
  if (!open(run, x, y) || !isSeen(run, x, y)) return null;
  const h = run.hero; let d = distances(run, { x, y });
  if (d[I(h.x, h.y)] === 999) d = distances(run, { x, y }, true); // standing among spikes: no way out but through
  let best = null, bd = d[I(h.x, h.y)];
  for (const [dx, dy] of DIRS) {
    const v = d[I(h.x + dx, h.y + dy)];
    if (v < bd && isSeen(run, h.x + dx, h.y + dy) && !foeAt(run, h.x + dx, h.y + dy) && !barrelAt(run, h.x + dx, h.y + dy)) { bd = v; best = [dx, dy]; }
  }
  return best;
}
