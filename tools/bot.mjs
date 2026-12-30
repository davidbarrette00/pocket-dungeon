// A simple player used by the tests and the balance report.
import { TYPES, FOES, SANCTUM, sanctumCost } from '../js/data.js';
import * as G from '../js/engine.js';
const I = (x, y) => y * G.W + x;
export function playRun(profile, seed, tier = 0, maxTurns = 3000, pal = null, careful = true, cls = 'warrior', endless = false) {
  const run = G.newRun(profile, seed, tier, profile.friends?.[seed % (profile.friends.length || 1)], cls);
  if (pal) { run.pet = { k: pal, lvl: 1, extra: 0, hp: 9, x: -9, y: -9, cd: 0 }; run.floor = 0; G.nextFloor(run); }
  let n = 0;
  while (run.phase !== 'dead' && (run.phase !== 'won' || (endless && (G.bank(profile, run), G.descend(run)))) && n++ < maxTurns) {
    G.claimFeats(profile, run);
    if (run.queue.length) {
      const q = run.queue[0];
      if (q.kind === 'loot') { const o = run.slots[q.weapon.type]; G.choose(run, !o || G.power(q.weapon) > G.power(o) ? 0 : 1); }
      else G.choose(run, q.kind === 'power' ? seed % q.opts.length : q.kind === 'swap' ? 3 : q.kind === 'friend' && run.pet ? 1 : 0);
      continue;
    }
    if (run.phase === 'camp') {
      if (run.hero.hp < run.hero.mhp * 0.55 && G.campDo(run, 'meal')) continue;
      if (run.camp.offer && !run.slots[run.camp.offer.type] && G.campDo(run, 'buy')) continue;
      const s = TYPES.filter(t => run.slots[t]).sort((a, b) => G.power(run.slots[a]) - G.power(run.slots[b]));
      if (run.camp.train[0] && run.camp.trained < 1 && G.campDo(run, 'train', run.camp.train[0])) continue;
      if (run.camp.goods.some((id, i) => G.campDo(run, 'good', i))) continue;
      if (run.pet && run.pet.extra * 2 < run.floor && G.campDo(run, 'pet')) continue;
      if (G.campDo(run, 'forge', s[0])) continue;
      G.campDo(run, 'leave', run.turn % 2); continue;
    }
    if (run.pet && careful) { const left = run.pet.hp / G.petStats(run).mhp; if (left < 0.45) run.stance = 'defend'; else if (left > 0.8) run.stance = 'attack'; }
    G.act(run, decide(run));
  }
  return { run, turns: run.turn, stuck: n >= maxTurns };
}
export function decide(run) {
  const h = run.hero;
  const foes = run.foes.filter(f => f.awake), hot = new Set(foes.flatMap(f => (f.wind ? f.wind.cells.map(([x, y]) => I(x, y)) : [])));
  if (hot.has(I(h.x, h.y))) {
    const e = G.DIRS.find(([dx, dy]) => G.open(run, h.x + dx, h.y + dy) && !G.barrelAt(run, h.x + dx, h.y + dy) && !G.foeAt(run, h.x + dx, h.y + dy) && !hot.has(I(h.x + dx, h.y + dy)));
    if (e) return { t: 'move', dx: e[0], dy: e[1], walk: true };
  }
  const has = id => run.bag.findIndex(s => s?.id === id), item = (id, at = {}) => ({ t: 'item', i: has(id), ...at }), near = foes.filter(f => G.visible(run, f.x, f.y));
  const miss = h.mhp - h.hp;
  if (h.hp < h.mhp * 0.4) { if (has('potion') >= 0 && miss >= 20) return item('potion'); if (has('bandage') >= 0) return item('bandage'); }
  if (!near.length && miss >= 14 && has('bandage') >= 0) return item('bandage');
  const big = near.some(f => FOES[f.k].boss || f.elite);
  for (const id of ['acid', 'bomb']) if (has(id) >= 0 && (big || near.length > 1)) {
    const at = G.bestAim(run, id), hits = at ? near.filter(f => Math.max(Math.abs(f.x - at.x), Math.abs(f.y - at.y)) <= 1) : [];
    if ((hits.length > 1 || hits.some(f => FOES[f.k].boss || f.elite)) && !(id === 'acid' && hits.some(f => f.acid))) return item(id, at);
  }
  if (has('smoke') >= 0 && near.length > 1 && h.hp < h.mhp * 0.5) return item('smoke');
  for (const which of [1, 0]) if (G.canSkill(run, which) && near.length) { // when it helps: a crowd, a big foe, or trouble
    const beside = near.some(f => Math.abs(f.x - h.x) + Math.abs(f.y - h.y) === 1), n = G.skillFoes(run, which)?.length ?? near.length, id = G.skillOf(run, which).id;
    if ((n > 1 + which || big || h.hp < h.mhp * 0.5) && (id !== 'rampage' || beside) && !run.hidden) return { t: 'skill', n: which };
  }
  const best = G.DIRS.map(([dx, dy]) => ({ dx, dy, s: G.plan(run, dx, dy)?.score || 0 })).sort((a, b) => b.s - a.s)[0];
  if (best.s) return { t: 'move', dx: best.dx, dy: best.dy };
  const go = p => { const s = p && G.pathStep(run, p.x, p.y); return s && { t: 'move', dx: s[0], dy: s[1], walk: true }; };
  const d = G.distances(run, h), by = (a, b) => d[I(a.x, a.y)] - d[I(b.x, b.y)];
  const vis = foes.sort(by)[0]; if (vis) { const m = go(vis); if (m) return m; }
  const loot = run.props.filter(p => !['stairs', 'barrel', 'spikes'].includes(p.kind) && G.isSeen(run, p.x, p.y) && !(p.kind === 'item' && !G.hasRoom(run, p.id))).sort(by);
  for (const l of loot) { const m = go(l); if (m) return m; }
  const edge = [];
  for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (G.open(run, x, y) && G.isSeen(run, x, y) && !G.barrelAt(run, x, y) && !G.spikesAt(run, x, y) && !(x === h.x && y === h.y) && G.DIRS.some(([dx, dy]) => !G.isSeen(run, x + dx, y + dy))) edge.push({ x, y });
  for (const e of edge.sort(by)) { const m = go(e); if (m) return m; }
  const boxed = G.DIRS.find(([dx, dy]) => G.barrelAt(run, h.x + dx, h.y + dy)); // barrels in the way: kick one
  return go(run.props.find(p => p.kind === 'stairs')) || (boxed ? { t: 'move', dx: boxed[0], dy: boxed[1] } : { t: 'wait' });
}
export function spend(p) {
  for (;;) {
    const u = SANCTUM.filter(s => G.upLevel(p, s.id) < s.max).sort((a, b) => sanctumCost(a, G.upLevel(p, a.id)) - sanctumCost(b, G.upLevel(p, b.id)))[0];
    if (!u || !G.buyUpgrade(p, u.id)) return;
  }
}
