// node tools/balance.mjs [tier] [hero] : how a careful bot fares over 40 careers of 20 runs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import * as G from '../js/engine.js';
import { playRun, spend } from './bot.mjs';
const N = 40, R = 20, tier = +(process.argv[2] || 0), cls = process.argv[3] || 'warrior';
if (!isMainThread) {
  const out = [];
  for (let i = workerData.from; i < N; i += workerData.step) {
    const p = G.newProfile();
    for (let r = 0; r < R; r++) {
      const { run, turns, stuck } = playRun(p, i * 1000 + r * 7919 + 1, tier, 3000, null, true, cls);
      out.push({ r, f: run.floor, w: run.phase === 'won', s: run.stones, t: turns, stuck, slots: Object.values(run.slots).filter(Boolean).length, l: run.hero.lvl, k: run.killer });
      G.bank(p, run); spend(p);
    }
  }
  parentPort.postMessage(out);
} else {
  const step = Math.min(8, availableParallelism());
  const all = (await Promise.all([...Array(step)].map((_, from) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { argv: [tier, cls], workerData: { from, step } }).on('message', ok).on('error', no))))).flat();
  const avg = (a, k) => (a.reduce((s, x) => s + +x[k], 0) / a.length).toFixed(1);
  for (const n of [1, 2, 3, 4, 6, 8, 10, 13, 16, 20]) {
    const a = all.filter(x => x.r === n - 1);
    console.log(`run ${n}: floor ${avg(a, 'f')}  wins ${Math.round((a.filter(x => x.w).length / a.length) * 100)}%  stones ${avg(a, 's')}  turns ${avg(a, 't')}  slots ${avg(a, 'slots')}  level ${avg(a, 'l')}  stuck ${a.filter(x => x.stuck).length}`);
  }
  const k = {}; all.forEach(x => x.k && (k[x.k] = (k[x.k] || 0) + 1)); console.log(k);
}
