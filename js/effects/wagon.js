// Wagon-wheel mode: the spinner as a film camera would see it. At some speeds it seems to
// crawl, stop or turn backward, because each frame catches the next lobe almost where the last one was.
import { TAU } from '../draw.js';

// The "camera" frame rate. The spinner looks frozen at CAMERA_FPS x 60 rpm (900 here; the lobes are
// 3-fold symmetric and rpm shows 3x real), and crawls backward just under that.
const CAMERA_FPS = 15;
const shown = [0, 0];

export default {
  id: 'wagon',
  name: 'Wagon-wheel',
  steady: true,
  preview(g, w, h) {
    g.fillStyle = '#1d2026'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d7dce3'; g.lineWidth = 5;
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.3, 0, TAU); g.stroke();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * w * 0.3, h / 2 + Math.sin(a) * w * 0.3); g.stroke(); }
    g.strokeStyle = '#f1d48a'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, -0.6, -2.2, true); g.stroke();
    g.fillStyle = '#f1d48a'; g.beginPath(); g.moveTo(w / 2 + Math.cos(-2.4) * w * 0.42, h / 2 + Math.sin(-2.4) * w * 0.42 + 2); g.lineTo(w / 2 + Math.cos(-2.1) * w * 0.48 + 8, h / 2 + Math.sin(-2.1) * w * 0.48); g.lineTo(w / 2 + Math.cos(-2.1) * w * 0.34, h / 2 + Math.sin(-2.1) * w * 0.34); g.fill();
  },
  /** Apparent angle: true motion folded by the skin's symmetry at the camera's frame rate. */
  angle(s, a, i) {
    const sym = TAU / (s.sym || 3), adv = s.om / CAMERA_FPS;
    shown[i] += (adv - sym * Math.round(adv / sym)) * CAMERA_FPS * s.dt;
    return shown[i];
  },
};
