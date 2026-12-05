// Spin art: the spinner becomes a white card. Tap it to drip paint; spinning flings the paint
// outward in curved streaks. Stop it to see the print, and save the print as a skin.
import SKINS from '../skins/index.js';
import { TAU, rnd, circ, bodyPath, body } from '../draw.js';
import { ping } from '../sound.js';

const FLING = 0.0012;  // how fast paint runs outward: units of R per second, per (rad/s)^2, per unit radius
const CURL = 0.6;      // how much the streaks curl back against the spin
const PAINT = 2.2;     // seconds of streak a drop carries
const MAX_PRINTS = 8;
const KEY = 'fidget.prints';
const PALETTE = ['#e63946', '#3a86ff', '#ffd166', '#06d6a0', '#9b5de5', '#f4a261', '#ef476f', '#118ab2'];
const CS = 512, U = CS / 3;  // card canvas size; one unit (R) in card pixels; card spans -1.5..1.5

const card = document.createElement('canvas'); card.width = card.height = CS;
const cg = card.getContext('2d'); cg.setTransform(U, 0, 0, U, CS / 2, CS / 2); cg.lineCap = 'round';
let drops = [], painted = false, colour = 0, savedT = 0;

/** Only the centre cap, so the paint gets the whole card. */
const hub = (g, R) => { g.fillStyle = '#3a3a40'; circ(g, 0, 0, R * 0.2); g.fillStyle = '#f4f1ea'; circ(g, 0, 0, R * 0.14); };

/* saved prints become skins */
const loadPrints = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
function printSkin(p, n) {
  const img = new Image(); img.src = p.url;
  return {
    id: p.id, name: `Print ${n}`, blur: '#e9e4dc',
    voice: { wave: 'triangle', base: 90, range: 260, noise: 0.5, nmul: 4, q: 1.2, vol: 0.07 },
    draw(g, s) {
      body(g, s.R, s.a, '#fbfaf6'); if (s.ghost) return;
      g.save(); g.rotate(s.a); bodyPath(g, s.R, 0); g.clip();
      if (img.complete) g.drawImage(img, -1.5 * s.R, -1.5 * s.R, 3 * s.R, 3 * s.R);
      g.restore(); hub(g, s.R);
    },
  };
}
function registerPrints() {
  for (let i = SKINS.length - 1; i >= 0; i--) if (SKINS[i].id.startsWith('print-')) SKINS.splice(i, 1);
  loadPrints().forEach((p, i) => SKINS.push(printSkin(p, i + 1)));
}
registerPrints();

function drip(u, v) {
  const c = PALETTE[colour++ % PALETTE.length];
  cg.fillStyle = c; cg.beginPath(); cg.arc(u, v, 0.07, 0, TAU); cg.fill();
  for (let i = 0; i < 4; i++) { const a = rnd(0, TAU), r = rnd(0.08, 0.14); cg.beginPath(); cg.arc(u + Math.cos(a) * r, v + Math.sin(a) * r, rnd(0.01, 0.025), 0, TAU); cg.fill(); }
  drops.push({ u, v, c, m: 1 }); painted = true; ping(rnd(500, 700), 0.08, 'sine', 0.05, 0.6);
}
function clearCard() { cg.save(); cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, CS, CS); cg.restore(); drops = []; painted = false; }

export default {
  id: 'spinart',
  name: 'Spin art',
  blur: '#f2efe8',
  preview(g, w, h) {
    g.fillStyle = '#1d2026'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbfaf6'; circ(g, w / 2, h / 2, w * 0.38);
    g.lineCap = 'round';
    PALETTE.slice(0, 5).forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); for (let k = 0; k < 12; k++) { const r = 6 + k * 3.2, a = i * 1.25 - k * 0.12; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.stroke(); });
  },
  enable() { if (!painted) for (let i = 0; i < 3; i++) { const a = rnd(0, TAU), r = rnd(0.15, 0.6); drip(Math.cos(a) * r, Math.sin(a) * r); } },
  update(s) {
    savedT = Math.max(0, savedT - s.dt);
    const om = s.om, sp = om * om * FLING;
    for (const d of drops) {
      const r = Math.hypot(d.u, d.v) || 0.01, vr = sp * r;
      if (vr < 0.01) continue;
      const th = Math.atan2(d.v, d.u) - Math.sign(om) * vr * CURL / r * s.dt, nr = r + vr * s.dt;
      const nu = Math.cos(th) * nr, nv = Math.sin(th) * nr;
      cg.strokeStyle = d.c; cg.lineWidth = 0.025 + 0.06 * d.m;
      cg.beginPath(); cg.moveTo(d.u, d.v); cg.lineTo(nu, nv); cg.stroke();
      d.u = nu; d.v = nv; d.m -= s.dt / PAINT;
    }
    drops = drops.filter(d => d.m > 0 && Math.hypot(d.u, d.v) < 1.7);
  },
  paint(g, s) {
    body(g, s.R, s.a, '#fbfaf6');
    if (s.ghost) return;
    g.save(); g.rotate(s.a); bodyPath(g, s.R, 0); g.clip(); g.drawImage(card, -1.5 * s.R, -1.5 * s.R, 3 * s.R, 3 * s.R); g.restore();
    hub(g, s.R);
  },
  tap(p, s) {
    const dx = p.x - s.cx, dy = p.y - s.cy, a = -(s.shownA ?? s.a);
    if (Math.hypot(dx, dy) > s.R * 1.5) return false;
    drip((dx * Math.cos(a) - dy * Math.sin(a)) / s.R, (dx * Math.sin(a) + dy * Math.cos(a)) / s.R);
    return true;
  },
  controls(s) {
    if (savedT > 0) return [{ note: true, label: 'Saved. Find it under Skin.' }];
    if (!painted) return [{ note: true, label: 'Tap the card to drip paint, then spin' }];
    if (!s || s.rpm > 30) return [];
    return [
      { label: 'Save print', run() {
        const out = document.createElement('canvas'); out.width = out.height = 384;
        const o = out.getContext('2d'); o.fillStyle = '#fbfaf6'; o.fillRect(0, 0, 384, 384); o.drawImage(card, 0, 0, 384, 384);
        const list = loadPrints(); list.push({ id: `print-${Date.now()}`, url: out.toDataURL('image/jpeg', 0.85) });
        while (list.length > MAX_PRINTS) list.shift();
        try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* full */ }
        registerPrints(); savedT = 3; ping(880, 0.2, 'sine', 0.06); ping(1320, 0.3, 'sine', 0.05);
      } },
      { label: 'New card', run() { clearCard(); } },
    ];
  },
};
