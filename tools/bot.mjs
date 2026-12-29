// A simple player used by the tests and the balance report.
import { TYPES, FOES, SANCTUM, sanctumCost } from '../js/data.js';
import * as G from '../js/engine.js';
const I = (x, y) => y * G.W + x;
export function playRun(profile, seed, tier = 0, maxTurns = 3000) {
  const run = G.newRun(profile, seed, tier);
  let n = 0;
  while (run.phase !== 'dead' && run.phase !== 'won' && n++ < maxTurns) {
    if (run.queue.length) {
      const q = run.queue[0];
      if (q.kind === 'loot') { const o = run.slots[q.weapon.type]; G.choose(run, !o || G.power(q.weapon) > G.power(o) ? 0 : 1); }
      else G.choose(run, 0);
      continue;
    }
    if (run.phase === 'camp') {
      if (run.hero.hp < run.hero.mhp * 0.55 && G.campDo(run, 'meal')) continue;
      if (run.camp.offer && !run.slots[run.camp.offer.type] && G.campDo(run, 'buy')) continue;
      const s = TYPES.filter(t => run.slots[t]).sort((a, b) => G.power(run.slots[a]) - G.power(run.slots[b]));
      if (run.camp.train[0] && run.camp.trained < 1 && G.campDo(run, 'train', run.camp.train[0])) continue;
      if (G.campDo(run, 'forge', s[0])) continue;
      G.campDo(run, 'leave'); continue;
    }
    G.act(run, decide(run));
  }
  return { run, turns: run.turn, stuck: n >= maxTurns };
}
export function decide(run) {
  const h = run.hero;
  if (h.hp < h.mhp * 0.35 && h.flask) return { t: 'flask' };
  const foes = run.foes.filter(f => f.awake), hot = new Set(foes.flatMap(f => (f.wind ? f.wind.cells.map(([x, y]) => I(x, y)) : [])));
  if (hot.has(I(h.x, h.y))) {
    const e = G.DIRS.find(([dx, dy]) => G.open(run, h.x + dx, h.y + dy) && !G.foeAt(run, h.x + dx, h.y + dy) && !hot.has(I(h.x + dx, h.y + dy)) && !G.targets(run, dx, dy).length);
    if (e) return { t: 'move', dx: e[0], dy: e[1] };
  }
  let best = null, score = 0;
  for (const type of TYPES) for (const [dx, dy] of G.DIRS) {
    const t = run.slots[type] ? G.targets(run, dx, dy, type) : [];
    if (!t.length || !t[0].awake) continue;
    const s = t.reduce((a, f) => a + G.matchup(f, type), 0) * G.power(run.slots[type]) * (run.recent.slice(-3).includes(type) ? 1 : 1.15);
    if (s > score) { score = s; best = { type, dx, dy }; }
  }
  if (best) { G.act(run, { t: 'slot', type: best.type }); return { t: 'move', dx: best.dx, dy: best.dy }; }
  const go = p => { const s = p && G.pathStep(run, p.x, p.y); return s && { t: 'move', dx: s[0], dy: s[1] }; };
  const d = G.distances(run, h), by = (a, b) => d[I(a.x, a.y)] - d[I(b.x, b.y)];
  const vis = foes.sort(by)[0]; if (vis) { const m = go(vis); if (m) return m; }
  const loot = run.props.filter(p => p.kind !== 'stairs' && G.isSeen(run, p.x, p.y) && !(p.kind === 'potion' && h.flask >= h.flaskMax && h.hp >= h.mhp)).sort(by);
  for (const l of loot) { const m = go(l); if (m) return m; }
  const edge = [];
  for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (G.open(run, x, y) && G.isSeen(run, x, y) && !(x === h.x && y === h.y) && G.DIRS.some(([dx, dy]) => !G.isSeen(run, x + dx, y + dy))) edge.push({ x, y });
  for (const e of edge.sort(by)) { const m = go(e); if (m) return m; }
  return go(run.props.find(p => p.kind === 'stairs')) || { t: 'wait' };
}
export function spend(p) {
  for (;;) {
    const u = SANCTUM.filter(s => G.upLevel(p, s.id) < s.max).sort((a, b) => sanctumCost(a, G.upLevel(p, a.id)) - sanctumCost(b, G.upLevel(p, b.id)))[0];
    if (!u || !G.buyUpgrade(p, u.id)) return;
  }
}
