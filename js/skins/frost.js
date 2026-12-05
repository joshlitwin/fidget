// Frost: ice ferns creep over it while it sits still. Spinning cracks the ice off and flings the shards.
import { TAU, LR, clamp, rnd, bodyPath, body, bearings, lobes } from '../draw.js';
import { ping } from '../sound.js';

const GROW = 14;     // seconds at rest to frost over completely
const SHED_RPM = 450;
let frost = 0.35, shards = [];

function grow(out, x, y, dir, len, depth, t0) {
  const x2 = x + Math.cos(dir) * len, y2 = y + Math.sin(dir) * len;
  out.push({ x, y, x2, y2, t0, w: 1 - depth * 0.3 });
  if (depth < 2) for (let j = 1; j <= 3; j++) {
    const f = j / 4;
    grow(out, x + (x2 - x) * f, y + (y2 - y) * f, dir + (j % 2 ? 0.95 : -0.95), len * 0.45, depth + 1, t0 + 0.12 + depth * 0.12);
  }
}
const FERNS = (() => {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const b = i * TAU / 3;
    for (let k = 0; k < 7; k++) {
      const e = rnd(-1.5, 1.5), sx = Math.cos(b) + Math.cos(b + e) * LR, sy = Math.sin(b) + Math.sin(b + e) * LR;
      grow(out, sx, sy, Math.atan2(Math.sin(b) - sy, Math.cos(b) - sx) + rnd(-0.6, 0.6), rnd(0.25, 0.45), 0, rnd(0, 0.35));
    }
  }
  return out;
})();

export default {
  id: 'frost',
  name: 'Frost',
  blur: '#a9c3d4',
  voice: { wave: 'sine', base: 500, range: 900, harm: 2.3, noise: 0.25, nmul: 3, q: 6, vol: 0.035 },
  update(s) {
    if (s.rpm < 80) frost = Math.min(1, frost + s.dt / GROW);
    if (s.rpm > SHED_RPM && frost > 0.02) {
      const shed = s.dt * (s.rpm / 900) * 0.8; frost = Math.max(0, frost - shed);
      let n = shed * 140 * (0.4 + frost);
      while (n-- > Math.random()) {
        const l = lobes(s.R, s.a)[(Math.random() * 3) | 0], e = rnd(0, TAU), r = s.R * LR;
        const x = l.x + Math.cos(e) * r, y = l.y + Math.sin(e) * r, d = Math.hypot(x, y), v = clamp(s.om * d * 0.5, -500, 500);
        shards.push({ x, y, vx: -y / d * v + x / d * 60, vy: x / d * v + y / d * 60, rot: rnd(0, TAU), vr: rnd(-12, 12), life: 1, z: rnd(3, 6) });
      }
      if (Math.random() < s.dt * 6) ping(rnd(2600, 4200), 0.12, 'sine', 0.03);
    }
    for (const p of shards) { p.vy += 500 * s.dt; p.x += p.vx * s.dt; p.y += p.vy * s.dt; p.rot += p.vr * s.dt; p.life -= s.dt; }
    shards = shards.filter(p => p.life > 0);
  },
  draw(g, s) {
    const R = s.R, f = s.preview ? 0.75 : frost;
    const gr = g.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, '#d8e9f4'); gr.addColorStop(1, '#5d7a8f');
    body(g, R, s.a, gr);
    if (s.ghost) return;
    g.save(); g.rotate(s.a); bodyPath(g, R, 0); g.clip();
    g.fillStyle = `rgba(240,248,255,${f * 0.4})`; g.fillRect(-R * 2, -R * 2, R * 4, R * 4);
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineCap = 'round';
    for (const b of FERNS) {
      const p = clamp((f - b.t0) / 0.25, 0, 1); if (!p) continue;
      g.lineWidth = R * 0.016 * b.w; g.beginPath(); g.moveTo(b.x * R, b.y * R); g.lineTo((b.x + (b.x2 - b.x) * p) * R, (b.y + (b.y2 - b.y) * p) * R); g.stroke();
    }
    g.restore();
    bearings(g, R, s.a, { dark: '#24323d', ring: '#dbeaf4', cap: '#f2f8fc', shine: 'rgba(255,255,255,.6)' });
  },
  fx(g) {
    for (const p of shards) {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = clamp(p.life * 1.5, 0, 1); g.fillStyle = '#f4fbff';
      g.beginPath(); g.moveTo(0, -p.z); g.lineTo(p.z * 0.7, p.z * 0.6); g.lineTo(-p.z * 0.6, p.z * 0.4); g.fill(); g.restore();
    }
    g.globalAlpha = 1;
  },
};
