// Koi pond: the spinner floats. Spin it and the water turns into a slow whirlpool,
// and the koi fall in and circle in its wake. At rest they wander off.
import { TAU, clamp, rnd, circ } from '../draw.js';
import { ping } from '../sound.js';

const ORBIT_RPM = 300;  // above this the fish start circling
const PATTERNS = [['#f4f1ea', '#f07a28'], ['#f07a28', '#f4f1ea'], ['#f4f1ea', '#222222'], ['#f5b041', '#f4f1ea'], ['#f4f1ea', '#d9481c'], ['#2b2b2b', '#f07a28']];
const HOP_RPM = 1200;  // the frog jumps pads when you spin faster than this
let fish = null, pads = null, swirl = 0, frog = { pad: 0, from: 0, t: -1, cool: 0 };
const fishCount = has => 1 + (has('koi3') ? 2 : 0) + (has('koi6') ? 3 : 0);
function drawFrog(g, x, y, z, rot) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(z, z);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(3, 4, 12, 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3f9a3a'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 10, 6, 7, 4, sx * 0.6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(sx * 8, -6, 5, 3, -sx * 0.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#5cbf4a'; g.beginPath(); g.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7fd86a'; g.beginPath(); g.arc(-5, -9, 4, 0, Math.PI * 2); g.arc(5, -9, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(-5, -10, 1.8, 0, Math.PI * 2); g.arc(5, -10, 1.8, 0, Math.PI * 2); g.fill();
  g.restore();
}

function init(W, H) {
  fish = PATTERNS.map((c, i) => ({ x: rnd(0, W), y: rnd(0, H), h: rnd(0, TAU), v: 30, c, len: rnd(42, 56), ph: rnd(0, TAU), lane: i }));
  pads = [[0.12, 0.16, 26], [0.86, 0.12, 22], [0.9, 0.62, 30], [0.08, 0.7, 24], [0.22, 0.9, 20]].map(([x, y, r], i) => ({ x, y, r, rot: rnd(0, TAU), flower: i === 2 }));
}
function water(g, W, H, cx, cy) {
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.75);
  gr.addColorStop(0, '#3a8f95'); gr.addColorStop(1, '#123f49'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function koi(g, f, t) {
  const L = f.len, seg = 10;
  g.save(); g.translate(f.x, f.y); g.rotate(f.h);
  const pts = [];
  for (let k = 0; k < seg; k++) { const u = k / (seg - 1); pts.push([-u * L, Math.sin(t * 7 + f.ph - u * 3) * L * 0.1 * u]); }
  const [tx, ty] = pts[seg - 1];
  g.fillStyle = f.c[0]; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx - L * 0.28, ty - L * 0.18); g.lineTo(tx - L * 0.22, ty); g.lineTo(tx - L * 0.28, ty + L * 0.18); g.fill();
  const wid = k => L * 0.17 * (1 - (k / (seg - 1)) * 0.8);
  g.fillStyle = f.c[0]; g.beginPath(); g.moveTo(L * 0.12, 0);
  pts.forEach(([x, y], k) => g.lineTo(x, y - wid(k)));
  for (let k = seg - 1; k >= 0; k--) g.lineTo(pts[k][0], pts[k][1] + wid(k));
  g.closePath(); g.fill(); circ(g, 0, 0, wid(0));
  g.fillStyle = f.c[1]; circ(g, pts[1][0], pts[1][1] - L * 0.03, L * 0.1); circ(g, pts[3][0], pts[3][1] + L * 0.04, L * 0.08);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-L * 0.18, -L * 0.17, L * 0.12, L * 0.05, -0.4, 0, TAU); g.ellipse(-L * 0.18, L * 0.17, L * 0.12, L * 0.05, 0.4, 0, TAU); g.fill();
  g.restore();
}
function lilies(g, list, W, H, flower = true) {
  for (const p of list) {
    const x = p.x * W, y = p.y * H;
    g.fillStyle = 'rgba(0,0,0,.2)'; circ(g, x + 4, y + 5, p.r);
    g.fillStyle = '#3f8a3a'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, p.r, p.rot + 0.35, p.rot + TAU - 0.05); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,60,20,.35)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { const a = p.rot + 0.5 + k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * p.r * 0.85, y + Math.sin(a) * p.r * 0.85); g.stroke(); }
    if (p.flower && flower) { g.fillStyle = '#f7a8c8'; for (let k = 0; k < 6; k++) { const a = k * TAU / 6; circ(g, x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6); } g.fillStyle = '#ffe17a'; circ(g, x, y, 4); }
  }
}

export default {
  id: 'koi',
  name: 'Koi pond',
  preview(g, W, H) { water(g, W, H, W / 2, H / 2); init(W, H); lilies(g, pads.slice(0, 3), W, H); fish.slice(0, 3).forEach((f, i) => { f.x = W * (0.3 + i * 0.22); f.y = H * (0.35 + i * 0.15); f.h = i; f.len = 30; koi(g, f, 0); }); fish = null; },
  draw(g, s) {
    const { W, H, cx, cy, R } = s;
    if (!fish) init(W, H);
    const a = clamp((s.rpm - ORBIT_RPM) / 900, 0, 1), dir = Math.sign(s.om) || 1;
    swirl += s.om * s.dt * 0.15;
    water(g, W, H, cx, cy);
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, (k + 0.5) * H / 6 + Math.sin(x * 0.02 + s.t * 0.7 + k) * 8); g.stroke(); }
    if (a > 0) for (let k = 0; k < 7; k++) { const r = R * (1.6 + k * 0.32), st = swirl + k * 0.9; g.strokeStyle = `rgba(255,255,255,${0.16 * a})`; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, st, st + 1.7); g.stroke(); }
    const has = s.has || (() => true), nFish = fishCount(has);
    for (const f of fish.slice(0, nFish)) {
      let want;
      if (a > 0) {
        const dx = f.x - cx, dy = f.y - cy, d = Math.hypot(dx, dy) || 1, ring = R * (1.55 + f.lane * 0.08);
        want = Math.atan2(dy, dx) + dir * Math.PI / 2 + clamp((d - ring) / ring, -1, 1) * dir * 0.9;
        f.v += ((45 + s.rpm * 0.06) - f.v) * s.dt;
      } else {
        want = f.h + Math.sin(s.t * 0.7 + f.ph) * 0.8;
        if (f.x < 30 || f.x > W - 30 || f.y < 60 || f.y > H - 60) want = Math.atan2(cy - f.y, cx - f.x);
        f.v += (28 - f.v) * s.dt;
      }
      let dh = want - f.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      f.h += clamp(dh, -2.5 * s.dt, 2.5 * s.dt);
      f.x += Math.cos(f.h) * f.v * s.dt; f.y += Math.sin(f.h) * f.v * s.dt;
      koi(g, f, s.t * (1 + f.v / 60));
    }
    for (let k = 0; k < 3; k++) { const f = (s.t * 0.25 + k / 3) % 1; g.strokeStyle = `rgba(255,255,255,${0.22 * (1 - f)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R * 1.5 + f * R * 1.4, 0, TAU); g.stroke(); }
    g.fillStyle = 'rgba(0,20,25,.28)'; circ(g, cx + 8, cy + 12, R * 1.45);
    if (has('pads')) lilies(g, pads, W, H, has('lotus'));
    if (has('frog') && has('pads')) {
      frog.cool -= s.dt;
      if (frog.t < 0 && s.rpm > HOP_RPM && frog.cool <= 0) { frog.from = frog.pad; frog.pad = (frog.pad + 1 + ((Math.random() * (pads.length - 1)) | 0)) % pads.length; frog.t = 0; frog.cool = 1.5; ping(140, 0.18, 'square', 0.04, 1.8); }
      const P = i => ({ x: pads[i].x * W, y: pads[i].y * H });
      if (frog.t >= 0) {
        frog.t += s.dt / 0.7; const k = Math.min(1, frog.t), a0 = P(frog.from), a1 = P(frog.pad);
        drawFrog(g, a0.x + (a1.x - a0.x) * k, a0.y + (a1.y - a0.y) * k, 1 + Math.sin(k * Math.PI) * 0.6, Math.atan2(a1.y - a0.y, a1.x - a0.x) + Math.PI / 2);
        if (frog.t >= 1) frog.t = -1;
      } else { const q = P(frog.pad); drawFrog(g, q.x, q.y, 1, Math.sin(s.t * 0.5) * 0.3); }
    }
  },
};
