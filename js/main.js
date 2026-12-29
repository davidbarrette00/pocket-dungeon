import { TYPES, TYPE, RARITY, FLOORS, FOES, BOONS, SANCTUM, sanctumCost } from './data.js';
import * as G from './engine.js';
import * as S from './sprites.js';
import { createView, drawTitle } from './view.js';
import { play, unlock, setSound } from './audio.js';

const $ = id => document.getElementById(id);
const KEY = 'pocket-dungeon-v1';
const hot = window.claude?.hot; // only present when previewed as a Claude artifact
let profile = G.newProfile(), run = null, sound = true, seenHelp = false;

// ---------- saving ----------
const pack = () => ({ profile, run, sound, seenHelp });
function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode or damaged save */ }
  d ||= hot?.data;
  if (d?.profile?.v === 1) profile = { ...profile, ...d.profile };
  if (d?.run?.v === 1) run = d.run;
  sound = d?.sound ?? true; seenHelp = !!d?.seenHelp; setSound(sound);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch { /* play on without saving */ } }

// ---------- small pieces ----------
const img = (c, cls = '') => `<img class="${cls}" src="${S.url(c)}" alt="">`;
const stones = n => `<span class="stone">${img(S.item('stone'))}${n}</span>`;
const gold = n => `<span class="gold">${img(S.item('gold'))}${n}</span>`;
const wimg = (w, cls = 'w') => img(S.weapon(w.shape, TYPE[w.type].color, TYPE[w.type].dark), cls);
const ty = (t, label) => `<span class="ty" style="--c:${TYPE[t].color}">${label || TYPE[t].name}</span>`;
const view = createView($('board'));

function show(id) {
  for (const s of ['title', 'sanctum', 'game']) $(s).hidden = s !== id;
  if (id === 'title') drawTitle($('poster'));
  if (id === 'game') view.resize();
}
let sheetAct = null;
function sheet(html, onAct) { $('sheet').innerHTML = `<div class="card">${html}</div>`; $('sheet').hidden = false; sheetAct = onAct; }
function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; sheetAct = null; }
$('sheet').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && sheetAct) { play('tap'); sheetAct(b.dataset.a, b.dataset.v); } });
let toastT;
function toast(t) { $('toast').innerHTML = `<span>${t}</span>`; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); }

// ---------- title and sanctum ----------
let tierPick = 0;
function title() {
  stopWalk(); closeSheet(); show('title');
  tierPick = Math.min(tierPick, profile.tier);
  const live = run && run.phase !== 'dead' && run.phase !== 'won';
  $('menu').innerHTML =
    (live ? `<button class="main" data-a="go">Continue, floor ${run.floor}</button>` : `<button class="main" data-a="new">Enter the dungeon</button>`) +
    (profile.tier && !live ? `<button class="wide" data-a="tier">Depth ${tierPick + 1} of ${profile.tier + 1}${tierPick ? ': tougher foes, more moonstones' : ''}</button>` : '') +
    `<button data-a="sanctum">Sanctum ${stones(profile.stones)}</button><button data-a="help">How to play</button>`;
}
$('menu').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  play('tap');
  if (a === 'new') begin(); if (a === 'go') resume(); if (a === 'sanctum') sanctum(); if (a === 'help') help(title);
  if (a === 'tier') { tierPick = (tierPick + 1) % (profile.tier + 1); title(); }
});
function sanctum() {
  closeSheet(); show('sanctum');
  const top = document.querySelector('#sanctum .list')?.scrollTop || 0;
  $('sanctum').innerHTML = `<header><h2>Sanctum</h2>${stones(profile.stones)}<p>Everything here lasts for all future runs.</p></header><div class="list">` +
    SANCTUM.map(u => {
      const l = G.upLevel(profile, u.id), full = l >= u.max, c = sanctumCost(u, l);
      return `<button data-u="${u.id}" ${full || c > profile.stones ? 'disabled' : ''}><strong${u.type ? ` style="color:${TYPE[u.type].color}"` : ''}>${u.name}</strong><small>${u.desc}</small><span class="dots">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span><span class="cost">${full ? 'Full' : stones(c)}</span></button>`;
    }).join('') + `</div><div class="foot"><button class="main" data-back>Back</button></div>`;
  document.querySelector('#sanctum .list').scrollTop = top;
}
$('sanctum').addEventListener('click', e => {
  if (e.target.closest('[data-back]')) { play('tap'); return title(); }
  const u = e.target.closest('[data-u]')?.dataset.u;
  if (u && G.buyUpgrade(profile, u)) { play('stone'); save(); sanctum(); }
});
function help(then) {
  seenHelp = true; save();
  sheet(`<h2>How to play</h2><ul class="how">
    <li>${img(S.creature('hero'))}<span>Swipe to step. Swipe at a foe to strike it. Tap a tile to walk there, or tap yourself to wait a turn. Foes move only when you do.</span></li>
    <li>${img(S.creature('slime'))}<span>The gem by each foe shows its weakness. Tap a weapon to switch: switching is free, and a weakness takes 60% more damage.</span></li>
    <li>${img(S.weapon('flail', TYPE.storm.color, TYPE.storm.dark))}<span>Mixing damage types builds flow. Four different types in your last four hits means 45% more damage.</span></li>
    <li><span class="sq"></span><span>Red tiles are about to be hit. Step off them. Frost cancels the attack.</span></li>
    <li>${img(S.item('gold'))}<span>Gold buys weapon and attribute upgrades at the camp after each floor.</span></li>
    <li>${img(S.item('stone'))}<span>Moonstones are rare. You keep them when you die, and the Sanctum turns them into permanent strength.</span></li>
  </ul><button class="main" data-a="ok">Got it</button>`, () => then());
}

// ---------- the run ----------
function begin() {
  run = G.newRun(profile, undefined, tierPick); save();
  resume(); if (!seenHelp) help(() => { closeSheet(); });
}
function resume() { closeSheet(); show('game'); view.setRun(run); hud(); announce(); next(); }
const announce = () => toast(G.isBossFloor(run) ? `${FOES[G.biome(run).boss].name} awaits` : `Floor ${run.floor}: ${G.biome(run).name}`);

function hud() {
  const h = run.hero, st = G.stats(run), flow = 1 + G.flowSteps(run) * st.flowStep, need = G.xpNeed(h.lvl);
  $('where').innerHTML = `Floor ${run.floor} of ${FLOORS}<small>${G.biome(run).name}</small>`;
  $('purse').innerHTML = gold(run.gold) + stones(run.stones);
  const [hp, xp] = document.querySelectorAll('#bars .bar');
  hp.firstChild.style.transform = `scaleX(${h.hp / h.mhp})`; hp.lastChild.textContent = `${h.hp} / ${h.mhp}`;
  xp.firstChild.style.transform = `scaleX(${h.xp / need})`; xp.lastChild.textContent = `Level ${h.lvl}` + (flow > 1 ? `, flow ×${flow.toFixed(2)}` : '');
  $('flask').innerHTML = img(S.item('potion')) + h.flask; $('flask').disabled = !h.flask || h.hp >= h.mhp;
  $('slots').innerHTML = TYPES.map(t => {
    const w = run.slots[t], c = TYPE[t].color;
    if (!w) return `<button class="slot none" style="--c:${c}" disabled><em>${TYPE[t].name}</em><small>empty</small></button>`;
    return `<button class="slot ${run.active === t ? 'on' : ''}" style="--c:${c}" data-t="${t}" aria-pressed="${run.active === t}" aria-label="${TYPE[t].name}: ${G.weaponName(w)}"><i class="fl ${run.recent.includes(t) ? 'lit' : ''}"></i><span class="pw">${G.shownPower(w)}</span>${img(S.weapon(w.shape, run.active === t ? '#fff6e4' : c, TYPE[t].dark), '')}<em>${TYPE[t].name}</em></button>`;
  }).join('');
  const f = run.foes.filter(f => f.awake && G.visible(run, f.x, f.y)).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
  $('foe').innerHTML = f ? `<b>${f.elite ? 'Elite ' : ''}${FOES[f.k].name} ${f.hp}/${f.mhp}</b>${ty(f.weak, 'Weak: ' + TYPE[f.weak].name)}${f.res ? ty(f.res, 'Resists ' + TYPE[f.res].name) : ''}` : '';
}
let busy = false; // short pause so the last blow is seen before a sheet covers it
function doAct(a) {
  if (!run || busy || $('game').hidden || !$('sheet').hidden || run.phase !== 'play' || run.queue.length) return false;
  const ev = G.act(run, a);
  view.events(ev); hud(); save();
  if (run.queue.length || run.phase !== 'play') { stopWalk(); busy = true; setTimeout(() => { busy = false; next(); }, run.phase === 'dead' || run.phase === 'won' ? 900 : 380); }
  return ev;
}
// Shows whatever the run is waiting on.
function next() {
  if (!run || $('game').hidden) return;
  if (run.phase === 'dead' || run.phase === 'won') return over();
  if (run.queue.length) return run.queue[0].kind === 'loot' ? loot() : level();
  if (run.phase === 'camp') return camp();
  closeSheet(); hud();
}
const after = () => { save(); hud(); next(); };
function level() {
  const q = run.queue[0];
  sheet(`<h2>${q.shrine ? 'The shrine offers' : `Level ${run.hero.lvl}`}</h2><p>Choose one. It lasts until this run ends.</p><div class="opts plain">` +
    q.opts.map((id, i) => `<button data-a="${i}"><strong${BOONS[id].type ? ` style="--c:${TYPE[BOONS[id].type].color}"` : ''}>${BOONS[id].name}${run.boons[id] ? ` (have ${run.boons[id]})` : ''}</strong><small>${BOONS[id].desc}</small></button>`).join('') + '</div>',
  a => { G.choose(run, +a); play('level'); after(); });
}
const wcard = (w, label) => `<div><small>${label}</small>${wimg(w, '')}<strong style="color:${RARITY[w.rar].color}">${G.weaponName(w)}</strong><span class="big">${G.shownPower(w)} power</span><small>${RARITY[w.rar].name} ${TYPE[w.type].name}</small>${G.weaponTraits(w).map(t => `<small>${t}</small>`).join('')}</div>`;
function loot() {
  const w = run.queue[0].weapon, old = run.slots[w.type];
  sheet(`<h2>${old ? 'A new weapon' : `Your first ${TYPE[w.type].name} weapon`}</h2><p>${TYPE[w.type].perk}.</p><div class="vs">${wcard(w, 'Found')}${old ? wcard(old, 'Equipped') : `<div><small>Equipped</small><strong>Nothing in the ${TYPE[w.type].name} slot</strong></div>`}</div>
    <div class="row"><button data-a="1">Sell it ${gold('+' + G.salvage(w))}</button><button class="main" data-a="0">Equip</button></div>`,
  a => { G.choose(run, +a); play('forge'); after(); });
}
function camp() {
  const c = run.camp, h = run.hero, dis = n => (run.gold < n ? 'disabled' : '');
  const old = document.querySelector('#sheet .card')?.scrollTop || 0, w = c.offer;
  sheet(`<div class="head"><h2>Camp</h2>${gold(run.gold)}</div><p>You rested after floor ${run.floor}. Health ${h.hp} of ${h.mhp}, flasks ${h.flask} of ${h.flaskMax}.</p>
    <h3>Forge your weapons</h3><div class="opts">` + TYPES.filter(t => run.slots[t]).map(t => { const s = run.slots[t], n = G.shownPower({ ...s, plus: s.plus + 1 }), k = G.forgeCost(s); return `<button data-a="forge" data-v="${t}" ${dis(k)}>${wimg(s)}<strong style="--c:${TYPE[t].color}">${G.weaponName(s)}</strong><small>${G.shownPower(s)} to ${n} power</small><span class="cost">${gold(k)}</span></button>`; }).join('') +
    `</div>` + (c.train.length ? `<h3>Train an attribute</h3><div class="opts plain">` + c.train.map(id => `<button data-a="train" data-v="${id}" ${dis(G.trainCost(run))}><strong>${BOONS[id].name}</strong><small>${BOONS[id].desc}</small><span class="cost">${gold(G.trainCost(run))}</span></button>`).join('') + '</div>' : '') +
    `<h3>Buy</h3><div class="opts">` + (w ? `<button data-a="buy" ${dis(c.offerCost)}>${wimg(w)}<strong style="--c:${RARITY[w.rar].color}">${G.weaponName(w)}</strong><small>${G.shownPower(w)} power ${TYPE[w.type].name}${run.slots[w.type] ? `, yours is ${G.shownPower(run.slots[w.type])}` : ', fills an empty slot'}${G.weaponTraits(w).map(t => '. ' + t).join('')}</small><span class="cost">${gold(c.offerCost)}</span></button>` : '') +
    `<button data-a="meal" ${h.hp >= h.mhp ? 'disabled' : dis(G.mealCost(run))}>${img(S.item('potion'), 'w')}<strong>Hot meal</strong><small>Heal ${Math.ceil(h.mhp * 0.35)}</small><span class="cost">${gold(G.mealCost(run))}</span></button></div>
    <button class="main stick" data-a="leave">Descend to floor ${run.floor + 1}</button>`,
  (a, v) => {
    if (!G.campDo(run, a, v)) return;
    if (a === 'leave') { play('stairs'); save(); view.setRun(run); closeSheet(); hud(); announce(); return; }
    play(a === 'meal' ? 'heal' : 'forge'); save(); hud(); camp();
  });
  document.querySelector('#sheet .card').scrollTop = old;
}
function over() {
  const won = run.phase === 'won', firstBest = run.floor > profile.best;
  G.bank(profile, run); save(); hud();
  const afford = SANCTUM.some(u => G.upLevel(profile, u.id) < u.max && sanctumCost(u, G.upLevel(profile, u.id)) <= profile.stones);
  sheet(`<h2>${won ? 'The Hollow is broken' : run.killer ? `Slain by ${/^The /.test(run.killer) ? run.killer.replace('The', 'the') : (/^[AEIOU]/.test(run.killer) ? 'an ' : 'a ') + run.killer}` : 'Run ended'}</h2>
    <p>${won ? `You cleared all ${FLOORS} floors. Depth ${run.tier + 2} is open: tougher foes, more moonstones.` : firstBest ? 'Your deepest run yet.' : `Your best is floor ${profile.best}.`}</p>
    <div class="haul">${img(S.item('stone'))}<span class="stone">+${run.stones}</span></div>
    <div class="sum"><div><b>${run.floor}</b>floor</div><div><b>${run.kills}</b>kills</div><div><b>${run.hero.lvl}</b>level</div></div>
    <button ${afford ? 'class="main"' : 'style="text-align:center"'} data-a="s">Sanctum: ${profile.stones} to spend</button><button ${afford ? 'style="text-align:center"' : 'class="main"'} data-a="n">Run again</button>`,
  a => { if (won) tierPick = profile.tier; run = null; save(); a === 's' ? sanctum() : begin(); });
}
let sure = false;
function pause() {
  if (!run || !$('sheet').hidden || busy) return;
  stopWalk(); sure = false; draw();
  function draw() {
    const st = G.stats(run);
    sheet(`<h2>Paused</h2><p>Your run is saved. You can close the game and come back.</p>
      <div class="sum"><div><b>${Math.round((st.might - 1) * 100)}%</b>bonus damage</div><div><b>${st.guard}</b>guard</div><div><b>${Math.round(st.dodge * 100)}%</b>dodge</div><div><b>${Math.round(st.crit * 100)}%</b>crit</div><div><b>${Math.round(st.flowStep * 100)}%</b>flow step</div><div><b>${run.kills}</b>kills</div></div>
      <div class="opts">${TYPES.filter(t => run.slots[t]).map(t => { const w = run.slots[t]; return `<div class="head" style="justify-content:start">${wimg(w)}<span style="color:${TYPE[t].color};line-height:1">${G.weaponName(w)}<br><small style="font-size:18px;color:#dcc3bd">${[TYPE[t].perk, ...G.weaponTraits(w)].join('. ')}</small></span></div>`; }).join('')}</div>
      <button class="main" data-a="back">Keep going</button>
      <div class="row"><button data-a="help">How to play</button><button data-a="snd">Sound ${sound ? 'on' : 'off'}</button><button data-a="menu">Main menu</button><button data-a="quit">${sure ? 'Tap again to end' : 'End this run'}</button></div>`,
    a => {
      if (a === 'back') closeSheet();
      if (a === 'help') help(() => { closeSheet(); pause(); });
      if (a === 'snd') { sound = !sound; setSound(sound); save(); draw(); }
      if (a === 'menu') title();
      if (a === 'quit') { if (!sure) { sure = true; draw(); } else { G.giveUp(run); save(); next(); } }
    });
  }
}

// ---------- input ----------
let walkT = null;
function stopWalk() { clearTimeout(walkT); walkT = null; }
function walkTo(x, y) {
  stopWalk();
  const go = () => {
    const s = G.pathStep(run, x, y); if (!s) return;
    const hp = run.hero.hp, ev = doAct({ t: 'move', dx: s[0], dy: s[1] });
    if (!ev || run.hero.hp < hp || G.danger(run) || !ev.some(e => e.e === 'step')) return;
    walkT = setTimeout(go, 95);
  };
  go();
}
const stage = $('stage'); let touch = null;
stage.addEventListener('pointerdown', e => { if (e.button > 0) return; stopWalk(); touch = { id: e.pointerId, x: e.clientX, y: e.clientY, t: 0, moved: false }; try { stage.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } });
stage.addEventListener('pointermove', e => {
  if (!touch || e.pointerId !== touch.id) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y, far = Math.max(Math.abs(dx), Math.abs(dy));
  // keep dragging to keep walking, but a fight always wants a fresh swipe
  if (far < (touch.moved ? 38 : 22) || performance.now() - touch.t < 120 || (touch.moved && G.danger(run))) return;
  const h = Math.abs(dx) > Math.abs(dy);
  Object.assign(touch, { x: e.clientX, y: e.clientY, t: performance.now(), moved: true });
  doAct({ t: 'move', dx: h ? Math.sign(dx) : 0, dy: h ? 0 : Math.sign(dy) });
});
stage.addEventListener('pointerup', e => {
  if (!touch || e.pointerId !== touch.id) return;
  const t = touch; touch = null; if (t.moved || !run) return;
  const c = view.tileAt(e.clientX, e.clientY), h = run.hero, dx = c.x - h.x, dy = c.y - h.y;
  if (!dx && !dy) return void doAct({ t: 'wait' });
  const dir = [Math.sign(dx), Math.sign(dy)], foe = G.foeAt(run, c.x, c.y);
  if ((!dx || !dy) && (Math.abs(dx + dy) === 1 || (foe && G.targets(run, ...dir).includes(foe)))) return void doAct({ t: 'move', dx: dir[0], dy: dir[1] });
  walkTo(c.x, c.y);
});
stage.addEventListener('pointercancel', () => { touch = null; });
$('slots').addEventListener('click', e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t) { play('tap'); doAct({ t: 'slot', type: t }); } });
$('flask').addEventListener('click', () => doAct({ t: 'flask' }));
$('pause').addEventListener('click', () => { play('tap'); pause(); });
const KEYS = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
addEventListener('keydown', e => {
  unlock(); if ($('game').hidden || !$('sheet').hidden) return;
  const k = KEYS[e.key]; stopWalk();
  if (k) { e.preventDefault(); doAct({ t: 'move', dx: k[0], dy: k[1] }); }
  else if (TYPES[+e.key - 1]) doAct({ t: 'slot', type: TYPES[+e.key - 1] });
  else if (e.key === ' ') { e.preventDefault(); doAct({ t: 'wait' }); }
  else if (e.key === 'q') doAct({ t: 'flask' });
  else if (e.key === 'Escape') pause();
});
for (const n of ['pointerdown', 'touchend', 'click']) addEventListener(n, unlock, { capture: true, passive: true });
for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
addEventListener('resize', () => { if (!$('title').hidden) drawTitle($('poster')); });

// ---------- start ----------
load();
hot?.snapshot?.(pack);
title();
document.fonts?.ready.then(() => { if (!$('title').hidden) drawTitle($('poster')); });
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
