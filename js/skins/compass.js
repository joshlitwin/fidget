// Compass: brass, with a compass in the hub. The needle swings to north (up the screen), the spinning
// housing drags it round, and it settles with a wobble when you stop.
// Combo: in the Space station there's no up, so it points at the planet's pole instead.
import { TAU, LR, clamp, body, bearings, circ } from '../draw.js';
import { planetAt } from '../scenes/space.js';

const SPRING = 9;   // how hard the needle pulls toward north
const DAMP = 1.6;   // how quickly its swinging dies away
const DRAG = 0.9;   // how much the spinning housing drags it round
let phi = -Math.PI / 2, vphi = 0, settle = 0;

export default {
  id: 'compass',
  name: 'Compass',
  blur: '#b8924a',
  voice: { wave: 'triangle', base: 75, range: 220, noise: 0.5, nmul: 5, q: 2, vol: 0.06 },
  update(s) {
    let target = -Math.PI / 2;
    if (s.combo === 'north') { const P = planetAt(s.W, s.H); target = Math.atan2(P.y - s.cy, P.x - s.cx); }
    const diff = Math.atan2(Math.sin(target - phi), Math.cos(target - phi));
    vphi += (Math.sin(diff) * SPRING - DAMP * vphi + DRAG * (s.om - vphi)) * s.dt;
    phi += vphi * s.dt;
    settle = s.rpm < 40 && Math.abs(diff) < 0.08 && Math.abs(vphi) < 0.25 ? settle + s.dt : 0;
    if (s.combo === 'north' && settle > 0.8) s.found?.('north');
  },
  draw(g, s) {
    const R = s.R, gr = g.createLinearGradient(-R, -R, R, R);
    gr.addColorStop(0, '#f1d58e'); gr.addColorStop(0.5, '#b8924a'); gr.addColorStop(1, '#6b4f1d');
    body(g, R, s.a, gr);
    if (s.ghost) return;
    g.strokeStyle = 'rgba(80,55,15,.5)'; g.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const b = s.a + i * TAU / 3; g.beginPath(); g.arc(Math.cos(b) * R, Math.sin(b) * R, R * LR * 0.86, 0, TAU); g.stroke(); }
    bearings(g, R, s.a, { dark: '#3b2a12', ring: '#e6c77c', cap: '#f3dfa6', shine: 'rgba(255,255,255,.4)' });
    const r = R * 0.4; // the compass: dial turns with the housing, the needle doesn't
    g.fillStyle = '#3b2a12'; circ(g, 0, 0, r * 1.06);
    const dial = g.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r); dial.addColorStop(0, '#fffaf0'); dial.addColorStop(1, '#e6dcc6');
    g.fillStyle = dial; circ(g, 0, 0, r);
    g.save(); g.rotate(s.a);
    g.strokeStyle = '#3b2a12';
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.lineWidth = i % 4 ? 0.8 : 1.6; g.beginPath(); g.moveTo(Math.cos(a) * r * (i % 4 ? 0.8 : 0.7), Math.sin(a) * r * (i % 4 ? 0.8 : 0.7)); g.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); g.stroke(); }
    g.fillStyle = '#b3122e'; g.beginPath(); g.moveTo(0, -r * 0.92); g.lineTo(-r * 0.09, -r * 0.7); g.lineTo(r * 0.09, -r * 0.7); g.fill(); // the north mark on the dial
    g.restore();
    const n = s.preview ? -Math.PI / 2 - 0.3 : phi, L = r * 0.82, w = r * 0.13;
    g.save(); g.rotate(n);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(L + 2, 2); g.lineTo(2, w + 2); g.lineTo(-L + 2, 2); g.lineTo(2, -w + 2); g.fill();
    g.fillStyle = '#c4162f'; g.beginPath(); g.moveTo(L, 0); g.lineTo(0, w); g.lineTo(0, -w); g.fill();
    g.fillStyle = '#eef0f2'; g.beginPath(); g.moveTo(-L, 0); g.lineTo(0, w); g.lineTo(0, -w); g.fill();
    g.restore();
    g.fillStyle = '#6b4f1d'; circ(g, 0, 0, r * 0.1); g.fillStyle = '#f3dfa6'; circ(g, 0, 0, r * 0.05);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.4, r * 0.4, r * 0.18, -0.7, 0, TAU); g.fill(); // glass
  },
};
