// Pocket watch: brass with exposed gears. The face stays upright, and the hands run ahead the more you spin.
import { TAU, LR, body, circ } from '../draw.js';
import { ping } from '../sound.js';

const AHEAD = 40;   // seconds the clock jumps forward per radian of spin
let ahead = 0, lastTick = 0;

function gear(g, x, y, r, teeth, rot, fill) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = fill; g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * TAU, a1 = ((i + 1) / (teeth * 2)) * TAU, rr = i % 2 ? r * 0.82 : r;
    g.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr); g.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  g.closePath(); g.fill();
  g.fillStyle = '#5e4418'; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 0.62, a + 0.25, a + TAU / 5 - 0.25); g.closePath(); g.fill(); }
  g.fillStyle = fill; circ(g, 0, 0, r * 0.22);
  g.restore();
}

function face(g, R, date) {
  const r = R * 0.38;
  g.fillStyle = '#8a6424'; circ(g, 0, 0, r * 1.08);
  g.fillStyle = '#fbf6ea'; circ(g, 0, 0, r);
  g.strokeStyle = '#2b2218'; g.lineCap = 'round';
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.lineWidth = i % 3 ? 1 : 2; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78); g.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); g.stroke(); }
  const h = date.getHours() % 12 + date.getMinutes() / 60, m = date.getMinutes() + date.getSeconds() / 60, sec = date.getSeconds() + date.getMilliseconds() / 1000;
  const hand = (v, len, w, c) => { const a = v * TAU - Math.PI / 2; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * len, Math.sin(a) * r * len); g.stroke(); };
  hand(h / 12, 0.5, 2.6, '#2b2218'); hand(m / 60, 0.72, 1.8, '#2b2218'); hand(sec / 60, 0.8, 1, '#b3122e');
  g.fillStyle = '#2b2218'; circ(g, 0, 0, 2.5);
}

export default {
  id: 'watch',
  name: 'Pocket watch',
  blur: '#c9a24e',
  get time() { return new Date(Date.now() + ahead * 1000); }, // what the watch says (the Time-lapse combo runs the sky by it)
  voice: { wave: 'square', base: 60, range: 160, noise: 0.35, nmul: 6, q: 4, vol: 0.03 },
  update(s) {
    ahead += Math.abs(s.om) * s.dt * AHEAD;
    const sec = Math.floor(Date.now() / 1000 + ahead);
    if (sec !== lastTick) { lastTick = sec; if (s.rpm < 60) ping(3200, 0.03, 'square', 0.02); }
  },
  draw(g, s) {
    const R = s.R, lr = R * LR, gr = g.createLinearGradient(-R, -R, R, R);
    gr.addColorStop(0, '#f3d98f'); gr.addColorStop(1, '#8a6424');
    body(g, R, s.a, gr);
    if (s.ghost) return;
    g.save(); g.rotate(s.a);
    for (let i = 0; i < 3; i++) {
      const b = i * TAU / 3, x = Math.cos(b) * R, y = Math.sin(b) * R;
      g.fillStyle = '#5e4418'; circ(g, x, y, lr * 0.9);
      gear(g, x, y, lr * 0.82, 14, -s.a * 3 + i, '#d9b65f');
      gear(g, Math.cos(b) * R * 0.58, Math.sin(b) * R * 0.58, lr * 0.36, 8, s.a * 7 + i, '#c09444');
      g.fillStyle = '#b3122e'; circ(g, x, y, lr * 0.14); g.fillStyle = 'rgba(255,255,255,.5)'; circ(g, x - lr * 0.04, y - lr * 0.04, lr * 0.05);
    }
    g.restore();
    face(g, R, new Date(Date.now() + (s.preview ? 0 : ahead * 1000)));
  },
};
