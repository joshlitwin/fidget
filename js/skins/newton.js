// Newton's disc: rainbow segments that blur toward white as the spinner speeds up.
import { TAU, clamp, mix, bodyPath, bearings } from '../draw.js';

const C = ['#e63946', '#f4a261', '#f6d743', '#5cb85c', '#3a86ff', '#4b3fb5', '#9b5de5'];
const WHITE = '#eeeae3';

export default {
  id: 'newton',
  name: "Newton's disc",
  blur: '#e9e5de',
  voice: { wave: 'sine', wave2: 'sine', base: 420, range: 700, harm: 1.5, noise: 0.08, nmul: 6, q: 4, vol: 0.045 },
  draw(g, s) {
    const b = s.preview ? 0 : Math.pow(clamp((s.rpm - 150) / 1100, 0, 1), 1.3);
    const n = C.length * 2, r = s.R * 1.6;
    g.save(); bodyPath(g, s.R, s.a); g.clip();
    for (let i = 0; i < n; i++) {
      const a0 = s.a + i * TAU / n;
      g.fillStyle = mix(C[i % C.length], WHITE, b);
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a0, a0 + TAU / n + 0.01); g.closePath(); g.fill();
    }
    g.restore();
    if (!s.ghost) {
      bodyPath(g, s.R, s.a); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.stroke();
      bearings(g, s.R, s.a, { dark: '#30303a', ring: '#f4f4f4', cap: '#ffffff' });
    }
  },
};
