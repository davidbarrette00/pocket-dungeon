import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, FOES, SANCTUM, SHAPES, FLOORS, FLOW } from '../js/data.js';
import * as G from '../js/engine.js';
import { playRun, spend } from '../tools/bot.mjs';

const fresh = seed => G.newRun(G.newProfile(), seed);
const duel = (type, foe) => { // the hero beside one foe in an empty room
  const run = fresh(5);
  run.map = Array.from({ length: G.W * G.H }, (_, i) => { const x = i % G.W, y = (i / G.W) | 0; return x && y && x < G.W - 1 && y < G.H - 1 ? '.' : '#'; }).join('');
  run.props = []; Object.assign(run.hero, { x: 5, y: 5, hp: 500, mhp: 500 });
  run.foes = [{ id: 99, x: 6, y: 5, hp: 400, mhp: 400, dmg: 3, burn: 0, burnD: 0, ice: 0, iceCd: 0, awake: true, wind: null, cd: 0, weak: null, res: null, k: 'rat', ...foe }];
  run.slots[type] = { type, shape: SHAPES[type][0].id, rar: 0, ilvl: 1, plus: 0, affixes: [] }; run.active = type;
  return run;
};
const hitRight = run => G.act(run, { t: 'move', dx: 1, dy: 0 });

test('every floor can be finished: stairs, chests and foes are reachable', () => {
  for (let s = 0; s < 150; s++) {
    const run = fresh(s);
    for (let f = 1; f < FLOORS; f++) {
      const d = G.distances(run, run.hero);
      if (!G.isBossFloor(run)) assert.ok(run.props.some(p => p.kind === 'stairs'), `stairs seed ${s} floor ${f}`);
      for (const o of [...run.props, ...run.foes]) assert.ok(d[o.y * G.W + o.x] < 999, `${o.kind || o.k} seed ${s} floor ${f}`);
      G.nextFloor(run);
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
const armed = foe => { const r = duel('steel', foe); for (const t of TYPES) r.slots[t] = { ...r.slots.steel, type: t, shape: SHAPES[t][0].id }; return r; };
test('flow charges without switching weapons, then every weapon strikes at once', () => {
  const r = armed();
  for (let i = 0; i < FLOW.full; i++) { assert.equal(r.flow, i); assert.equal(new Set(hitRight(r).filter(e => e.e === 'hit' && !e.tick).map(e => e.type)).size, 1); }
  assert.ok(G.surging(r));
  assert.deepEqual(new Set(hitRight(r).filter(e => e.e === 'hit' && !e.tick).map(e => e.type)), new Set(TYPES));
  assert.equal(r.flow, 0); assert.equal(r.active, 'steel');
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
