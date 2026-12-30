import { TYPES, TYPE, SHAPES, RARITY, FLOORS, FOES, BOONS, SANCTUM, ITEMS, BAG, COMPANIONS, STANCES, CLASSES, TWISTS, POWERS, FEATS, MASTERY, STREAK, MARK, MODES, sanctumCost } from './data.js';
import * as G from './engine.js';
import * as S from './sprites.js';
import { createView, drawTitle, petSprite } from './view.js';
import { play, unlock, setSound } from './audio.js';
import { RELEASE, NEWS } from './version.js';
import { keepCurrent, updateNow } from './update.js';

const $ = id => document.getElementById(id);
const KEY = 'pocket-dungeon-v1';
const hot = window.claude?.hot; // only present when previewed as a Claude artifact
let profile = G.newProfile(), run = null, sound = true, seenHelp = false, mode = 'normal', seen = RELEASE; // seen: the last release played on this phone

// ---------- saving ----------
const pack = () => ({ profile, run, sound, seenHelp, mode, release: seen });
function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode or damaged save */ }
  d ||= hot?.data;
  if (d?.profile?.v === 1) profile = G.upgradeProfile({ ...profile, deep: false, ...d.profile });
  if (d?.run?.v === 1) run = G.upgradeRun(d.run);
  if (MODES[d?.mode]) mode = d.mode;
  if (d) seen = d.release || 2; // releases before 6 did not write it down
  sound = d?.sound ?? true; seenHelp = !!d?.seenHelp; setSound(sound);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch { /* play on without saving */ } }

// ---------- small pieces ----------
const img = (c, cls = '') => `<img class="${cls}" src="${S.url(c)}" alt="">`;
const coin = n => `<span class="coin">${img(S.item('gold'))}${n}</span>`;
const moon = n => `<span class="coin moon">${img(S.item('stone'))}${n}</span>`;
const wimg = (w, cls = '') => img(S.weapon(w.shape, TYPE[w.type].color, TYPE[w.type].dark), cls);
const glyph = (t, cls = '') => img(S.glyph(t, TYPE[t].color, TYPE[t].dark), cls);
const num = (n, cls = '') => `<span class="num ${cls}">${n}</span>`;
const sword = () => img(S.weapon('sword', TYPE.steel.color, TYPE.steel.dark), 'ic');
const ICONS = { fury: 'skull', rites: 'altar', omen: 'eye', might: sword, wrath: sword, vital: 'heart', vigor: 'heart', guard: 'shield', ward: 'shield', dodge: 'boot', crit: 'target', feast: 'meat', greed: 'gold', purse: 'gold', rhythm: 'note', flask: 'potion', arsenal: 'chest', fortune: 'star', insight: 'eye', phoenix: 'sun', hunter: 'target', quick: 'eye', focus: 'star', spikes: 'shield', bulwark: 'shield', eagle: 'target', barrage: 'arrows', wide: 'nova', overflow: 'nova', shadow: 'mask', cutthroat: 'mask', pack: 'paw', treats: 'bandage', blood: 'rage', scars: 'heart', whistle: () => img(petSprite('fox'), 'ic'), kin: () => img(petSprite('owl'), 'ic'), bond: () => img(petSprite(run?.pet?.k || 'wolf'), 'ic') };
const icon = id => (TYPE[id] ? glyph(id, 'ic') : typeof ICONS[id] === 'function' ? ICONS[id]() : img(S.item(ICONS[id]), 'ic'));
const face = (id, cls = '') => img(S.creature(CLASSES[id].sprite), cls);
const myHero = () => (CLASSES[profile.cls] && G.unlocked(profile, profile.cls) ? profile.cls : 'warrior');
const poster = () => drawTitle($('poster'), CLASSES[run?.cls || myHero()].sprite);
const view = createView($('board'));

function show(id) {
  for (const s of ['title', 'sanctum', 'options', 'feats', 'game']) $(s).hidden = s !== id;
  if (id === 'title') poster();
  if (id === 'game') view.resize();
}
let sheetAct = null;
function sheet(html, onAct) {
  $('toast').classList.remove('on');
  const fresh = $('sheet').hidden; // slide in when it opens, not when it redraws
  $('sheet').innerHTML = `<div class="card${fresh ? ' in' : ''}">${html}</div>`; $('sheet').hidden = false; sheetAct = onAct;
}
function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; sheetAct = null; }
$('sheet').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && sheetAct) { play('tap'); sheetAct(b.dataset.a, b.dataset.v); } });
let toastT;
function toast(t, ms = 1900) { $('toast').innerHTML = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }

// ---------- main menu, upgrades, options ----------
let tierPick = 0;
const playing = () => run && run.phase !== 'dead'; // a won run can still go deeper
const canAfford = () => SANCTUM.filter(u => G.upLevel(profile, u.id) < u.max && sanctumCost(u, G.upLevel(profile, u.id)) <= profile.stones).length;
function title() {
  stopWalk(); closeSheet(); show('title');
  tierPick = Math.min(tierPick, profile.tier);
  const live = playing(), n = canAfford();
  $('menu').innerHTML =
    (live ? `<button class="main" data-a="go">Continue on floor ${run.floor}</button>` : '<button class="main" data-a="new">Start a run</button>') +
    (profile.tier && !live ? `<button class="wide" data-a="tier"><span>Depth ${tierPick + 1} of ${profile.tier + 1}</span><small>${tierPick ? 'Tougher foes, more moonstones' : 'Tap to change'}</small></button>` : '') +
    `<button class="wide" data-a="sanctum"><span>Upgrades${n ? '<i class="new"></i>' : ''}</span>${moon(profile.stones)}</button>` +
    `<button class="wide" data-a="feats"><span>Feats</span><small>${Object.keys(profile.feats).length} of ${FEATS.length}</small></button>` +
    (live ? '<button data-a="fresh">New run</button>' : '<button data-a="help">How to play</button>') + `<button data-a="options">Options</button><p id="ver">Version ${RELEASE}</p>`;
  switchOver();
}
$('menu').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  play('tap');
  if (a === 'new') begin(); if (a === 'go') resume(); if (a === 'sanctum') sanctum(title); if (a === 'options') options(title); if (a === 'feats') feats(); if (a === 'help') help(title);
  if (a === 'tier') { tierPick = (tierPick + 1) % (profile.tier + 1); title(); }
  if (a === 'fresh') sheet(`<div class="ttl"><h2>Start over?</h2><p>This ends your run on floor ${run.floor}. You keep your moonstones and upgrades.</p></div><div class="row even"><button data-a="no">Cancel</button><button class="main" data-a="yes">New run</button></div>`,
    c => { if (c === 'no') return closeSheet(); if (run.phase !== 'won') G.giveUp(run); G.bank(profile, run); G.claimFeats(profile, run); run = null; save(); title(); begin(); });
});
const GROUPS = [['Damage', ['wrath', 'fury', 'steel', 'fire', 'frost', 'storm']], ['Survival', ['vigor', 'ward', 'flask', 'phoenix']], ['Companions', ['whistle', 'kin']], ['Fortune', ['purse', 'fortune', 'arsenal', 'insight', 'omen', 'rites']]];
let leave = title; // where the Upgrades and Options screens go back to
function sanctum(from = leave) {
  leave = from; closeSheet();
  const top = $('sanctum').hidden ? 0 : document.querySelector('#sanctum .list')?.scrollTop || 0;
  show('sanctum');
  const row = id => {
    const u = SANCTUM.find(s => s.id === id), l = G.upLevel(profile, id), full = l >= u.max, c = sanctumCost(u, l), no = full || c > profile.stones;
    return `<button data-u="${id}" ${no ? 'disabled class="off"' : ''}>${icon(id)}<span class="tx"><strong>${u.name}</strong><small>${u.desc}</small><span class="dots">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span></span>${full ? '<small>Full</small>' : `<span class="price">${moon(c)}</span>`}</button>`;
  };
  $('sanctum').innerHTML = `<header><h2>Upgrades</h2>${moon(profile.stones)}</header><div class="list"><p>Upgrades last forever. ${profile.stones ? 'Tap one to buy it.' : 'Find moonstones by beating elites and bosses, and by going deeper.'}</p>` +
    GROUPS.map(([name, ids]) => `<h3>${name}</h3><div class="group">${ids.map(row).join('')}</div>`).join('') + `</div><div class="foot"><button class="main" data-back>${leave === title ? 'Main menu' : 'Back to the run'}</button></div>`;
  document.querySelector('#sanctum .list').scrollTop = top;
}
$('sanctum').addEventListener('click', e => {
  if (e.target.closest('[data-back]')) { play('tap'); return leave(); }
  const u = e.target.closest('[data-u]')?.dataset.u;
  if (u && G.buyUpgrade(profile, u)) { if (playing()) G.grant(run, u); play('stone'); save(); sanctum(); }
});
function feats() {
  closeSheet(); show('feats');
  const row = f => {
    const did = profile.feats[f.id], n = did ? f.n : G.featCount(profile, f), p = POWERS[f.power];
    return `<div class="feat${did ? ' did' : ''}">${img(S.item(p ? p.icon : 'trophy'))}<span><strong>${f.name}</strong><br><small>${f.desc}</small>${p ? `<span class="new">${did ? 'Unlocked' : 'Unlocks'} ${p.name}: ${p.desc.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}</span>` : ''}${did || f.n === 1 ? '' : `<div class="bar"><b style="transform:scaleX(${n / f.n})"></b></div>`}</span>${did ? '<small>Done</small>' : `<span>${moon(f.stones)}${f.n > 1 ? `<br><small>${n} of ${f.n}</small>` : ''}</span>`}</div>`;
  };
  const open = FEATS.filter(f => !profile.feats[f.id]), did = FEATS.filter(f => profile.feats[f.id]);
  $('feats').innerHTML = `<header><h2>Feats</h2><span class="num">${did.length} of ${FEATS.length}</span></header><div class="list"><p>Each one pays moonstones. Some also add a power to the altars, for every run from then on.</p>` +
    (open.length ? `<div class="group">${open.map(row).join('')}</div>` : '') + (did.length ? `<h3>Done</h3><div class="group">${did.map(row).join('')}</div>` : '') + `</div><div class="foot"><button class="main" data-back>Main menu</button></div>`;
}
$('feats').addEventListener('click', e => { if (e.target.closest('[data-back]')) { play('tap'); title(); } });
function options(from = leave) {
  leave = from; closeSheet(); show('options');
  $('options').innerHTML = `<header><h2>Options</h2></header><div class="list"><h3>Difficulty</h3><div class="seg" role="radiogroup" aria-label="Difficulty">${Object.entries(MODES).map(([id, m]) => `<button role="radio" aria-checked="${mode === id}" data-m="${id}">${m.name}</button>`).join('')}</div>
      <p>${MODES[mode].desc} You can change this at any time, even during a run.</p>
      <h3>Game</h3><div class="group"><button data-o="snd" role="switch" aria-checked="${sound}"><strong>Sound</strong><i class="sw"></i></button><button data-o="help"><strong>How to play</strong></button></div>
      <h3>Version ${RELEASE}</h3><div class="group"><button data-o="news"><strong>What's new</strong></button>${hot ? '' : '<button data-o="check"><strong>Check for updates</strong><small id="upd"></small></button>'}</div></div>
    <div class="foot"><button class="main" data-back>${leave === title ? 'Main menu' : 'Back to the run'}</button></div>`;
}
$('options').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('back' in b.dataset) { play('tap'); return leave(); }
  if (b.dataset.m) { mode = b.dataset.m; if (run) run.mode = mode; }
  if (b.dataset.o === 'snd') { sound = !sound; setSound(sound); }
  play('tap'); save();
  if (b.dataset.o === 'help') return help(closeSheet);
  if (b.dataset.o === 'news') return news(2, closeSheet);
  if (b.dataset.o === 'check') {
    $('upd').textContent = 'Checking';
    return void updateNow().then(r => { const u = $('upd'); if (u) u.textContent = { current: 'You have the newest', offline: 'No connection', later: 'Close the app and open it again' }[r]; });
  }
  options();
});
function news(since, then) {
  const pic = k => (k === 'sword' ? sword() : CLASSES[k] ? face(k) : img(COMPANIONS[k] ? petSprite(k) : FOES[k] ? S.creature(k) : S.item(k)));
  sheet(`<div class="ttl"><h2>What's new</h2><p>Version ${RELEASE}</p></div><ul class="how">${NEWS.filter(n => n[0] > since).slice(-8).map(([, k, t]) => `<li>${pic(k)}<span>${t}</span></li>`).join('')}</ul><button class="main stick" data-a="ok">Got it</button>`, then);
}
function help(then) {
  seenHelp = true; save();
  const li = (pic, t) => `<li>${pic}<span>${t}</span></li>`;
  sheet(`<h2>How to play</h2><ul class="how">` +
    li(face(run?.cls || myHero()), '<b>Swipe</b> to step or strike. <b>Tap</b> a tile to walk there. Tap yourself to wait. Foes move only when you do.') +
    li(glyph('frost'), 'The mark by a foe is its <b>weakness</b>. You always strike with the best weapon you carry for that foe.') +
    li(img(S.item('target')), '<b>Shoot first, then leap in.</b> A hit from range marks a foe. Swipe at a marked foe to leap at it, and landing hurts everyone around. A second mark makes the blow far harder.') +
    li(img(S.item('skull')), 'Kills in quick succession make a <b>streak</b>. It raises your damage, and every third kill heals you, charges your skill and drops gold.') +
    li(img(S.item('altar')), 'Altars grant <b>powers</b> for this run. There is one on the first floor and after every boss. <b>Feats</b>, in the main menu, unlock more of them.') +
    li(img(S.item('note')), 'Every strike builds <b>flow</b>, twice as fast on a weakness. When it is full, your next strike is a <b>Surge</b>: all your weapons hit at once.') +
    li(img(S.item(CLASSES[run?.cls || myHero()].skill.icon)), 'Each hero has a <b>skill</b>, the round button on the right. Strikes and kills charge it. Heroes gain <b>mastery</b> with every run and learn a second skill at level 3.') +
    li(img(petSprite('wolf')), 'Open a cage to free a <b>companion</b>. It fights by itself. Tap its picture to switch between <b>attack</b> and <b>defend</b>. If it dies, it is gone for good.') +
    li(img(S.item('barrel')), 'Swipe into a <b>barrel</b> to kick it, or shoot it. It blows up where it stops and never hurts you.') +
    li(img(S.item('spikes')), '<b>Spikes</b> hurt whoever is knocked onto them. Foes walk around them, and so should you.') +
    li('<span class="sq"></span>', '<b>Red tiles</b> are about to be hit. Step off, or freeze the attacker with Frost.') +
    li(img(S.item('bomb')), 'Your <b>bag</b> holds three kinds of item. Tap one to use it. Tap a thrown item twice, or pick a tile.') +
    li(img(S.item('gold')), '<b>Gold</b> buys weapon and attribute upgrades at camp, for this run.') +
    li(img(S.item('stone')), '<b>Moonstones</b> survive death. Spend them under <b>Upgrades</b> in the main menu to get stronger for good.') +
    `</ul><button class="main stick" data-a="ok">Got it</button>`, () => then());
}

// ---------- the run ----------
// Pick a hero, and a companion if the Whistle or the Beastmaster can call one.
let palPick = null;
const masteryNote = l => { const at = Object.keys(MASTERY.gifts).find(k => +k > l); return `${l > 1 ? `+${(l - 1) * MASTERY.health} health, +${Math.round((l - 1) * MASTERY.dmg * 100)}% damage. ` : ''}${at ? `At ${at}: ${MASTERY.gifts[at]}` : 'Fully mastered'}`; };
function begin(id = myHero()) {
  const C = CLASSES[id], open = G.unlocked(profile, id), own = id === 'tamer', best = profile.heroes?.[id] || 0, u = C.unlock, M = G.mastery(profile, id);
  const pals = own ? [...new Set(['wolf', ...profile.friends])] : G.upLevel(profile, 'whistle') ? profile.friends : [];
  if (!pals.includes(palPick)) palPick = pals[0] || null;
  const have = u && Math.min(u.n, Math.max(profile[u.stat] || 0, u.stat === 'rescued' ? profile.friends.length : 0));
  sheet(`<div class="ttl"><h2>Choose your hero</h2></div>
    <div class="heroes" role="radiogroup" aria-label="Hero">${Object.entries(CLASSES).map(([k, c]) => `<button role="radio" aria-checked="${k === id}" data-a="see" data-v="${k}" style="--c:${c.color}" class="${G.unlocked(profile, k) ? '' : 'shut'}">${face(k)}<strong>${c.name}</strong>${(profile.heroes?.[k] || 0) > FLOORS ? img(S.item('star'), 'won') : ''}</button>`).join('')}</div>
    <div class="about" style="--c:${C.color}">
      <div class="hd"><span>${img(S.item('heart'))}${G.startHealth(profile, id)} health</span>${TYPES.filter(t => C.start[t]).map(t => `<span>${img(S.weapon(C.start[t], TYPE[t].color, TYPE[t].dark))}${SHAPES[t].find(s => s.id === C.start[t]).name}</span>`).join('')}</div>
      <p>${C.perk}.</p>
      <div class="sk"><i>${img(S.item(C.skill.icon))}</i><span class="tx"><strong>${C.skill.name}</strong><small>${C.skill.desc}.</small></span></div>
      <div class="sk${M.lvl < 3 ? ' shut' : ''}"><i>${img(S.item(C.second.icon))}</i><span class="tx"><strong>${C.second.name}</strong><small>${M.lvl < 3 ? 'Second skill, learned at mastery 3' : `${C.second.desc}.`}</small></span></div>
      ${open ? `<div class="ms"><strong>Mastery ${M.lvl}</strong>${M.need ? `<div class="bar"><b style="transform:scaleX(${M.have / M.need})"></b></div>` : '<span></span>'}<small>${masteryNote(M.lvl)}${best ? `. ${best > FLOORS ? `Has cleared the dungeon${best > FLOORS + 1 ? `, best floor ${best}` : ''}` : `Best floor ${best}`}` : ''}</small></div>` : ''}
    </div>
    ${pals.length ? `<div class="sec"${open ? '' : ' style="visibility:hidden"'}><h3>${pals.length > 1 ? 'Who comes along?' : `${COMPANIONS[pals[0]].name} comes along`}</h3>${pals.length > 1 ? `<div class="pals" role="radiogroup" aria-label="Companion">${pals.map(k => `<button role="radio" aria-checked="${k === palPick}" data-a="pal" data-v="${k}" aria-label="${COMPANIONS[k].name}">${img(petSprite(k))}</button>`).join('')}</div><p>${COMPANIONS[palPick].name}. ${COMPANIONS[palPick].role}.</p>` : ''}</div>` : ''}
    <div class="row stick"><button data-a="back">Back</button><button class="main" data-a="start" ${open ? '' : 'disabled'}>${open ? 'Start' : `${u.text} <small>${u.stat === 'best' ? `Your best is ${have}` : `${have} so far`}</small>`}</button></div>`,
  (a, v) => {
    if (a === 'see') return begin(v);
    if (a === 'pal') { palPick = v; return begin(id); }
    if (a === 'back') return title();
    profile.cls = id; run = G.newRun(profile, undefined, tierPick, palPick, id); run.mode = mode; save();
    resume(); if (!seenHelp) help(() => { closeSheet(); });
  });
}
function resume(quiet) { closeSheet(); setAim(null); G.ready(run); show('game'); view.setRun(run); hud(); if (!quiet) announce(); next(); }
const announce = () => toast(G.isBossFloor(run) ? `<b>${FOES[G.biome(run).boss].name}</b>Boss floor` : `<b>${TWISTS[run.twist]?.name || G.biome(run).name}</b>Floor ${run.floor}`);

const scale = (id, v) => { $(id).style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; };
function hud() {
  const h = run.hero, ready = G.surging(run);
  $('where').textContent = `Floor ${run.floor}${run.twist ? `, ${TWISTS[run.twist].name}` : ''}`;
  $('floors').innerHTML = Array.from({ length: run.floor > FLOORS ? 3 : FLOORS }, (_, i) => { const f = i + 1 + (run.floor > FLOORS ? Math.floor((run.floor - 1) / 3) * 3 : 0); return `<i class="${f < run.floor ? 'on' : f === run.floor ? 'now' : f % 3 === 0 ? 'b' : ''}"></i>`; }).join('');
  $('purse').innerHTML = coin(run.gold) + moon(profile.stones);
  $('hp').innerHTML = `${h.hp}<small> / ${h.mhp}</small>`; scale('hpbar', h.hp / h.mhp);
  const p = run.pet, left = p ? p.hp / G.petStats(run).mhp : 0; $('pal').hidden = !p; $('game').classList.toggle('paired', !!p);
  if (p) {
    $('pal').className = run.stance + (left < 0.35 ? ' low' : '');
    $('pal').setAttribute('aria-label', `${COMPANIONS[p.k].name}, ${p.hp} health. ${STANCES[run.stance].name}: ${STANCES[run.stance].desc}. Tap to switch`);
    $('pal').innerHTML = `${img(petSprite(p.k))}<span><strong>${STANCES[run.stance].name}</strong><span class="bar"><b style="transform:scaleX(${left})"></b></span></span>${run.stance === 'attack' ? sword() : img(S.item('shield'), 'ic')}`;
  }
  $('powers').innerHTML = run.powers.map(k => img(S.item(POWERS[k].icon))).join('');
  $('streak').className = run.streak > 1 ? 'on' : '';
  $('streak').innerHTML = `<b>${run.streak}</b><span>kill streak<small>+${Math.round(STREAK.dmg * Math.min(STREAK.top, run.streak) * 100)}% damage</small><i>${Array.from({ length: STREAK.turns + run.fury }, (_, i) => `<u class="${i < run.streakT ? 'on' : ''}"></u>`).join('')}</i></span>`;
  for (const b of $('skills').children) {
    const n = +b.dataset.n, sk = G.skillOf(run, n), on = (n ? run.hail : run.rage || run.hidden || run.howl) || 0, full = G.skillReady(run, n);
    b.hidden = !!n && !G.hasSecond(run); if (b.hidden) continue;
    b.className = full ? 'full' : on ? 'busy' : ''; b.style = `--c:${G.hero(run).color};--k:${G.chargeOf(run, n) / G.skillNeed(run, n)}`;
    b.innerHTML = `<span>${img(S.item(sk.icon))}</span>${on ? num(on) : ''}`;
    b.setAttribute('aria-label', `${sk.name}: ${sk.desc}. ${full ? 'Ready' : `Charge ${G.chargeOf(run, n)} of ${G.skillNeed(run, n)}`}`);
  }
  $('lvl').firstChild.textContent = `Level ${h.lvl}`; scale('xpbar', h.xp / G.xpNeed(h.lvl));
  $('flow').className = ready ? 'full' : ''; $('flow').innerHTML = Array.from({ length: G.flowMax(run) }, (_, i) => `<i class="${i < run.flow ? 'on' : ''}"></i>`).join('');
  $('flow').setAttribute('aria-label', ready ? 'Surge ready' : `Flow ${run.flow} of ${G.flowMax(run)}`);
  $('slots').className = ready ? 'slots-ready' : '';
  $('slots').innerHTML = TYPES.map(t => {
    const w = run.slots[t], c = TYPE[t].color;
    if (!w) return `<button class="slot none" style="--c:${c}" disabled aria-label="${TYPE[t].name}: empty">${glyph(t)}</button>`;
    return `<button class="slot ${run.active === t ? 'on' : ''}" style="--c:${c}" data-t="${t}" aria-label="${TYPE[t].name}: ${G.weaponName(w)}, ${G.shownPower(w)} power">${wimg(w)}${num(G.shownPower(w))}</button>`;
  }).join('');
  $('bag').innerHTML = run.bag.map((s, i) => {
    if (!s) return '<button class="it none" disabled aria-label="Empty bag slot"></button>';
    const d = ITEMS[s.id], sub = d.heal ? `Heal ${G.healFor(run, s.id)}` : d.desc;
    return `<button class="it${aim?.i === i ? ' aim' : ''}" data-i="${i}" ${G.canUseItem(run, i) ? '' : 'disabled'} aria-label="${d.name}, ${s.n}. ${sub}">${img(S.item(s.id))}<span><strong>${d.name}</strong><small>${sub}</small></span>${s.n > 1 ? num(s.n, 'n') : ''}</button>`;
  }).join('');
  const f = run.foes.filter(f => f.awake && G.visible(run, f.x, f.y)).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
  const tag = (t, res) => (t ? `<span class="ty${res ? ' res' : ''}" style="--c:${TYPE[t].color}">${glyph(t)}${res ? 'Resists' : 'Weak to'} ${TYPE[t].name}</span>` : '');
  const marked = f => {
    const n = f.mark < MARK.max ? 'Marked' : 'Marked twice';
    const hit = G.DIRS.map(d => G.plan(run, ...d)).find(p => p?.foes[0] === f);
    return hit?.leap ? `${n}. Swipe at it to leap in` : Math.abs(f.x - h.x) + Math.abs(f.y - h.y) === 1 ? `${n}. Strike ${f.mark < MARK.max ? 'for more damage' : 'to finish it'}` : `${n}. Leap in from ${MARK.leap} tiles`;
  };
  $('foe').innerHTML = f ? `<strong>${f.elite ? 'Elite ' : ''}${FOES[f.k].name}</strong>${num(f.hp)}<div class="bar"><b style="transform:scaleX(${f.hp / f.mhp})"></b></div>${tag(f.weak)}${tag(f.res, true)}${f.mark ? `<span class="mk">${img(S.item('target'))}${marked(f)}</span>` : ''}` : '';
}
// Aiming a thrown item: the first tap on it suggests a spot, the second throws.
let aim = null;
function setAim(a) {
  aim = a; view.setAim(a);
  $('hint').hidden = !a; if (a) { $('toast').classList.remove('on'); $('hint').innerHTML = `<span>${a.at ? `Tap ${ITEMS[a.id].name} again, or pick a tile` : 'Pick a tile'}</span>`; }
}
function useItem(i) {
  const s = run?.bag[i]; if (!s || !$('sheet').hidden || busy) return;
  stopWalk();
  if (!ITEMS[s.id].aim) { setAim(null); return void doAct({ t: 'item', i }); }
  if (aim?.i === i) { const at = aim.at; if (at) { setAim(null); doAct({ t: 'item', i, ...at }); } else { setAim(null); hud(); } return; }
  play('tap'); setAim({ i, id: s.id, at: G.bestAim(run, s.id) }); hud();
}
function useSkill(n = 0) {
  if (!run || !$('sheet').hidden || busy || (n && !G.hasSecond(run))) return;
  const sk = G.skillOf(run, n), need = G.skillNeed(run, n), left = need - G.chargeOf(run, n); stopWalk();
  if (G.canSkill(run, n)) return void doAct({ t: 'skill', n });
  play('tap'); toast(`<b>${sk.name}</b>${left > 0 ? `Charges as you fight: ${need - left} of ${need}` : 'No foe in reach'}`);
}
// Feats are cheered as soon as nothing covers the board.
let cheers = [];
const cheer = () => { if (!cheers.length || !$('sheet').hidden || $('game').hidden) return; const f = cheers.shift(); play('feat'); toast(`<b>${f.name}</b>Feat done: +${f.stones} moonstones${f.power ? `, and ${POWERS[f.power].name} joins the altars` : ''}`, 3200); };
let busy = false; // short pause so the last blow is seen before a sheet covers it
function doAct(a) {
  if (!run || busy || $('game').hidden || !$('sheet').hidden || run.phase !== 'play' || run.queue.length) return false;
  if (aim) setAim(null);
  const ev = G.act(run, a);
  G.bankStones(profile, run); cheers.push(...G.claimFeats(profile, run));
  view.events(ev); hud(); save();
  const gone = ev.find(e => e.e === 'petdown'); if (gone) toast(`<b>${COMPANIONS[gone.k].name} died</b>Look for another cage`); else if (!run.queue.length) cheer();
  if (run.queue.length || run.phase !== 'play') { stopWalk(); busy = true; setTimeout(() => { busy = false; next(); }, run.phase === 'dead' || run.phase === 'won' ? 900 : 380); }
  return ev;
}
// Shows whatever the run is waiting on.
function next() {
  if (!run || $('game').hidden) return;
  if (run.phase === 'dead' || run.phase === 'won') return over();
  if (run.queue.length) return { loot, level, swap, friend, power }[run.queue[0].kind]();
  if (run.phase === 'camp') return camp();
  closeSheet(); hud(); cheer();
}
const after = () => { save(); hud(); next(); };
const opt = (a, pic, name, desc, more = '', v = '', off = false) => `<button class="opt${off ? ' off' : ''}" data-a="${a}" data-v="${v}" ${off ? 'disabled' : ''}>${pic}<span class="tx"><strong>${name}</strong><small>${desc}</small></span>${more}</button>`;
function level() {
  const q = run.queue[0];
  sheet(`<div class="ttl"><h2>${q.shrine ? 'A quiet shrine' : `Level ${run.hero.lvl}`}</h2><p>Choose one for the rest of this run.</p></div><div class="opts">` +
    q.opts.map((id, i) => opt(i, icon(id), BOONS[id].name, BOONS[id].desc, run.boons[id] ? `<small>Have ${run.boons[id]}</small>` : BOONS[id].cls || BOONS[id].skill ? face(run.cls, 'own') : '')).join('') + '</div>' + others(),
  a => { if (a === 'roll') return G.reroll(run) && (save(), level()); G.choose(run, +a); play('level'); after(); });
}
const others = () => (run.omens > 0 ? `<button class="quiet" data-a="roll">Show me others <small>${run.omens} left this run</small></button>` : '');
function power() {
  const q = run.queue[0];
  sheet(`<div class="ttl"><h2>Claim a power</h2><p>It stays with you for the whole run.</p></div><div class="opts">${q.opts.map((id, i) => `<button class="opt pow" data-a="${i}"><i>${img(S.item(POWERS[id].icon))}</i><span class="tx"><strong>${POWERS[id].name}</strong><small>${POWERS[id].desc}</small></span></button>`).join('')}</div>${others()}`,
    a => { if (a === 'roll') return G.reroll(run) && (save(), power()); const id = q.opts[+a]; G.choose(run, +a); play('level'); after(); if ($('sheet').hidden) toast(`<b>${POWERS[id].name}</b>${run.powers.length === 1 ? 'Your first power' : `${run.powers.length} powers`}`); });
}
const versus = (w, old) => { const d = old ? G.shownPower(w) - G.shownPower(old) : 0; return d ? num((d > 0 ? '+' : '') + d, d > 0 ? 'up' : 'dn') : ''; };
function loot() {
  const w = run.queue[0].weapon, old = run.slots[w.type], T = TYPE[w.type];
  sheet(`<div class="prize">${wimg(w)}<h2 style="color:${RARITY[w.rar].color}">${G.weaponName(w)}</h2><span class="ty" style="--c:${T.color}">${glyph(w.type)}${RARITY[w.rar].name} ${T.name}</span>
      <div class="num">${G.shownPower(w)} power ${versus(w, old)}</div><p>${[T.perk, ...G.weaponTraits(w)].join('. ')}.</p></div>
    ${old ? `<div class="mine">${wimg(old)}<span class="tx"><small>Replaces</small><strong>${G.weaponName(old)}</strong>${G.weaponTraits(old).length ? `<small>${G.weaponTraits(old).join('. ')}</small>` : ''}</span>${num(G.shownPower(old))}</div>` : ''}
    <div class="row"><button data-a="1">Sell ${coin(G.salvage(w))}</button><button class="main" data-a="0">Equip</button></div>`,
  a => { G.choose(run, +a); play('forge'); after(); });
}
function swap() {
  const q = run.queue[0], p = run.props.find(p => p.x === q.x && p.y === q.y), d = ITEMS[p.id], n = s => (s.n > 1 ? ` ×${s.n}` : '');
  sheet(`<div class="prize">${img(S.item(p.id))}<h2>${d.name}${n(p)}</h2><p>${d.more || d.desc + '.'}</p></div><h3>Your bag is full. Swap it for:</h3><div class="tiles three">` +
    run.bag.map((s, i) => `<button class="tile" data-a="${i}">${img(S.item(s.id), 'ic')}<strong>${ITEMS[s.id].name}${n(s)}</strong></button>`).join('') + `</div><button class="main" data-a="3">Leave it</button>`,
  a => { G.choose(run, +a); after(); });
}
const petLine = p => { const s = G.petStats(run, p); return `Level ${s.lvl}. ${s.mhp} health, ${Math.round(s.dmg * 2)} power`; };
function friend() {
  const q = run.queue[0], d = COMPANIONS[q.k], old = run.pet;
  sheet(`<div class="prize">${img(petSprite(q.k))}<h2>${d.name}</h2><span class="ty" style="--c:${TYPE[d.type].color}">${glyph(d.type)}${TYPE[d.type].name} companion</span><p>${d.role}.</p><p>${petLine({ k: q.k, lvl: run.floor, extra: 0 })}</p><p>Tap its picture next to your health to switch between attack and defend. If it dies, it is gone for good.</p></div>
    ${old ? `<div class="mine">${img(petSprite(old.k))}<span class="tx"><small>Would replace</small><strong>${COMPANIONS[old.k].name}</strong><small>${petLine(old)}</small></span></div><div class="row even"><button data-a="1">Keep ${COMPANIONS[old.k].name.split(' ')[1]}</button><button class="main" data-a="0">Swap</button></div>` : '<button class="main" data-a="0">Set out together</button>'}`,
  a => { G.choose(run, +a); if (a === '0') { play('friend'); view.setRun(run); } after(); });
}
function gear() {
  if (!run || !$('sheet').hidden || busy) return;
  stopWalk(); setAim(null);
  sheet(`<div class="ttl"><h2>Your gear</h2><p>You strike with whichever weapon suits the foe best.</p></div><div class="sec">${arms()}</div><button class="main" data-a="ok">Close</button>`, () => { closeSheet(); hud(); });
}
const arms = () => `<div class="mine">${face(run.cls)}<span class="tx"><strong>${G.hero(run).name}</strong><small>${G.hero(run).perk}. ${G.hero(run).skill.name}: ${G.hero(run).skill.desc.replace(/^./, c => c.toLowerCase())}.${G.hasSecond(run) ? ` ${G.hero(run).second.name}: ${G.hero(run).second.desc.replace(/^./, c => c.toLowerCase())}.` : ''}</small></span></div>` + run.powers.map(k => `<div class="mine pw">${img(S.item(POWERS[k].icon))}<span class="tx"><strong>${POWERS[k].name}</strong><small>${POWERS[k].desc}</small></span></div>`).join('') + (run.pet ? `<div class="mine">${img(petSprite(run.pet.k))}<span class="tx"><strong>${COMPANIONS[run.pet.k].name}</strong><small>${COMPANIONS[run.pet.k].role}. ${petLine(run.pet)}</small></span></div>` : '') + TYPES.filter(t => run.slots[t]).map(t => { const w = run.slots[t]; return `<div class="mine">${wimg(w)}<span class="tx"><strong>${G.weaponName(w)}</strong><small>${[TYPE[t].perk, ...G.weaponTraits(w)].join('. ')}</small></span>${num(G.shownPower(w))}</div>`; }).join('');
function camp() {
  const c = run.camp, h = run.hero, w = c.offer, poor = n => run.gold < n, top = document.querySelector('#sheet .card')?.scrollTop || 0;
  const forge = t => {
    const s = run.slots[t]; if (!s) return `<div class="tile none">${TYPE[t].name}<br>empty</div>`;
    const k = G.forgeCost(s);
    return `<button class="tile${poor(k) ? ' off' : ''}" data-a="forge" data-v="${t}" ${poor(k) ? 'disabled' : ''} aria-label="Forge ${G.weaponName(s)}">${wimg(s, 'ic')}<span class="num">${G.shownPower(s)} <em>+${G.shownPower({ ...s, plus: s.plus + 1 }) - G.shownPower(s)}</em></span>${coin(k)}</button>`;
  };
  const pup = () => { if (!run.pet) return ''; const k = G.trainPetCost(run); return `<button class="tile${poor(k) ? ' off' : ''}" data-a="pet" ${poor(k) ? 'disabled' : ''} aria-label="Train ${COMPANIONS[run.pet.k].name}">${img(petSprite(run.pet.k), 'ic')}<span class="num">Lv ${G.petStats(run).lvl}</span>${coin(k)}</button>`; };
  const train = id => { const k = G.trainCost(run); return `<button class="tile wide${poor(k) ? ' off' : ''}" data-a="train" data-v="${id}" ${poor(k) ? 'disabled' : ''}><span class="hd">${icon(id)}<strong>${BOONS[id].name}</strong></span><small>${BOONS[id].desc}</small>${coin(k)}</button>`; };
  const mk = G.mealCost(run), full = h.hp >= h.mhp;
  const ware = (a, v, pic, name, desc, k, no) => `<button class="tile${no ? ' off' : ''}" data-a="${a}" data-v="${v}" ${no ? 'disabled' : ''}>${pic}<strong>${name}</strong><small>${desc}</small>${coin(k)}</button>`;
  const meal = ware('meal', '', icon('feast'), 'Hot meal', full ? 'Health is full' : `Heal ${Math.min(h.mhp - h.hp, Math.ceil(h.mhp * 0.35))} now`, mk, full || poor(mk));
  const good = (id, i) => { if (!id) return '<div class="tile none">Sold</div>'; const k = G.goodCost(run, id), room = G.hasRoom(run, id); return ware('good', i, img(S.item(id), 'ic'), ITEMS[id].name, room ? (ITEMS[id].heal ? `Heal ${G.healFor(run, id)}` : ITEMS[id].desc) : 'Bag is full', k, !room || poor(k)); };
  sheet(`<div class="head"><div class="ttl"><h2>Camp</h2><p>Floor ${run.floor} cleared. Health ${h.hp} of ${h.mhp}</p></div>${coin(run.gold)}</div>
    <div class="sec"><h3>${run.pet ? 'Forge weapons, train your companion' : 'Forge weapons'}</h3><div class="tiles${run.pet ? ' five' : ''}">${TYPES.map(forge).join('')}${pup()}</div></div>
    ${c.train.length ? `<div class="sec"><h3>Train</h3><div class="tiles two">${c.train.map(train).join('')}</div></div>` : ''}
    <div class="sec"><h3>Trader</h3><div class="opts">${w ? opt('buy', wimg(w), G.weaponName(w), [`${G.shownPower(w)} power ${TYPE[w.type].name}`, run.slots[w.type] ? `yours has ${G.shownPower(run.slots[w.type])}` : 'fills an empty slot'].join(', ') + G.weaponTraits(w).map(t => '. ' + t).join(''), coin(c.offerCost), '', poor(c.offerCost)) : ''}
</div><div class="tiles three">${meal}${c.goods.map(good).join('')}</div></div>
    ${c.paths ? `<div class="paths stick"><h3>Choose your path to floor ${run.floor + 1}</h3><div class="row even">${c.paths.map((k, i) => `<button class="main" data-a="leave" data-v="${i}">${img(S.item(TWISTS[k].icon))}<strong>${TWISTS[k].name}</strong><small>${TWISTS[k].desc}</small></button>`).join('')}</div></div>`
      : `<button class="main stick" data-a="leave">${G.isBossFloor({ floor: run.floor + 1 }) ? `Face ${FOES[G.biome({ floor: run.floor + 1 }).boss].name.replace(/^The/, 'the')}` : `Descend to floor ${run.floor + 1}`}</button>`}`,
  (a, v) => {
    if (!G.campDo(run, a, v)) return;
    if (a === 'leave') { play('stairs'); save(); view.setRun(run); closeSheet(); hud(); announce(); return; }
    play(a === 'meal' ? 'heal' : 'forge'); save(); hud(); camp();
  });
  document.querySelector('#sheet .card').scrollTop = top;
}
function over() {
  const won = run.phase === 'won', firstBest = run.floor > profile.best, k = run.killer, shut = Object.keys(CLASSES).filter(id => !G.unlocked(profile, id));
  const m0 = G.mastery(profile, run.cls), p0 = profile.mastery[run.cls] || 0; G.bank(profile, run); G.claimFeats(profile, run); cheers = [];
  const m = G.mastery(profile, run.cls), gained = (profile.mastery[run.cls] || 0) - p0, gift = Object.keys(MASTERY.gifts).filter(k => k > m0.lvl && k <= m.lvl).map(k => MASTERY.gifts[k]);
  const fresh = shut.filter(id => G.unlocked(profile, id)); save(); hud();
  const afford = canAfford();
  const by = !k ? 'Run ended' : `Slain by ${/^The /.test(k) ? k.replace('The', 'the') : k === 'Tidemaw' ? k : (/^[AEIOU]/.test(k) ? 'an ' : 'a ') + k}`;
  sheet(`<div class="prize"><h2>${won ? 'The Hollow is broken' : by}</h2><p>${won ? `All ${FLOORS} floors cleared. Depth ${run.tier + 2} is open: tougher foes, more moonstones. Or take the stairs and see how far this run can go.` : firstBest ? 'Your deepest run yet.' : `Your best is floor ${profile.best}.`}</p>${moon('+' + run.stones)}</div>
    <div class="sum"><div><b>${run.floor}</b>floor</div><div><b>${run.kills}</b>kills</div><div><b>${run.hero.lvl}</b>level</div></div>
    ${fresh.map(id => `<div class="fresh" style="--c:${CLASSES[id].color}">${face(id)}<span class="tx"><small>New hero unlocked</small><strong>${CLASSES[id].name}</strong></span></div>`).join('')}
    <div class="fresh" style="--c:${G.hero(run).color}">${face(run.cls)}<div class="ms"><strong>${G.hero(run).name} mastery ${m.lvl}</strong><div class="bar"><b style="transform:scaleX(${m.need ? m.have / m.need : 1})"></b></div><small>${gift.length ? `New: ${gift.join(', and ')}` : m.lvl > m0.lvl ? 'Level up: more health and damage' : gained ? `+${gained} points from this run` : masteryNote(m.lvl)}</small></div></div>
    ${run.feats?.length ? `<div class="fresh" style="--c:#b79af0">${img(S.item('trophy'))}<span class="tx"><small>${run.feats.length > 1 ? 'Feats' : 'Feat'} done this run</small><strong>${run.feats.map(id => FEATS.find(f => f.id === id).name).join(', ')}</strong></span></div>` : ''}
    ${won ? '<button class="main" data-a="deep">Go deeper</button>' : ''}<button class="${afford && !won ? 'main' : 'quiet'}" data-a="s">Upgrades ${afford ? `<small>${profile.stones} moonstones to spend</small>` : ''}</button><div class="row even"><button data-a="t">Main menu</button><button class="${afford || won ? '' : 'main'}" data-a="n">Run again</button></div>`,
  a => { if (a === 'deep') { G.descend(run); save(); view.setRun(run); closeSheet(); hud(); return toast('<b>Go deeper</b>The stairs lead on, for as long as you last', 3000); } if (won) tierPick = profile.tier; run = null; save(); a === 's' ? sanctum(title) : (title(), a === 'n' && begin()); });
}
let sure = false;
const back = () => { resume(true); pause(); };
function pause() {
  if (!run || !$('sheet').hidden || busy) return;
  stopWalk(); setAim(null); sure = false; draw();
  function draw() {
    const st = G.stats(run);
    sheet(`<div class="ttl"><h2>Paused</h2><p>Your run is saved. Close the game any time.</p></div>
      <div class="sum"><div><b>+${Math.round((st.might - 1) * 100)}%</b>damage</div><div><b>${Math.round(st.crit * 100)}%</b>crit</div><div><b>${st.guard}</b>guard</div><div><b>${Math.round(st.dodge * 100)}%</b>dodge</div><div><b>${G.flowMax(run)}</b>flow per Surge</div><div><b>${run.kills}</b>kills</div></div>
      <div class="sec">${arms()}</div>
      <div class="row even"><button data-a="up">Upgrades ${moon(profile.stones)}</button><button data-a="opt">Options</button><button data-a="menu">Main menu</button><button data-a="quit">${sure ? 'Tap again to end' : 'End this run'}</button></div>
      <button class="main stick" data-a="back">Keep going</button>`,
    a => {
      if (a === 'back') closeSheet();
      if (a === 'up') sanctum(back);
      if (a === 'opt') options(back);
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
    const hp = run.hero.hp, ev = doAct({ t: 'move', dx: s[0], dy: s[1], walk: true });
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
  if (aim) { const { i, id } = aim; setAim(null); hud(); if (G.canAim(run, id, c.x, c.y)) doAct({ t: 'item', i, ...c }); return; }
  if (!dx && !dy) return void doAct({ t: 'wait' });
  const dir = [Math.sign(dx), Math.sign(dy)], foe = G.foeAt(run, c.x, c.y), p = !dx || !dy ? G.plan(run, ...dir) : null;
  if ((foe && p?.foes.includes(foe)) || (G.barrelAt(run, c.x, c.y) && (p?.kick ? Math.abs(dx + dy) === 1 : p?.barrel?.x === c.x && p.barrel.y === c.y))) return void doAct({ t: 'move', dx: dir[0], dy: dir[1] });
  walkTo(c.x, c.y);
});
stage.addEventListener('pointercancel', () => { touch = null; });
$('slots').addEventListener('click', e => { if (e.target.closest('[data-t]')) { play('tap'); gear(); } });
$('skills').addEventListener('click', e => { const b = e.target.closest('button'); if (b) useSkill(+b.dataset.n); });
$('bag').addEventListener('click', e => { const i = e.target.closest('[data-i]')?.dataset.i; if (i) useItem(+i); });
function flipStance() { // costs no turn
  if (!run?.pet || !$('sheet').hidden || busy) return;
  run.stance = run.stance === 'attack' ? 'defend' : 'attack';
  play('tap'); view.events([{ e: 'stance', text: STANCES[run.stance].name }]); hud(); save();
}
$('pal').addEventListener('click', flipStance);
$('pause').addEventListener('click', () => { play('tap'); pause(); });
const KEYS = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
addEventListener('keydown', e => {
  unlock(); if ($('game').hidden || !$('sheet').hidden) return;
  const k = KEYS[e.key]; stopWalk();
  if (k) { e.preventDefault(); doAct({ t: 'move', dx: k[0], dy: k[1] }); }
  else if (+e.key >= 1 && +e.key <= BAG.slots) useItem(+e.key - 1);
  else if (e.key === 'c') flipStance();
  else if (e.key === 'f') useSkill();
  else if (e.key === 'g') useSkill(1);
  else if (e.key === ' ') { e.preventDefault(); doAct({ t: 'wait' }); }
  else if (e.key === 'Escape') { if (aim) { setAim(null); hud(); } else pause(); }
});
for (const n of ['pointerdown', 'touchend', 'click']) addEventListener(n, unlock, { capture: true, passive: true });
for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
addEventListener('resize', () => { if (!$('title').hidden) poster(); });

// ---------- start ----------
load();
// the game was closed on the death screen: keep what that run earned
if (run) { if (playing()) { G.bankStones(profile, run); run.mode = mode; } else { G.bank(profile, run); run = null; } save(); }
hot?.snapshot?.(pack);
// An update waits for a good moment: the main menu, or coming back to the app before touching anything.
let touched = true;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') touched = false; });
for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { touched = true; }, true);
const mark = v => { try { if (v) sessionStorage.setItem(KEY, v); else { const o = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); return o; } } catch { /* no session storage */ } return null; };
const switchOver = keepCurrent(() => {
  if (!$('sheet').hidden && $('game').hidden) return false;
  if ($('title').hidden && touched) return false;
  save(); if (!$('game').hidden) mark('playing'); // go straight back into the run after the reload
  return true;
});
const again = mark() === 'playing' && playing();
again ? resume(true) : title();
if (seen < RELEASE && $('sheet').hidden) { const since = seen; seen = RELEASE; save(); news(since, () => { closeSheet(); if (again) next(); }); }
document.fonts?.ready.then(() => { if (!$('title').hidden) poster(); });
navigator.storage?.persist?.().catch(() => {});
