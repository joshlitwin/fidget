// Geode: a slice of agate with amethyst crystals in each lobe. Glints flash across the crystals as it turns.
// Combo: under the desk lamp it throws rainbow flecks across the desk (see scenes/desk.js).
import { TAU, LR, rnd, bodyPath, body, circ, layer, seeded, dprOf } from '../draw.js';

const GLINTS = 5;     // glints per second at rest
const GLINTS_SPIN = 30; // extra glints per second at 1,500 rpm
let glints = [];

/** The whole spinner at angle 0, drawn once per size and cached. */
function paint(g, R, c) {
  g.translate(c, c);
  const rind = g.createLinearGradient(-R, -R, R, R); rind.addColorStop(0, '#8a7d72'); rind.addColorStop(1, '#3d342e');
  body(g, R, 0, rind);
  g.save(); bodyPath(g, R, 0); g.clip();
  const r = seeded(77);
  for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.12)'; g.fillRect((r() - 0.5) * R * 3, (r() - 0.5) * R * 3, 1.5, 1.5); }
  const lr = R * LR;
  for (let i = 0; i < 3; i++) { // agate bands along each arm
    const b = i * TAU / 3;
    g.save(); g.rotate(b);
    for (const [w, col] of [[0.42, '#d8d0e4'], [0.32, '#a98fc6'], [0.22, '#e8e2f0'], [0.12, '#7e5aa6']]) { g.fillStyle = col; g.fillRect(R * 0.2, -lr * w, R * 0.7, lr * w * 2); }
    g.restore();
  }
  for (let i = 0; i < 4; i++) { const rr = R * (0.4 - i * 0.05); g.fillStyle = ['#d8d0e4', '#a98fc6', '#e8e2f0', '#7e5aa6'][i]; circ(g, 0, 0, rr); }
  for (let i = 0; i < 3; i++) {
    const b = i * TAU / 3, x = Math.cos(b) * R, y = Math.sin(b) * R;
    for (const [k, col] of [[0.9, '#e8e2f0'], [0.82, '#b9a2d4'], [0.75, '#f1edf6']]) { g.fillStyle = col; circ(g, x, y, lr * k); }
    g.fillStyle = '#2a1240'; circ(g, x, y, lr * 0.7);
    for (let k = 0; k < 46; k++) { // crystals pointing in from the cavity wall
      const a = r() * TAU, d0 = lr * 0.7, d1 = lr * (0.25 + r() * 0.3), w = 0.12 + r() * 0.12;
      const gr = g.createLinearGradient(x + Math.cos(a) * d0, y + Math.sin(a) * d0, x + Math.cos(a) * d1, y + Math.sin(a) * d1);
      gr.addColorStop(0, '#4a1f78'); gr.addColorStop(1, r() < 0.3 ? '#f4e6ff' : '#b47de6');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + Math.cos(a - w) * d0, y + Math.sin(a - w) * d0); g.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1); g.lineTo(x + Math.cos(a + w) * d0, y + Math.sin(a + w) * d0); g.fill();
    }
    g.fillStyle = '#1d1d22'; circ(g, x, y, lr * 0.26); g.fillStyle = '#c9c4d4'; circ(g, x, y, lr * 0.17); g.fillStyle = '#1d1d22'; circ(g, x, y, lr * 0.07);
  }
  g.restore();
  g.fillStyle = '#1d1d22'; circ(g, 0, 0, R * 0.2); g.fillStyle = '#d9cde8'; circ(g, 0, 0, R * 0.15); g.fillStyle = 'rgba(255,255,255,.5)'; circ(g, -R * 0.04, -R * 0.04, R * 0.05);
}

export default {
  id: 'geode',
  name: 'Geode',
  blur: '#8d74a8',
  voice: { wave: 'sine', base: 180, range: 420, harm: 3.1, noise: 0.25, nmul: 6, q: 5, vol: 0.045 },
  update(s) {
    if (Math.random() < s.dt * (GLINTS + GLINTS_SPIN * Math.min(1.5, s.rpm / 1500))) {
      const i = (Math.random() * 3) | 0, a = rnd(0, TAU), d = rnd(0.2, 0.65) * s.R * LR;
      glints.push({ b: i * TAU / 3, a, d, life: 0.35 });
    }
    for (const p of glints) p.life -= s.dt;
    glints = glints.filter(p => p.life > 0);
  },
  draw(g, s) {
    if (s.ghost) { body(g, s.R, s.a, '#8d74a8'); return; }
    const c = s.R * 1.6, dpr = dprOf(g), img = layer(`geode${Math.round(s.R)}`, c * 2, c * 2, dpr, x => paint(x, s.R, c));
    g.save(); g.rotate(s.a); g.drawImage(img, -c, -c, c * 2, c * 2); g.restore();
  },
  fx(g, s) {
    for (const p of glints) {
      const b = s.a + p.b, x = Math.cos(b) * s.R + Math.cos(p.a + s.a) * p.d, y = Math.sin(b) * s.R + Math.sin(p.a + s.a) * p.d, k = Math.sin((p.life / 0.35) * Math.PI), L = 6 * k;
      g.strokeStyle = `rgba(255,255,255,${0.9 * k})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); g.moveTo(x, y - L); g.lineTo(x, y + L); g.stroke();
    }
  },
};
