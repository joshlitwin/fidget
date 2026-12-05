// Glow: glow-in-the-dark plastic. It charges while it rests and gives the light back as it spins,
// fading as it runs down. The dots pulse while it spins.
// Combo: under the Long exposure the dots paint light trails (see scenes/trails.js).
import { TAU, LR, clamp, mix, body, bearings, circ } from '../draw.js';

const CHARGE = 20;    // seconds at rest to charge fully
const DRAIN = 60;     // seconds of spinning at 1,500 rpm to run it flat
const PULSE_HZ = 7;   // how fast the dots pulse while spinning
let charge = 0.7;

/** The glowing dots relative to the centre, with their brightness: arm dots and the lobe rings. */
function lights(s) {
  const out = [], spin = clamp(s.rpm / 300, 0, 1);
  for (let i = 0; i < 3; i++) {
    const b = s.a + i * TAU / 3;
    for (const [d, r, ph] of [[0.55, 0.08, 0], [1, 0.12, 1.3], [1.3, 0.05, 2.1]]) {
      const pulse = 1 - spin * 0.6 * (0.5 + 0.5 * Math.sin(s.t * PULSE_HZ * TAU + ph + i * 2));
      out.push({ x: Math.cos(b) * s.R * d, y: Math.sin(b) * s.R * d, r: s.R * r, b: charge * pulse, c: d > 1.1 ? '#9ff7ff' : '#9dffb4' });
    }
  }
  return out;
}

export default {
  id: 'glow',
  name: 'Glow',
  get charge() { return charge; },
  lights,
  get blur() { return mix('#9fae9a', '#8dffb0', charge); },
  voice: { wave: 'triangle', base: 85, range: 300, noise: 0.4, nmul: 4, q: 1.4, vol: 0.06 },
  update(s) {
    if (s.rpm < 60) charge = Math.min(1, charge + s.dt / CHARGE);
    else charge = Math.max(0, charge - s.dt * (s.rpm / 1500) / DRAIN);
  },
  draw(g, s) {
    const R = s.R, c = s.preview ? 0.8 : charge, gr = g.createLinearGradient(-R, -R, R, R);
    gr.addColorStop(0, mix('#e3eadc', '#d8ffe0', c)); gr.addColorStop(1, mix('#8f9c8a', '#4fd68a', c));
    if (!s.ghost && c > 0.05) { g.shadowColor = `rgba(110,255,160,${c * 0.8})`; g.shadowBlur = R * 0.6 * c; }
    body(g, R, s.a, gr); g.shadowBlur = 0;
    if (s.ghost) return;
    bearings(g, R, s.a, { dark: '#1f2a22', ring: mix('#9aa596', '#b8ffd0', c), cap: mix('#c4ccbf', '#e6fff0', c), shine: 'rgba(255,255,255,.4)' });
    const q = s.preview ? { ...s, rpm: 0, t: 0 } : s, was = charge; charge = c;
    for (const L of lights(q)) { g.fillStyle = mix('#b4bfae', L.c, clamp(L.b, 0, 1)); circ(g, L.x, L.y, L.r * 0.5); }
    charge = was;
  },
};
