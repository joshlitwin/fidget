// Gear train: a second, smaller spinner meshed with the first by toothed rims.
// Spin either one and the other turns the opposite way, faster by the ratio of their sizes.
import { TAU, PAIR_ANGLE } from '../draw.js';

const TEETH_A = 30, TEETH_B = 18;  // B is 0.6 the size of A, so 30:18 keeps the teeth the same size
const RATIO = TEETH_A / TEETH_B;

function rim(g, x, y, r, n, a) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.fillStyle = '#7c838d'; g.beginPath();
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU, w = (TAU / n) * 0.22;
    g.lineTo(Math.cos(t - w * 1.4) * r * 0.97, Math.sin(t - w * 1.4) * r * 0.97);
    g.lineTo(Math.cos(t - w) * r * 1.05, Math.sin(t - w) * r * 1.05);
    g.lineTo(Math.cos(t + w) * r * 1.05, Math.sin(t + w) * r * 1.05);
    g.lineTo(Math.cos(t + w * 1.4) * r * 0.97, Math.sin(t + w * 1.4) * r * 0.97);
  }
  g.closePath(); g.fill();
  g.fillStyle = '#2a2e35'; g.beginPath(); g.arc(0, 0, r * 0.9, 0, TAU); g.fill();
  g.strokeStyle = '#555c66'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r * 0.93, 0, TAU); g.stroke();
  g.restore();
}

export default {
  id: 'gear',
  name: 'Gear train',
  pair: 'gear',
  // Phase that puts a tooth of A into a gap of B where they touch.
  phase: PAIR_ANGLE * (1 + RATIO) + Math.PI - Math.PI / TEETH_B,
  preview(g, w, h) {
    g.fillStyle = '#1d2026'; g.fillRect(0, 0, w, h);
    rim(g, w * 0.4, h * 0.42, w * 0.28, 16, 0); rim(g, w * 0.4 + Math.cos(0.8) * w * 0.46, h * 0.42 + Math.sin(0.8) * w * 0.46, w * 0.18, 10, 0.3);
  },
  under(g, s) {
    const p = s.pair; if (!p) return;
    rim(g, s.cx, s.cy, s.R * 1.5, TEETH_A, s.a);
    rim(g, p.x, p.y, p.R * 1.5, TEETH_B, p.a);
  },
};
