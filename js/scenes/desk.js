// Desk: a wooden desk under a lamp. The coffee ripples at speed, the papers flutter,
// and if you keep it spinning long enough the cat reaches in and swats it.
import { TAU, clamp, rnd, circ } from '../draw.js';
import { ping } from '../sound.js';

const CAT_AFTER = 8;     // seconds of busy spinning before the cat gets interested
const CAT_COOLDOWN = 25; // seconds before it can swat again
const BUSY_RPM = 500;
let busy = 0, cool = 6, paw = -1, swatted = false, drift = 0;

function wood(g, W, H, lamp = true) {
  g.fillStyle = '#7a5236'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(50,28,12,.35)'; g.lineWidth = 2;
  for (let x = W / 4; x < W; x += W / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  g.strokeStyle = 'rgba(50,28,12,.14)'; g.lineWidth = 1.5;
  for (let x = 6; x < W; x += 11) { g.beginPath(); for (let y = 0; y <= H; y += 20) g.lineTo(x + Math.sin(y * 0.02 + x) * 3, y); g.stroke(); }
  const gr = g.createRadialGradient(W * 0.1, H * 0.3, 0, W * 0.1, H * 0.3, Math.max(W, H) * 0.9);
  if (lamp) { gr.addColorStop(0, 'rgba(255,214,150,.32)'); gr.addColorStop(1, 'rgba(20,10,0,.45)'); }
  else { gr.addColorStop(0, 'rgba(40,50,70,.25)'); gr.addColorStop(1, 'rgba(5,8,15,.6)'); }
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
/** The lamp, seen from above in the top-left corner: a round shade with the bulb glowing through. */
function lamp(g, W, H, t) {
  const x = W * 0.02, y = H * 0.3, r = Math.min(W, H) * 0.13;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + 8, y + 10, r, 0, Math.PI * 2); g.fill();
  const sh = g.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r); sh.addColorStop(0, '#3e5a4c'); sh.addColorStop(1, '#22342b');
  g.fillStyle = sh; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = `rgba(255,236,190,${0.85 + Math.sin(t * 60) * 0.03})`; g.beginPath(); g.arc(x + r * 0.15, y + r * 0.15, r * 0.32, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.6); g.quadraticCurveTo(x + r * 0.4, y + r * 1.6, -10, y + r * 2.4); g.stroke();
}
function mug(g, x, y, r, a, t) {
  g.fillStyle = 'rgba(0,0,0,.3)'; circ(g, x + 6, y + 8, r);
  g.strokeStyle = '#e9e2d6'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(x + r * 1.05, y, r * 0.38, -1.2, 1.2); g.stroke();
  g.fillStyle = '#e9e2d6'; circ(g, x, y, r); g.fillStyle = '#4a2c1a'; circ(g, x, y, r * 0.8);
  g.strokeStyle = 'rgba(200,150,100,.35)'; g.lineWidth = r * 0.06; g.beginPath(); g.arc(x, y, r * 0.72, 0, TAU); g.stroke();
  for (let k = 0; k < 3; k++) {
    const f = (t * 1.6 + k / 3) % 1;
    g.strokeStyle = `rgba(255,230,200,${0.45 * a * (1 - f)})`; g.lineWidth = 1.5;
    g.beginPath(); g.arc(x + Math.sin(t * 13) * a * 2, y, r * 0.75 * f, 0, TAU); g.stroke();
  }
}
function paper(g, x, y, w, h, rot, lift) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-w / 2 + 3 + lift * 6, -h / 2 + 4 + lift * 8, w, h);
  g.fillStyle = '#f4f1ea'; g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeStyle = 'rgba(80,110,170,.35)'; g.lineWidth = 1; for (let ly = -h / 2 + 14; ly < h / 2 - 6; ly += 9) { g.beginPath(); g.moveTo(-w / 2 + 8, ly); g.lineTo(w / 2 - 8, ly); g.stroke(); }
  g.fillStyle = '#ddd6c8'; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 - 10 - lift * 14, h / 2); g.lineTo(w / 2, h / 2 - 10 - lift * 14); g.fill();
  g.restore();
}

export default {
  id: 'desk',
  name: 'Desk',
  preview(g, W, H) { wood(g, W, H); mug(g, W * 0.62, H * 0.38, W * 0.2, 0, 0); paper(g, W * 0.3, H * 0.72, W * 0.36, W * 0.46, -0.3, 0); },
  draw(g, s) {
    const { W, H } = s, a = clamp((s.rpm - 300) / 1200, 0, 1), U = Math.min(W, H * 0.62);
    if (s.rpm > BUSY_RPM) busy += s.dt; else busy = Math.max(0, busy - s.dt * 0.5);
    cool -= s.dt;
    drift = s.rpm > 1400 ? Math.min(40, drift + s.dt * 12) : Math.max(0, drift - s.dt * 4);
    const has = s.has || (() => true);
    wood(g, W, H, has('lamp'));
    const fl = Math.sin(s.t * 22) * 0.04 * a;
    if (has('papers')) {
      paper(g, W * 0.2 - drift * 0.6, H * 0.8 + drift * 0.3, U * 0.34, U * 0.44, -0.25 + fl, a);
      paper(g, W * 0.3 - drift, H * 0.84 + drift * 0.5, U * 0.34, U * 0.44, 0.12 - fl * 1.3, a * 1.2);
    }
    if (has('pencil')) {
    g.save(); g.translate(W * 0.78, H * 0.78 + Math.sin(s.t * 30) * a * 1.5); g.rotate(-0.6);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-U * 0.2 + 3, -3, U * 0.4, 9);
    g.fillStyle = '#f2c230'; g.fillRect(-U * 0.2, -5, U * 0.36, 10); g.fillStyle = '#f0c9a0'; g.beginPath(); g.moveTo(U * 0.16, -5); g.lineTo(U * 0.21, 0); g.lineTo(U * 0.16, 5); g.fill();
    g.fillStyle = '#e88aa0'; g.fillRect(-U * 0.24, -5, U * 0.04, 10); g.restore();
    }
    if (has('mug')) mug(g, W * 0.8, H * 0.2, U * 0.11, a, s.t);
    if (has('lamp')) lamp(g, W, H, s.t);
  },
  fx(g, s) {
    if (s.has && !s.has('cat')) return;
    if (paw < 0 && busy > CAT_AFTER && cool <= 0) { paw = 0; swatted = false; }
    if (paw < 0) return;
    paw += s.dt;
    const ext = paw < 0.5 ? paw / 0.5 : paw < 0.75 ? 1 : 1 - (paw - 0.75) / 0.5;
    if (paw > 0.5 && !swatted) { swatted = true; s.nudge(rnd(8, 14) * (Math.random() < 0.5 ? -1 : 1)); ping(180, 0.15, 'triangle', 0.08, 0.6); }
    if (paw > 1.25) { paw = -1; busy = 0; cool = CAT_COOLDOWN; return; }
    const y = s.cy + s.R * 0.35, x0 = s.W + 30, x1 = s.cx + s.R * 1.35, x = x0 + (x1 - x0) * Math.sin(clamp(ext, 0, 1) * Math.PI / 2), w = s.R * 0.46;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.roundRect(x + 6, y - w / 2 + 8, s.W, w, w / 2); g.fill();
    g.fillStyle = '#e3954a'; g.beginPath(); g.roundRect(x, y - w / 2, s.W, w, w / 2); g.fill();
    g.strokeStyle = '#b8682a'; g.lineWidth = w * 0.14; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(x + k * w * 0.7, y - w * 0.45); g.lineTo(x + k * w * 0.7 - w * 0.15, y + w * 0.45); g.stroke(); }
    g.fillStyle = '#f0a860'; circ(g, x + w * 0.2, y, w * 0.62);
    g.fillStyle = '#f6c08a'; for (let k = -1; k <= 1; k++) circ(g, x - w * 0.28, y + k * w * 0.3, w * 0.17);
  },
};
