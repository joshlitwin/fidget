// Space station: the spinner is the station. Astronauts drift around it at rest;
// spin it up and artificial gravity pins them to the rims. Slow down and they float free.
import { TAU, LR, clamp, rnd, circ } from '../draw.js';

const PIN_RPM = 600;      // spin faster than this and they get pinned
const RELEASE_RPM = 420;  // slower than this and they float free
let stars = null, crew = null;

function init(W, H) {
  stars = Array.from({ length: 140 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.4, 1.5), tw: rnd(0, TAU) }));
  crew = Array.from({ length: 5 }, (_, i) => ({ mode: 'float', x: W / 2 + Math.cos(i * 1.3) * rnd(110, 170), y: H / 2 + Math.sin(i * 1.3) * rnd(110, 170), vx: rnd(-10, 10), vy: rnd(-10, 10), rot: rnd(0, TAU), vr: rnd(-0.6, 0.6), lobe: i % 3, off: (i - 2) * 0.45, p: 0 }));
}
let sat = -1; // satellite progress across the screen, -1 when waiting
function satellite(g, W, H, t, dt) {
  if (sat < 0) { if (Math.random() < dt / 9) sat = 0; return; }
  sat += dt / 14; if (sat > 1) { sat = -1; return; }
  const x = -40 + sat * (W + 80), y = H * 0.18 + sat * H * 0.12;
  g.save(); g.translate(x, y); g.rotate(0.3 + t * 0.2);
  g.fillStyle = '#2d4f8a'; g.fillRect(-26, -5, 18, 10); g.fillRect(8, -5, 18, 10);
  g.strokeStyle = 'rgba(160,190,240,.6)'; g.lineWidth = 1; for (const ox of [-26, 8]) for (let k = 1; k < 3; k++) { g.beginPath(); g.moveTo(ox + k * 6, -5); g.lineTo(ox + k * 6, 5); g.stroke(); }
  g.fillStyle = '#d9d2bf'; g.fillRect(-8, -6, 16, 12);
  g.fillStyle = Math.sin(t * 6) > 0.6 ? '#ff4040' : '#5a1a1a'; g.beginPath(); g.arc(0, -8, 2, 0, Math.PI * 2); g.fill();
  g.restore();
}
function moon(g, W, H) {
  const x = W * 0.8, y = H * 0.24, r = Math.min(W, H) * 0.08;
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); gr.addColorStop(0, '#f0eee6'); gr.addColorStop(1, '#a8a49a');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(90,86,78,.35)'; for (const [dx, dy, cr] of [[-0.3, -0.1, 0.22], [0.25, 0.3, 0.15], [0.2, -0.35, 0.12], [-0.1, 0.45, 0.1]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, cr * r, 0, Math.PI * 2); g.fill(); }
}
function sky(g, W, H, t, has = () => true) {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#02030a'); gr.addColorStop(1, '#0a1230'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (const s of stars) { g.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(t * 1.5 + s.tw)})`; circ(g, s.x, s.y, s.r); }
  if (has('moon')) moon(g, W, H);
  if (!has('planet')) return;
  const pr = H * 0.6, px = W * 0.25, py = H * 1.32;
  const glow = g.createRadialGradient(px, py, pr * 0.95, px, py, pr * 1.12); glow.addColorStop(0, 'rgba(110,180,255,.45)'); glow.addColorStop(1, 'rgba(110,180,255,0)');
  g.fillStyle = glow; circ(g, px, py, pr * 1.12);
  const pg = g.createRadialGradient(px + pr * 0.3, py - pr * 0.4, 0, px, py, pr); pg.addColorStop(0, '#4f8fd6'); pg.addColorStop(1, '#16335f');
  g.fillStyle = pg; circ(g, px, py, pr);
  g.save(); g.beginPath(); g.arc(px, py, pr, 0, TAU); g.clip(); g.fillStyle = 'rgba(255,255,255,.35)';
  for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(px - pr + ((t * 6 + k * 90) % (pr * 2.2)), py - pr * (0.55 + 0.07 * k), pr * 0.22, pr * 0.03, 0.1, 0, TAU); g.fill(); }
  g.restore();
}
function astronaut(g, x, y, rot, z, wave) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.strokeStyle = '#e8ebf0'; g.lineWidth = z * 0.38; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-z * 0.2, z * 0.5); g.lineTo(-z * 0.3, z * 1.15); g.moveTo(z * 0.2, z * 0.5); g.lineTo(z * 0.3, z * 1.15); g.stroke();
  g.beginPath(); g.moveTo(-z * 0.4, 0); g.lineTo(-z * 0.85, wave ? -z * 0.6 : z * 0.35); g.moveTo(z * 0.4, 0); g.lineTo(z * 0.8, z * 0.35); g.stroke();
  g.fillStyle = '#9aa3b2'; g.fillRect(-z * 0.45, -z * 0.35, z * 0.9, z * 0.75);
  g.fillStyle = '#f4f6fa'; g.beginPath(); g.roundRect(-z * 0.4, -z * 0.3, z * 0.8, z * 0.9, z * 0.25); g.fill();
  g.fillStyle = '#f4f6fa'; circ(g, 0, -z * 0.6, z * 0.48);
  g.fillStyle = '#2a3a5a'; g.beginPath(); g.ellipse(0, -z * 0.6, z * 0.34, z * 0.26, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,220,140,.7)'; circ(g, -z * 0.12, -z * 0.68, z * 0.08);
  g.restore();
}
function pinSpot(c, s) {
  const b = s.a + c.lobe * TAU / 3, lx = s.cx + Math.cos(b) * s.R, ly = s.cy + Math.sin(b) * s.R, e = b + c.off, r = s.R * LR * 0.72;
  return { x: lx + Math.cos(e) * r, y: ly + Math.sin(e) * r, rot: e - Math.PI / 2, ang: e }; // feet toward the rim
}

export default {
  id: 'space',
  name: 'Space station',
  preview(g, W, H) { init(W, H); sky(g, W, H, 0); astronaut(g, W * 0.68, H * 0.32, 0.5, 9, true); stars = null; crew = null; },
  draw(g, s) {
    const has = s.has || (() => true);
    if (!stars) init(s.W, s.H); sky(g, s.W, s.H, s.t, has);
    if (has('satellite')) satellite(g, s.W, s.H, s.t, s.dt);
  },
  fx(g, s) {
    const has = s.has || (() => true), n = has('crew5') ? 5 : has('crew3') ? 3 : has('crew1') ? 1 : 0;
    for (const c of crew.slice(0, n)) {
      if (c.mode === 'float' && s.rpm > PIN_RPM) { c.mode = 'land'; c.p = 0; c.fx = c.x; c.fy = c.y; c.fr = c.rot; }
      if (c.mode !== 'float' && s.rpm < RELEASE_RPM) {
        const t = pinSpot(c, s), r = Math.hypot(t.x - s.cx, t.y - s.cy), v = clamp(s.om * r, -260, 260);
        Object.assign(c, { mode: 'float', x: t.x, y: t.y, rot: t.rot, vx: -Math.sin(t.ang) * v * 0.6 + Math.cos(t.ang) * 20, vy: Math.cos(t.ang) * v * 0.6 + Math.sin(t.ang) * 20, vr: rnd(-2, 2) });
      }
      if (c.mode === 'float') {
        c.vx *= 0.995; c.vy *= 0.995; c.x += c.vx * s.dt; c.y += c.vy * s.dt; c.rot += c.vr * s.dt;
        if (c.x < 20 || c.x > s.W - 20) { c.vx *= -1; c.x = clamp(c.x, 20, s.W - 20); }
        if (c.y < 80 || c.y > s.H - 120) { c.vy *= -1; c.y = clamp(c.y, 80, s.H - 120); }
        astronaut(g, c.x, c.y, c.rot, 9, Math.sin(s.t * 3 + c.off * 5) > 0.6);
      } else {
        const t = pinSpot(c, s);
        if (c.mode === 'land') { c.p = Math.min(1, c.p + s.dt / 0.8); if (c.p >= 1) c.mode = 'pinned'; }
        const k = c.mode === 'land' ? c.p * c.p * (3 - 2 * c.p) : 1;
        astronaut(g, c.fx + (t.x - c.fx) * k, c.fy + (t.y - c.fy) * k, c.fr + (t.rot - c.fr) * k, 9, false);
        if (c.mode === 'pinned') { c.x = t.x; c.y = t.y; }
      }
    }
  },
};
