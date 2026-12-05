import SKINS from './skins/index.js';
import SCENES from './scenes/index.js';
import * as sound from './sound.js';
import { TAU, clamp } from './draw.js';

const $ = s => document.querySelector(s);
const cv = $('#c'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, cx = 0, cy = 0, R = 0, T = 0, drag = null, saveT = 0, last = 0, shown = -1, odoT = 0;
const sp = { a: 0, om: 0 };
const GAIN = 2.2;   // finger speed -> spin speed
const K = 28.65;    // rad/s -> displayed rpm (fidget apps run hot; this one shows 3x real)
const TIP = 0.035;  // metres from centre to a lobe tip on a real spinner, for the odometer

/* ---------- saved state ---------- */
const KEY = 'fidget.v1';
const st = Object.assign({ skin: 'classic', scene: 'mat', sound: true, best: 0, odo: { total: 0, today: 0, day: '' } }, load());
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } }
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
if (st.odo.day !== dayKey()) { st.odo.day = dayKey(); st.odo.today = 0; }
const skin = () => SKINS.find(s => s.id === st.skin) || SKINS[0];
const scene = () => SCENES.find(s => s.id === st.scene) || SCENES[0];

/* ---------- layout ---------- */
function fit() {
  DPR = Math.min(devicePixelRatio || 1, 2.5); W = innerWidth; H = innerHeight;
  cv.width = (W * DPR) | 0; cv.height = (H * DPR) | 0;
  const U = Math.min(W, H * 0.62); cx = W / 2; cy = H * 0.5; R = U * 0.24;
}
addEventListener('resize', fit); fit();

/* ---------- input: swipe around the centre to spin ---------- */
cv.addEventListener('pointerdown', e => {
  sound.unlock();
  drag = { id: e.pointerId, la: Math.atan2(e.clientY - cy, e.clientX - cx), lt: e.timeStamp, fw: 0 };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - cx, dy = e.clientY - cy, a = Math.atan2(dy, dx);
  let da = a - drag.la; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
  const dt = Math.max(0.004, (e.timeStamp - drag.lt) / 1000); drag.la = a; drag.lt = e.timeStamp;
  if (Math.hypot(dx, dy) < R * 0.25) return;
  drag.fw = drag.fw * 0.4 + clamp(da / dt, -90, 90) * 0.6;
  const t = drag.fw * GAIN;
  if (Math.sign(t) === Math.sign(sp.om) || Math.abs(sp.om) < 0.5) { if (Math.abs(t) > Math.abs(sp.om)) sp.om += (t - sp.om) * Math.min(1, dt * 12); }
  else sp.om += (t - sp.om) * Math.min(1, dt * 5);
});
const up = e => { if (drag && e.pointerId === drag.id) drag = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

/** Lets a scene push the spinner (the desk cat swats it). */
const nudge = d => { sp.om += d; };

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
  if (odoT > 0.25) { odoT = 0; $('#best').textContent = `Best ${(Math.round(st.best / 10) * 10).toLocaleString()} rpm`; $('#odo').textContent = odoText(); }
}

/* ---------- picker sheet ---------- */
const sheet = $('#sheet');
function openSheet(kind) {
  const list = kind === 'skin' ? SKINS : SCENES, row = $('#opts');
  $('#sheetTitle').textContent = kind === 'skin' ? 'Skins' : 'Scenes';
  row.innerHTML = '';
  for (const it of list) {
    const b = document.createElement('button'); b.className = 'opt'; b.setAttribute('aria-pressed', String(st[kind] === it.id));
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    if (kind === 'skin') { x.fillStyle = '#20242a'; x.fillRect(0, 0, 128, 128); x.translate(64, 64); it.draw(x, { R: 30, a: -0.4, om: 0, rpm: 0, dt: 0, t: 0, preview: true }); }
    else it.preview(x, 128, 128);
    const n = document.createElement('span'); n.textContent = it.name;
    b.append(c, n);
    b.addEventListener('click', () => { st[kind] = it.id; save(); openSheet(kind); });
    row.append(b);
  }
  sheet.dataset.kind = kind; sheet.hidden = false;
  document.querySelectorAll('[data-sheet]').forEach(t => t.setAttribute('aria-expanded', String(t.dataset.sheet === kind)));
}
function closeSheet() { sheet.hidden = true; document.querySelectorAll('[data-sheet]').forEach(t => t.setAttribute('aria-expanded', 'false')); }
document.querySelectorAll('[data-sheet]').forEach(t => t.addEventListener('click', () => {
  sound.unlock();
  if (!sheet.hidden && sheet.dataset.kind === t.dataset.sheet) closeSheet(); else openSheet(t.dataset.sheet);
}));
$('#close').addEventListener('click', closeSheet);
const sndBtn = $('#snd');
const paintSnd = () => sndBtn.setAttribute('aria-pressed', String(st.sound));
sndBtn.addEventListener('click', () => { sound.unlock(); st.sound = !st.sound; paintSnd(); save(); });
paintSnd();

/* ---------- loop ---------- */
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; T += dt;
  const dec = (Math.abs(sp.om) * 0.22 + 0.6) * dt;
  sp.om = Math.sign(sp.om) * Math.max(0, Math.abs(sp.om) - dec); sp.a += sp.om * dt;
  const rpm = Math.abs(sp.om) * K, s = { R, a: sp.a, om: sp.om, rpm, dt, t: T, W, H, cx, cy, nudge };
  const sk = skin(), sc = scene();
  sk.update?.(s);

  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0;
  sc.draw(g, s);
  g.save(); g.translate(cx, cy);
  const spd = Math.abs(sp.om), blurOK = !sk.steady;
  if (blurOK && spd > 14) { g.globalAlpha = Math.min(0.3, (spd - 14) / 90); g.fillStyle = sk.blur || '#59606a'; g.beginPath(); g.arc(0, 0, R * 1.44, 0, TAU); g.fill(); }
  if (blurOK && spd > 6) for (let k = 2; k > 0; k--) { g.globalAlpha = 0.16; sk.draw(g, { ...s, a: sp.a - k * Math.sign(sp.om) * Math.min(0.5, spd * 0.012), ghost: true }); }
  g.globalAlpha = 1; sk.draw(g, s); sk.fx?.(g, s);
  g.restore();
  g.globalAlpha = 1; sc.fx?.(g, s);

  const d = spd * dt * TIP; st.odo.total += d; st.odo.today += d;
  readouts(rpm, dt);
  sound.update(rpm, sp.om, sk.voice, st.sound);
  saveT += dt; if (saveT > 2) { saveT = 0; save(); }
  requestAnimationFrame(frame);
}
addEventListener('pagehide', save);
if (location.hash === '#debug') window.fidget = { sp, st, K }; // for testing: set fidget.sp.om from the console
requestAnimationFrame(frame);
