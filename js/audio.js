// Small synthesised sounds; nothing to download.
let ctx = null, on = true;
export const setSound = v => { on = v; };
export function unlock() {
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch { /* no audio here */ }
}
function tone(f0, f1, dur, type = 'square', vol = 0.05, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
const S = {
  step: () => tone(120, 80, 0.04, 'triangle', 0.05),
  steel: () => tone(620, 180, 0.09, 'square', 0.05),
  fire: () => { tone(260, 60, 0.2, 'sawtooth', 0.05); tone(90, 40, 0.2, 'triangle', 0.08); },
  frost: () => { tone(1300, 900, 0.12, 'triangle', 0.07); tone(1900, 1500, 0.1, 'triangle', 0.04, 0.05); },
  storm: () => { tone(1500, 90, 0.12, 'sawtooth', 0.045); tone(900, 70, 0.1, 'square', 0.03, 0.05); },
  crit: () => tone(880, 1760, 0.1, 'square', 0.04, 0.03),
  full: () => [660, 990].forEach((f, i) => tone(f, f * 1.02, 0.16, 'triangle', 0.07, i * 0.07)),
  surge: () => { [262, 392, 523, 784].forEach((f, i) => tone(f, f * 1.5, 0.22, 'sawtooth', 0.035, i * 0.05)); tone(90, 35, 0.4, 'triangle', 0.14); },
  bomb: () => { tone(200, 30, 0.45, 'sawtooth', 0.11); tone(70, 25, 0.5, 'triangle', 0.18); },
  kick: () => { tone(150, 70, 0.12, 'square', 0.08); [110, 95, 82].forEach((f, i) => tone(f, f * 0.8, 0.07, 'triangle', 0.12, 0.06 + i * 0.06)); },
  crash: () => { tone(180, 40, 0.3, 'square', 0.1); tone(75, 28, 0.38, 'triangle', 0.18); },
  pop: () => { tone(420, 90, 0.12, 'square', 0.06); tone(160, 60, 0.16, 'triangle', 0.1); },
  streak: n => { const f = 440 * 2 ** (Math.min(14, n) / 12); tone(f, f, 0.09, 'square', 0.04); tone(f * 1.5, f * 1.5, 0.12, 'triangle', 0.06, 0.05); },
  acid: () => { tone(500, 1400, 0.25, 'sawtooth', 0.025); tone(900, 200, 0.35, 'triangle', 0.05, 0.05); },
  smoke: () => tone(320, 90, 0.4, 'triangle', 0.09),
  blink: () => { tone(400, 1800, 0.16, 'triangle', 0.08); tone(1800, 600, 0.14, 'triangle', 0.05, 0.1); },
  mark: () => tone(1180, 1560, 0.07, 'square', 0.03, 0.09),
  leap: () => tone(240, 720, 0.14, 'sawtooth', 0.05),
  finish: () => { tone(160, 60, 0.26, 'square', 0.1); [784, 1046, 1568].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.07, i * 0.05)); },
  slam: () => { tone(140, 35, 0.35, 'square', 0.12); tone(60, 24, 0.4, 'triangle', 0.18); },
  volley: () => [900, 1100, 1300].forEach((f, i) => tone(f, f * 0.4, 0.1, 'sawtooth', 0.04, i * 0.05)),
  nova: () => { tone(200, 900, 0.3, 'triangle', 0.1); tone(400, 1800, 0.3, 'triangle', 0.05, 0.06); },
  vanish: () => { tone(900, 140, 0.35, 'triangle', 0.1); tone(1400, 260, 0.3, 'triangle', 0.04, 0.05); },
  howl: () => { tone(300, 620, 0.22, 'triangle', 0.12); tone(620, 380, 0.5, 'triangle', 0.12, 0.2); },
  rampage: () => { tone(90, 220, 0.3, 'sawtooth', 0.1); tone(130, 330, 0.3, 'square', 0.05, 0.08); },
  skyfall: () => tone(200, 1100, 0.2, 'sawtooth', 0.06),
  hail: () => [1300, 1100, 950, 800].forEach((f, i) => tone(f, f * 0.4, 0.12, 'sawtooth', 0.035, i * 0.06)),
  freeze: () => { tone(2200, 700, 0.4, 'triangle', 0.09); tone(1500, 1450, 0.5, 'triangle', 0.05, 0.08); },
  dance: () => [700, 880, 1050, 1250, 1480].forEach((f, i) => tone(f, f * 0.6, 0.07, 'square', 0.035, i * 0.055)),
  stampede: () => { for (let i = 0; i < 9; i++) tone(95 - (i % 3) * 14, 45, 0.09, 'triangle', 0.15, i * 0.055); },
  dare: () => { tone(110, 260, 0.35, 'sawtooth', 0.09); tone(85, 190, 0.45, 'square', 0.06, 0.05); },
  star: () => { tone(1600, 120, 0.22, 'triangle', 0.09); tone(150, 30, 0.35, 'square', 0.1, 0.18); },
  feat: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.08, i * 0.09)),
  friend: () => [523, 659, 784, 659, 1046].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.08, i * 0.09)),
  die: () => tone(300, 40, 0.22, 'square', 0.045),
  ouch: () => tone(170, 50, 0.18, 'sawtooth', 0.09),
  gold: () => { tone(990, 990, 0.05, 'square', 0.025); tone(1320, 1320, 0.08, 'square', 0.025, 0.05); },
  stone: () => [660, 880, 1320].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.08, i * 0.08)),
  heal: () => [440, 550, 660].forEach((f, i) => tone(f, f * 1.05, 0.14, 'triangle', 0.07, i * 0.06)),
  level: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.16, 'square', 0.035, i * 0.07)),
  windup: () => tone(110, 190, 0.16, 'square', 0.03),
  stairs: () => [400, 320, 250].forEach((f, i) => tone(f, f * 0.9, 0.12, 'triangle', 0.08, i * 0.09)),
  forge: () => { tone(1400, 1200, 0.08, 'square', 0.04); tone(700, 500, 0.2, 'triangle', 0.08); },
  dead: () => [330, 262, 196, 130].forEach((f, i) => tone(f, f * 0.94, 0.32, 'triangle', 0.1, i * 0.18)),
  tap: () => tone(500, 420, 0.04, 'triangle', 0.05),
};
export function play(n, v) { if (on && ctx && ctx.state === 'running' && S[n]) try { S[n](v); } catch { /* ignore */ } }
