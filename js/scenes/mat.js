// Desk mat: a dark rubber mat under a soft overhead light. The starting scene, so it stays quiet:
// a fine speckled texture, a faint grid, and the spinner's shadow straight below it.
import { layer, seeded } from '../draw.js';

const SHADOW = { dx: 0.04, dy: 0.1, blur: 0.18, color: 'rgba(0,0,0,.6)' }; // light from just above the screen

function paint(g, W, H, cx = W / 2, cy = H / 2) {
  const gr = g.createRadialGradient(cx, cy * 0.8, 0, cx, cy, Math.max(W, H) * 0.75);
  gr.addColorStop(0, '#30353d'); gr.addColorStop(0.6, '#22262c'); gr.addColorStop(1, '#121417');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = seeded(7);
  for (let i = 0; i < W * H / 40; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.08)'; g.fillRect(r() * W, r() * H, 1, 1); }
  const step = Math.min(W, H) / 9;
  g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1;
  for (let x = (W / 2) % step; x < W; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = (H / 2) % step; y < H; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
}

export default {
  id: 'mat',
  name: 'Desk mat',
  shadow: () => SHADOW,
  preview(g, w, h) { paint(g, w, h); },
  draw(g, s) { g.drawImage(layer(`mat${s.cy}`, s.W, s.H, s.dpr, (x, w, h) => paint(x, w, h, s.cx, s.cy)), 0, 0, s.W, s.H); },
};
