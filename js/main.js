import SKINS from './skins/index.js';
import SCENES from './scenes/index.js';
import EFFECTS from './effects/index.js';
import * as sound from './sound.js';
import * as progress from './progress.js';
import { comboFor } from './combos.js';
import INSTRUMENT from './instrument.js';
import { TAU, clamp, PAIR_ANGLE, bodyPath } from './draw.js';

const $ = s => document.querySelector(s);
const cv = $('#c'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, U = 0, T = 0, saveT = 0, last = 0, shown = -1, odoT = 0, ctlSig = null, lastS = null;
const GAIN = 2.2;            // finger speed -> spin speed
const K = 28.65;             // rad/s -> displayed rpm (fidget apps run hot; this one shows 3x real)
const TIP = 0.035;           // metres from centre to a lobe tip on a real spinner, for the odometer
const FRICTION = 0.22;       // spin-down, proportional part (per second)
const FRICTION_FLOOR = 0.6;  // spin-down, constant part (rad/s per second)
const TAP_MOVE = 10, TAP_MS = 300; // a touch that moves less than this, this quickly, is a tap
const SHADOW_BLUR_AT = 60;   // rad/s where the cast shadow has fully blurred from the spinner's shape into a disc

// A is the main spinner. B only appears when an effect asks for a pair (Duet, Gear train).
const A = { a: 0, om: 0, x: 0, y: 0, R: 0 }, B = { a: 0, om: 0, x: 0, y: 0, R: 0 };

/* ---------- saved state ---------- */
const KEY = 'fidget.v1';
const st = Object.assign({ skin: 'classic', scene: 'mat', fx: [], sound: true, best: 0, odo: { total: 0, today: 0, day: '' }, mode: 'spin', duet: {} }, load());
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } }
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
if (st.odo.day !== dayKey()) { st.odo.day = dayKey(); st.odo.today = 0; }
st.fx = st.fx.filter(id => EFFECTS.some(e => e.id === id));
progress.attach(SKINS, SCENES, EFFECTS, [INSTRUMENT]);
st.duet = Object.assign(INSTRUMENT.cfg, st.duet); // the instrument's key, scale, backing and tempo, saved with the rest
const duet = () => st.mode === 'duet' && !INSTRUMENT.locked;
const skin = () => SKINS.find(s => s.id === st.skin && !s.locked) || SKINS[0];
const scene = () => SCENES.find(s => s.id === st.scene && !s.locked) || SCENES[0];
const active = () => (duet() ? [INSTRUMENT] : EFFECTS.filter(e => st.fx.includes(e.id) && !e.locked)); // Duet mode replaces the effects
const pairFx = () => active().find(e => e.pair);

/* ---------- layout ---------- */
function fit() {
  DPR = Math.min(devicePixelRatio || 1, 2.5); W = innerWidth; H = innerHeight;
  cv.width = (W * DPR) | 0; cv.height = (H * DPR) | 0;
  U = Math.min(W, H * 0.62); layout();
}
function layout() {
  const p = pairFx();
  A.R = U * 0.24; A.x = W / 2; A.y = H * (p ? 0.4 : 0.5);
  if (p?.layout) p.layout(A, B, W, H, U);
  else if (p) {
    B.R = A.R * 0.6;
    const d = (A.R + B.R) * 1.5 + (p.pair === 'gear' ? 0 : A.R * 0.15);
    B.x = A.x + d * Math.cos(PAIR_ANGLE); B.y = A.y + d * Math.sin(PAIR_ANGLE);
  }
}
addEventListener('resize', fit); fit();

/* ---------- input: swipe around a spinner to spin it (several fingers at once is fine) ---------- */
const drags = new Map();
function push(spn, t, dt) {
  const p = pairFx();
  if (p?.pair === 'gear' && spn === B) { spn = A; t = -t * B.R / A.R; }
  if (Math.sign(t) === Math.sign(spn.om) || Math.abs(spn.om) < 0.5) { if (Math.abs(t) > Math.abs(spn.om)) spn.om += (t - spn.om) * Math.min(1, dt * 12); }
  else spn.om += (t - spn.om) * Math.min(1, dt * 5);
}
cv.addEventListener('pointerdown', e => {
  sound.unlock();
  const x = e.clientX, y = e.clientY;
  const spn = pairFx() && Math.hypot(x - B.x, y - B.y) / B.R < Math.hypot(x - A.x, y - A.y) / A.R ? B : A;
  drags.set(e.pointerId, { spn, la: Math.atan2(y - spn.y, x - spn.x), lt: e.timeStamp, fw: 0, x0: x, y0: y, t0: e.timeStamp, moved: 0 });
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  const d = drags.get(e.pointerId); if (!d) return;
  const spn = d.spn, dx = e.clientX - spn.x, dy = e.clientY - spn.y, a = Math.atan2(dy, dx);
  d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x0, e.clientY - d.y0));
  let da = a - d.la; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
  const dt = Math.max(0.004, (e.timeStamp - d.lt) / 1000); d.la = a; d.lt = e.timeStamp;
  if (Math.hypot(dx, dy) < spn.R * 0.25) return;
  d.fw = d.fw * 0.4 + clamp(da / dt, -90, 90) * 0.6;
  push(spn, d.fw * GAIN, dt);
});
function up(e) {
  const d = drags.get(e.pointerId); if (!d) return;
  drags.delete(e.pointerId);
  if (e.type === 'pointerup' && d.moved < TAP_MOVE && e.timeStamp - d.t0 < TAP_MS && lastS)
    for (const fx of active()) if (fx.tap?.({ x: e.clientX, y: e.clientY }, lastS)) break;
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

/** Lets a scene or effect push the main spinner (the desk cat swats it). */
const nudge = d => { A.om += d; };

/* ---------- readouts ---------- */
const fmtM = m => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`);
const LADDER = [[100, 'football field', 'football fields'], [400, 'lap of a running track', 'laps of a running track'], [42195, 'marathon', 'marathons'], [40075000, 'trip around the equator', 'trips around the equator']];
function odoText() {
  const o = st.odo; let line = `Tips travelled ${fmtM(o.today)} today · ${fmtM(o.total)} all time`;
  const step = [...LADDER].reverse().find(([m]) => o.total >= m);
  if (step) { const n = o.total / step[0]; line += ` — about ${n < 10 ? n.toFixed(1) : Math.round(n)} ${n < 1.05 ? step[1] : step[2]}`; }
  return line;
}
function readouts(rpm, dt) {
  const r = Math.round(rpm / 10) * 10;
  if (r !== shown) { shown = r; $('#rpm').firstChild.nodeValue = r.toLocaleString(); }
  if (rpm > st.best) st.best = rpm;
  odoT += dt;
  if (odoT > 0.25) {
    odoT = 0; $('#best').textContent = `Best ${(Math.round(st.best / 10) * 10).toLocaleString()} rpm`;
    const nx = progress.next(scene().id), el = $('#next');
    el.hidden = !nx;
    if (nx) { $('#nextTxt').textContent = `Next: ${nx.label} · ${Math.ceil(nx.left).toLocaleString()} spins to go`; $('#nextBar').style.width = `${Math.min(100, nx.frac * 100).toFixed(1)}%`; }
    if (sheet.dataset.kind === 'progress' && !sheet.hidden) fillProgress();
    modeBtn.hidden = !!INSTRUMENT.locked;
    controls();
  }
}
/** Buttons an active effect wants right now (Oil the bearings, Save print...). */
function controls() {
  const list = active().flatMap(fx => fx.controls?.(lastS) || []), sig = list.map(c => c.label).join('|');
  if (sig === ctlSig) return; ctlSig = sig;
  const bar = $('#fxbar'); bar.innerHTML = '';
  for (const c of list) {
    if (c.note) { const n = document.createElement('span'); n.className = 'note'; n.textContent = c.label; bar.append(n); continue; }
    const b = document.createElement('button'); b.textContent = c.label; if (c.kind) b.className = c.kind; b.addEventListener('click', () => { sound.unlock(); c.run(); ctlSig = null; controls(); }); bar.append(b);
  }
}

/* ---------- picker sheet ---------- */
const sheet = $('#sheet');
const TITLES = { skin: 'Skins', scene: 'Scenes', fx: 'Effects', progress: 'Progress' };
function thumb(kind, it) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  if (kind === 'skin') { x.fillStyle = '#20242a'; x.fillRect(0, 0, 128, 128); x.translate(64, 64); it.draw(x, { R: 30, a: -0.4, om: 0, rpm: 0, dt: 0, t: 0, preview: true }); }
  else it.preview(x, 128, 128);
  return c;
}
function fillProgress() {
  const box = $('#plist'), names = Object.fromEntries(SCENES.map(s => [s.id, s.name]));
  box.innerHTML = '';
  const odo = document.createElement('p'); odo.className = 'odo'; odo.textContent = odoText(); box.append(odo);
  for (const r of progress.all(names)) {
    if (r.head) { const h = document.createElement('h3'); h.textContent = r.head; box.append(h); continue; }
    const li = document.createElement('div'); li.className = 'prow' + (r.done ? ' done' : '');
    const a = document.createElement('span'); a.textContent = (r.done ? '✓ ' : '') + r.name;
    const b = document.createElement('small'); b.textContent = r.note;
    li.append(a, b); box.append(li);
  }
}
function openSheet(kind) {
  const row = $('#opts'), box = $('#plist');
  $('#sheetTitle').textContent = TITLES[kind];
  sheet.dataset.kind = kind; sheet.hidden = false;
  document.querySelectorAll('[data-sheet]').forEach(t => t.setAttribute('aria-expanded', String(t.dataset.sheet === kind)));
  row.hidden = kind === 'progress'; box.hidden = kind !== 'progress';
  if (kind === 'progress') { fillProgress(); return; }
  const list = kind === 'skin' ? SKINS : kind === 'scene' ? SCENES : EFFECTS;
  row.innerHTML = '';
  for (const it of list) {
    const b = document.createElement('button'); b.className = 'opt';
    const on = !it.locked && (kind === 'fx' ? st.fx.includes(it.id) : st[kind] === it.id);
    b.setAttribute('aria-pressed', String(on));
    const n = document.createElement('span'); n.textContent = it.name;
    b.append(thumb(kind, it), n);
    if (it.locked) {
      b.classList.add('locked'); b.setAttribute('aria-disabled', 'true');
      const h = document.createElement('small'); h.textContent = it.locked; b.append(h);
    } else b.addEventListener('click', () => { pick(kind, it); openSheet(kind); });
    row.append(b);
  }
}
function pick(kind, it) {
  if (kind !== 'fx') { st[kind] = it.id; save(); layout(); return; }
  if (st.fx.includes(it.id)) { st.fx = st.fx.filter(id => id !== it.id); it.disable?.(); }
  else {
    if (it.pair) for (const o of EFFECTS) if (o.pair && st.fx.includes(o.id)) { st.fx = st.fx.filter(id => id !== o.id); o.disable?.(); }
    st.fx.push(it.id); it.enable?.(lastS);
    if (it.pair) { B.a = 0; B.om = 0; }
  }
  layout(); save(); ctlSig = null; controls();
}
function closeSheet() { sheet.hidden = true; document.querySelectorAll('[data-sheet]').forEach(t => t.setAttribute('aria-expanded', 'false')); }
document.querySelectorAll('[data-sheet]').forEach(t => t.addEventListener('click', () => {
  sound.unlock();
  if (!sheet.hidden && sheet.dataset.kind === t.dataset.sheet) closeSheet(); else openSheet(t.dataset.sheet);
}));
$('#close').addEventListener('click', closeSheet);
/* ---------- Duet mode (the spinner instrument) ---------- */
const modeBtn = $('#mode');
function setMode(m) {
  if (m === 'duet' && INSTRUMENT.locked) m = 'spin';
  const was = st.mode; st.mode = m;
  document.body.classList.toggle('duet', m === 'duet');
  $('#title').textContent = m === 'duet' ? 'Duet' : 'Spinner';
  modeBtn.textContent = m === 'duet' ? 'Done' : 'Duet ♪'; modeBtn.setAttribute('aria-pressed', String(m === 'duet'));
  if (m === 'duet') { if (was !== 'duet') { B.a = 0; B.om = 0; } INSTRUMENT.enable(); } else INSTRUMENT.disable();
  if (m === 'duet' && sheet.dataset.kind === 'fx') closeSheet();
  layout(); ctlSig = null; controls(); save();
}
modeBtn.addEventListener('click', () => { sound.unlock(); setMode(st.mode === 'duet' ? 'spin' : 'duet'); });
const sndBtn = $('#snd');
const paintSnd = () => sndBtn.setAttribute('aria-pressed', String(st.sound));
sndBtn.addEventListener('click', () => { sound.unlock(); st.sound = !st.sound; paintSnd(); save(); });
paintSnd();

/* ---------- loop ---------- */
function spinDown(spn, dt, f) {
  const dec = (Math.abs(spn.om) * FRICTION + FRICTION_FLOOR) * f * dt;
  spn.om = Math.sign(spn.om) * Math.max(0, Math.abs(spn.om) - dec); spn.a += spn.om * dt;
}
/** Draws one spinner with motion blur. Returns the state it was drawn with (angle after effects). */
/**
 * The spinner's shadow on the scene, if the scene casts one: `shadow(s)` returns { dx, dy, blur, color }
 * with offsets and blur as fractions of R. The shape blurs into a disc as it speeds up.
 */
function castShadow(R, ang, sk, sh, spd) {
  // Only the blurred shadow is wanted, not the shape: draw the shape far off to the side and offset its shadow back.
  const k = clamp((spd - 14) / (SHADOW_BLUR_AT - 14), 0, 1), far = (W + H) * 2;
  g.save(); g.translate(far, 0);
  g.fillStyle = '#000'; g.shadowColor = sh.color || 'rgba(0,0,0,.35)'; g.shadowBlur = (sh.blur ?? 0.12) * R * DPR;
  g.shadowOffsetX = (sh.dx * R - far) * DPR; g.shadowOffsetY = sh.dy * R * DPR;
  if (k < 1) { g.globalAlpha = 1 - k; if ((sk.symmetry || 3) > 3) { g.beginPath(); g.arc(0, 0, R * 1.42, 0, TAU); } else bodyPath(g, R, ang); g.fill(); }
  if (k > 0) { g.globalAlpha = k * 0.4; g.beginPath(); g.arc(0, 0, R * 1.44, 0, TAU); g.fill(); }
  g.restore();
}
function drawSpinner(spn, s, sk, fx, main, sc) {
  let ang = spn.a; for (const e of fx) if (e.angle) ang = e.angle(s, ang, main ? 0 : 1);
  const ox = fx.reduce((v, e) => v + (e.offset?.x || 0), 0), oy = fx.reduce((v, e) => v + (e.offset?.y || 0), 0);
  const painter = main ? fx.find(e => e.paint) : null;
  const paint = painter ? (c, q) => painter.paint(c, q) : (c, q) => sk.draw(c, q);
  const ss = { ...s, a: ang };
  g.save(); g.translate(spn.x + ox, spn.y + oy);
  const sh = sc?.shadow?.(ss);
  if (sh) castShadow(spn.R, ang, sk, sh, Math.abs(spn.om));
  for (const e of fx) e.tilt?.(g, ss, main);
  const spd = Math.abs(spn.om), blurOK = !(sk.steady || painter?.steady || fx.some(e => e.steady));
  if (blurOK && spd > 14) { g.globalAlpha = Math.min(0.3, (spd - 14) / 90); g.fillStyle = (painter?.blur) || sk.blur || '#59606a'; g.beginPath(); g.arc(0, 0, spn.R * 1.44, 0, TAU); g.fill(); }
  if (blurOK && spd > 6) for (let k = 2; k > 0; k--) { g.globalAlpha = 0.16; paint(g, { ...ss, a: ang - k * Math.sign(spn.om) * Math.min(0.5, spd * 0.012), ghost: true }); }
  g.globalAlpha = 1; paint(g, ss);
  if (main && !painter) sk.fx?.(g, ss);
  g.restore(); g.globalAlpha = 1;
  return ss;
}
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; T += dt;
  const fx = active(), p = pairFx(), sk = skin(), sc = scene();
  const f = fx.reduce((v, e) => v * (e.friction || 1), 1) * (sc.friction ?? 1); // a scene can change friction too (ice)
  spinDown(A, dt, f);
  if (p?.pair === 'gear') { B.om = -A.om * A.R / B.R; B.a = -A.a * A.R / B.R + (p.phase || 0); }
  else if (p) spinDown(B, dt, f);

  const rpm = Math.abs(A.om) * K;
  const s = { R: A.R, a: A.a, om: A.om, rpm, dt, t: T, W, H, cx: A.x, cy: A.y, dpr: Math.min(2, DPR), nudge, sym: sk.symmetry || 3,
    pair: p ? { ...B, rpm: Math.abs(B.om) * K, mode: p.pair } : null, skin: sk, soundOn: st.sound, has: el => progress.has(sc.id, el),
    combo: comboFor(sk.id, sc.id), found: progress.found };
  sk.update?.(s);
  for (const e of fx) e.update?.(s);
  progress.update({ rpm, om: A.om, K, dt, touching: drags.size > 0, scene: sc.id });

  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0;
  sc.draw(g, s);
  for (const e of fx) e.under?.(g, s);
  if (p) drawSpinner(B, { ...s, R: B.R, a: B.a, om: B.om, rpm: s.pair.rpm, cx: B.x, cy: B.y }, sk, fx, false, sc);
  s.shownA = drawSpinner(A, s, sk, fx, true, sc).a;
  sc.fx?.(g, s);
  for (const e of fx) { e.over?.(g, s); g.globalAlpha = 1; }
  lastS = s;

  const d = Math.abs(A.om) * dt * TIP; st.odo.total += d; st.odo.today += d;
  readouts(rpm, dt);
  const whirr = st.sound && !p?.quiet; // the instrument makes its own sound
  sound.update(rpm, A.om, sk.voice, whirr, 0);
  sound.update(p ? s.pair.rpm : 0, B.om, sk.voice, whirr, 1);
  saveT += dt; if (saveT > 2) { saveT = 0; save(); }
  setMode(st.mode);
requestAnimationFrame(frame);
}
addEventListener('pagehide', save);
if (location.hash === '#debug') window.fidget = { sp: A, A, B, st, K, EFFECTS, progress, setMode, INSTRUMENT }; // for testing: set fidget.sp.om from the console
setMode(st.mode);
requestAnimationFrame(frame);
