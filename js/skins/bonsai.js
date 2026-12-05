// Bonsai: each lobe is a little potted tree. Leaves blow off at speed and grow back while it rests.
import { TAU, LR, clamp, rnd, body, circ } from '../draw.js';

const DROP_RPM = 500;   // leaves start to fly off above this
const REGROW = 0.35;    // seconds per leaf grown back at rest
const GREENS = ['#4f8a3c', '#6aa84f', '#3d7a36', '#7dba5a'];

// Branches and leaf slots in local units (R = 1, unrotated).
const TREE = (() => {
  const branches = [], leaves = [];
  for (let i = 0; i < 3; i++) {
    const b = i * TAU / 3, cx = Math.cos(b), cy = Math.sin(b);
    for (let k = 0; k < 5; k++) {
      const d = b + (k - 2) * 0.75 + rnd(-0.15, 0.15), len = LR * rnd(0.55, 0.8);
      const ex = cx + Math.cos(d) * len, ey = cy + Math.sin(d) * len;
      branches.push({ x: cx, y: cy, mx: cx + Math.cos(d + 0.4) * len * 0.5, my: cy + Math.sin(d + 0.4) * len * 0.5, ex, ey });
      for (let j = 0; j < 6; j++) { const a = rnd(0, TAU), r = rnd(0.02, 0.12); leaves.push({ x: ex + Math.cos(a) * r, y: ey + Math.sin(a) * r, rot: rnd(0, TAU), c: GREENS[(Math.random() * 4) | 0] }); }
    }
  }
  return { branches, leaves };
})();
const on = TREE.leaves.map(() => true);
let regrow = 0, falling = [];

export default {
  id: 'bonsai',
  name: 'Bonsai',
  blur: '#4a6b45',
  get leaves() { return falling; }, // falling leaves, relative to the centre (the desk cat chases them)
  voice: { wave: 'triangle', base: 110, range: 240, noise: 0.6, nmul: 2.5, q: 1.5, vol: 0.05 },
  update(s) {
    if (s.rpm > DROP_RPM) {
      let n = s.dt * ((s.rpm - DROP_RPM) / 120);
      while (n-- > Math.random()) {
        const idx = on.map((v, i) => (v ? i : -1)).filter(i => i >= 0);
        if (!idx.length) break;
        const i = idx[(Math.random() * idx.length) | 0], L = TREE.leaves[i]; on[i] = false;
        const c = Math.cos(s.a), sn = Math.sin(s.a), x = (L.x * c - L.y * sn) * s.R, y = (L.x * sn + L.y * c) * s.R, d = Math.hypot(x, y), v = clamp(s.om * d * 0.45, -420, 420);
        falling.push({ x, y, vx: -y / d * v, vy: x / d * v, rot: L.rot + s.a, vr: rnd(-6, 6), c: L.c, life: 2.6, ph: rnd(0, TAU) });
      }
    } else if (s.rpm < 80) {
      regrow += s.dt;
      while (regrow > REGROW) { regrow -= REGROW; const off = on.map((v, i) => (v ? -1 : i)).filter(i => i >= 0); if (off.length) on[off[(Math.random() * off.length) | 0]] = true; }
    }
    for (const p of falling) { p.vx *= 0.97; p.vy = p.vy * 0.97 + 140 * s.dt; p.ph += s.dt * 5; p.x += (p.vx + Math.sin(p.ph) * 40) * s.dt; p.y += p.vy * s.dt; p.rot += p.vr * s.dt; p.life -= s.dt; }
    falling = falling.filter(p => p.life > 0);
  },
  draw(g, s) {
    const R = s.R, gr = g.createLinearGradient(-R, -R, R, R);
    gr.addColorStop(0, '#3f6159'); gr.addColorStop(1, '#1b2925');
    body(g, R, s.a, gr);
    if (s.ghost) return;
    g.save(); g.rotate(s.a);
    for (let i = 0; i < 3; i++) { const b = i * TAU / 3; g.fillStyle = '#5a3e2b'; circ(g, Math.cos(b) * R, Math.sin(b) * R, R * LR * 0.78); g.fillStyle = '#6f8f45'; circ(g, Math.cos(b) * R * 1.12, Math.sin(b) * R * 1.12, R * 0.05); }
    g.strokeStyle = '#6b4a32'; g.lineCap = 'round';
    for (const b of TREE.branches) { g.lineWidth = R * 0.035; g.beginPath(); g.moveTo(b.x * R, b.y * R); g.quadraticCurveTo(b.mx * R, b.my * R, b.ex * R, b.ey * R); g.stroke(); }
    TREE.leaves.forEach((L, i) => { if (!on[i] && !s.preview) return; g.save(); g.translate(L.x * R, L.y * R); g.rotate(L.rot); g.fillStyle = L.c; g.beginPath(); g.ellipse(0, 0, R * 0.075, R * 0.04, 0, 0, TAU); g.fill(); g.restore(); });
    g.restore();
    g.fillStyle = '#20302b'; circ(g, 0, 0, R * 0.27); g.fillStyle = '#9a9a8c'; circ(g, 0, 0, R * 0.19); g.fillStyle = 'rgba(255,255,255,.25)'; circ(g, -R * 0.05, -R * 0.05, R * 0.06);
  },
  fx(g) {
    for (const p of falling) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = clamp(p.life, 0, 1); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, 7, 4, 0, 0, TAU); g.fill(); g.restore(); }
    g.globalAlpha = 1;
  },
};
