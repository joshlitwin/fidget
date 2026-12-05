// Progression: you start with the Classic spinner on the Desk mat and no effects, and unlock the
// rest by spinning. Basics unlock at milestones of total spins; advanced skins need feats, and each
// feat only opens up once you've spun enough. Every scene also has its own elements that appear as
// you spin while on that scene. All numbers are spins (revolutions at the displayed rpm).
// Combos (js/combos.js) are found by playing; their riddles are listed from the start.
// Saved in localStorage 'fidget.progress'. In #debug: fidget.progress.add(n), .unlockAll().
import { COMBOS } from './combos.js';

/* ---------- the path (tune here) ---------- */
// Milestones on total spins, in order. kind: skin | scene | effect.
export const MILESTONES = [
  { kind: 'scene', id: 'desk', at: 500 },
  { kind: 'effect', id: 'sparks', at: 1500 },
  { kind: 'skin', id: 'frost', at: 3000 },
  { kind: 'skin', id: 'glow', at: 4000 },
  { kind: 'scene', id: 'koi', at: 5000 },
  { kind: 'skin', id: 'bonsai', at: 7500 },
  { kind: 'scene', id: 'trails', at: 10000 },
  { kind: 'skin', id: 'compass', at: 12000 },
  { kind: 'effect', id: 'gear', at: 14000 },
  { kind: 'scene', id: 'space', at: 20000 },
  { kind: 'mode', id: 'duet', at: 28000 },
];

const REDLINE = 1700, BACKSPIN = 800, STEADY = [1000, 120, 10], SPINDOWN = 12, TRIPLE = [3, 60], SWITCHBACK = [1000, 10];
// Feats unlock skins. `from` is the total spins before the feat is available at all.
export const FEATS = [
  { id: 'redline', skin: 'molten', from: 1500, name: 'Redline', hint: () => `Reach ${REDLINE.toLocaleString()} rpm` },
  { id: 'backspin', skin: 'newton', from: 3000, name: 'Backspin', hint: () => `Spin it counterclockwise past ${BACKSPIN} rpm` },
  { id: 'steady', skin: 'zoetrope', from: 5000, name: 'Steady hand', hint: () => `Hold ${STEADY[0].toLocaleString()} rpm for ${STEADY[2]} s${best('steady')}` },
  { id: 'spindown', skin: 'watch', from: 7500, name: 'Long spin-down', hint: () => `One flick that spins for ${SPINDOWN} s${best('spindown')}` },
  { id: 'triple', skin: 'kintsugi', from: 10000, name: 'Triple redline', hint: () => `Hit redline ${TRIPLE[0]} times within ${TRIPLE[1]} s${st.best.triple ? ` (best ${st.best.triple})` : ''}` },
  { id: 'switchback', skin: 'geode', from: 12000, name: 'Switchback', hint: () => `Pass ${SWITCHBACK[0].toLocaleString()} rpm one way, then the other way, within ${SWITCHBACK[1]} s` },
];

// Scene elements, unlocked by spins done while on that scene. Scenes ask has(id).
export const SCENE_STEPS = {
  mat: [],
  desk: [{ id: 'mug', at: 150, name: 'a coffee mug' }, { id: 'papers', at: 500, name: 'some papers' }, { id: 'pencil', at: 1000, name: 'a pencil' }, { id: 'lamp', at: 1800, name: 'the desk lamp' }, { id: 'cat', at: 3000, name: 'the cat' }],
  koi: [{ id: 'pads', at: 200, name: 'lily pads' }, { id: 'koi3', at: 600, name: 'two more koi' }, { id: 'lotus', at: 1200, name: 'a lotus' }, { id: 'koi6', at: 2000, name: 'three more koi' }, { id: 'frog', at: 3200, name: 'a frog' }],
  trails: [{ id: 'hills', at: 200, name: 'the hills' }, { id: 'meteors', at: 700, name: 'meteors' }, { id: 'tent', at: 1500, name: 'a campsite' }, { id: 'aurora', at: 2800, name: 'the aurora' }],
  space: [{ id: 'planet', at: 150, name: 'the planet' }, { id: 'crew1', at: 500, name: 'an astronaut' }, { id: 'crew3', at: 1100, name: 'two more astronauts' }, { id: 'satellite', at: 2000, name: 'a satellite' }, { id: 'crew5', at: 3000, name: 'two more astronauts' }, { id: 'moon', at: 4500, name: 'the moon' }],
};

/* ---------- state ---------- */
const KEY = 'fidget.progress';
const fresh = () => ({ spins: 0, scene: {}, done: {}, combos: {}, best: { steady: 0, spindown: 0, triple: 0 } });
const st = (() => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o ? Object.assign(fresh(), o, { best: Object.assign(fresh().best, o.best) }) : fresh(); } catch (e) { return fresh(); } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
const best = k => (st.best[k] >= 1 ? ` (best ${Math.floor(st.best[k])} s)` : '');
const n = x => Math.floor(x).toLocaleString();

export const spins = () => st.spins;
export const sceneSpins = id => st.scene[id] || 0;
export const has = (sceneId, el) => { const step = (SCENE_STEPS[sceneId] || []).find(s => s.id === el); return !!step && sceneSpins(sceneId) >= step.at; };

/* ---------- locks on picker items ---------- */
let lists = {};
function lockText(kind, id) {
  const m = MILESTONES.find(x => x.kind === kind && x.id === id);
  if (m) return st.spins >= m.at ? '' : `Spin ${n(m.at)} times (${n(st.spins)} so far)`;
  const f = kind === 'skin' && FEATS.find(x => x.skin === id);
  if (f) { if (st.done[f.id]) return ''; return st.spins < f.from ? `Opens at ${n(f.from)} spins` : `${f.name}: ${f.hint()}`; }
  return '';
}
/** Puts a `locked` getter on every skin, scene and effect: a hint while locked, '' once unlocked. */
export function attach(skins, scenes, effects, modes = []) {
  lists = { skin: skins, scene: scenes, effect: effects, mode: modes };
  for (const [kind, list] of Object.entries(lists)) for (const it of list) Object.defineProperty(it, 'locked', { configurable: true, get: () => lockText(kind, it.id) });
}
const nameOf = (kind, id) => (lists[kind] || []).find(x => x.id === id)?.name || id;

/* ---------- the next thing to aim for (shown under the rpm) ---------- */
export function next(sceneId) {
  const m = MILESTONES.find(x => st.spins < x.at);
  const s = (SCENE_STEPS[sceneId] || []).find(x => sceneSpins(sceneId) < x.at);
  const out = [];
  const prevAt = (list, x, val) => list.filter(y => y.at <= val && y !== x).reduce((a, y) => Math.max(a, y.at), 0);
  if (m) { const p = prevAt(MILESTONES, m, st.spins); out.push({ label: `${nameOf(m.kind, m.id)}`, left: m.at - st.spins, frac: (st.spins - p) / (m.at - p) }); }
  if (s) { const v = sceneSpins(sceneId), p = prevAt(SCENE_STEPS[sceneId], s, v); out.push({ label: `${s.name} here`, left: s.at - v, frac: (v - p) / (s.at - p) }); }
  return out.sort((a, b) => a.left - b.left)[0] || null;
}

/* ---------- the full list, for the Progress sheet ---------- */
export function all(sceneNames) {
  const rows = [];
  rows.push({ head: `Unlocked by spinning · ${n(st.spins)} spins` });
  for (const m of MILESTONES) rows.push({ name: nameOf(m.kind, m.id) + (m.kind === 'mode' ? ' (instrument mode)' : ''), kind: m.kind, done: st.spins >= m.at, note: st.spins >= m.at ? '' : `${n(m.at)} spins` });
  rows.push({ head: 'Feats' });
  for (const f of FEATS) rows.push({ name: `${f.name} → ${nameOf('skin', f.skin)}`, kind: 'skin', done: !!st.done[f.id], note: st.done[f.id] ? '' : st.spins < f.from ? `opens at ${n(f.from)} spins` : f.hint() });
  rows.push({ head: `Combos · ${COMBOS.filter(c => st.combos[c.id]).length} of ${COMBOS.length} found` });
  for (const c of COMBOS) rows.push(st.combos[c.id] ? { name: c.name, kind: 'combo', done: true, note: `${nameOf('skin', c.skin)} on ${sceneNames[c.scene] || c.scene}` } : { name: `“${c.clue}”`, kind: 'combo', done: false, note: '' });
  for (const [id, steps] of Object.entries(SCENE_STEPS)) {
    if (!steps.length) continue;
    rows.push({ head: `${sceneNames[id] || id} · ${n(sceneSpins(id))} spins here` });
    for (const s of steps) rows.push({ name: s.name[0].toUpperCase() + s.name.slice(1), kind: 'scene', done: sceneSpins(id) >= s.at, note: sceneSpins(id) >= s.at ? '' : `${n(s.at)} spins here` });
  }
  return rows;
}
/** A combo happened (called by the scene or skin that does it). */
export function found(id) {
  if (st.combos[id]) return; const c = COMBOS.find(x => x.id === id); if (!c) return;
  st.combos[id] = true; save(); toast(`Combo found: ${c.name}`);
}
export const isFound = id => !!st.combos[id];

/* ---------- unlock banners ---------- */
const queue = []; let toastT = 0;
function toast(msg) { queue.push(msg); }
function pumpToast(dt) {
  const el = document.getElementById('toast');
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) el.classList.remove('on'); return; }
  if (toastT > -0.35) { toastT -= dt; return; }
  if (queue.length) { el.textContent = queue.shift(); el.classList.add('on'); toastT = 3; }
}

/* ---------- feats and counting ---------- */
let steadyT = 0, steadyGap = 0, wasTouching = false, flick = -1, saveT = 0, redlines = [], over = false, lastFast = { dir: 0, t: 0 };
function complete(id) {
  if (st.done[id]) return; st.done[id] = true; save();
  const f = FEATS.find(x => x.id === id); toast(`${f.name}! Unlocked the ${nameOf('skin', f.skin)} skin`);
}
/** Called every frame. om in rad/s, K converts to displayed rpm. */
export function update({ rpm, om, K, dt, touching, scene }) {
  const rev = Math.abs(om) * K / 60 * dt, before = st.spins, beforeHere = sceneSpins(scene);
  st.spins += rev; st.scene[scene] = beforeHere + rev;
  for (const m of MILESTONES) if (before < m.at && st.spins >= m.at) toast(m.kind === 'mode' ? `Unlocked: ${nameOf(m.kind, m.id)} mode (button at the top)` : `Unlocked: ${nameOf(m.kind, m.id)} (${m.kind === 'effect' ? 'Effects' : m.kind === 'scene' ? 'Scene' : 'Skin'})`);
  for (const s of SCENE_STEPS[scene] || []) if (beforeHere < s.at && st.scene[scene] >= s.at) toast(`New here: ${s.name}`);

  const open = id => st.spins >= FEATS.find(f => f.id === id).from;
  if (open('redline') && rpm >= REDLINE) complete('redline');
  if (open('backspin') && om < 0 && rpm >= BACKSPIN) complete('backspin');
  if (open('steady')) {
    if (Math.abs(rpm - STEADY[0]) <= STEADY[1]) { steadyT += dt; steadyGap = 0; st.best.steady = Math.max(st.best.steady, steadyT); if (steadyT >= STEADY[2]) complete('steady'); }
    else if ((steadyGap += dt) > 0.4) steadyT = 0; // brief slips while re-flicking don't reset it
  }
  if (open('spindown')) {
    if (touching) flick = -1; else if (wasTouching && rpm > 300) flick = 0;
    if (flick >= 0) { if (rpm > 30) { flick += dt; st.best.spindown = Math.max(st.best.spindown, flick); if (flick >= SPINDOWN) complete('spindown'); } else flick = -1; }
  }
  if (open('triple')) {
    const t = performance.now() / 1000;
    if (rpm >= REDLINE && !over) { over = true; redlines.push(t); }
    if (rpm < REDLINE - 300) over = false;
    redlines = redlines.filter(x => t - x <= TRIPLE[1]);
    st.best.triple = Math.max(st.best.triple, redlines.length);
    if (redlines.length >= TRIPLE[0]) complete('triple');
  }
  if (open('switchback') && rpm >= SWITCHBACK[0]) {
    const t = performance.now() / 1000, dir = Math.sign(om);
    if (lastFast.dir && dir !== lastFast.dir && t - lastFast.t <= SWITCHBACK[1]) complete('switchback');
    lastFast = { dir, t };
  }
  wasTouching = touching;
  pumpToast(dt);
  saveT += dt; if (saveT > 3) { saveT = 0; save(); }
}
addEventListener('pagehide', save);

/* ---------- testing (#debug) ---------- */
export function add(x, scene) { st.spins += x; if (scene) st.scene[scene] = sceneSpins(scene) + x; save(); }
export function unlockAll() { st.spins = 1e6; for (const id of Object.keys(SCENE_STEPS)) st.scene[id] = 1e6; for (const f of FEATS) st.done[f.id] = true; save(); }
export function reset() { Object.assign(st, fresh()); save(); }
export function forgetCombos() { st.combos = {}; save(); }
