import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, FOES, SANCTUM, SHAPES, FLOORS, FLOW, COMPANIONS, CLASSES, BOONS, TWISTS, TRAPS, POWERS, FEATS } from '../js/data.js';
import * as G from '../js/engine.js';
import { playRun, spend } from '../tools/bot.mjs';

const fresh = seed => G.newRun(G.newProfile(), seed);
const duel = (type, foe) => { // the hero beside one foe in an empty room
  const run = fresh(5);
  run.map = Array.from({ length: G.W * G.H }, (_, i) => { const x = i % G.W, y = (i / G.W) | 0; return x && y && x < G.W - 1 && y < G.H - 1 ? '.' : '#'; }).join('');
  run.props = []; Object.assign(run.hero, { x: 5, y: 5, hp: 500, mhp: 500 });
  run.foes = [{ id: 99, x: 6, y: 5, hp: 400, mhp: 400, dmg: 3, burn: 0, burnD: 0, ice: 0, iceCd: 0, awake: true, wind: null, cd: 0, weak: null, res: null, k: 'rat', ...foe }];
  run.slots = { steel: null, fire: null, frost: null, storm: null }; run.bag = [null, null, null];
  run.slots[type] = { type, shape: SHAPES[type][0].id, rar: 0, ilvl: 1, plus: 0, affixes: [] }; run.active = type;
  return run;
};
const hitRight = run => G.act(run, { t: 'move', dx: 1, dy: 0 });

const twists = [null, ...Object.keys(TWISTS)];
test('every floor can be finished: stairs, chests and foes are reachable', () => {
  for (let s = 0; s < 150; s++) {
    const run = fresh(s);
    for (let f = 1; f < FLOORS; f++) {
      const d = G.distances(run, run.hero);
      if (!G.isBossFloor(run)) assert.ok(run.props.some(p => p.kind === 'stairs'), `stairs seed ${s} floor ${f}`);
      for (const o of [...run.props.filter(p => p.kind !== 'barrel' && p.kind !== 'spikes'), ...run.foes]) assert.ok(d[o.y * G.W + o.x] < 999, `${o.kind || o.k} seed ${s} floor ${f}`);
      G.nextFloor(run, twists[(s + f) % twists.length]);
    }
  }
});
test('the same seed gives the same run', () => {
  assert.deepEqual(playRun(G.newProfile(), 42).run, playRun(G.newProfile(), 42).run);
});
test('a run survives being saved and loaded', () => {
  const run = fresh(9); assert.deepEqual(JSON.parse(JSON.stringify(run)), run);
});
test('whole runs end, never stall, and stay sane', () => {
  for (let s = 0; s < 60; s++) {
    const p = G.newProfile(); p.stones = s * 4; spend(p);
    const { run, stuck } = playRun(p, s, s % 3);
    assert.ok(!stuck, `seed ${s} stalled`); assert.ok(run.gold >= 0 && Number.isInteger(run.gold)); assert.ok(run.hero.hp <= run.hero.mhp);
  }
});
test('weakness and resistance change damage', () => {
  const dmg = foe => { let n = 0; for (let i = 0; i < 40; i++) { const r = duel('fire', foe); r.rng = i; n += hitRight(r).find(e => e.e === 'hit').n; } return n; };
  assert.ok(dmg({ weak: 'fire' }) > dmg({}) && dmg({}) > dmg({ res: 'fire' }));
});
test('fire burns, frost cancels a wind-up, storm arcs', () => {
  let r = duel('fire'); assert.ok(hitRight(r).some(e => e.tick));
  r = duel('frost', { wind: { cells: [[5, 5]], mul: 9 } }); assert.ok(!hitRight(r).some(e => e.e === 'ouch' || e.e === 'blast'));
  r = duel('storm'); r.foes.push({ ...r.foes[0], id: 100, x: 7, y: 6 });
  assert.deepEqual(new Set(hitRight(r).filter(e => e.e === 'hit').map(e => e.id)), new Set([99, 100]));
});
test('stepping off red tiles avoids the hit', () => {
  const r = duel('steel', { k: 'golem', x: 9, y: 9, wind: { cells: [[5, 5]], mul: 2 } });
  assert.ok(!G.act(r, { t: 'move', dx: 0, dy: -1 }).some(e => e.e === 'ouch'));
});
const armed = foe => { const r = duel('steel', foe); const steel = r.slots.steel; for (const t of TYPES) r.slots[t] = { ...steel, type: t, shape: SHAPES[t][0].id }; return r; };
test('flow charges without switching weapons, then every weapon strikes at once', () => {
  const r = armed();
  for (let i = 0; i < FLOW.full; i++) { assert.equal(r.flow, i); assert.equal(new Set(hitRight(r).filter(e => e.e === 'hit' && !e.tick).map(e => e.type)).size, 1); }
  assert.ok(G.surging(r));
  assert.deepEqual(new Set(hitRight(r).filter(e => e.e === 'hit' && !e.tick).map(e => e.type)), new Set(TYPES));
  assert.equal(r.flow, 0);
});
test('hitting a weakness charges flow twice as fast', () => { const r = armed({ weak: 'steel' }); hitRight(r); assert.equal(r.flow, 2); });
test('a surge carries on to the next foe when the target falls', () => {
  const r = armed({ hp: 1 }); r.flow = FLOW.full; r.foes.push({ ...r.foes[0], id: 100, x: 7, y: 6, hp: 400 });
  assert.ok(hitRight(r).filter(e => e.e === 'hit' && e.id === 100 && !e.tick).length >= 3);
});
test('runs saved before the flow change still load', () => {
  const r = fresh(4); delete r.flow; r.recent = ['steel']; G.upgradeRun(r); assert.equal(r.flow, 0); assert.ok(!('recent' in r));
});
test('moonstones are banked once and buy lasting upgrades', () => {
  const p = G.newProfile(), r = fresh(1); r.stones = 5; G.giveUp(r); G.bank(p, r); G.bank(p, r);
  assert.equal(p.stones, 5); assert.ok(G.buyUpgrade(p, 'vigor')); assert.equal(p.stones, 3);
  assert.equal(G.newRun(p, 1).hero.mhp, r.hero.mhp + 5); p.stones = 0; assert.ok(!G.buyUpgrade(p, 'wrath'));
  p.stones = 9999; for (const u of SANCTUM) while (G.buyUpgrade(p, u.id)); for (const u of SANCTUM) assert.equal(G.upLevel(p, u.id), u.max);
});
test('forging costs gold and raises power', () => {
  const r = fresh(3); G.nextFloor(r); r.phase = 'camp'; r.camp = { train: [], trained: 0, offer: null, meals: 0 }; r.gold = G.forgeCost(r.slots.steel); const p = G.power(r.slots.steel);
  assert.ok(G.campDo(r, 'forge', 'steel')); assert.equal(r.gold, 0); assert.ok(G.power(r.slots.steel) > p); assert.ok(!G.campDo(r, 'forge', 'steel'));
});
test('every foe names real damage types', () => { for (const f of Object.values(FOES)) { assert.ok(TYPES.includes(f.weak)); assert.ok(f.res === null || TYPES.includes(f.res)); assert.notEqual(f.weak, f.res); } });

const use = (r, i, at) => G.act(r, { t: 'item', i, ...at });
test('the hero strikes with the best weapon for each foe', () => {
  for (const t of TYPES) { const r = armed({ weak: t }); assert.equal(hitRight(r).find(e => e.e === 'swing').type, t); }
  const r = armed({ weak: 'steel', wind: { cells: [[5, 5]], mul: 2 } }); // a wind-up is worth freezing
  assert.equal(hitRight(r).find(e => e.e === 'swing').type, 'frost');
});
test('a tap can walk toward a foe that is already in reach', () => {
  const r = duel('storm', { x: 7 }); r.slots.storm.shape = 'rod';
  assert.ok(G.bestStrike(r, 1, 0)); G.act(r, { t: 'move', dx: 1, dy: 0, walk: true }); assert.equal(r.hero.x, 6);
});
test('potions heal 30 and bandages heal 10, and neither is wasted at full health', () => {
  const r = duel('steel', { x: 14, y: 18, awake: false }); r.bag = [{ id: 'potion', n: 2 }, { id: 'bandage', n: 1 }, null];
  use(r, 0); assert.equal(r.bag[0].n, 2); r.hero.hp = 100; use(r, 0); assert.equal(r.hero.hp, 130); use(r, 1); assert.equal(r.hero.hp, 140); assert.equal(r.bag[1], null);
});
test('the bag stacks to three, then asks before swapping', () => {
  const r = duel('steel', { x: 14, y: 18, awake: false }); r.bag = [{ id: 'potion', n: 3 }, { id: 'bomb', n: 1 }, { id: 'smoke', n: 1 }];
  r.props = [{ kind: 'item', id: 'bomb', n: 1, x: 6, y: 5 }, { kind: 'item', id: 'potion', n: 1, x: 7, y: 5 }];
  hitRight(r); assert.equal(r.bag[1].n, 2); hitRight(r); assert.equal(r.queue[0].kind, 'swap');
  G.choose(r, 2); assert.deepEqual(r.bag[2], { id: 'potion', n: 1 }); assert.equal(r.props[0].id, 'smoke');
});
test('bombs hit an area, acid strips resistance, smoke stuns, blink moves', () => {
  let r = duel('steel', { x: 8 }); r.foes.push({ ...r.foes[0], id: 100, x: 9, y: 6 }); r.bag[0] = { id: 'bomb', n: 1 };
  assert.ok(G.bestAim(r, 'bomb')); use(r, 0, { x: 8, y: 5 }); assert.ok(r.foes.every(f => f.hp < 400)); assert.equal(r.bag[0], null);
  r = duel('steel', { res: 'steel' }); r.bag[0] = { id: 'acid', n: 1 }; const m = G.matchup(r.foes[0], 'steel'); use(r, 0, { x: 6, y: 5 }); assert.ok(G.matchup(r.foes[0], 'steel') > 2 * m);
  r = duel('steel', { wind: { cells: [[5, 5]], mul: 2 } }); r.bag[0] = { id: 'smoke', n: 1 }; assert.ok(!use(r, 0).some(e => e.e === 'ouch'));
  r = duel('steel'); r.bag[0] = { id: 'blink', n: 1 }; use(r, 0, { x: 6, y: 5 }); assert.equal(r.bag[0].n, 1); use(r, 0, { x: 3, y: 5 }); assert.equal(r.hero.x, 3);
});
test('flask charges in an older save become potions', () => {
  const r = fresh(4); delete r.bag; r.hero.flask = 2; r.hero.flaskMax = 3; r.props.push({ kind: 'potion', x: 1, y: 1 }); G.upgradeRun(r);
  assert.deepEqual(r.bag, [{ id: 'potion', n: 2 }, null, null]); assert.equal(r.props.at(-1).id, 'potion'); assert.ok(!('flask' in r.hero));
});

const withPet = (k, foe, at = { x: 5, y: 4 }) => { const r = duel('steel', foe); r.pet = { k, lvl: 1, extra: 0, hp: 99, cd: 0, ...at }; return r; };
const wait = r => G.act(r, { t: 'wait' });
test('floor one always has a companion to free, and freeing it brings it along', () => {
  for (let s = 0; s < 60; s++) assert.ok(fresh(s).props.some(p => p.kind === 'cage'), `seed ${s}`);
  const r = duel('steel', { x: 14, y: 18, awake: false }); r.props = [{ kind: 'cage', k: 'owl', x: 6, y: 5 }];
  hitRight(r); assert.equal(r.queue[0].kind, 'friend'); G.choose(r, 0);
  assert.equal(r.pet.k, 'owl'); assert.ok(Math.abs(r.pet.x - r.hero.x) + Math.abs(r.pet.y - r.hero.y) <= 2); assert.deepEqual(r.met, ['owl']);
  const p = G.newProfile(); G.giveUp(r); G.bank(p, r); assert.deepEqual(p.friends, ['owl']);
});
test('every companion strikes on its own', () => {
  for (const k of Object.keys(COMPANIONS)) { const r = withPet(k, { x: 6, y: 4 }); let hit = false; for (let i = 0; i < 4; i++) hit ||= wait(r).some(e => e.e === 'petswing'); assert.ok(hit, k); assert.ok(r.foes[0].hp < 400, k); }
});
test('the owl stops a wind-up, and companions leave marked tiles', () => {
  const r = withPet('owl', { x: 7, y: 5, wind: { cells: [[5, 5]], mul: 5 } }); assert.ok(!wait(r).some(e => e.e === 'ouch'));
  const w = withPet('wolf', { k: 'golem', x: 9, y: 9, wind: { cells: [[5, 4]], mul: 2 } }); assert.ok(!wait(w).some(e => e.e === 'petouch'));
});
test('the golem draws attacks away from the hero', () => {
  const r = withPet('golem', { x: 6, y: 5, dmg: 9 }, { x: 7, y: 5 }); const ev = wait(r); assert.ok(ev.some(e => e.e === 'petouch')); assert.ok(!ev.some(e => e.e === 'ouch'));
});
test('a companion never blocks the way, and grows and heals with each floor', () => {
  const r = withPet('wolf', { x: 14, y: 18, awake: false }, { x: 6, y: 5 }); hitRight(r); assert.equal(r.hero.x, 6); assert.ok(!(r.pet.x === 6 && r.pet.y === 5));
  r.pet.hp = 1; G.nextFloor(r); assert.equal(r.pet.hp, G.petStats(r).mhp); assert.equal(r.pet.lvl, 2);
});
test('saves from before companions still load, and the whistle calls a friend', () => {
  const r = fresh(4); delete r.pet; delete r.met; delete r.base.kin; G.upgradeRun(r); assert.equal(r.pet, null); wait(r);
  const p = G.newProfile(); p.up.whistle = 1; assert.equal(G.newRun(p, 1, 0, 'fox').pet.k, 'fox'); assert.equal(G.newRun(G.newProfile(), 1, 0, 'fox').pet, null);
});
test('moonstones can be spent during a run and are never paid out twice', () => {
  const p = G.newProfile(), r = G.newRun(p, 5);
  r.stones = 4; G.bankStones(p, r); G.bankStones(p, r); assert.equal(p.stones, 4);
  r.stones = 6; r.phase = 'dead'; G.bank(p, r); G.bank(p, r); G.bankStones(p, r);
  assert.equal(p.stones, 6); assert.equal(p.runs, 1);
});
test('an upgrade bought during a run gives the same as starting a run with it', () => {
  for (const id of ['vigor', 'ward', 'wrath', 'steel', 'storm', 'kin', 'purse', 'fortune', 'insight', 'phoenix', 'flask']) {
    const a = G.newRun(G.newProfile(), 9), b = G.newRun({ ...G.newProfile(), up: { [id]: 1 } }, 9);
    G.grant(a, id);
    for (const k of ['hero', 'base', 'gold', 'luck', 'choices', 'phoenix', 'bag']) assert.deepEqual(a[k], b[k], id + ' ' + k);
  }
  const a = G.newRun(G.newProfile(), 9); G.grant(a, 'arsenal'); assert.equal(Object.values(a.slots).filter(Boolean).length, 2);
});
test('difficulty changes how hard foes hit', () => {
  const lost = mode => {
    let sum = 0;
    for (let s = 1; s <= 40; s++) {
      const r = G.newRun(G.newProfile(), s), h = r.hero, [dx, dy] = G.DIRS.find(([x, y]) => G.open(r, h.x + x, h.y + y));
      r.mode = mode; h.hp = h.mhp = 1000; r.foes = [{ ...r.foes[0], k: 'skeleton', dmg: 40, x: h.x + dx, y: h.y + dy, awake: true, cd: 0, wind: null }];
      for (let i = 0; i < 5; i++) G.act(r, { t: 'wait' });
      sum += 1000 - h.hp;
    }
    return sum;
  };
  const [e, n, h] = ['easy', 'normal', 'hard'].map(lost);
  assert.ok(Math.abs(e / n - 0.65) < 0.02 && Math.abs(h / n - 1.35) < 0.02, `${e} ${n} ${h}`);
});
test('a run saved before heroes got sturdier gains the extra health once', () => {
  const r = G.newRun(G.newProfile(), 3); delete r.mode; r.hero.hp = 12; r.hero.mhp = 30;
  G.upgradeRun(G.upgradeRun(r)); assert.equal(r.hero.mhp, 40); assert.equal(r.hero.hp, 22); assert.equal(r.mode, 'normal');
});
test('a companion that dies is gone for good, also from the ones the whistle can call', () => {
  const r = withPet('wolf', { x: 6, y: 4, dmg: 900 }, { x: 7, y: 4 }); r.pet.hp = 1; r.met = ['wolf', 'owl'];
  let ev = []; for (let i = 0; i < 12 && r.pet; i++) ev = wait(r);
  assert.equal(r.pet, null); assert.ok(ev.some(e => e.e === 'petdown')); G.nextFloor(r); assert.equal(r.pet, null);
  const p = G.newProfile(); p.friends = ['fox', 'wolf']; G.giveUp(r); G.bank(p, r); assert.deepEqual(p.friends.sort(), ['fox', 'owl']);
  const again = duel('steel', { x: 14, y: 18, awake: false }); again.lost = ['wolf']; again.props = [{ kind: 'cage', k: 'wolf', x: 6, y: 5 }]; // another wolf can be rescued
  hitRight(again); G.choose(again, 0); assert.equal(again.pet.k, 'wolf'); assert.deepEqual(again.lost, []);
});
test('a defending companion keeps clear of foes, does not strike and takes half damage', () => {
  for (const k of Object.keys(COMPANIONS)) {
    const r = withPet(k, { x: 6, y: 4 }); r.stance = 'defend';
    for (let i = 0; i < 6; i++) assert.ok(!wait(r).some(e => e.e === 'petswing' || e.e === 'petouch'), k);
    assert.ok(Math.abs(r.pet.x - r.hero.x) + Math.abs(r.pet.y - r.hero.y) <= 6, k + ' stays near');
  }
  const hit = stance => { let sum = 0; for (let s = 1; s < 60; s++) { const r = withPet('golem', { x: 7, y: 5, dmg: 40, wind: { cells: Array.from({ length: G.W * G.H }, (_, i) => [i % G.W, (i / G.W) | 0]), mul: 1 } }); r.rng = s; r.pet.hp = 99; r.stance = stance; r.hero.hp = 9999; sum += wait(r).filter(e => e.e === 'petouch').reduce((a, e) => a + e.n, 0); } return sum; };
  assert.ok(Math.abs(hit('defend') / hit('attack') - 0.5) < 0.05);
});
test('the release has something to say, and the service worker carries its number', async () => {
  const { RELEASE, NEWS } = await import('../js/version.js'), { readFileSync } = await import('node:fs');
  assert.ok(NEWS.some(n => n[0] === RELEASE)); assert.ok(NEWS.every((n, i) => !i || n[0] >= NEWS[i - 1][0]));
  assert.match(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp(`RELEASE = ${RELEASE};`));
});
const ranger = (foe, slots = ['steel', 'fire']) => { // a sword and an Ember Wand
  const r = duel('steel', foe); if (slots.includes('fire')) r.slots.fire = { type: 'fire', shape: 'wand', rar: 0, ilvl: 1, plus: 0, affixes: [] };
  if (!slots.includes('steel')) r.slots.steel = null; return r;
};
const swipe = r => G.act(r, { t: 'move', dx: 1, dy: 0 }), still = { ice: 9, dmg: 0 };
test('hits from range mark a foe twice at most, and the hero then draws a close weapon', () => {
  const r = ranger({ x: 9, ...still }); swipe(r); assert.equal(r.active, 'fire'); assert.equal(r.foes[0].mark, 1); assert.equal(r.hero.x, 5);
  swipe(r); assert.equal(r.foes[0].mark, 2); assert.ok(!G.plan(r, 1, 0).leap, 'four tiles is too far to leap'); swipe(r); assert.equal(r.foes[0].mark, 2);
  const c = ranger({ x: 6, ...still }); swipe(c); assert.equal(c.active, 'steel'); assert.ok(!c.foes[0].mark);
});
test('a swipe at a fully marked foe leaps in, uses the marks and knocks it back', () => {
  const r = ranger({ x: 8, mark: 2, ...still }); assert.equal(r.hero.x, 5); assert.deepEqual(G.plan(r, 1, 0).leap, { x: 7, y: 5 });
  const ev = swipe(r); assert.equal(r.hero.x, 7); assert.equal(ev.find(e => e.e === 'swing').type, 'steel'); assert.equal(r.active, 'fire', 'the wand is back in hand once the foe is thrown back'); assert.ok(ev.some(e => e.e === 'finish')); assert.equal(r.foes[0].mark, 0); assert.equal(r.foes[0].x, 10);
  const walk = ranger({ x: 8, mark: 2, ...still }); G.act(walk, { t: 'move', dx: 1, dy: 0, walk: true }); assert.equal(walk.hero.x, 6, 'walking never leaps');
});
test('marks add damage, one more per mark', () => {
  const hit = mark => { let sum = 0; for (let s = 1; s < 80; s++) { const r = ranger({ x: 6, mark, ...still }, ['steel']); r.rng = s; swipe(r); sum += 400 - r.foes[0].hp; } return sum; };
  const [a, b, c] = [0, 1, 2].map(hit); assert.ok(Math.abs(b / a - 1.5) < 0.12 && Math.abs(c / a - 2) < 0.12, `${b / a} ${c / a}`);
});
test('no leap onto a marked tile, over a companion or onto the stairs, and bosses are not knocked back', () => {
  const hot = ranger({ x: 8, mark: 2, wind: { cells: [[7, 5]], mul: 1 }, ...still }); assert.ok(!G.plan(hot, 1, 0).leap);
  const pal = ranger({ x: 8, mark: 2, ...still }); pal.pet = { k: 'wolf', lvl: 1, extra: 0, hp: 9, cd: 0, x: 6, y: 5 }; assert.ok(!G.plan(pal, 1, 0).leap);
  const st = ranger({ x: 8, mark: 2, ...still }); st.props = [{ kind: 'stairs', x: 7, y: 5 }]; assert.ok(!G.plan(st, 1, 0).leap);
  const b = ranger({ x: 6, mark: 2, k: 'king', ...still }); swipe(b); assert.equal(b.foes[0].x, 6); assert.equal(b.foes[0].mark, 0);
  const wall = ranger({ x: 6, mark: 2, ...still, ice: 0 }); wall.map = wall.map.split('').map((c, i) => (i % G.W === 7 ? '#' : c)).join(''); wall.foes[0].dmg = 50; const ev = swipe(wall); assert.ok(ev.some(e => e.e === 'push' && e.slam)); assert.ok(!ev.some(e => e.e === 'ouch'), 'stunned by the wall');
});
test('every run finds something to shoot with on the first floor', () => {
  for (let s = 0; s < 80; s++) {
    const r = fresh(s), c = r.props.find(p => p.kind === 'chest'); r.foes = []; r.queue = [];
    const [dx, dy] = G.DIRS.find(([x, y]) => G.open(r, c.x + x, c.y + y)); r.props = [c]; Object.assign(r.hero, { x: c.x + dx, y: c.y + dy });
    G.act(r, { t: 'move', dx: -dx, dy: -dy }); assert.equal(r.queue[0].kind, 'loot'); assert.ok(G.isRanged(r.queue[0].weapon), `seed ${s}`);
  }
});
// ---------- heroes ----------
const as = (cls, foe = {}) => { const r = duel('steel', { ...still, ...foe }); r.cls = cls; r.charge = G.skillNeed(r); return r; };
const extra = (r, ...at) => at.forEach(([x, y], i) => r.foes.push({ ...structuredClone(r.foes[0]), id: 200 + i, x, y }));
const skill = r => G.act(r, { t: 'skill' });
test('each hero starts with their own weapons and health, and can finish runs', () => {
  for (const [id, C] of Object.entries(CLASSES)) {
    const r = G.newRun(G.newProfile(), 3, 0, null, id);
    assert.deepEqual(TYPES.filter(t => r.slots[t]), TYPES.filter(t => C.start[t])); assert.equal(r.hero.mhp, 40 + C.hp); assert.ok(G.skillReady(r)); assert.equal(!!r.pet, id === 'tamer');
    for (const t of TYPES) if (C.start[t]) assert.ok(SHAPES[t].some(s => s.id === C.start[t]));
    for (let s = 0; s < 6; s++) { const { run, stuck } = playRun(G.newProfile(), s, 0, 3000, null, true, id); assert.ok(!stuck, `${id} ${s}`); assert.ok(run.floor > 1); }
  }
});
test('skills charge from strikes and kills, never from waiting, and need a full charge', () => {
  const r = as('warrior'); r.charge = 0; G.act(r, { t: 'wait' }); assert.equal(r.charge, 0);
  hitRight(r); assert.equal(r.charge, 1); const hp = r.foes[0].hp; assert.deepEqual(skill(r), []); assert.equal(r.foes[0].hp, hp);
  r.foes[0].hp = 1; hitRight(r); assert.equal(r.charge, 4);
  const none = as('warrior', { x: 12 }); skill(none); assert.equal(none.charge, G.skillNeed(none), 'nothing is spent when nobody is in reach');
});
test('Slam hits everyone around, throws them back and blocks for a turn', () => {
  const r = as('warrior', { ice: 0, dmg: 50 }); extra(r, [4, 4], [5, 9]); const hp = r.hero.hp, ev = skill(r);
  assert.ok(r.foes[0].hp < 400 && r.foes[1].hp < 400 && r.foes[2].hp === 400); assert.ok(ev.filter(e => e.e === 'push').length === 2); assert.equal(r.hero.hp, hp); assert.equal(r.charge, 0); assert.ok(!r.block);
});
test('Volley marks every foe in sight, Nova brings every element', () => {
  const v = as('ranger', { x: 9 }); extra(v, [5, 9], [15, 5]); skill(v); assert.deepEqual(v.foes.map(f => f.mark || 0), [1, 1, 0]);
  const n = as('mage', { x: 7 }); extra(n, [5, 9]); n.slots.fire = { ...n.slots.steel, type: 'fire', shape: 'wand' }; n.slots.frost = { ...n.slots.steel, type: 'frost', shape: 'wand' };
  assert.deepEqual(skill(n).filter(e => e.e === 'hit' && !e.tick && e.id === 99).map(e => e.type), ['fire', 'frost']); assert.equal(n.foes[1].hp, 400);
});
test('nobody finds the Rogue while hidden, and the first strike ends it with a heavy blow', () => {
  const r = as('rogue', { ice: 0, dmg: 9 }), hp = r.hero.hp; skill(r); assert.equal(r.hidden, 3); G.act(r, { t: 'wait' }); assert.equal(r.hero.hp, hp);
  Object.assign(r.foes[0], { x: 6, y: 5 }); const ev = hitRight(r); assert.ok(ev.some(e => e.e === 'ambush')); assert.equal(r.hidden, 0);
  const end = as('rogue', { ice: 0 }); skill(end); for (let i = 0; i < 3; i++) G.act(end, { t: 'wait' }); assert.equal(end.hidden, 0);
});
test('Howl heals the companion and it acts twice, Rampage gives three free strikes', () => {
  const t = as('tamer'); t.pet = { k: 'wolf', lvl: 1, extra: 0, hp: 1, x: 6, y: 6, cd: 0 }; skill(t); assert.ok(t.pet.hp > 1); assert.equal(t.howl, 4);
  assert.equal(G.act(t, { t: 'wait' }).filter(e => e.e === 'petswing').length, 2);
  const b = as('berserker', { ice: 0, dmg: 9 }), hp = b.hero.hp, turn = b.turn; skill(b); assert.equal(b.turn, turn); for (let i = 0; i < 3; i++) hitRight(b);
  assert.equal(b.turn, turn); assert.equal(b.hero.hp, hp); assert.equal(b.charge, 0, 'free strikes do not charge'); hitRight(b); assert.equal(b.turn, turn + 1);
});
test('level ups only offer what suits the hero, and heroes unlock from what was already done', () => {
  for (const id of Object.keys(CLASSES)) for (let s = 1; s < 60; s++) { const r = G.newRun(G.newProfile(), s, 0, null, id); const o = G.rollBoons(r, 3); assert.equal(new Set(o).size, 3); for (const b of o) assert.ok(!BOONS[b].cls || BOONS[b].cls === id); }
  const p = G.newProfile(), open = () => Object.keys(CLASSES).filter(id => G.unlocked(p, id)).length; assert.equal(open(), 3); p.best = 4; assert.equal(open(), 4); p.friends = ['fox', 'owl']; assert.equal(open(), 5); p.best = 7; assert.equal(open(), 6);
});
test('a run saved before heroes existed loads as the Warrior', () => {
  const r = fresh(4); delete r.cls; delete r.charge; G.upgradeRun(r); assert.equal(r.cls, 'warrior'); assert.ok(G.skillReady(r)); G.act(r, { t: 'wait' });
});
// ---------- barrels, spikes and paths ----------
const barrel = (x, y) => ({ kind: 'barrel', x, y }), spikes = (x, y) => ({ kind: 'spikes', x, y });
test('a kicked barrel rolls until it meets a foe and blows up, sparing the hero and the companion', () => {
  const r = as('warrior', { x: 9 }); r.props = [barrel(6, 5)]; extra(r, [9, 6], [12, 5]); r.pet = { k: 'wolf', lvl: 1, extra: 0, hp: 9, cd: 0, x: 8, y: 4 }; r.stance = 'defend';
  const hp = r.hero.hp, ev = swipe(r); assert.ok(ev.some(e => e.e === 'kick' && e.x === 9)); assert.ok(r.foes[0].hp < 400 && r.foes[1].hp < 400 && r.foes[2].hp === 400);
  assert.equal(r.hero.hp, hp); assert.equal(r.pet.hp, 9); assert.equal(r.props.length, 0); assert.equal(r.hero.x, 5);
  const w = as('warrior', { x: 12, y: 12 }); w.props = [barrel(6, 5)]; const ev2 = swipe(w); assert.ok(ev2.some(e => e.e === 'boom' && e.x === G.W - 2), 'an empty roll ends at the wall');
});
test('barrels set each other off, and walking never kicks one', () => {
  const r = as('warrior', { x: 10 }); r.props = [barrel(6, 5), barrel(8, 5), barrel(9, 6)]; assert.equal(swipe(r).filter(e => e.e === 'boom').length, 2); assert.ok(r.foes[0].hp < 400);
  const w = as('warrior', { x: 12 }); w.props = [barrel(6, 5)]; G.act(w, { t: 'move', dx: 1, dy: 0, walk: true }); assert.equal(w.props.length, 1); assert.equal(w.hero.x, 5);
  w.seen = '1'.repeat(G.W * G.H); assert.notDeepEqual(G.pathStep(w, 9, 5), [1, 0], 'auto-walk goes around'); w.props = [spikes(6, 5)]; assert.notDeepEqual(G.pathStep(w, 9, 5), [1, 0]);
});
test('a wand shoots a barrel beside a foe, a sword cannot', () => {
  const at = { x: 8, y: 6, ...still }, r = ranger(at); r.props = [barrel(8, 5)]; assert.deepEqual(G.plan(r, 1, 0).barrel, { x: 8, y: 5 }); swipe(r); assert.ok(r.foes[0].hp < 400); assert.equal(r.hero.x, 5);
  const s = ranger(at, ['steel']); s.props = [barrel(8, 5)]; assert.ok(!G.plan(s, 1, 0)); swipe(s); assert.equal(s.hero.x, 6);
  const lone = ranger({ x: 12, y: 12, ...still }); lone.props = [barrel(8, 5)]; swipe(lone); assert.equal(lone.hero.x, 6, 'nothing to hit, so the hero just walks');
});
test('foes knocked onto spikes or into a barrel are hurt, and foes do not walk onto spikes', () => {
  const slam = props => { const r = as('warrior', { x: 6 }); r.props = props; skill(r); return 400 - r.foes[0].hp; };
  const plain = slam([]), a = slam([spikes(7, 5)]), b = slam([barrel(7, 5)]); assert.ok(a > plain + 4 && b > plain + 6, `${plain} ${a} ${b}`);
  const r = as('warrior', { x: 9, ice: 0 }); r.props = [spikes(8, 5), spikes(8, 4), spikes(8, 6)]; for (let i = 0; i < 12; i++) { G.act(r, { t: 'wait' }); assert.ok(!G.spikesAt(r, r.foes[0].x, r.foes[0].y)); }
});
test('spikes hurt the hero but never kill, and there is always a way out of them', () => {
  const m = as('warrior', { x: 12, y: 12 }); m.seen = '1'.repeat(G.W * G.H); m.props = [[5, 5], [6, 5], [4, 5], [5, 4], [5, 6]].map(c => spikes(...c)); assert.ok(G.pathStep(m, 9, 5));
  const r = as('warrior', { x: 12, y: 12 }); r.props = [spikes(6, 5)]; r.hero.hp = r.hero.mhp = 40; swipe(r); assert.equal(r.hero.hp, 36); Object.assign(r.hero, { x: 5, y: 5, hp: 2 }); swipe(r); assert.equal(r.hero.hp, 1); assert.equal(r.phase, 'play');
});
test('camp offers two different paths, none before a boss, and the floor holds what was promised', () => {
  const at = (floor, s) => { const r = fresh(s); r.floor = floor; r.foes = []; r.props = [{ kind: 'stairs', x: r.hero.x, y: r.hero.y }]; const [dx, dy] = G.DIRS.find(([x, y]) => G.open(r, r.hero.x + x, r.hero.y + y)); r.props[0].x += dx; r.props[0].y += dy; G.act(r, { t: 'move', dx, dy }); return r; };
  for (let s = 0; s < 40; s++) { const r = at(3, s); assert.equal(new Set(r.camp.paths).size, 2); const want = r.camp.paths[1]; G.campDo(r, 'leave', '1'); assert.equal(r.twist, want); assert.equal(at(2, s).camp.paths, null); }
  const made = (twist, s) => { const r = fresh(s); r.floor = 3; G.nextFloor(r, twist); return r; }, n = (r, k) => r.props.filter(p => p.kind === k).length;
  for (let s = 0; s < 40; s++) {
    assert.equal(n(made('armory', s), 'chest'), 2); assert.equal(n(made('vault', s), 'stone'), 2); assert.equal(made('vault', s).foes.filter(f => f.elite).length, 2); assert.equal(n(made('kennel', s), 'cage'), 1); assert.equal(n(made('garden', s), 'shrine'), 1);
    assert.ok(n(made('powder', s), 'barrel') >= 5); assert.ok(n(made('thorns', s), 'spikes') >= 8);
  }
  const old = at(3, 1); delete old.camp.paths; assert.ok(G.campDo(old, 'leave')); assert.equal(old.twist, null);
});
// ---------- streaks and powers ----------
const wield = (r, ...ids) => { for (const id of ids) G.addPower(r, id); return r; };
const crowd = (cls, foe, ...at) => { const r = as(cls, foe); extra(r, ...at); return r; };
test('one mark is enough to leap, and landing hurts everyone around but nobody further off', () => {
  const r = ranger({ x: 8, mark: 1, ...still }); extra(r, [7, 4], [7, 6], [10, 5]); swipe(r); assert.equal(r.hero.x, 7);
  assert.deepEqual(r.foes.map(f => f.hp < 400), [true, true, true, false]);
  const q = wield(ranger({ x: 8, mark: 1, ...still }), 'quake'); extra(q, [5, 4], [5, 7]); swipe(q); assert.ok(q.foes.every(f => f.hp < 400));
  const c = wield(ranger({ x: 8, mark: 1, hp: 1, ...still }), 'chain'), t = c.turn; swipe(c); assert.equal(c.turn, t, 'a leap that kills is free');
});
test('kill streaks grow with quick kills, pay every third and run out', () => {
  const r = crowd('warrior', { hp: 1 }, [5, 4], [4, 5]); r.hero.hp = 100; r.hero.mhp = 200; r.charge = 0; const m = G.stats(r).might;
  hitRight(r); assert.equal(r.streak, 1); G.act(r, { t: 'move', dx: 0, dy: -1 }); assert.equal(r.streak, 2); assert.ok(G.stats(r).might > m); const hp = r.hero.hp;
  G.act(r, { t: 'move', dx: -1, dy: 0 }); assert.equal(r.streak, 3); assert.ok(r.hero.hp > hp); assert.equal(r.charge, 3 * 3 + 3);
  for (let i = 0; i < 3; i++) { assert.equal(r.streak, 3); G.act(r, { t: 'wait' }); } assert.equal(r.streak, 0);
});
test('dying foes pass it on: Corpse Blast, Wildfire, Shatter and Puffcaps', () => {
  const near = (id, more = {}, type) => { const r = wield(crowd('warrior', { hp: 1, mhp: 100, ...more }, [7, 5], [9, 5]), ...(id ? [id] : [])); if (type) { r.slots[type] = { ...r.slots.steel, type, shape: SHAPES[type][0].id }; r.slots.steel = null; } r.foes[1].hp = r.foes[2].hp = 100; hitRight(r); return r.foes; };
  assert.equal(near()[0].hp, 100); const b = near('blast'); assert.ok(b[0].hp < 100 && b[1].hp === 100); assert.ok(near(null, { k: 'shroom' })[0].hp < 100);
  assert.ok(near('wildfire', {}, 'fire')[0].burn > 0); assert.ok(near('shatter', {}, 'frost')[0].hp < 100);
  const chain = wield(crowd('warrior', { hp: 1, mhp: 100 }, [7, 5], [8, 5], [9, 5]), 'blast'); hitRight(chain); assert.equal(chain.foes.length, 0); assert.equal(chain.kills, 4);
});
test('powers that add to a strike', () => {
  const others = (id, foe, at, cls = 'warrior') => { const r = wield(crowd(cls, foe, at), id); if (foe.x > 6) { r.slots.steel = null; r.slots.fire = { type: 'fire', shape: 'wand', rar: 0, ilvl: 1, plus: 0, affixes: [] }; } swipe(r); return 400 - r.foes[1].hp; };
  assert.ok(others('whirl', { x: 6 }, [4, 5]) > 0); assert.ok(others('split', { x: 8 }, [8, 6]) > 0); assert.equal(others('whirl', { x: 8 }, [4, 5]), 0);
  const x = wield(as('warrior', { hp: 100, mhp: 1000 }), 'reaper'); hitRight(x); assert.equal(x.foes.length, 0); const boss = wield(as('warrior', { k: 'king', hp: 100, mhp: 1000 }), 'reaper'); hitRight(boss); assert.equal(boss.foes.length, 1);
  const th = wield(crowd('warrior', {}, [5, 9]), 'thunder'); for (let i = 0; i < 3; i++) hitRight(th); assert.ok(th.foes[1].hp < 400);
  const dmg = id => { let s = 0; for (let i = 1; i < 60; i++) { const r = as('warrior'); r.rng = i; if (id) wield(r, id); hitRight(r); s += 400 - r.foes[0].hp; } return s; }, base = dmg(); assert.ok(Math.abs(dmg('glass') / base - 1.6) < 0.1); assert.ok(Math.abs(dmg('twin') / base - 1.4) < 0.1);
  const m = wield(as('warrior', { hp: 1 }), 'momentum'); hitRight(m); const t = m.turn; G.act(m, { t: 'move', dx: 0, dy: 1 }); assert.equal(m.turn, t); G.act(m, { t: 'move', dx: 0, dy: 1 }); assert.equal(m.turn, t + 1);
});
test('powers that guard, pull and last', () => {
  const g = wield(as('warrior', { x: 9 }), 'gravity'); extra(g, [5, 9]); assert.ok(G.canSkill(g)); skill(g); assert.ok(g.foes.every(f => f.hp < 400), 'dragged in, then slammed');
  const a = wield(as('warrior', { ice: 0, dmg: 50 }), 'aegis'); a.aegis = true; const hp = a.hero.hp; while (a.aegis) G.act(a, { t: 'wait' }); assert.equal(a.hero.hp, hp);
  const l = wield(as('mage'), 'glow'); skill(l); assert.equal(l.charge, Math.floor(G.skillNeed(l) * 0.4));
  const c = wield(as('warrior'), 'colossus'); assert.equal(c.hero.mhp, 750); wield(c, 'glass'); assert.equal(c.hero.mhp, 525); assert.equal(c.hero.hp, 525);
  const b = wield(as('warrior', { x: 9, y: 7 }), 'bomber'); b.props = [barrel(6, 5)]; assert.equal(G.splash(b, 8, 8).length, 25);
  const k = wield(as('warrior'), 'blades'); G.act(k, { t: 'wait' }); assert.ok(k.foes[0].hp < 400);
});
test('every run starts with an altar in the first room, offers three powers it can use, and never repeats one', () => {
  for (let s = 0; s < 60; s++) {
    const r = fresh(s), a = r.props.find(p => p.kind === 'altar'); assert.ok(a, `seed ${s}`); const o = G.rollPowers(r, 3); assert.equal(new Set(o).size, 3); for (const id of o) assert.ok(!['fire', 'frost', 'pet'].includes(POWERS[id].needs));
    r.foes = []; r.props = [a]; const [dx, dy] = G.DIRS.find(([x, y]) => G.open(r, a.x + x, a.y + y)); Object.assign(r.hero, { x: a.x + dx, y: a.y + dy }); G.act(r, { t: 'move', dx: -dx, dy: -dy }); assert.equal(r.queue[0].kind, 'power'); const id = r.queue[0].opts[1]; G.choose(r, 1); assert.ok(G.has(r, id)); assert.ok(!G.rollPowers(r, 99).includes(id));
  }
  const boss = as('warrior', { k: 'brood', hp: 1 }); boss.floor = 9; hitRight(boss); assert.ok(boss.props.some(p => p.kind === 'altar')); assert.equal(boss.phase, 'play');
});
test('older saves keep loading: runs gain powers, heroes who cleared 12 floors keep their star', () => {
  const r = fresh(4); delete r.powers; delete r.streak; delete r.streakT; G.upgradeRun(r); G.act(r, { t: 'wait' }); assert.deepEqual(r.powers, []);
  const p = G.upgradeProfile({ ...G.newProfile(), deep: undefined, heroes: { warrior: 13, mage: 11 } }); assert.deepEqual(p.heroes, { warrior: FLOORS + 1, mage: 11 }); assert.deepEqual(G.upgradeProfile(p).heroes, p.heroes);
});
// ---------- mastery, second skills, feats and the endless descent ----------
const master = (cls, foe = {}, n = 3) => { const r = as(cls, { x: 8, ...foe }); r.mastery = n; r.charge2 = G.skillNeed(r, 1); return r; };
const second = r => G.act(r, { t: 'skill', n: 1 });
test('mastery grows with every run, is counted once, and brings its gifts', () => {
  const p = G.newProfile(), run = G.newRun(p, 1, 0, null, 'mage'); assert.ok(!G.hasSecond(run)); run.floor = 9; G.giveUp(run); G.bank(p, run); G.bank(p, run);
  assert.equal(p.mastery.mage, 9 + 2 * 2); assert.equal(G.mastery(p, 'mage').lvl, 2); assert.equal(G.mastery(p, 'rogue').lvl, 1); assert.equal(G.startHealth(p, 'mage'), 37);
  p.mastery.mage = 24; const r = G.newRun(p, 1, 0, null, 'mage'); assert.ok(G.hasSecond(r) && G.skillReady(r, 1)); assert.ok(G.stats(r).might > 1.03);
  p.mastery.mage = 9999; const top = G.newRun(p, 1, 0, null, 'mage'); assert.equal(top.mastery, 10); assert.equal(Object.keys(top.boons).filter(b => BOONS[b].cls === 'mage').length, 1); assert.ok(G.skillNeed(top) < CLASSES.mage.skill.need);
  top.foes = []; const a = top.props.find(p => p.kind === 'altar'); top.props = [a]; const [dx, dy] = G.DIRS.find(([x, y]) => G.open(top, a.x + x, a.y + y)); Object.assign(top.hero, { x: a.x + dx, y: a.y + dy }); G.act(top, { t: 'move', dx: -dx, dy: -dy });
  assert.equal(top.queue.filter(q => q.kind === 'power').length, 2);
});
test('second skills need mastery 3 and a crowd in sight, and charge apart from the first', () => {
  const r = master('warrior'); r.mastery = 2; assert.ok(!G.canSkill(r, 1)); r.mastery = 3; assert.ok(G.canSkill(r, 1)); r.foes = []; assert.ok(!G.canSkill(r, 1));
  const c = master('warrior', { x: 6 }); c.charge = c.charge2 = 0; hitRight(c); assert.equal(c.charge, 1); assert.equal(c.charge2, 1);
  const s = master('warrior'); extra(s, [8, 6], [8, 4], [3, 9]); const first = s.charge; second(s); assert.ok(Math.max(Math.abs(s.hero.x - 8), Math.abs(s.hero.y - 5)) <= 2); assert.equal(s.charge2, 0); assert.equal(s.charge, first);
  assert.deepEqual(s.foes.map(f => f.hp < 400), [true, true, true, false]); assert.ok(!s.foes.some(f => f.x === s.hero.x && f.y === s.hero.y));
});
test('Arrow Storm, Deep Freeze, Knife Dance, Stampede and Blood Call', () => {
  const h = master('ranger', { ice: 0 }); second(h); let hp = 400; for (let i = 0; i < 3; i++) { assert.ok(h.foes[0].hp < hp, `volley ${i}`); hp = h.foes[0].hp; G.act(h, { t: 'wait' }); } for (let i = 0; i < 3; i++) G.act(h, { t: 'wait' }); hp = h.foes[0].hp; G.act(h, { t: 'wait' }); assert.equal(h.foes[0].hp, hp);
  const f = master('mage', { x: 6, ice: 0, dmg: 50 }); const was = f.hero.hp; second(f); G.act(f, { t: 'wait' }); G.act(f, { t: 'wait' }); assert.equal(f.hero.hp, was);
  const d = master('rogue', { ice: 0, dmg: 50, x: 6 }); extra(d, [8, 5], [5, 8]); const ev = second(d); assert.equal(ev.filter(e => e.e === 'dart').length, 7); assert.ok(d.foes.every(f => f.hp < 400 && !f.cut)); assert.equal(d.hero.hp, 500);
  const t = master('tamer', { x: 7 }); second(t); assert.ok(t.foes[0].hp < 400 && t.foes[0].x > 7);
  const b = master('berserker', { x: 9 }); extra(b, [5, 9]); b.hero.hp = 100; second(b); assert.ok(b.foes.every(f => f.hp < 400 && Math.abs(f.x - 5) < 2 && Math.abs(f.y - 5) < 2)); assert.equal(b.hero.hp, 160);
});
test('feats are paid once, add up over runs, and open their power', () => {
  const p = G.newProfile(), r = crowd('warrior', { hp: 1, mhp: 100 }, [7, 5], [8, 5], [9, 5]); r.tally = {}; wield(r, 'blast'); hitRight(r); assert.equal(r.kills, 4);
  assert.ok(!Object.keys(POWERS).filter(k => POWERS[k].feat).some(k => G.rollPowers(r, 99).includes(k)));
  const done = G.claimFeats(p, r); assert.deepEqual(done.map(f => f.id), ['crowd']); assert.equal(p.stones, 3); assert.ok(G.rollPowers(r, 99).includes('crowd')); assert.deepEqual(G.claimFeats(p, r), []); assert.equal(p.tally.kills, 4);
  assert.ok(G.newRun(p, 2).known.includes('crowd')); for (const f of FEATS) { assert.ok(!f.power || POWERS[f.power].feat === f.id, f.id); assert.equal(typeof G.featCount(p, f), 'number'); }
  assert.ok(Object.values(POWERS).every(w => !w.feat || FEATS.some(f => f.id === w.feat)));
});
test('powers from feats', () => {
  const a = wield(ranger({ x: 8, mark: 1, ...still }), 'after'); extra(a, [4, 5], [2, 9]); swipe(a); assert.deepEqual(a.foes.map(f => f.hp < 400), [true, true, false]);
  const l = wield(as('warrior', { ice: 0, dmg: 9999 }), 'last'); while (l.hero.hp === 500) G.act(l, { t: 'wait' }); assert.equal(l.phase, 'play'); assert.equal(l.hero.hp, 167); assert.ok(l.foes[0].hp < 400); for (let i = 0; i < 40 && l.phase === 'play'; i++) G.act(l, { t: 'wait' }); assert.equal(l.phase, 'dead', 'only once every three floors');
  const o = wield(crowd('warrior', { hp: 1 }, [7, 5]), 'overkill'); hitRight(o); assert.equal(o.foes.length, 0);
  const e = wield(as('warrior'), 'echo'); skill(e); assert.equal(e.charge < G.skillNeed(e), true); e.charge = G.skillNeed(e); e.foes[0].x = 6; e.foes[0].y = 5; skill(e); assert.ok(G.skillReady(e), 'every other one is free');
  const c = wield(as('warrior'), 'crowd'), m = G.stats(c).might; extra(c, [4, 4], [4, 6]); assert.ok(Math.abs(G.stats(c).might - m - 0.16) < 1e-9);
  const p = wield(as('warrior', { x: 6 }), 'pinball'); extra(p, [7, 5]); skill(p); assert.ok(p.foes[1].hp < 400);
  const s = wield(as('warrior', { hp: 1 }), 'star'); s.stars = 7; extra(s, [8, 5], [8, 6]); s.foes[1].hp = s.foes[2].hp = 400; hitRight(s); assert.ok(s.foes.every(f => f.hp < 400));
});
test('a won run can go on, is counted once, and gets steeper', () => {
  const p = G.newProfile(), r = as('warrior', { k: 'hollow', hp: 1 }); r.floor = FLOORS; r.met = []; hitRight(r); assert.equal(r.phase, 'won'); G.bank(p, r); assert.deepEqual([p.wins, p.runs, p.tier], [1, 1, 1]); const k = p.kills, pts = p.mastery.warrior, purse = p.stones;
  const s = G.upgradeRun(JSON.parse(JSON.stringify(r))); assert.ok(G.descend(s)); assert.ok(!G.descend(s)); assert.equal(s.phase, 'play'); assert.ok(s.props.some(o => o.kind === 'stairs')); for (let i = 0; i < 9; i++) G.nextFloor(s);
  assert.equal(s.floor, FLOORS + 9); assert.ok(G.biome(s).name); s.stones += 5; s.kills += 7; G.giveUp(s); G.bank(p, s);
  assert.deepEqual([p.wins, p.runs, p.kills, p.best, p.stones], [1, 1, k + 7, FLOORS + 9, purse + 5]); assert.equal(p.mastery.warrior, G.masteryPoints(FLOORS + 9)); assert.ok(p.mastery.warrior > pts);
});
test('Second Look trades the choices, and older profiles get a head start', () => {
  const r = fresh(8); r.queue = [{ kind: 'power', opts: G.rollPowers(r, 3) }]; assert.ok(!G.reroll(r)); r.omens = 1; const was = [...r.queue[0].opts]; assert.ok(G.reroll(r)); assert.equal(r.omens, 0); assert.equal(r.queue[0].opts.length, 3); assert.ok(!r.queue[0].opts.some(o => was.includes(o)));
  const old = G.newProfile(); delete old.mastery; delete old.tally; delete old.feats; Object.assign(old, { heroes: { warrior: 10 }, kills: 300, best: 10 }); G.upgradeProfile(old); assert.equal(old.mastery.warrior, 16); assert.equal(old.tally.kills, 300); assert.deepEqual(old.feats, {});
  const run = fresh(3); for (const k of ['mastery', 'charge2', 'known', 'omens', 'rites', 'fury', 'tally']) delete run[k]; G.upgradeRun(run); G.act(run, { t: 'wait' }); assert.ok(!G.canSkill(run, 1)); assert.deepEqual(G.claimFeats(old, run), []);
});
