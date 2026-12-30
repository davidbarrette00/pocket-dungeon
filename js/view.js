// Draws a run on a canvas and turns engine events into motion.
import { TYPE, FOES, CLASSES, MARK, COMPANIONS } from './data.js';
import * as G from './engine.js';
import * as S from './sprites.js';
import { play } from './audio.js';

const TINT = { ...TYPE, bomb: { color: '#ffb27a', dark: '#b94a22' }, acid: { color: '#b9e34b', dark: '#5b8a3a' }, spikes: { color: '#f3e6d0', dark: '#9d97a3' } };
const EMBER = '#ff9a4d';
const GOLD = '#ffd95a';
export const petSprite = k => S.creature(k === 'golem' ? 'mossgolem' : k);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function createView(cv) {
  const g = cv.getContext('2d');
  let px = 4, T = 64, vw = 0, vh = 0, padT = 0, padB = 0, run = null, aim = null, shake = 0, hurtAt = -1e9;
  const cam = { x: 0, y: 0 }, pos = new Map(), fx = [], hero = { x: 0, y: 0, lx: 0, ly: 0, flash: -1e9, lean: 1 }, pal = { x: 0, y: 0, lx: 0, ly: 0, flash: -1e9, lean: 1 };
  let now = performance.now();
  const look = () => CLASSES[run.cls].sprite;
  const add = (delay, life, draw) => fx.push({ at: now + delay, life, draw });

  function resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1), r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // the board runs edge to edge; the camera centres in the part no panel covers
    padT = (document.querySelector('#game header')?.offsetHeight || 0) * dpr;
    padB = (document.querySelector('#game footer')?.offsetHeight || 0) * dpr;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    vw = cv.width; vh = cv.height;
    px = Math.max(2, Math.floor(Math.min(vw / (9 * 16), (vh - padT - padB) / (8 * 16))));
    T = px * 16; g.imageSmoothingEnabled = false;
    snap();
  }
  function camGoal() {
    return { x: hero.x * T + T / 2 - vw / 2, y: hero.y * T + T / 2 - (vh + padT - padB) / 2 - T * 0.5 };
  }
  function snap() { if (run) Object.assign(cam, camGoal()); }
  function setRun(r) {
    run = r; aim = null; pos.clear(); fx.length = 0;
    if (r) { hero.x = r.hero.x; hero.y = r.hero.y; if (r.pet) { pal.x = r.pet.x; pal.y = r.pet.y; } for (const f of r.foes) pos.set(f.id, { x: f.x, y: f.y, flash: -1e9, lx: 0, ly: 0 }); snap(); }
  }

  const FONT = s => `${Math.round(s)}px "Jersey 15", system-ui, sans-serif`;
  function float(text, x, y, color, delay = 0, size = 1) {
    const jx = (Math.random() - 0.5) * 0.4;
    add(delay, 800, k => {
      const s = T * 0.5 * size * (k < 0.12 ? 0.6 + k * 4 : 1);
      g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; g.font = FONT(s); g.textAlign = 'center'; g.lineWidth = px * 1.6; g.lineJoin = 'round';
      const X = (x + 0.5 + jx) * T - cam.x, Y = (y + 0.25 - k * 0.8) * T - cam.y;
      g.strokeStyle = '#150c14'; g.strokeText(text, X, Y); g.fillStyle = color; g.fillText(text, X, Y);
    });
  }
  function burst(x, y, colors, n, delay = 0, sp = 1) {
    if (calm) n = Math.min(n, 4);
    const ps = Array.from({ length: n }, () => ({ a: Math.random() * 6.28, v: (0.3 + Math.random()) * sp, c: colors[(Math.random() * colors.length) | 0], s: 1 + ((Math.random() * 2) | 0) }));
    add(delay, 420, k => { for (const p of ps) { g.globalAlpha = 1 - k; g.fillStyle = p.c; const q = 1 - (1 - k) ** 2; g.fillRect(snapPx((x + 0.5 + Math.cos(p.a) * p.v * q) * T - cam.x), snapPx((y + 0.5 + Math.sin(p.a) * p.v * q + k * k * 0.3) * T - cam.y), p.s * px, p.s * px); } });
  }
  let held = { type: null, till: 0 };
  const snapPx = v => Math.round(v / px) * px;
  function tilesFx(cells, color, delay, life) {
    add(delay, life, k => { g.globalAlpha = (1 - k) * 0.8; g.fillStyle = color; for (const [x, y] of cells) { const i = k * T * 0.25; g.fillRect(x * T - cam.x + i, y * T - cam.y + i, T - 2 * i, T - 2 * i); } });
  }
  function bolt(x0, y0, x1, y1, color, delay) {
    const pts = Array.from({ length: 6 }, (_, i) => [x0 + ((x1 - x0) * i) / 5 + (i % 5 ? (Math.random() - 0.5) * 0.35 : 0), y0 + ((y1 - y0) * i) / 5 + (i % 5 ? (Math.random() - 0.5) * 0.35 : 0)]);
    add(delay, 200, k => { g.globalAlpha = 1 - k; g.strokeStyle = color; g.lineWidth = px * 1.5; g.beginPath(); for (const [x, y] of pts) g.lineTo((x + 0.5) * T - cam.x, (y + 0.5) * T - cam.y); g.stroke(); });
  }

  // Events before the 'foes' marker are the player's doing; the rest follow a beat later.
  function events(ev) {
    now = performance.now();
    let d = 0, volley = 0, booms = 0, streak = 0; const h = run.hero;
    for (const e of ev) {
      const P = pos.get(e.id);
      if (e.e === 'foes') { d += 110; volley = 0; }
      else if (e.e === 'step') play('step');
      else if (e.e === 'bump') { hero.lx = e.dx * 0.18; hero.ly = e.dy * 0.18; }
      else if (e.e === 'swing') {
        play(e.surge ? 'surge' : e.type); const dx = Math.sign(e.x - h.x), dy = Math.sign(e.y - h.y);
        if (e.surge) float('Surge', h.x - dx, h.y + (dy < 0 ? 1.1 : -0.5), '#ffd95a', 0, 1.25);
        hero.lx = dx * 0.45; hero.ly = dy * 0.45; if (dx) hero.lean = dx;
        const c = TYPE[e.type]; held = { type: e.type, till: now + 380 };
        if (Math.abs(e.x - h.x) + Math.abs(e.y - h.y) > 1) bolt(h.x, h.y, e.x, e.y, c.color, 0);
        const a0 = Math.atan2(dy, dx) - 1.2;
        add(0, 170, k => { g.globalAlpha = 1 - k; g.strokeStyle = c.color; g.lineWidth = px * 2.5 * (1 - k * 0.6); g.beginPath(); g.arc((h.x + dx * 0.55 + 0.5) * T - cam.x, (h.y + dy * 0.55 + 0.5) * T - cam.y, T * 0.55, a0, a0 + 2.4 * Math.min(1, k * 2.4)); g.stroke(); });
      } else if (e.e === 'leap') { // streaks along the way in
        play('leap'); const spr = S.creature(look()), n = Math.abs(e.x - e.x0) + Math.abs(e.y - e.y0);
        for (let i = 0; i < n * 2; i++) { const X = e.x0 + ((e.x - e.x0) * i) / (n * 2), Y = e.y0 + ((e.y - e.y0) * i) / (n * 2); add(i * 18, 240, k => { g.globalAlpha = (1 - k) * 0.5; g.drawImage(spr, snapPx((X + 0.5) * T - cam.x) - (spr.width * px) / 2, snapPx((Y + 1) * T - cam.y) - spr.height * px, spr.width * px, spr.height * px); }); }
        d += 70;
      } else if (e.e === 'mark') { // rings close on the foe
        play('mark', d); add(d, 260, k => { g.globalAlpha = 1 - k * 0.6; g.strokeStyle = GOLD; g.lineWidth = px * 2; g.beginPath(); g.arc((e.x + 0.5) * T - cam.x, (e.y + 0.5) * T - cam.y, T * (1.1 - k * 0.7), 0, 7); g.stroke(); });
      } else if (e.e === 'finish') { play('finish'); float('Finisher', e.x, e.y - 0.75, GOLD, d, 1.05); burst(e.x, e.y, [GOLD, '#fff6d2', '#fff'], 22, d, 1.5); shake = Math.max(shake, 7);
      } else if (e.e === 'push') { if (e.slam) { float('Stunned', e.x, e.y + 0.5, '#f3e6d0', d + 120, 0.75); burst(e.x, e.y, ['#c9b59f', '#fff'], 10, d + 90, 0.8); }
      } else if (e.e === 'skill') { // a flash in the hero's colour, then what the skill does
        const c = CLASSES[run.cls].color; play(e.id);
        float(CLASSES[run.cls][e.n ? 'second' : 'skill'].name, h.x, h.y - 0.6, c, 0, 1.25); burst(h.x, h.y, [c, '#fff'], 18, 0, 1.2);
        if (e.id === 'slam') { shake = Math.max(shake, 8); add(0, 300, k => { g.globalAlpha = 1 - k; g.strokeStyle = '#f3e6d0'; g.lineWidth = px * 4 * (1 - k); g.beginPath(); g.arc((e.x + 0.5) * T - cam.x, (e.y + 0.5) * T - cam.y, T * (0.3 + 1.5 * Math.sqrt(k)), 0, 7); g.stroke(); }); }
        if (e.id === 'vanish') for (let i = 0; i < 9; i++) add(i * 12, 520, k => { g.globalAlpha = (1 - k) * 0.65; g.fillStyle = i % 2 ? '#64405f' : '#a86a9a'; g.beginPath(); g.arc((e.x + 0.5 + Math.cos(i * 2.4) * k * 1.1) * T - cam.x, (e.y + 0.5 + Math.sin(i * 2.4) * k * 1.1) * T - cam.y, T * 0.32 * (1 - k * 0.5), 0, 7); g.fill(); });
        if (e.id === 'howl') for (let i = 0; i < 3; i++) add(i * 90, 420, k => { g.globalAlpha = (1 - k) * 0.8; g.strokeStyle = c; g.lineWidth = px * 2; g.beginPath(); g.arc((e.x + 0.5) * T - cam.x, (e.y + 0.5) * T - cam.y, T * (0.4 + k * 3), 0, 7); g.stroke(); });
        d += 90;
      } else if (e.e === 'crash') { // landing in the middle of them
        d += 50; const X0 = e.x, Y0 = e.y; shake = Math.max(shake, e.r > 1 ? 10 : 7); setTimeout(() => play('crash'), d);
        add(d, 340, k => { const r = T * (0.3 + (e.r + 0.5) * Math.sqrt(k)); g.strokeStyle = GOLD; g.globalAlpha = 1 - k; g.lineWidth = px * 4 * (1 - k * 0.7); g.beginPath(); g.ellipse((X0 + 0.5) * T - cam.x, (Y0 + 0.75) * T - cam.y, r, r * 0.72, 0, 0, 7); g.stroke(); });
        burst(e.x, e.y, ['#c9b59f', GOLD, '#fff'], 26, d, 1.4 + e.r * 0.4);
      } else if (e.e === 'dart') { // here and there and gone again
        d += 60; const spr = S.creature(look()), a = Math.random() * 6.28; if (P) P.flash = now + d;
        add(d - 30, 230, k => { g.globalAlpha = (1 - k) * 0.7; g.drawImage(spr, snapPx((e.x + Math.cos(a) * 0.5 + 0.5) * T - cam.x) - (spr.width * px) / 2, snapPx((e.y + Math.sin(a) * 0.3 + 1) * T - cam.y) - spr.height * px, spr.width * px, spr.height * px); });
        add(d, 170, k => { const q = (k - 0.5) * 1.7; g.globalAlpha = 1 - k; g.strokeStyle = '#fff'; g.lineWidth = px * 2.5 * (1 - k); g.beginPath(); g.moveTo((e.x + 0.5 - Math.cos(a) * 0.8) * T - cam.x, (e.y + 0.5 - Math.sin(a) * 0.8) * T - cam.y); g.lineTo((e.x + 0.5 + Math.cos(a) * q) * T - cam.x, (e.y + 0.5 + Math.sin(a) * q) * T - cam.y); g.stroke(); });
      } else if (e.e === 'herd') { // pale beasts run through the whole view
        shake = Math.max(shake, 8); const kinds = Object.keys(COMPANIONS);
        for (let i = 0; i < 9; i++) { const spr = petSprite(kinds[i % kinds.length]), y = e.y - 4 + i, off = (i * 37) % 5 * 0.5; add(i % 3 * 40, 620, k => { g.globalAlpha = 0.6 * Math.sin(k * 3.14); g.drawImage(spr, snapPx((e.x - 6 - off + k * 13) * T - cam.x), snapPx((y + 0.1 - Math.abs(Math.sin(k * 16 + i)) * 0.25) * T - cam.y), T, T); }); }
        d += 230;
      } else if (e.e === 'arrow') add(d, 200, k => { const q = Math.min(1, k * 1.6), Y = (e.y + 0.5 - (1 - q) * 3) * T - cam.y, X = (e.x + 0.5 + (1 - q) * 0.5) * T - cam.x; g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; g.strokeStyle = '#d9ef9f'; g.lineWidth = px * 1.5; g.beginPath(); g.moveTo(X + T * 0.1, Y - T * 0.65); g.lineTo(X, Y); g.stroke(); });
      else if (e.e === 'star') { // falls from the upper right
        const at = d; d += 190; setTimeout(() => play('star'), at); shake = Math.max(shake, 7);
        add(at, 190, k => { const X = (e.x + 0.5 + (1 - k) * 3) * T - cam.x, Y = (e.y + 0.5 - (1 - k) * 6) * T - cam.y; g.globalAlpha = 0.9; g.strokeStyle = GOLD; g.lineWidth = px * 5; g.beginPath(); g.moveTo(X + T * 0.8, Y - T * 1.6); g.lineTo(X, Y); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, T * 0.28, 0, 7); g.fill(); });
        burst(e.x, e.y, [GOLD, '#ff8a3d', '#fff'], 34, d, 1.9);
      } else if (e.e === 'clash') { d += 50; burst(e.x, e.y, ['#fff', '#c9b59f'], 14, d, 1); shake = Math.max(shake, 5); setTimeout(() => play('kick'), d);
      } else if (e.e === 'echo') { float('Echo', h.x, h.y + 0.5, '#d79ac9', 120, 0.9);
      } else if (e.e === 'streak') { streak = e.n;
      } else if (e.e === 'pop') { d += 40; burst(e.x, e.y, ['#f3e6d0', '#d8433f', '#a86a9a'], 20, d, 1.4); setTimeout(() => play('pop'), d);
      } else if (e.e === 'shatter') { d += 40; burst(e.x, e.y, ['#86d0ff', '#fff', '#3a7cab'], 24, d, 1.5); setTimeout(() => play('frost'), d);
      } else if (e.e === 'ignite') burst(e.x, e.y, ['#ff8a3d', '#ffdf4f'], 8, d, 0.7);
      else if (e.e === 'shade') { // the shadow strikes from the other side
        d += 60; const spr = S.creature(look()), dx = e.x - h.x, dy = e.y - h.y;
        add(d - 40, 260, k => { const q = 1 - k * 0.5; g.globalAlpha = 0.5 * (1 - k); g.drawImage(spr, snapPx((e.x + dx * q + 0.5) * T - cam.x) - (spr.width * px) / 2, snapPx((e.y + dy * q + 1) * T - cam.y) - spr.height * px, spr.width * px, spr.height * px); });
      } else if (e.e === 'whirl') { const a0 = Math.random() * 6; add(d, 240, k => { g.globalAlpha = 1 - k; g.strokeStyle = '#f3e6d0'; g.lineWidth = px * 2.5 * (1 - k * 0.6); for (const o of [0, Math.PI]) { g.beginPath(); g.arc((h.x + 0.5) * T - cam.x, (h.y + 0.5) * T - cam.y, T * 1.05, a0 + o + k * 5, a0 + o + k * 5 + 1.5); g.stroke(); } });
      } else if (e.e === 'drag') { for (let i = 0; i < 3; i++) add(i * 70, 300, k => { g.globalAlpha = k * 0.7; g.strokeStyle = '#a86a9a'; g.lineWidth = px * 2; g.beginPath(); g.arc((e.x + 0.5) * T - cam.x, (e.y + 0.5) * T - cam.y, T * (4.5 * (1 - k) + 0.4), 0, 7); g.stroke(); });
      } else if (e.e === 'aegis') { play('mark'); burst(h.x, h.y, ['#86d0ff', '#fff'], 14, d, 0.9);
      } else if (e.e === 'altar') { play('level'); burst(h.x, h.y, ['#d79ac9', '#a86a9a', '#fff'], 34, d, 1.8); shake = Math.max(shake, 4);
      } else if (e.e === 'free') { if (e.text) float(e.text, h.x, h.y - 0.5, GOLD, d + 120, 1);
      } else if (e.e === 'shot') { d += 60; const c = TYPE[e.type]; bolt(e.x0, e.y0, e.x, e.y, c.color, d); bolt(e.x0, e.y0, e.x, e.y, '#fff', d); setTimeout(() => play(e.type), d);
      } else if (e.e === 'ring') { // one wave per element
        d += 110; const c = TYPE[e.type]; shake = Math.max(shake, 5); setTimeout(() => play(e.type), d);
        add(d, 380, k => { const r = T * (0.3 + (e.r + 0.4) * Math.sqrt(k)); g.globalAlpha = (1 - k) * 0.35; g.fillStyle = c.color; g.beginPath(); g.arc((e.x + 0.5) * T - cam.x, (e.y + 0.5) * T - cam.y, r, 0, 7); g.fill(); g.globalAlpha = 1 - k; g.strokeStyle = c.color; g.lineWidth = px * 3; g.stroke(); });
      } else if (e.e === 'ambush') { float('Ambush', e.x, e.y - 0.75, '#e9a8d8', d, 1.05); shake = Math.max(shake, 6); play('finish');
      } else if (e.e === 'block') { play('steel'); float('Blocked', h.x, h.y - 0.2, '#f3e6d0', d, 0.85); burst(h.x, h.y, ['#f3e6d0', '#9d97a3'], 8, d, 0.8);
      } else if (e.e === 'charged') { setTimeout(() => play('full'), d + 120); burst(h.x, h.y, [CLASSES[run.cls].color, '#fff'], 14, d + 80, 0.9);
      } else if (e.e === 'surge') { // the next weapon in the volley
        d += 85; volley++;
        const c = TYPE[e.type], w = run.slots[e.type], a = volley * 2.1, spr = S.weapon(w.shape, c.color, c.dark);
        add(d - 60, 190, k => { const r = (1 - Math.min(1, k * 2.2)) * 1.5, X = (e.x + 0.5 + Math.cos(a) * r) * T - cam.x, Y = (e.y + 0.5 + Math.sin(a) * r) * T - cam.y; g.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1; g.drawImage(spr, X - T * 0.6, Y - T * 0.6, T * 1.2, T * 1.2); });
        add(d, 260, k => { g.globalAlpha = 1 - k; g.strokeStyle = c.color; g.lineWidth = px * 3 * (1 - k); g.beginPath(); g.arc((e.x + 0.5) * T - cam.x, (e.y + 0.5) * T - cam.y, T * (0.3 + k * 1.1), 0, 7); g.stroke(); });
        shake = Math.max(shake, 6);
      } else if (e.e === 'throw') {
        const spr = S.item(e.id), x0 = h.x, y0 = h.y;
        add(0, 230, k => { const X = (x0 + (e.x - x0) * k + 0.5) * T - cam.x, Y = (y0 + (e.y - y0) * k + 0.5 - Math.sin(k * 3.14) * 1.1) * T - cam.y; g.translate(X, Y); g.rotate(k * 7); g.drawImage(spr, -T * 0.4, -T * 0.4, T * 0.8, T * 0.8); });
        d += 220; const c = TINT[e.id];
        tilesFx(e.cells, c.color, d, 380); burst(e.x, e.y, [c.color, c.dark, '#fff'], 34, d, 2); setTimeout(() => play(e.id), d);
        if (e.id === 'bomb') shake = 9;
      } else if (e.e === 'kick') { // the barrel rolls off
        hero.lx = e.dx * 0.35; hero.ly = e.dy * 0.35; if (e.dx) hero.lean = e.dx; play('kick');
        const spr = S.item('barrel'), n = Math.abs(e.x - e.x0) + Math.abs(e.y - e.y0), t = 60 + n * 45;
        add(0, t, k => { const X = (e.x0 + (e.x - e.x0) * k + 0.5) * T - cam.x, Y = (e.y0 + (e.y - e.y0) * k + 0.55) * T - cam.y; g.translate(X, Y); g.rotate(k * n * 2.2 * (e.dx || 1)); g.drawImage(spr, -T * 0.45, -T * 0.45, T * 0.9, T * 0.9); });
        d += t;
      } else if (e.e === 'boom') {
        if (booms++) d += 110;
        tilesFx(e.cells, EMBER, d, 360); burst(e.x, e.y, ['#ffdf4f', EMBER, '#b94a22', '#fff'], 38, d, 2.1); setTimeout(() => { play('bomb'); shake = calm ? 0 : 9; }, d);
        for (let i = 0; i < 7; i++) add(d + 60 + i * 15, 560, k => { g.globalAlpha = (1 - k) * 0.45; g.fillStyle = i % 2 ? '#64405f' : '#3a2433'; g.beginPath(); g.arc((e.x + 0.5 + Math.cos(i * 2.4) * (0.3 + k * 0.9)) * T - cam.x, (e.y + 0.5 + Math.sin(i * 2.4) * (0.3 + k * 0.9) - k * 0.5) * T - cam.y, T * (0.22 + k * 0.3), 0, 7); g.fill(); });
      } else if (e.e === 'spiked') { setTimeout(() => play('steel'), d + 60); burst(e.x, e.y, ['#f3e6d0', '#e5484d'], 10, d + 60, 0.8);
      } else if (e.e === 'smoke') {
        play('smoke');
        for (let i = 0; i < 14; i++) { const a = i * 2.4, r = Math.sqrt(i / 14) * e.r, x0 = h.x, y0 = h.y; add(i * 14, 620, k => { g.globalAlpha = (1 - k) * 0.6; g.fillStyle = i % 3 ? '#c9b59f' : '#f3e6d0'; const z = T * (0.35 + k * 0.5); g.beginPath(); g.arc((x0 + 0.5 + Math.cos(a) * r * (0.4 + k * 0.6)) * T - cam.x, (y0 + 0.5 + Math.sin(a) * r * (0.4 + k * 0.6)) * T - cam.y, z, 0, 7); g.fill(); }); }
        d += 160;
      } else if (e.e === 'blink') { play('blink'); burst(e.x0, e.y0, ['#a86a9a', '#fff'], 18, 0, 1); burst(e.x, e.y, ['#a86a9a', '#fff'], 18, 60, 1); hero.x = e.x; hero.y = e.y;
      } else if (e.e === 'flowfull') { play('full'); burst(h.x, h.y, ['#ffd95a', '#fff6d2'], 14, d + 60, 0.9);
      } else if (e.e === 'hit') {
        if (P) P.flash = now + d;
        const c = TINT[e.type].color;
        float(e.n + (e.crit ? '!' : ''), e.x + (volley && !e.tick ? (volley % 2 ? 0.45 : -0.45) : 0), e.y - (e.tick ? 0 : volley * 0.32), e.res ? '#a99aa8' : c, d, e.tick ? 0.8 : e.crit || e.weak ? 1.35 : 1);
        burst(e.x, e.y, [c, TINT[e.type].dark, '#fff'], e.weak ? 12 : 6, d, 0.7);
        if (e.crit) { play('crit'); shake = Math.max(shake, 3); }
      } else if (e.e === 'arc') bolt(e.x0, e.y0, e.x, e.y, e.gold ? GOLD : TYPE.storm.color, d);
      else if (e.e === 'freeze') burst(e.x, e.y, ['#86d0ff', '#fff'], 14, d, 0.9);
      else if (e.e === 'die') {
        const spr = S.creature(e.k), p = P || { x: e.x, y: e.y }; play('die');
        add(d, 260, k => { g.globalAlpha = 1 - k; const s = e.boss ? 1.6 : e.small ? 0.7 : 1; g.drawImage(spr, (p.x + 0.5 - s / 2 - k * 0.2) * T - cam.x, (p.y + 1 - s * (1 - k)) * T - cam.y, T * (s + k * 0.4), T * s * (1 - k)); });
        burst(e.x, e.y, ['#f3e6d0', '#64405f', '#1a1018'], e.boss ? 40 : 10, d, e.boss ? 2 : 1); if (e.boss) shake = 9;
      } else if (e.e === 'ouch') {
        play('ouch'); hero.flash = now + d; hurtAt = now + d; shake = Math.max(shake, Math.min(9, 3 + e.n / 3));
        if (P) { P.lx = Math.sign(h.x - P.x) * 0.35; P.ly = Math.sign(h.y - P.y) * 0.35; }
        float('-' + e.n, h.x, h.y, '#ff6a62', d, 1.2); navigator.vibrate?.(20);
      } else if (e.e === 'petswing') { // the companion acts just after the hero
        d = Math.max(d, 90);
        const dx = Math.sign(e.x - e.x0), dy = Math.sign(e.y - e.y0); pal.lx = dx * 0.4; pal.ly = dy * 0.4; if (dx) pal.lean = dx;
        if (Math.abs(e.x - e.x0) + Math.abs(e.y - e.y0) > 1) bolt(e.x0, e.y0, e.x, e.y, TYPE[e.type].color, d);
      } else if (e.e === 'petouch') { pal.flash = now + d; float('-' + e.n, e.x, e.y, '#ffb09a', d, 0.85); if (P) { P.lx = Math.sign(e.x - P.x) * 0.35; P.ly = Math.sign(e.y - P.y) * 0.35; }
      } else if (e.e === 'petdown') { play('die'); burst(e.x, e.y, ['#bff5e4', '#fff', '#5fb8a6'], 22, d, 1.2); float('Died', e.x, e.y - 0.4, '#ff8d86', d, 1.1); shake = Math.max(shake, 5);
      } else if (e.e === 'stance') { const p = G.livePet(run); if (p) float(e.text, p.x, p.y - 0.2, '#bff5e4', d, 0.85);
      } else if (e.e === 'dodge') float('Dodged', h.x, h.y, '#f3e6d0', d, 0.8);
      else if (e.e === 'heal') { if (e.big) play('heal'); float('+' + e.n, h.x, h.y, '#a5cf5a', d); if (e.big) burst(h.x, h.y, ['#a5cf5a', '#fff'], 16, d); }
      else if (e.e === 'gold') { play('gold'); float('+' + e.n, e.x, e.y - 0.35, '#ffdf4f', d + 220, 0.75); }
      else if (e.e === 'stone') { play('stone'); float('+' + e.n + ' moonstone' + (e.n > 1 ? 's' : ''), e.x, e.y - 0.8, '#bff5e4', d + 300, 0.95); burst(e.x, e.y, ['#bff5e4', '#fff', '#5fb8a6'], 22, d + 150, 1.4); }
      else if (e.e === 'pick') { play('heal'); float(e.text, h.x, h.y, '#ff8d86', d, 0.8); }
      else if (e.e === 'level') { play('level'); float('Level up', h.x, h.y - 0.5, '#fff', d + 100, 1.1); }
      else if (e.e === 'windup') play('windup');
      else if (e.e === 'blast') { tilesFx(e.cells, FOES[e.k].boss ? '#ff6a62' : '#ffb09a', d, 260); if (FOES[e.k].boss) shake = Math.max(shake, 5); }
      else if (e.e === 'shift') { float(TYPE[e.type].name + '!', e.x, e.y - 0.8, TYPE[e.type].color, d, 1); burst(e.x, e.y, [TYPE[e.type].color, '#fff'], 20, d, 1.4); }
      else if (e.e === 'summon') burst(e.x, e.y, ['#a86a9a', '#1a1018'], 24, d, 2);
      else if (e.e === 'phoenix') { play('level'); burst(h.x, h.y, ['#ff8a3d', '#ffdf4f', '#fff'], 50, d, 2.4); float(e.text || 'Second Dawn', h.x, h.y - 0.6, '#ffdf4f', d, 1.2); }
      else if (e.e === 'stairs') play('stairs');
      else if (e.e === 'chest' || e.e === 'shrine') { play('stone'); burst(h.x, h.y, ['#ffdf4f', '#fff'], 16, d); }
      else if (e.e === 'dead') { play('dead'); shake = 10; }
    }
    if (streak > 1) { float(`${streak} kills`, h.x, h.y - 1.15, GOLD, d + 60, 1.1 + Math.min(0.9, streak * 0.07)); setTimeout(() => play('streak', streak), d + 60); if (streak % 3 === 0) { shake = Math.max(shake, 6); burst(h.x, h.y, [GOLD, '#a5cf5a', '#fff'], 20, d + 60, 1.4); } }
    if (calm) shake = 0;
    for (const f of run.foes) if (!pos.has(f.id)) pos.set(f.id, { x: f.x, y: f.y, flash: -1e9, lx: 0, ly: 0 });
    for (const id of [...pos.keys()]) if (!run.foes.some(f => f.id === id)) pos.delete(id);
  }

  const hash = (x, y) => (Math.imul(x * 73 + y * 151 + 17, 2654435761) >>> 16) & 255;
  function drawTile(b, x, y, X, Y, c) {
    const h = hash(x, y), R = (i, j, w, k, col) => { g.fillStyle = col; g.fillRect(X + i * px, Y + j * px, w * px, k * px); };
    if (c === '#') {
      const below = G.open(run, x, y + 1) && y < G.H - 1;
      R(0, 0, 16, 16, b.top);
      if (h & 1) R(3 + (h % 6), 4, 4, 2, b.deep + '55');
      if (!G.open(run, x, y - 1)) { /* joined to rock above */ } else R(0, 0, 16, 1, b.edge);
      if (below) { // brick face
        R(0, 5, 16, 11, b.wall); R(0, 5, 16, 1, b.edge); R(0, 10, 16, 1, b.top); R(0, 15, 16, 1, b.deep);
        R(h & 2 ? 4 : 7, 6, 1, 4, b.top); R(h & 2 ? 11 : 13, 11, 1, 4, b.top); R(h & 2 ? 2 : 4, 11, 1, 4, b.top);
        if (h % 11 === 0) { // torch
          const t = calm ? 0 : Math.sin(now / 110 + h) > 0 ? 1 : 0; R(7, 9, 2, 5, '#6b4229'); R(6, 6 - t, 4, 3 + t, '#ff8a3d'); R(7, 7 - t, 2, 2, '#ffdf4f');
        }
      }
      if (x > 0 && G.open(run, x - 1, y)) R(0, 0, 1, 16, b.edge);
      if (G.open(run, x + 1, y)) R(15, 0, 1, 16, b.deep);
    } else {
      R(0, 0, 16, 16, (x + y) & 1 ? b.floor : b.floor2);
      if (h < 40) { R(3 + (h % 7), 5, 3, 1, b.deep + '66'); R(5 + (h % 5), 6, 1, 3, b.deep + '66'); }
      else if (h < 70) { R(h % 11, h % 9, 2, 1, b.edge + '55'); R(4 + (h % 8), 10, 1, 1, b.edge + '55'); }
      if (!G.open(run, x, y - 1)) R(0, 0, 16, 3, b.deep + '77');
      if (!G.open(run, x - 1, y)) R(0, 0, 2, 16, b.deep + '44');
    }
  }
  function sprite(img, x, y, s = 1, bob = 0, flip = false) {
    const w = Math.round((img.width * px * s) / 2) * 2, h = Math.round(img.height * px * s), X = snapPx((x + 0.5) * T - cam.x) - w / 2, Y = snapPx((y + 1) * T - cam.y) - h - px + bob * px;
    if (flip) { g.save(); g.translate(X + w, Y); g.scale(-1, 1); g.drawImage(img, 0, 0, w, h); g.restore(); } else g.drawImage(img, X, Y, w, h);
    return { X, Y, w, h };
  }
  const shadow = (x, y, s = 1) => { g.fillStyle = 'rgba(15,6,14,.38)'; g.beginPath(); g.ellipse((x + 0.5) * T - cam.x, (y + 0.9) * T - cam.y, T * 0.36 * s, T * 0.11 * s, 0, 0, 7); g.fill(); };
  function pip(X, Y, type) { // weakness mark
    const i = S.glyph(type, TYPE[type].color, TYPE[type].dark, '#150c14'); g.drawImage(i, snapPx(X - 5 * px), snapPx(Y - 5 * px), i.width * px, i.height * px);
  }

  function sight(X, Y) { // one mark
    X = snapPx(X); Y = snapPx(Y);
    for (const [o, c] of [[px, '#150c14'], [0, GOLD]]) { g.fillStyle = c; for (const [i, j, w, k] of [[2, 0, 1, 2], [2, 3, 1, 2], [0, 2, 2, 1], [3, 2, 2, 1]]) g.fillRect(X + i * px - o, Y + j * px - o, w * px + 2 * o, k * px + 2 * o); }
  }

  let last = now;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(50, t - last); last = t; now = performance.now();
    if (!run || !run.map || cv.offsetParent === null) return;
    const b = G.biome(run), h = run.hero, ease = 1 - Math.pow(0.000001, dt / 330);
    hero.x += (h.x - hero.x) * ease; hero.y += (h.y - hero.y) * ease; hero.lx *= 1 - ease; hero.ly *= 1 - ease;
    if (Math.abs(h.x - hero.x) > 0.3) hero.lean = Math.sign(h.x - hero.x);
    const goal = camGoal(); cam.x += (goal.x - cam.x) * ease * 0.7; cam.y += (goal.y - cam.y) * ease * 0.7;
    const keep = { ...cam };
    if (shake > 0.3) { cam.x += (Math.random() - 0.5) * shake * px * 0.5; cam.y += (Math.random() - 0.5) * shake * px * 0.5; shake *= 0.86; }
    cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
    g.globalAlpha = 1; g.fillStyle = b.deep; g.fillRect(0, 0, vw, vh);
    const x0 = Math.floor(cam.x / T), y0 = Math.floor(cam.y / T), x1 = Math.ceil((cam.x + vw) / T), y1 = Math.ceil((cam.y + vh) / T);
    const vis = new Set();
    for (let y = Math.max(0, y0); y < Math.min(G.H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(G.W, x1); x++) {
      if (!G.isSeen(run, x, y)) continue;
      const X = x * T - cam.x, Y = y * T - cam.y, v = G.visible(run, x, y);
      drawTile(b, x, y, X, Y, G.tile(run, x, y));
      if (v) vis.add(y * G.W + x); else { g.fillStyle = b.deep + '99'; g.fillRect(X, Y, T, T); }
    }
    const canSee = (x, y) => vis.has(y * G.W + x), beat = calm ? 0 : Math.sin(now / 260);
    // incoming attacks
    const hot = new Set();
    for (const f of run.foes) if (f.wind) for (const [x, y] of f.wind.cells) if (G.isSeen(run, x, y)) hot.add(y * G.W + x);
    for (const i of hot) {
      const X = (i % G.W) * T - cam.x, Y = ((i / G.W) | 0) * T - cam.y;
      g.fillStyle = `rgba(226,38,52,${0.62 + beat * 0.12})`; g.fillRect(X + px, Y + px, T - 2 * px, T - 2 * px);
    }
    // what the hero can hit from here, in the colour of the weapon that will be used
    const arm = now < held.till && run.slots[held.type] ? held.type : run.active, c = TYPE[arm], reach = new Map(); // the weapon just used stays in hand for a moment
    if (!aim) for (const [dx, dy] of G.DIRS) {
      const hit = G.plan(run, dx, dy); if (!hit) continue;
      const blast = hit.barrel || hit.kick; // a barrel that would go off, and what it would catch
      if (blast && hit.foes.length) {
        g.fillStyle = `rgba(255,154,77,${0.24 + beat * 0.06})`; for (const [x, y] of G.splash(run, blast.x, blast.y)) if (G.isSeen(run, x, y)) g.fillRect(x * T - cam.x + px, y * T - cam.y + px, T - 2 * px, T - 2 * px);
        if (hit.barrel) reach.set(hit.barrel, EMBER);
      }
      if (hit.kick) { const n = Math.abs(blast.x - h.x) + Math.abs(blast.y - h.y); g.fillStyle = EMBER; for (let i = 0; i < n * 3; i++) { const k = i + 1.5 + (calm ? 0 : (now / 260) % 1), x = h.x + (dx * k) / 3, y = h.y + (dy * k) / 3; if (k < n * 3 && G.isSeen(run, Math.round(x), Math.round(y))) g.fillRect(snapPx((x + 0.5) * T - cam.x) - px, snapPx((y + 0.62) * T - cam.y) - px, 2 * px, 2 * px); } }
      for (const f of hit.foes) reach.set(f, blast ? EMBER : TYPE[hit.type].color);
      if (hit.leap) { // the way in: dots to the tile the hero would land on
        const n = Math.abs(hit.leap.x - h.x) + Math.abs(hit.leap.y - h.y); g.fillStyle = GOLD;
        for (let i = 0; i < n * 3; i++) { const k = i + 1.5 + (calm ? 0 : (now / 260) % 1), q = 2 * px; if (k < n * 3 + 1) g.fillRect(snapPx((h.x + 0.5 + (dx * k) / 3) * T - cam.x) - px, snapPx((h.y + 0.62 + (dy * k) / 3) * T - cam.y) - px, q, q); }
      }
    }
    for (const [f, col] of reach) { const X = f.x * T - cam.x, Y = f.y * T - cam.y, q = 4 * px; g.fillStyle = col; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.fillRect(X + i * (T - q), Y + j * (T - px), q, px); g.fillRect(X + i * (T - px), Y + j * (T - q), px, q); } }
    for (const p of run.props) {
      if (!G.isSeen(run, p.x, p.y)) continue;
      const X = p.x * T - cam.x, Y = p.y * T - cam.y;
      if (p.kind === 'stairs') { g.fillStyle = '#120a11'; g.fillRect(X + px, Y + px, 14 * px, 14 * px); for (let i = 0; i < 4; i++) { g.fillStyle = [b.edge, b.wall, b.top, b.deep][i]; g.fillRect(X + (2 + i) * px, Y + (2 + i * 3) * px, (12 - i * 2) * px, 2 * px); } }
      else if (p.kind === 'spikes') sprite(S.item('spikes'), p.x, p.y, 1.08, 1);
      else { shadow(p.x, p.y, p.kind === 'barrel' ? 1 : 0.8); if (p.kind === 'cage') sprite(petSprite(p.k), p.x, p.y, 0.66, -3); sprite(S.item(p.id || p.kind), p.x, p.y, p.kind === 'item' ? 0.86 : p.kind === 'cage' || p.kind === 'barrel' ? 1.12 : 1, p.kind === 'item' ? Math.round(beat) - 1 : -1); }
    }
    const order = [...run.foes].sort((a, z) => a.y - z.y);
    const drawHero = () => {
      if (h.hp <= 0) return;
      if (G.surging(run)) { // charged: a ring in the four weapon colours turns at the hero's feet
        const cx = (hero.x + 0.5) * T - cam.x, cy = (hero.y + 0.86) * T - cam.y; g.lineWidth = px * 1.5;
        ['steel', 'fire', 'frost', 'storm'].forEach((t, i) => { const a = (calm ? 0 : now / 420) + (i * Math.PI) / 2; g.strokeStyle = TYPE[t].color; g.beginPath(); g.ellipse(cx, cy, T * 0.52, T * 0.2, 0, a, a + 1.15); g.stroke(); });
      }
      shadow(hero.x, hero.y); const X = hero.x + hero.lx, Y = hero.y + hero.ly, w = run.slots[arm], fl = now - hero.flash;
      const bob = Math.hypot(h.x - hero.x, h.y - hero.y) > 0.08 ? -2 : beat > 0.4 ? -1 : 0;
      if (run.rage > 0) { g.fillStyle = '#ff8a3d'; for (let i = 0; i < 10; i++) { const q = calm ? 0.4 : (now / 520 + i * 0.37) % 1; g.globalAlpha = 1 - q; g.fillStyle = i % 2 ? '#ff8a3d' : '#ffdf4f'; g.fillRect(snapPx((X + 0.12 + ((i * 7) % 10) / 13) * T - cam.x), snapPx((Y + 0.9 - q * 1.05) * T - cam.y), px * 2, px * 2); } g.globalAlpha = 1; }
      if (run.hidden > 0) g.globalAlpha = 0.42;
      sprite(fl > 0 && fl < 110 ? S.flash(look()) : S.creature(look()), X, Y, 1, bob, hero.lean < 0);
      if (w) sprite(S.weapon(w.shape, c.color, c.dark), X + 0.36 * hero.lean, Y - 0.1, 0.7, bob, hero.lean < 0);
      g.globalAlpha = 1;
      if (G.has(run, 'blades')) for (const o of [0, Math.PI]) { const a = (calm ? 0 : now / 230) + o; g.save(); g.translate((X + 0.5 + Math.cos(a) * 0.95) * T - cam.x, (Y + 0.5 + Math.sin(a) * 0.8) * T - cam.y); g.rotate(a + 2.3); g.globalAlpha = 0.85; const s = S.weapon('dagger', '#bff5e4', '#5fb8a6'); g.drawImage(s, -T * 0.28, -T * 0.28, T * 0.56, T * 0.56); g.restore(); }
      if (run.aegis) { g.strokeStyle = `rgba(134,208,255,${0.75 + beat * 0.2})`; g.lineWidth = px * 1.5; g.beginPath(); g.arc((X + 0.5) * T - cam.x, (Y + 0.45) * T - cam.y, T * 0.62, 0, 7); g.stroke(); }
      if (run.block > 0) sprite(S.item('shield'), X - 0.3 * hero.lean, Y - 0.02, 0.6, 0);
    };
    const pet = G.livePet(run);
    const drawPet = () => {
      if (Math.abs(pet.x - pal.x) + Math.abs(pet.y - pal.y) > 6) { pal.x = pet.x; pal.y = pet.y; }
      if (Math.abs(pet.x - pal.x) > 0.3) pal.lean = Math.sign(pet.x - pal.x);
      pal.x += (pet.x - pal.x) * ease * 0.85; pal.y += (pet.y - pal.y) * ease * 0.85; pal.lx *= 1 - ease; pal.ly *= 1 - ease;
      const X = pal.x + pal.lx, Y = pal.y + pal.ly, fl = now - pal.flash, k = pet.k === 'golem' ? 'mossgolem' : pet.k;
      g.strokeStyle = run.howl > 0 ? GOLD : 'rgba(191,245,228,.75)'; g.lineWidth = run.howl > 0 ? px * 2 : px; g.beginPath(); g.ellipse((X + 0.5) * T - cam.x, (Y + 0.87) * T - cam.y, T * 0.4, T * 0.14, 0, 0, 7); g.stroke(); // marks a friend
      shadow(X, Y, 0.9);
      const r = sprite(fl > 0 && fl < 110 ? S.flash(k) : S.creature(k), X, Y, 0.86, pet.k === 'owl' ? Math.round(beat * 1.4) - 2 : beat < -0.4 ? -1 : 0, pal.lean < 0), mhp = G.petStats(run).mhp;
      if (run.stance === 'defend') sprite(S.item('shield'), X + 0.3, Y - 0.04, 0.44, 0);
      if (pet.hp < mhp) { const bw = T * 0.6, bx = Math.round((X + 0.5) * T - cam.x - bw / 2), by = r.Y - 2 * px; g.fillStyle = '#150c14'; g.fillRect(bx - px, by - px, bw + 2 * px, 4 * px); g.fillStyle = pet.hp < mhp * 0.35 ? '#ff6a62' : '#5fb8a6'; g.fillRect(bx, by, Math.max(px, (bw * pet.hp) / mhp), 2 * px); }
    };
    let done = false, petDone = !pet;
    for (const f of order) {
      if (!petDone && f.y > pet.y) { if (!done && h.y <= pet.y) { drawHero(); done = true; } drawPet(); petDone = true; }
      const p = pos.get(f.id); if (!p) continue;
      if (!done && f.y > h.y) { drawHero(); done = true; }
      p.x += (f.x - p.x) * ease * 0.8; p.y += (f.y - p.y) * ease * 0.8; p.lx *= 1 - ease; p.ly *= 1 - ease;
      if (!canSee(f.x, f.y)) continue;
      const boss = FOES[f.k].boss, s = boss ? 1.6 : f.small ? 0.7 : f.elite ? 1.18 : 1, fl = now - p.flash;
      const jit = f.wind && !calm ? (Math.random() - 0.5) * 0.06 : 0, x = p.x + p.lx + jit, y = p.y + p.ly;
      if (f.elite) { g.fillStyle = 'rgba(191,245,228,.35)'; g.beginPath(); g.ellipse((x + 0.5) * T - cam.x, (y + 0.86) * T - cam.y, T * 0.55, T * 0.2, 0, 0, 7); g.fill(); }
      shadow(x, y, s);
      const fly = f.k === 'bat' || f.k === 'wisp' || f.k === 'eye' ? Math.round(beat * 1.4) - 2 : Math.sin(now / 300 + f.id) > 0.5 && !calm ? -1 : 0;
      const r = sprite(fl > 0 && fl < 110 ? S.flash(f.k) : f.ice > 0 ? S.iced(f.k) : S.creature(f.k), x, y, s, f.ice > 0 ? 0 : fly);
      if (f.acid > 0) { g.fillStyle = '#b9e34b'; for (let i = 0; i < 4; i++) { const q = calm ? 0.5 : (now / 700 + i * 0.27) % 1; g.fillRect(snapPx(r.X + r.w * (0.2 + i * 0.2)), snapPx(r.Y + r.h * (0.25 + q * 0.7)), px, px * 2); } }
      if (f.stun > 0) { g.fillStyle = '#f3e6d0'; for (let i = 0; i < 3; i++) { const a = (calm ? 0 : now / 250) + i * 2.09; g.fillRect(snapPx(r.X + r.w / 2 + Math.cos(a) * T * 0.36), snapPx(r.Y + Math.sin(a) * T * 0.1), px * 2, px * 2); } }
      if (f.burn > 0 && !calm) { g.fillStyle = Math.random() > 0.5 ? '#ff8a3d' : '#ffdf4f'; for (let i = 0; i < 4; i++) g.fillRect(snapPx(r.X + Math.random() * r.w), snapPx(r.Y + Math.random() * r.h), px * 1, px * 2); }
      const bw = T * 0.72, bx = Math.round((x + 0.5) * T - cam.x - bw / 2 + 2 * px), by = Math.max(px * 3, r.Y - 3 * px);
      if (f.hp < f.mhp || boss) { g.fillStyle = '#150c14'; g.fillRect(bx - px, by - px, bw + 2 * px, 4 * px); g.fillStyle = '#d8433f'; g.fillRect(bx, by, Math.max(px, (bw * f.hp) / f.mhp), 2 * px); }
      if (f.weak) pip(bx - 2 * px, by + px, f.weak);
      if (f.mark) { // one small sight per mark, and a closing reticle once it is fully marked
        for (let i = 0; i < f.mark; i++) sight(bx + bw - px + i * 6 * px, by - 4 * px);
        if (f.mark >= MARK.max) {
          const z = T * (0.5 + (boss ? 0.28 : 0) + (calm ? 0 : Math.sin(now / 170) * 0.04)), X = snapPx((x + 0.5) * T - cam.x), Y = snapPx((y + 0.5 - (boss ? 0.25 : 0)) * T - cam.y), q = 5 * px;
          for (const [w, c] of [[4 * px, '#150c14'], [2 * px, GOLD]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(X + i * z, Y + j * (z - q)); g.lineTo(X + i * z, Y + j * z); g.lineTo(X + i * (z - q), Y + j * z); } g.stroke(); }
        }
      }
    }
    if (!done && !petDone && h.y <= pet.y) { drawHero(); done = true; }
    if (!petDone) drawPet();
    if (!done) drawHero();
    for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i], k = (now - e.at) / e.life; if (k >= 1) fx.splice(i, 1); else if (k >= 0) { g.save(); e.draw(k); g.restore(); } }
    g.globalAlpha = 1;
    if (aim) { // where a thrown item can land, and what it will cover
      for (let y = h.y - 5; y <= h.y + 5; y++) for (let x = h.x - 5; x <= h.x + 5; x++) if (G.canAim(run, aim.id, x, y)) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x * T - cam.x + px, y * T - cam.y + px, T - 2 * px, T - 2 * px); }
      if (aim.at) for (const [x, y] of aim.id === 'blink' ? [[aim.at.x, aim.at.y]] : G.splash(run, aim.at.x, aim.at.y)) { g.fillStyle = (TINT[aim.id]?.color || '#d79ac9') + (beat > 0 ? 'a0' : '80'); g.fillRect(x * T - cam.x + px, y * T - cam.y + px, T - 2 * px, T - 2 * px); }
    }
    const lx = (hero.x + 0.5) * T - cam.x, ly = (hero.y + 0.5) * T - cam.y, light = g.createRadialGradient(lx, ly, T * (run.twist === 'dark' ? 1.6 : 2.6), lx, ly, T * (run.twist === 'dark' ? 4 : 7));
    light.addColorStop(0, b.deep + '00'); light.addColorStop(1, b.deep + 'd0'); g.fillStyle = light; g.fillRect(0, 0, vw, vh);
    const hk = (now - hurtAt) / 320, low = h.hp > 0 && h.hp < h.mhp * 0.3;
    if ((hk > 0 && hk < 1) || low) {
      const v = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.42, vw / 2, vh / 2, Math.max(vw, vh) * 0.62);
      v.addColorStop(0, 'rgba(216,40,48,0)'); v.addColorStop(1, `rgba(216,40,48,${Math.max(low ? 0.4 + beat * 0.12 : 0, hk > 0 && hk < 1 ? (1 - hk) * 0.75 : 0)})`);
      g.fillStyle = v; g.fillRect(0, 0, vw, vh);
    }
    Object.assign(cam, keep);
  }
  requestAnimationFrame(frame);
  new ResizeObserver(resize).observe(cv);
  resize();
  return {
    setRun, events, resize, setAim(a) { aim = a; },
    tileAt(cx, cy) { const r = cv.getBoundingClientRect(), k = cv.width / r.width; return { x: Math.floor(((cx - r.left) * k + cam.x) / T), y: Math.floor(((cy - r.top) * k + cam.y) / T) }; },
  };
}

// The title picture: a moonlit hill with a lit doorway, at 1/3 scale pixels.
export function drawTitle(cv, who = 'hero') {
  const r = cv.getBoundingClientRect(); if (!r.width) return;
  const s = 3, w = Math.ceil(r.width / s), h = Math.ceil(r.height / s); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), R = (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b)); };
  const sky = ['#2b1526', '#3f1c33', '#5b2740', '#7f364a', '#a84c50', '#cf6f58'], hz = Math.round(h * 0.62);
  sky.forEach((c, i) => { const y = (hz / sky.length) * i, bh = hz / sky.length + 1; R(0, y, w, bh, c); if (i) for (let x = 0; x < w; x++) { if ((x & 1) === 0) R(x, y - 2, 1, 1, c); if ((x & 3) === 1) R(x, y - 4, 1, 1, c); } });
  let q = 7; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) R(rnd() * w, rnd() * hz * 0.45, 1, 1, '#f3e6d0');
  const cx = Math.round(w / 2), my = Math.round(h * 0.36), mr = Math.round(Math.min(w * 0.27, h * 0.16));
  for (let y = -mr; y <= mr; y++) { const a = Math.floor(Math.sqrt(mr * mr - y * y)); R(cx - a, my + y, a * 2, 1, '#f6e8cf'); R(cx + Math.floor(a * 0.45), my + y, Math.ceil(a * 0.55), 1, '#e6c9ab'); }
  for (const [x, y, d] of [[-0.4, -0.3, 0.16], [0.1, -0.55, 0.1], [-0.1, 0.05, 0.12], [0.45, -0.15, 0.14], [-0.6, 0.15, 0.08]]) for (let j = -d * mr; j <= d * mr; j++) { const a = Math.sqrt((d * mr) ** 2 - j * j); R(cx + x * mr - a, my + y * mr + j, a * 2, 1, '#d9b596'); }
  const hill = (base, amp, f, ph, c, edge) => { for (let x = 0; x < w; x++) { const y = base - Math.round(amp * Math.sin((x / w) * f + ph) + 1.5 * Math.sin(x * 0.4 + ph)); R(x, y, 1, h - y, c); R(x, y, 1, 1, edge); } };
  hill(h * 0.57, h * 0.05, 7, 1, '#7a3348', '#a84c50'); hill(h * 0.63, h * 0.05, 5, 3.4, '#552339', '#7f364a');
  for (let x = 0; x < w; x++) { const k = (x - cx) / w, y = Math.round(h * 0.54 + k * k * h * 0.75 + Math.sin(x * 0.5)); R(x, y, 1, h - y, '#2f1628'); R(x, y, 1, 2, '#64304a'); }
  const gy = Math.round(h * 0.52), dw = 13, dh = 25; // the doorway
  for (let y = -6; y < dh + 3; y++) { const a = y < 6 ? Math.floor(Math.sqrt(Math.max(0, 144 - (y - 6) ** 2))) + 5 : dw + 4; R(cx - a, gy + y, a * 2, 1, (y & 3) === 0 ? '#4a3040' : '#93697a'); R(cx + a - 3, gy + y, 3, 1, '#6d4a5d'); }
  for (let y = 0; y < dh; y++) { const a = y < 10 ? Math.floor(Math.sqrt(Math.max(0, 100 - (y - 10) ** 2))) : 10; R(cx - a, gy + y, a * 2, 1, y < 9 ? '#b94a22' : y < 17 ? '#ff8a3d' : '#ffdf4f'); }
  for (let i = 0; i < 14; i++) { const y = gy + dh + i * 4; if (y > h) break; const a = 11 + i * 3; R(cx - a, y, a * 2, 4, i % 2 ? '#7f364a' : '#a84c50'); R(cx - a, y, a * 2, 1, '#ffb27a'); R(cx + a - 2, y, 2, 4, '#552339'); }
  for (const sx of [-1, 1]) { const x = cx + sx * 27; R(x - 1, gy + 12, 3, 16, '#6b4229'); R(x - 2, gy + 6, 5, 6, '#ff8a3d'); R(x - 1, gy + 8, 3, 3, '#ffdf4f'); }
  const put = (img, x, y, k = 1) => g.drawImage(img, Math.round(x - (img.width * k) / 2), Math.round(y - img.height * k), img.width * k, img.height * k);
  g.imageSmoothingEnabled = false;
  put(S.creature(who), cx, gy + dh + 23, 2);
  put(S.weapon('sword', TYPE.steel.color, TYPE.steel.dark), cx + 17, gy + dh + 15, 1);
  put(S.creature('bat'), cx - w * 0.36, h * 0.32); put(S.creature('bat'), cx + w * 0.36, h * 0.4);
  put(S.creature('skeleton'), cx - w * 0.33, h * 0.71); put(S.creature('slime'), cx + w * 0.34, h * 0.72);
}
